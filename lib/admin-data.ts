import prisma from '@/lib/prisma'

// Cache for admin user IDs (rarely changes)
// Increased TTL from 1 minute to 5 minutes - admin list changes very infrequently
let adminUserIdsCache: string[] | null = null
let adminUserIdsCacheTime = 0
const ADMIN_USER_IDS_CACHE_TTL = 300000 // 5 minutes

export async function getAdminUserIds(): Promise<string[]> {
  const now = Date.now()
  if (
    adminUserIdsCache &&
    now - adminUserIdsCacheTime < ADMIN_USER_IDS_CACHE_TTL
  ) {
    return adminUserIdsCache
  }

  const adminUsers = await prisma.admin.findMany({
    select: { userId: true }
  })
  adminUserIdsCache = adminUsers.map((a) => a.userId)
  adminUserIdsCacheTime = now
  return adminUserIdsCache
}

export async function getAdminDashboardData() {
  try {
    // Get admin user IDs (cached)
    const adminUserIds = await getAdminUserIds()

    // Use aggregate queries instead of fetching all transactions
    const [customers, depositsSum, withdrawalsSum, tradesPending] =
      await Promise.all([
        prisma.user.count({ where: { isActive: true } }),
        prisma.transaction.aggregate({
          where: {
            status: 'COMPLETED',
            type: 'DEPOSIT'
          },
          _sum: { amount: true }
        }),
        prisma.transaction.aggregate({
          where: {
            status: 'COMPLETED',
            type: 'WITHDRAWAL'
          },
          _sum: { amount: true }
        }),
        prisma.trade.count({
          where: {
            status: 'PENDING'
            // Temporarily disabled admin filter
            // userId: {
            //   notIn: adminUserIds
            // }
          }
        })
      ])

    // Use aggregated sums directly
    const deposits = Number(depositsSum._sum.amount || 0)
    const withdrawals = Number(withdrawalsSum._sum.amount || 0)

    return {
      ok: true,
      customers,
      deposits,
      withdrawals,
      pending: {
        deposits: 0,
        withdrawals: 0,
        trades: tradesPending
      },
      inventory: {}
    }
  } catch (error) {
    console.error('Error fetching admin dashboard data:', error)
    return {
      ok: false,
      error: 'Failed to fetch dashboard data',
      customers: 0,
      deposits: 0,
      withdrawals: 0,
      pending: { deposits: 0, withdrawals: 0, trades: 0 },
      inventory: {}
    }
  }
}

export async function getAdminRecentRequests(limit = 10) {
  try {
    // Get admin user IDs (cached)
    const adminUserIds = await getAdminUserIds()

    // TEMPORARY: Show ALL pending requests for testing
    const [transactions, trades] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          status: 'PENDING',
          type: {
            // Only fetch actual requests, not trade logs
            not: 'TRADE'
          }
          // Temporarily disabled admin filter
          // userId: {
          //   notIn: adminUserIds
          // }
        },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: limit
      }),

      prisma.trade.findMany({
        where: {
          status: 'PENDING'
          // Temporarily disabled admin filter
          // userId: {
          //   notIn: adminUserIds
          // }
        },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, phone: true }
          },
          product: { select: { id: true, name: true, symbol: true } }
        },
        orderBy: { createdAt: 'desc' },
        take: limit
      })
    ])

    const allRequests = [
      ...transactions.map((t) => ({
        id: t.id,
        type: t.type,
        amount: Number(t.amount),
        status: t.status,
        createdAt: t.createdAt,
        user: t.user,
        meta: t.meta
      })),

      ...trades.map((t) => ({
        id: t.id,
        type: 'TRADE' as const,
        amount: Number(t.quantity),
        status: t.status,
        createdAt: t.createdAt,
        user: t.user,
        product: t.product,
        side: t.side,
        price: Number(t.price)
      }))
    ]

    allRequests.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )

    return allRequests.slice(0, limit)
  } catch (error) {
    console.error('Error fetching admin recent requests:', error)
    return [] // Return empty array instead of throwing
  }
}
