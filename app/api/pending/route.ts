import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { withErrorHandler, AuthenticationError } from '@/lib/error-handler'
import { successResponse } from '@/lib/api-response'
import { logger } from '@/lib/logger'
import { getRequestExpiryConfig, getTradeExpiresAt, isTradeExpired } from '@/lib/request-expiry'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// ✅ FIXED: Cache برای pending data
const pendingCache = new Map<string, { data: any; expires: number }>()
const PENDING_CACHE_TTL = 5000 // 5 seconds

function getCachedPending(userId: string): any | null {
  const cached = pendingCache.get(userId)
  if (cached && cached.expires > Date.now()) {
    return cached.data
  }
  pendingCache.delete(userId)
  return null
}

function setCachedPending(userId: string, data: any) {
  pendingCache.set(userId, {
    data,
    expires: Date.now() + PENDING_CACHE_TTL
  })
}

export const GET = withErrorHandler(async (req: Request) => {
  const session = await auth()

  if (!session?.user?.id) {
    throw new AuthenticationError()
  }

  // ✅ FIXED: Check for refresh parameter to bypass cache
  const url = new URL(req.url || '/api/pending', 'http://localhost')
  const forceRefresh = url.searchParams.get('_refresh') === '1'

  // ✅ FIXED: بررسی cache قبل از query (skip if forceRefresh is true)
  if (!forceRefresh) {
    const cached = getCachedPending(session.user.id)
    if (cached) {
      return successResponse(cached, {
        headers: {
          'Cache-Control': 'private, max-age=5',
          'X-Cache': 'HIT'
        }
      })
    }
  } else {
    // Invalidate cache when force refresh is requested
    pendingCache.delete(session.user.id)
  }

  // Fetch all pending items for the current user
  const [deposits, withdrawals, transfersFrom, transfersTo, trades] =
    await Promise.all([
    prisma.deposit.findMany({
      where: {
        userId: session.user.id,
        status: 'PENDING'
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    }),
    prisma.withdrawal.findMany({
      where: {
        userId: session.user.id,
        status: 'PENDING'
      },
      orderBy: { createdAt: 'desc' },
      take: 10
    }),
    // ✅ PERFORMANCE: Avoid OR on (fromUserId/toUserId) to use indexes reliably.
    prisma.transfer.findMany({
      where: { fromUserId: session.user.id, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        fromUserId: true,
        toUserId: true,
        amount: true,
        currency: true,
        status: true,
        meta: true,
        createdAt: true,
        updatedAt: true
      }
    }),
    prisma.transfer.findMany({
      where: { toUserId: session.user.id, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        fromUserId: true,
        toUserId: true,
        amount: true,
        currency: true,
        status: true,
        meta: true,
        createdAt: true,
        updatedAt: true
      }
    }),
    prisma.trade.findMany({
      where: {
        userId: session.user.id,
        status: {
          in: ['PENDING', 'EXECUTED', 'REJECTED', 'CANCELLED', 'FAILED']
        }
      },
      orderBy: { createdAt: 'desc' },
      take: 20, // Get more trades to show both pending and recent completed ones
      include: {
        product: {
          select: {
            id: true,
            name: true,
            symbol: true,
            unit: true
          }
        }
      }
    })
  ])

  // Merge transfers and attach fromUser/toUser without expensive joins
  const transferById = new Map<string, any>()
  for (const t of [...transfersFrom, ...transfersTo]) {
    if (!transferById.has(t.id)) transferById.set(t.id, t)
  }
  const transfersBase = Array.from(transferById.values())
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 10)

  const transferUserIds = Array.from(
    new Set(
      transfersBase
        .flatMap((t) => [t.fromUserId, t.toUserId])
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
    )
  )

  const transferUsers = transferUserIds.length
    ? await prisma.user.findMany({
        where: { id: { in: transferUserIds } },
        select: { id: true, firstName: true, lastName: true, phone: true }
      })
    : []

  const userById = new Map(transferUsers.map((u) => [u.id, u]))
  const transfers = transfersBase.map((t) => ({
    ...t,
    fromUser:
      userById.get(t.fromUserId) ??
      ({ id: t.fromUserId, firstName: null, lastName: null, phone: null } as any),
    toUser:
      userById.get(t.toUserId) ??
      ({ id: t.toUserId, firstName: null, lastName: null, phone: null } as any)
  }))

  // ✅ PERFORMANCE: Fetch notifications in parallel with trades if possible
  // Since we need trade IDs first, we fetch after trades, but use optimized query with index
  // Uses idx_resolution_notifications_user_entity index for fast lookup
  const tradeNotifications = trades.length
    ? await prisma.resolutionNotification.findMany({
        where: {
          userId: session.user.id,
          entityType: 'TRADE',
          entityId: { in: trades.map((trade) => trade.id) }
        },
        select: {
          id: true,
          entityId: true,
          seenAt: true
        }
        // ✅ PERFORMANCE: Index (userId, entityType, entityId) ensures fast lookup
      })
    : []

  const notificationByTradeId = new Map(
    tradeNotifications.map((item) => [item.entityId, item])
  )

  const now = Date.now()
  const ONE_DAY_MS = 24 * 60 * 60 * 1000 // 24 ساعت

  const cfg = await getRequestExpiryConfig()

  const filteredTrades = trades
    .filter((trade) => {
      if (trade.status === 'PENDING') {
        // اگر showExpiredToCustomer=false، معاملات منقضی را حذف کن
        if (!cfg.showExpiredToCustomer) {
          const expired = isTradeExpired(trade, cfg.tradeExpiryMinutes, now)
          if (expired) return false
        }
        return true
      }
      // ✅ FIXED: بررسی notification اول - اگر دیده شده باشد، نمایش نده
      const notification = notificationByTradeId.get(trade.id)
      if (notification && notification.seenAt !== null) {
        return false
      }
      // نمایش سفارشات تایید/رد شده برای 24 ساعت (فقط اگر notification دیده نشده باشد)
      const updatedAtMs =
        trade.updatedAt instanceof Date
          ? trade.updatedAt.getTime()
          : new Date(trade.updatedAt as unknown as string).getTime()
      const isRecent =
        !isNaN(updatedAtMs) && updatedAtMs > 0 && now - updatedAtMs < ONE_DAY_MS
      if (isRecent) {
        return true
      }
      return !notification || notification.seenAt === null
    })
    .map((trade) => {
      const notification = notificationByTradeId.get(trade.id)
      const expiresAt = getTradeExpiresAt(trade, cfg.tradeExpiryMinutes)
      const isExpired =
        trade.status === 'PENDING' && expiresAt
          ? isTradeExpired(trade, cfg.tradeExpiryMinutes, now)
          : false
      return {
        ...trade,
        resolutionNotificationId: notification?.id ?? null,
        expiresAt,
        isExpired
      }
    })

  logger.response('GET', req.url || '/api/pending', 200)

  const result = {
    deposits,
    withdrawals,
    transfers,
    trades: filteredTrades
  }

  // ✅ FIXED: Cache کردن نتیجه
  setCachedPending(session.user.id, result)

  return successResponse(result, {
    headers: {
      'Cache-Control': 'private, max-age=5',
      'X-Cache': 'MISS'
    }
  })
})
