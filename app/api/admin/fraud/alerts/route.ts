import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { getSettings } from '@/lib/settings'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  // Simple heuristic: large withdrawals or frequent transfers in last 24h
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const s = await getSettings().catch(() => ({}) as any)
  const cfg = (s as any)?.fraudConfig ?? {}
  const wdThreshold = Number(cfg.largeWithdrawal ?? 50_000_000)
  const transfersThreshold = Number(cfg.manyTransfers ?? 5)

  // Get admin user IDs
  const adminUsers = await prisma.admin.findMany({
    select: { userId: true }
  })
  const adminUserIds = adminUsers.map((a) => a.userId)

  const largeWithdrawals = await prisma.withdrawal.findMany({
    where: {
      createdAt: { gte: since },
      amount: { gt: wdThreshold } as any,
      status: 'PENDING' as any,
      userId: {
        notIn: adminUserIds
      },
      user: {
        phone: {
          not: {
            in: ['PHONE_PLACEHOLDER', 'PHONE_PLACEHOLDER_ALT']
          }
        }
      }
    },
    take: 50
  })
  const manyTransfersRaw = await prisma.transfer.groupBy({
    by: ['fromUserId'],
    _count: { _all: true },
    where: {
      createdAt: { gte: since },
      fromUserId: {
        notIn: adminUserIds
      }
    }
  })
  const manyTransfers = (manyTransfersRaw as any[]).filter(
    (t) => Number(t?._count?._all ?? 0) > transfersThreshold
  )
  const alerts = [
    ...largeWithdrawals.map((w) => ({
      type: 'LARGE_WITHDRAWAL',
      userId: w.userId,
      id: w.id,
      amount: Number(w.amount)
    })),
    ...manyTransfers.map((t) => ({
      type: 'MANY_TRANSFERS',
      userId: (t as any).fromUserId,
      count: t._count._all
    }))
  ]
  return NextResponse.json({ ok: true, alerts })
}

