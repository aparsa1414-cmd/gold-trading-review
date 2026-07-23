import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { getSettings } from '@/lib/settings'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { logActivity } from '@/lib/activity'
initZodFa()

const ReconcileCloseSchema = z.object({
  period: z.enum(['daily', 'monthly']).optional().default('daily'),
  date: z.string().optional(),
  backupAcknowledged: z.boolean().optional().default(false),
}).strict()

export const runtime = 'nodejs'

function dayRange(date: Date) {
  const start = new Date(date)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

function monthRange(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1)
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 1)
  return { start, end }
}

export async function POST(req: Request) {
  const admin = await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  const adminId = (admin as any)?.userId ?? (admin as any)?.id
  await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)
  const raw = await req.json().catch(() => ({}))
  const parsed = ReconcileCloseSchema.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    )
  }
  const { period, date, backupAcknowledged } = parsed.data
  const d = date ? new Date(date) : new Date()
  const range = period === 'monthly' ? monthRange(d) : dayRange(d)

  // Check backup requirement before proceeding
  const settings = await getSettings().catch(() => ({}) as any)
  const requireBackup = !!(settings as any)?.reconConfig?.requireBackupBeforeClose
  if (requireBackup && !backupAcknowledged) {
    return NextResponse.json({
      ok: false,
      error: 'backup_required',
      message: 'بک‌آپ قبل از بستن دوره الزامی است. لطفاً ابتدا بک‌آپ را تهیه و تأیید کنید.'
    }, { status: 400 })
  }

  const [deposits, withdrawals, trades, balances] = await Promise.all([
    prisma.deposit.aggregate({
      _sum: { amount: true },
      where: {
        createdAt: { gte: range.start, lt: range.end },
        status: 'CONFIRMED' as any
      }
    }),
    prisma.withdrawal.aggregate({
      _sum: { amount: true },
      where: {
        createdAt: { gte: range.start, lt: range.end },
        status: 'APPROVED' as any
      }
    }),
    prisma.trade.aggregate({
      _sum: { quantity: true },
      where: {
        executedAt: { not: null, gte: range.start, lt: range.end },
        status: 'EXECUTED' as any
      }
    }),
    prisma.balance.findMany({})
  ])

  const cashNow = balances
    .filter((b) => b.type === 'CASH')
    .reduce((s, b) => s + Number(b.amount), 0)
  const res = {
    ok: true,
    period,
    range,
    totals: {
      deposits: Number(deposits._sum.amount ?? 0),
      withdrawals: Number(withdrawals._sum.amount ?? 0),
      tradedQty: Number(trades._sum.quantity ?? 0),
      cashNow
    }
  }
  // Always create log, but lock only if enabled in settings
  const lockEnabled = !!(settings as any)?.reconConfig?.lockOnClose
  try {
    await prisma.reconciliationLog.create({
      data: {
        period,
        start: range.start,
        end: range.end,
        totals: res.totals as any,
        locked: lockEnabled
      }
    })
  } catch {
    /* ignore duplicate */
  }
  // Log backup acknowledgment if required and confirmed
  if (requireBackup && backupAcknowledged) {
    await logActivity({
      action: 'BACKUP_ACKNOWLEDGED_BEFORE_CLOSE',
      entity: 'ReconciliationLog',
      actorAdminId: adminId,
      meta: {
        period,
        backupAcknowledged: true,
        closedAt: new Date().toISOString()
      }
    }).catch(() => {})
  }

  return NextResponse.json(res)
}
