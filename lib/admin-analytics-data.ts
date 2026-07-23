import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'

export interface AnalyticsData {
  ok: boolean
  start: string
  end: string
  range: string
  summary: {
    totalUsers: number
    activeUsers: number
    totalTransactionAmount: number
    totalTransactionCount: number
    totalDepositAmount: number
    totalWithdrawalAmount: number
    totalTradeCount: number
    totalTradeQuantity: number
    netFlow: number
  }
  transactions: {
    byType: Array<{ type: string; amount: number; count: number }>
    byStatus: Array<{ status: string; amount: number; count: number }>
    daily: Array<{ date: string; amount: number; count: number }>
  }
  deposits: {
    total: number
    count: number
    average: number
  }
  withdrawals: {
    total: number
    count: number
    average: number
  }
  trades: {
    total: number
    totalQuantity: number
    averageQuantity: number
    averagePrice: number
    byStatus: Array<{ status: string; count: number; quantity: number }>
    bySide: Array<{ side: string; count: number; quantity: number }>
  }
}

export async function getAdminAnalyticsData(
  range: string = '30d'
): Promise<AnalyticsData> {
  const getCached = unstable_cache(
    async (selectedRange: string) => {
      const days = selectedRange.endsWith('d')
        ? Number(selectedRange.slice(0, -1))
        : 30
      const end = new Date()
      const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

      const [
        transactionsByType,
        transactionsByStatus,
        deposits,
        withdrawals,
        trades,
        tradesByStatus,
        tradesBySide,
        dailyTransactions,
        totalUsers,
        activeUsers
      ] = await Promise.all([
        prisma.transaction.groupBy({
          by: ['type'],
          _sum: { amount: true },
          _count: { id: true },
          where: { createdAt: { gte: start, lte: end } }
        }),
        prisma.transaction.groupBy({
          by: ['status'],
          _sum: { amount: true },
          _count: { id: true },
          where: { createdAt: { gte: start, lte: end } }
        }),
        prisma.deposit.aggregate({
          _sum: { amount: true },
          _count: { id: true },
          _avg: { amount: true },
          where: { createdAt: { gte: start, lte: end } }
        }),
        prisma.withdrawal.aggregate({
          _sum: { amount: true },
          _count: { id: true },
          _avg: { amount: true },
          where: { createdAt: { gte: start, lte: end } }
        }),
        prisma.trade.aggregate({
          _sum: { quantity: true, price: true },
          _count: { id: true },
          _avg: { quantity: true, price: true },
          where: { createdAt: { gte: start, lte: end } }
        }),
        prisma.trade.groupBy({
          by: ['status'],
          _count: { id: true },
          _sum: { quantity: true },
          where: { createdAt: { gte: start, lte: end } }
        }),
        prisma.trade.groupBy({
          by: ['side'],
          _count: { id: true },
          _sum: { quantity: true },
          where: { createdAt: { gte: start, lte: end } }
        }),
        prisma.$queryRaw<Array<{ date: Date; amount: bigint; count: bigint }>>`
          SELECT 
            DATE("createdAt") as date,
            COALESCE(SUM(amount), 0)::bigint as amount,
            COUNT(*)::bigint as count
          FROM transactions
          WHERE "createdAt" >= ${start}
            AND "createdAt" <= ${end}
          GROUP BY DATE("createdAt")
          ORDER BY date ASC
        `,
        prisma.user.count(),
        prisma.user.count({
          where: {
            transactions: {
              some: {
                createdAt: { gte: start, lte: end }
              }
            }
          }
        })
      ])

      // Calculate totals
      const totalTransactionAmount = transactionsByType.reduce(
        (sum, t) => sum + Number(t._sum.amount || 0),
        0
      )
      const totalTransactionCount = transactionsByType.reduce(
        (sum, t) => sum + t._count.id,
        0
      )
      const totalDepositAmount = Number(deposits._sum.amount || 0)
      const totalWithdrawalAmount = Number(withdrawals._sum.amount || 0)
      const netFlow = totalDepositAmount - totalWithdrawalAmount

      // Format daily transactions
      const daily = (dailyTransactions || []).map((d: any) => ({
        date: d.date.toISOString().split('T')[0],
        amount: Number(d.amount || 0),
        count: Number(d.count || 0)
      }))

      return {
        ok: true,
        start: start.toISOString(),
        end: end.toISOString(),
        range: selectedRange,
        summary: {
          totalUsers,
          activeUsers,
          totalTransactionAmount,
          totalTransactionCount,
          totalDepositAmount,
          totalWithdrawalAmount,
          totalTradeCount: trades._count.id,
          totalTradeQuantity: Number(trades._sum.quantity || 0),
          netFlow
        },
        transactions: {
          byType: transactionsByType.map((t) => ({
            type: t.type,
            amount: Number(t._sum.amount || 0),
            count: t._count.id
          })),
          byStatus: transactionsByStatus.map((t) => ({
            status: t.status,
            amount: Number(t._sum.amount || 0),
            count: t._count.id
          })),
          daily
        },
        deposits: {
          total: totalDepositAmount,
          count: deposits._count.id,
          average: Number(deposits._avg.amount || 0)
        },
        withdrawals: {
          total: totalWithdrawalAmount,
          count: withdrawals._count.id,
          average: Number(withdrawals._avg.amount || 0)
        },
        trades: {
          total: Number(trades._sum.price || 0),
          totalQuantity: Number(trades._sum.quantity || 0),
          averageQuantity: Number(trades._avg.quantity || 0),
          averagePrice: Number(trades._avg.price || 0),
          byStatus: tradesByStatus.map((t) => ({
            status: t.status,
            count: t._count.id,
            quantity: Number(t._sum.quantity || 0)
          })),
          bySide: tradesBySide.map((t) => ({
            side: t.side,
            count: t._count.id,
            quantity: Number(t._sum.quantity || 0)
          }))
        }
      }
    },
    ['admin-analytics', range],
    { revalidate: 30 }
  )

  return getCached(range)
}
