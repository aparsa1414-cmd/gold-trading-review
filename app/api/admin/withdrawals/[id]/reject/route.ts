import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { notifyUser } from '@/lib/notify'
import { logActivity } from '@/lib/activity'
import { isDateLocked } from '@/lib/reconciliation'
import { requireAdmin } from '@/lib/authz'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { broadcastToAdmins } from '@/lib/broadcasters/admin-events'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const RejectSchema = z.object({
  reason: z.string().min(1).max(500).optional(),
}).strict()

export const runtime = 'nodejs'

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const adminCtx = await requireAdmin()
    const adminId = (adminCtx as any)?.userId ?? (adminCtx as any)?.id
    if (!adminId) {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }

    await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

    const resolvedParams = await params
    const raw = await req.json().catch(() => ({}))
    const parsed = RejectSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { reason } = parsed.data

    // Date-lock check before transaction (kosher — read-only, no state change)
    const existing = await prisma.withdrawal.findUnique({
      where: { id: resolvedParams.id }
    })
    if (!existing) {
      return NextResponse.json(
        { ok: false, error: 'not_found' },
        { status: 404 }
      )
    }
    if (await isDateLocked(existing.createdAt)) {
      return NextResponse.json(
        { ok: false, error: 'period_locked' },
        { status: 409 }
      )
    }

    // Atomic rejection — same safety pattern as approve route
    const result = await prisma.$transaction(async (tx) => {
      const withdrawal = await tx.withdrawal.findUnique({
        where: { id: resolvedParams.id }
      })
      if (!withdrawal) {
        return { success: false as const, code: 'INSUFFICIENT_DATA', error: 'not_found' }
      }

      // PG advisory lock — serialises against concurrent approve/reject for same user
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${withdrawal.userId}))`

      // Re-read under lock for fresh committed state
      const locked = await tx.withdrawal.findUnique({
        where: { id: resolvedParams.id }
      })
      if (!locked) {
        return { success: false as const, code: 'INSUFFICIENT_DATA', error: 'not_found' }
      }

      // Idempotent: already rejected — return success without side-effects
      if (locked.status === 'REJECTED') {
        return { success: true as const, withdrawal: locked }
      }

      // Status guard: only PENDING can be rejected
      if (locked.status !== 'PENDING') {
        return {
          success: false as const,
          code: 'INVALID_REQUEST_STATE',
          error: 'withdrawal is not in PENDING state'
        }
      }

      const existingMeta: Record<string, unknown> =
        locked.meta && typeof locked.meta === 'object' && !Array.isArray(locked.meta)
          ? (locked.meta as Record<string, unknown>)
          : {}

      const nextMeta = reason
        ? { ...existingMeta, rejectionReason: reason }
        : undefined

      const updated = await tx.withdrawal.update({
        where: { id: resolvedParams.id },
        data: {
          status: 'REJECTED',
          processedAt: new Date(),
          ...(reason ? { meta: nextMeta } : {})
        }
      })

      return { success: true as const, withdrawal: updated }
    })

    if (!result.success) {
      const statusMap: Record<string, number> = {
        REQUEST_ALREADY_PROCESSED: 409,
        INVALID_REQUEST_STATE: 409,
        INSUFFICIENT_DATA: 404
      }
      return NextResponse.json(
        { ok: false, error: result.code, message: result.error },
        { status: statusMap[result.code] || 400 }
      )
    }

    // Notifications and audit — outside the critical transaction
    // Failure here must NOT roll back the rejection
    await notifyUser(
      result.withdrawal.userId,
      'WITHDRAWAL_REJECTED',
      `برداشت شما رد شد${reason ? `: ${reason}` : ''}`
    )

    broadcastToCustomer(result.withdrawal.userId, {
      type: 'REQUEST_REJECTED',
      requestId: result.withdrawal.id,
      requestType: 'WITHDRAWAL',
      timestamp: Date.now()
    })

    broadcastToAdmins({
      type: 'REQUEST_PROCESSED',
      requestId: result.withdrawal.id,
      userId: result.withdrawal.userId,
      requestType: 'WITHDRAWAL',
      action: 'reject',
      timestamp: Date.now()
    })

    await logActivity({
      action: 'WITHDRAWAL_REJECT',
      entity: 'Withdrawal',
      entityId: result.withdrawal.id,
      actorAdminId: adminId,
      req
    })

    return NextResponse.json({ ok: true, withdrawal: result.withdrawal })
  } catch (error) {
    console.error('Withdrawal rejection error:', error)
    return NextResponse.json(
      { ok: false, error: 'server_error', message: 'خطای سرور' },
      { status: 500 }
    )
  }
}
