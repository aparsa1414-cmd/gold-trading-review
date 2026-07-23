import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
    const { searchParams } = new URL(req.url)
    const range = searchParams.get('range') ?? '30d'
    const days = range.endsWith('d') ? Number(range.slice(0, -1)) : 30
    const end = new Date()
    const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    // Get comprehensive analytics data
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
      // Transactions grouped by type
      prisma.transaction.groupBy({
        by: ['type'],
        _sum: { amount: true },
        _count: { id: true },
        where: { createdAt: { gte: start, lte: end } }
      }),
      // Transactions grouped by status
      prisma.transaction.groupBy({
        by: ['status'],
        _sum: { amount: true },
        _count: { id: true },
        where: { createdAt: { gte: start, lte: end } }
      }),
      // Deposits summary
      prisma.deposit.aggregate({
        _sum: { amount: true },
        _count: { id: true },
        _avg: { amount: true },
        where: { createdAt: { gte: start, lte: end } }
      }),
      // Withdrawals summary
      prisma.withdrawal.aggregate({
        _sum: { amount: true },
        _count: { id: true },
        _avg: { amount: true },
        where: { createdAt: { gte: start, lte: end } }
      }),
      // Trades summary
      prisma.trade.aggregate({
        _sum: { quantity: true, price: true },
        _count: { id: true },
        _avg: { quantity: true, price: true },
        where: { createdAt: { gte: start, lte: end } }
      }),
      // Trades by status
      prisma.trade.groupBy({
        by: ['status'],
        _count: { id: true },
        _sum: { quantity: true },
        where: { createdAt: { gte: start, lte: end } }
      }),
      // Trades by side (BUY/SELL)
      prisma.trade.groupBy({
        by: ['side'],
        _count: { id: true },
        _sum: { quantity: true },
        where: { createdAt: { gte: start, lte: end } }
      }),
      // Daily transaction amounts for chart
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
      // Total users
      prisma.user.count(),
      // Active users (users with transactions in period)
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
      (sum, t) => sum + Number(t._count.id || 0),
      0
    )
    const totalDepositAmount = Number(deposits._sum.amount || 0)
    const totalWithdrawalAmount = Number(withdrawals._sum.amount || 0)
    const totalTradeCount = Number(trades._count.id || 0)
    const totalTradeQuantity = Number(trades._sum.quantity || 0)

    return NextResponse.json({
      ok: true,
      start: start.toISOString(),
      end: end.toISOString(),
      range: `${days}d`,
      summary: {
        totalUsers,
        activeUsers,
        totalTransactionAmount,
        totalTransactionCount,
        totalDepositAmount,
        totalWithdrawalAmount,
        totalTradeCount,
        totalTradeQuantity,
        netFlow: totalDepositAmount - totalWithdrawalAmount
      },
      transactions: {
        byType: transactionsByType.map((t) => ({
          type: t.type,
          amount: Number(t._sum.amount || 0),
          count: Number(t._count.id || 0)
        })),
        byStatus: transactionsByStatus.map((t) => ({
          status: t.status,
          amount: Number(t._sum.amount || 0),
          count: Number(t._count.id || 0)
        })),
        daily: dailyTransactions.map((d: any) => ({
          date: d.date instanceof Date ? d.date.toISOString() : d.date,
          amount: Number(d.amount || 0),
          count: Number(d.count || 0)
        }))
      },
      deposits: {
        total: totalDepositAmount,
        count: Number(deposits._count.id || 0),
        average: Number(deposits._avg.amount || 0)
      },
      withdrawals: {
        total: totalWithdrawalAmount,
        count: Number(withdrawals._count.id || 0),
        average: Number(withdrawals._avg.amount || 0)
      },
      trades: {
        total: totalTradeCount,
        totalQuantity: totalTradeQuantity,
        averageQuantity: Number(trades._avg.quantity || 0),
        averagePrice: Number(trades._avg.price || 0),
        byStatus: tradesByStatus.map((t) => ({
          status: t.status,
          count: Number(t._count.id || 0),
          quantity: Number(t._sum.quantity || 0)
        })),
        bySide: tradesBySide.map((t) => ({
          side: t.side,
          count: Number(t._count.id || 0),
          quantity: Number(t._sum.quantity || 0)
        }))
      }
    })
  } catch (error: any) {
    console.error('Analytics transactions API error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'server_error',
        message: error?.message || 'خطا در بارگذاری داده‌ها'
      },
      { status: 500 }
    )
  }
}
