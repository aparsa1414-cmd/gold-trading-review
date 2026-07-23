import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireAdmin } from '@/lib/authz'
import { cacheGetJSON, cacheSetJSON } from '@/lib/redis'

export const runtime = 'nodejs'

const CACHE_TTL = 300 // 5 minutes for volume data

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
  const range = searchParams.get('range') ?? '7d'
  const days = range.endsWith('d') ? Number(range.slice(0, -1)) : 7

  const cacheKey = `admin:volume:${range}`

  // Try cache first
  const cached = await cacheGetJSON(cacheKey)
  if (cached) {
    return NextResponse.json(cached, {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=60',
        'CDN-Cache-Control': 'max-age=60'
      }
    })
  }

  try {
    const end = new Date()
    const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

    // Get all transactions for the period - محدود کردن داده‌ها برای کاهش حجم
    const transactions = await prisma.transaction.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        type: { in: ['DEPOSIT', 'WITHDRAWAL', 'TRADE'] }
      },
      select: {
        createdAt: true,
        amount: true,
        type: true
      },
      orderBy: { createdAt: 'asc' },
      take: 10000 // محدود کردن به 10000 رکورد برای جلوگیری از داده‌های خیلی بزرگ
    })

    // Get hourly data for the last 24 hours - محدود کردن داده‌ها
    const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const hourlyTransactions = await prisma.transaction.findMany({
      where: {
        createdAt: { gte: last24Hours, lte: end },
        type: { in: ['DEPOSIT', 'WITHDRAWAL', 'TRADE'] }
      },
      select: {
        createdAt: true,
        amount: true,
        type: true
      },
      orderBy: { createdAt: 'asc' },
      take: 5000 // محدود کردن به 5000 رکورد برای داده‌های ساعتی
    })

    // Format data for charts
    const formatChartData = (data: any[], isHourly = false) => {
      const grouped = new Map()

      data.forEach((item) => {
        const date = new Date(item.createdAt)
        const key = isHourly
          ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:00`
          : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

        if (grouped.has(key)) {
          grouped.set(key, grouped.get(key) + Number(item.amount || 0))
        } else {
          grouped.set(key, Number(item.amount || 0))
        }
      })

      return Array.from(grouped.entries()).map(([t, p]) => ({ t, p }))
    }

    const dailyVolume = formatChartData(transactions)
    const hourlyVolume = formatChartData(hourlyTransactions, true)

    // Get summary statistics
    const [totalDeposits, totalWithdrawals, totalTrades] = await Promise.all([
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          createdAt: { gte: start, lte: end },
          type: 'DEPOSIT'
        }
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          createdAt: { gte: start, lte: end },
          type: 'WITHDRAWAL'
        }
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: {
          createdAt: { gte: start, lte: end },
          type: 'TRADE'
        }
      })
    ])

    const response = {
      ok: true,
      range,
      period: { start, end },
      daily: dailyVolume,
      hourly: hourlyVolume,
      summary: {
        deposits: Number(totalDeposits._sum.amount || 0),
        withdrawals: Number(totalWithdrawals._sum.amount || 0),
        trades: Number(totalTrades._sum.amount || 0),
        total:
          Number(totalDeposits._sum.amount || 0) +
          Number(totalWithdrawals._sum.amount || 0) +
          Number(totalTrades._sum.amount || 0)
      }
    }

    // Cache the result
    await cacheSetJSON(cacheKey, response, CACHE_TTL)

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=60',
        'CDN-Cache-Control': 'max-age=60'
      }
    })
  } catch (error) {
    console.error('Volume data error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: 'خطا در بارگذاری داده‌های حجم',
        daily: [],
        hourly: [],
        summary: { deposits: 0, withdrawals: 0, trades: 0, total: 0 }
      },
      { status: 500 }
    )
  }
}
