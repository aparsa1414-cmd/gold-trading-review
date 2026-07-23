import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import prisma from '@/lib/prisma'
import { CACHE_TAGS } from '@/lib/cache'
import { requireRole } from '@/lib/authz'
import {
  incrementCashBalance,
  decrementCashBalance,
  clearUserDebt,
  getCashBalance
} from '@/lib/finance'
import { logActivity } from '@/lib/activity'
import { isDateLocked } from '@/lib/reconciliation'
import { toRial } from '@/lib/money'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

// AdjustSchema.amount is in Rial (not Toman).
// incrementCashBalance/decrementCashBalance expect Rial.
// Do NOT change the input unit without updating the conversion.
const AdjustSchema = z.object({
  amount: z.number().finite().min(-1_000_000_000_000).max(1_000_000_000_000).optional(),
  reason: z.string().min(1).max(500).optional(),
  clearDebt: z.boolean().optional(),
  settleDebtOnly: z.boolean().optional(),
}).strict()

export const runtime = 'nodejs'

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  // ✅ HARDENED: Get admin for audit logging
  let admin: any
  try {
    admin = await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const adminId = (admin as any)?.userId ?? (admin as any)?.id

  await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

  const resolvedParams = await params
  const raw = await req.json().catch(() => ({}))
  const parsed = AdjustSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const body = parsed.data
  const amount = body.amount ?? 0
  const reason = body.reason ?? ''
  const clearDebtFlag = body.clearDebt ?? false
  const settleDebtOnly = body.settleDebtOnly ?? false
  if (!settleDebtOnly) {
    if (!amount || !reason)
      return NextResponse.json(
        { ok: false, error: 'bad_request' },
        { status: 400 }
      )
  }

  // ✅ FIXED: Check if period is locked (reconciliation)
  if (await isDateLocked(new Date())) {
    return NextResponse.json(
      {
        ok: false,
        error: 'period_locked',
        message: 'دوره قفل شده است و امکان تغییر موجودی وجود ندارد'
      },
      { status: 409 }
    )
  }

  if (settleDebtOnly) {
    const cash = await getCashBalance(resolvedParams.id)
    const debtToSettle = cash < 0 ? Math.abs(cash) : 0

    if (debtToSettle > 0) {
      await incrementCashBalance(resolvedParams.id, toRial(debtToSettle))
    }

    if (clearDebtFlag) {
      await clearUserDebt(resolvedParams.id)
    }

    await logActivity({
      action: 'ADMIN_DEBT_CLEAR',
      entity: 'User',
      entityId: resolvedParams.id,
      actorAdminId: admin.id,
      meta: { debtToSettle, reason: reason || 'settleDebtOnly' },
      req
    })

    revalidateTag(CACHE_TAGS.ADMIN_CUSTOMERS)
    return NextResponse.json({ ok: true, settled: debtToSettle })
  }

  // ✅ FIXED: Removed extra createTransaction with type='ADJUSTMENT' to eliminate double-booking
  // incrementCashBalance/decrementCashBalance already create DEPOSIT/WITHDRAWAL transactions
  if (amount > 0) {
    await incrementCashBalance(resolvedParams.id, amount)
  } else if (amount < 0) {
    await decrementCashBalance(resolvedParams.id, Math.abs(amount))
  }
  // Optional: allow admin to clear customer's stored debt in the same action
  if (clearDebtFlag) {
    await clearUserDebt(resolvedParams.id)
  }

  // ✅ HARDENED: Include actor in audit log
  await logActivity({
    action: 'ADMIN_BALANCE_ADJUST',
    entity: 'User',
    entityId: resolvedParams.id,
    actorAdminId: admin.id,
    meta: { amount, reason },
    req
  })
  revalidateTag(CACHE_TAGS.ADMIN_CUSTOMERS)
  return NextResponse.json({ ok: true })
}
