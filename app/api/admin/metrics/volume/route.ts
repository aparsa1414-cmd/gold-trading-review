import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'

export const runtime = 'nodejs'

function keyByRange(d: Date, range: 'daily' | 'monthly') {
  if (range === 'monthly')
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export async function GET(req: Request) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }
  const { searchParams } = new URL(req.url)
  const range = (searchParams.get('range') as 'daily' | 'monthly') || 'daily'
  const from = searchParams.get('from')
    ? new Date(searchParams.get('from')!)
    : new Date(Date.now() - 30 * 86400000)
  const to = searchParams.get('to')
    ? new Date(searchParams.get('to')!)
    : new Date()

  // Get admin user IDs
  const adminUsers = await prisma.admin.findMany({
    select: { userId: true }
  })
  const adminUserIds = adminUsers.map((a) => a.userId)

  const trades = await prisma.trade.findMany({
    where: {
      createdAt: { gte: from, lte: to },
      status: { in: ['EXECUTED', 'PENDING'] },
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
    select: { createdAt: true, price: true, quantity: true }
  })
  const txs = await prisma.transaction.findMany({
    where: {
      createdAt: { gte: from, lte: to },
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
    select: { createdAt: true, amount: true, type: true }
  })

  const buckets: Record<
    string,
    { tradeVolume: number; tradeCount: number; txAmount: number }
  > = {}
  for (const t of trades) {
    const k = keyByRange(new Date(t.createdAt), range)
    if (!buckets[k]) buckets[k] = { tradeVolume: 0, tradeCount: 0, txAmount: 0 }
    buckets[k].tradeVolume += Number(t.price) * Number(t.quantity)
    buckets[k].tradeCount += 1
  }
  for (const x of txs) {
    const k = keyByRange(new Date(x.createdAt), range)
    if (!buckets[k]) buckets[k] = { tradeVolume: 0, tradeCount: 0, txAmount: 0 }
    buckets[k].txAmount += Number(x.amount)
  }
  const data = Object.entries(buckets)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([t, v]) => ({ t, ...v }))
  return NextResponse.json({ ok: true, data })
}

