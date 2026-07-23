import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { approveWithdrawalAtomically } from '@/lib/finance'
import { notifyUser } from '@/lib/notify'
import { isDateLocked } from '@/lib/reconciliation'
import { requireAdmin } from '@/lib/authz'
import { broadcastToCustomer } from '@/lib/broadcasters/customer-events'
import { broadcastToAdmins } from '@/lib/broadcasters/admin-events'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

// ✅ CRITICAL: Refactored to use atomic approval function with expiration check and idempotency
// NOTE: Balance check removed - negative balances are ALLOWED per business rules
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const adminCtx = await requireAdmin()
    const adminId = (adminCtx as any)?.userId
    if (!adminId) {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }

    await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

    const resolvedParams = await params
    const withdrawalId = resolvedParams.id

    // Check if period is locked (reconciliation)
    const existing = await prisma.withdrawal.findUnique({
      where: { id: withdrawalId }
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

    // ✅ CRITICAL: Use atomic approval function (handles expiration, idempotency, and transaction safety)
    // NOTE: No balance check - negative balances are ALLOWED
    const result = await approveWithdrawalAtomically(withdrawalId, adminId, req)

    if (!result.success) {
      // Map error codes to HTTP status
      const statusMap: Record<string, number> = {
        REQUEST_EXPIRED: 410,
        REQUEST_ALREADY_PROCESSED: 409,
        INVALID_REQUEST_STATE: 400,
        INSUFFICIENT_DATA: 404
      }
      return NextResponse.json(
        { ok: false, error: result.code, message: result.error },
        { status: statusMap[result.code] || 400 }
      )
    }

    // Send notification (non-blocking, outside transaction)
    notifyUser(
      result.withdrawal.userId,
      'WITHDRAWAL_PROCESSED',
      `برداشت شما پردازش شد. مبلغ: ${Number(result.withdrawal.amount).toLocaleString('fa-IR')} ریال`
    ).catch((err) =>
      console.error('Failed to send withdrawal approval notification:', err)
    )

    // Real-time: notify customer dashboard
    broadcastToCustomer(result.withdrawal.userId, {
      type: 'REQUEST_APPROVED',
      requestId: result.withdrawal.id,
      requestType: 'WITHDRAWAL',
      timestamp: Date.now()
    })

    // ✅ FIXED: Real-time: notify admin dashboard about the processed request
    broadcastToAdmins({
      type: 'REQUEST_PROCESSED',
      requestId: result.withdrawal.id,
      userId: result.withdrawal.userId,
      requestType: 'WITHDRAWAL',
      action: 'approve',
      timestamp: Date.now()
    })

    return NextResponse.json({ ok: true, withdrawal: result.withdrawal })
  } catch (error) {
    console.error('Withdrawal approval error:', error)
    return NextResponse.json(
      { ok: false, error: 'server_error', message: 'خطای سرور' },
      { status: 500 }
    )
  }
}
