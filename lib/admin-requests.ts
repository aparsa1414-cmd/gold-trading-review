import prisma from '@/lib/prisma'
import { normalizeStatus } from '@/lib/status-map'
import { getAdminUserIds } from '@/lib/admin-data'
import {
  getRequestExpiryConfig,
  isTradeExpired,
  getTradeExpiresAt
} from '@/lib/request-expiry'

import {
  notifyExpiredTrades,
  cleanupExpiredTrades
} from '@/lib/cleanup-expired-requests'


export type AdminRequest =
  | {
      id: string
      type: 'TRADE'
      createdAt: string
      status: string
      unifiedStatus: string
      quantity: number
      price: number
      amount: number
      currency: 'IRR'
      side: 'BUY' | 'SELL'
      note?: string
      meta?: Record<string, unknown> | null
      settlementMode?: 'CASH' | 'CREDIT'
      isExpired?: boolean
      expiresAt?: string | null
      user: {
        id: string
        firstName: string | null
        lastName: string | null
        phone: string | null
      }
      product: {
        id: string
        name: string
        symbol: string
      }
    }
  | {
      id: string
      type: 'DEPOSIT'
      createdAt: string
      status: string
      unifiedStatus: string
      amount: number
      currency: 'IRR'
      bankAccount?: string | null
      reference?: string | null
      note?: string | null
      receiptUrl?: string | null
      meta?: Record<string, unknown> | null
      user: {
        id: string
        firstName: string | null
        lastName: string | null
        phone: string | null
      }
    }
  | {
      id: string
      type: 'WITHDRAWAL'
      createdAt: string
      status: string
      unifiedStatus: string
      amount: number
      currency: 'IRR'
      bankAccount?: string | null
      note?: string | null
      meta?: Record<string, unknown> | null
      user: {
        id: string
        firstName: string | null
        lastName: string | null
        phone: string | null
      }
    }
  | {
      id: string
      type: 'TRANSFER'
      createdAt: string
      status: string
      unifiedStatus: string
      amount: number
      currency: 'IRR'
      note?: string | null
      meta?: Record<string, unknown> | null
      fromUser: {
        id: string
        firstName: string | null
        lastName: string | null
        phone: string | null
      }
      toUser: {
        id: string
        firstName: string | null
        lastName: string | null
        phone: string | null
      }
    }

export interface AdminPendingRequestsResult {
  ok: true
  requests: AdminRequest[]
  counts: {
    trades: number
    deposits: number
    withdrawals: number
    transfers: number
    total: number
  }
  timestamp: number
}

// ✅ FIXED: افزایش limit برای نمایش همه درخواست‌های pending
const TRADE_LIMIT = 100
const DEFAULT_LIMIT = 50

// ✅ FIXED: استفاده از cache برای adminUserIds
let cachedAdminUserIds: string[] | null = null
let cachedAdminUserIdsTime = 0
const ADMIN_USER_IDS_CACHE_TTL = 300000 // 5 minutes

async function getCachedAdminUserIds(): Promise<string[]> {
  const now = Date.now()
  if (
    cachedAdminUserIds &&
    now - cachedAdminUserIdsTime < ADMIN_USER_IDS_CACHE_TTL
  ) {
    return cachedAdminUserIds
  }
  try {
    cachedAdminUserIds = await getAdminUserIds()
    cachedAdminUserIdsTime = now
    return cachedAdminUserIds
  } catch {
    return []
  }
}

// ✅ FIXED: استفاده از cache در memory به جای unstable_cache برای جلوگیری از مشکل
// ✅ FIXED: افزایش cache TTL از 5 ثانیه به 10 ثانیه برای بهبود عملکرد
let cachedPendingRequests: AdminPendingRequestsResult | null = null
let cachedPendingRequestsTime = 0

// ✅ Opportunistic throttled trigger for cleanup
let lastCleanupAt = 0
const CLEANUP_THROTTLE_MS = 3600000 // 1 hour

async function triggerOpportunisticCleanup() {
  const now = Date.now()
  if (now - lastCleanupAt < CLEANUP_THROTTLE_MS) {
    return // Skip if run recently
  }
  lastCleanupAt = now

  // Run in background without blocking
  notifyExpiredTrades()
    .catch((err) => console.error('[OpportunisticCleanup] Notify failed:', err))
  
  cleanupExpiredTrades()
    .catch((err) => console.error('[OpportunisticCleanup] Cleanup failed:', err))
}

const PENDING_REQUESTS_CACHE_TTL = 10000 // 10 seconds (افزایش از 5 به 10)

export function invalidatePendingAdminRequestsCache() {
  cachedPendingRequests = null
  cachedPendingRequestsTime = 0
}

async function fetchPendingAdminRequestsInternal(): Promise<AdminPendingRequestsResult> {
  const adminUserIds = await getCachedAdminUserIds()
  const cfg = await getRequestExpiryConfig()
  
  // ✅ Opportunistic cleanup trigger (throttled to once per hour)
  triggerOpportunisticCleanup().catch(() => {})

  // فیلتر زمانی فقط برای TRADE (بر اساس تنظیمات)
  const baseTradeWhere: any = { status: 'PENDING' as const }
  if (!cfg.showExpiredInAdmin) {
    baseTradeWhere.createdAt = {
      gte: new Date(Date.now() - cfg.tradeExpiryMinutes * 60000)
    }
  }

  // DEPOSIT، WITHDRAWAL، TRANSFER فقط با status فیلتر می‌شوند
  const baseDepositWhere: any = { status: 'PENDING' as const }
  const baseWithdrawalWhere: any = { status: 'PENDING' as const }
  const baseTransferWhere: any = { status: 'PENDING' as const }

  if (adminUserIds.length > 0) {
    baseTradeWhere.userId = { notIn: adminUserIds }
    baseDepositWhere.userId = { notIn: adminUserIds }
    baseWithdrawalWhere.userId = { notIn: adminUserIds }
    baseTransferWhere.AND = [
      { fromUserId: { notIn: adminUserIds } },
      { toUserId: { notIn: adminUserIds } }
    ]
  }

  const tradeWhere = baseTradeWhere
  const depositWhere = baseDepositWhere
  const withdrawalWhere = baseWithdrawalWhere
  const transferWhere = baseTransferWhere

  // ✅ FIXED: اجرای موازی همه queries برای سرعت بیشتر
  const [
    trades,
    deposits,
    withdrawals,
    transfers,
    tradeCount,
    depositCount,
    withdrawalCount,
    transferCount
  ] = await Promise.all([
    prisma.trade.findMany({
      where: tradeWhere,
      select: {
        id: true,
        status: true,
        quantity: true,
        price: true,
        side: true,
        note: true,
        meta: true,
        createdAt: true,
        product: { select: { id: true, name: true, symbol: true } },
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: TRADE_LIMIT
    }),
    prisma.deposit.findMany({
      where: depositWhere, // ✅ FIXED: استفاده از depositWhere برای فیلتر کردن admin requests
      select: {
        id: true,
        status: true,
        amount: true,
        method: true,
        reference: true,
        description: true, // ✅ FIXED: استفاده از description به جای note
        receiptUrl: true,
        meta: true,
        createdAt: true,
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: DEFAULT_LIMIT
    }),
    prisma.withdrawal.findMany({
      where: withdrawalWhere, // ✅ FIXED: استفاده از withdrawalWhere برای فیلتر کردن admin requests
      select: {
        id: true,
        status: true,
        amount: true,
        method: true,
        description: true, // ✅ FIXED: استفاده از description به جای note
        meta: true,
        createdAt: true,
        user: {
          select: { id: true, firstName: true, lastName: true, phone: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: DEFAULT_LIMIT
    }),
    prisma.transfer.findMany({
      where: transferWhere, // ✅ FIXED: استفاده از transferWhere برای فیلتر کردن admin requests
      select: {
        id: true,
        status: true,
        amount: true,
        // ✅ FIXED: Transfer فیلد note ندارد
        meta: true,
        createdAt: true,
        fromUser: {
          select: { id: true, firstName: true, lastName: true, phone: true }
        },
        toUser: {
          select: { id: true, firstName: true, lastName: true, phone: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: DEFAULT_LIMIT
    }),
    // ✅ FIXED: Count queries به صورت موازی با فیلتر admin
    prisma.trade.count({ where: tradeWhere }),
    prisma.deposit.count({ where: depositWhere }),
    prisma.withdrawal.count({ where: withdrawalWhere }),
    prisma.transfer.count({ where: transferWhere })
  ])

  const requests: AdminRequest[] = [
    ...trades.map((t) => {
      const tradeMeta = t.meta as Record<string, unknown> | null
      const settlementMode = (tradeMeta?.settlementMode as 'CASH' | 'CREDIT') || undefined
      const tradeObj = { createdAt: t.createdAt.toISOString() }
      return {
        id: t.id,
        type: 'TRADE' as const,
        createdAt: t.createdAt.toISOString(),
        status: t.status,
        unifiedStatus: normalizeStatus('TRADE', t.status as any),
        quantity: Number(t.quantity),
        price: Number(t.price),
        amount: Number(t.price) * Number(t.quantity),
        currency: 'IRR' as const,
        side: t.side,
        note: t.note || undefined,
        meta: tradeMeta,
        settlementMode,
        isExpired: cfg.showExpiredInAdmin
          ? isTradeExpired(tradeObj, cfg.tradeExpiryMinutes)
          : undefined,
        expiresAt: cfg.showExpiredInAdmin
          ? getTradeExpiresAt(tradeObj, cfg.tradeExpiryMinutes)
          : undefined,
        user: {
          id: t.user.id,
          firstName: t.user.firstName,
          lastName: t.user.lastName,
          phone: t.user.phone
        },
        product: {
          id: t.product.id,
          name: t.product.name,
          symbol: t.product.symbol
        }
      }
    }),
    ...deposits.map((d) => ({
      id: d.id,
      type: 'DEPOSIT' as const,
      createdAt: d.createdAt.toISOString(),
      status: d.status,
      unifiedStatus: normalizeStatus('DEPOSIT', d.status as any),
      amount: Number(d.amount),
      currency: 'IRR' as const,
      bankAccount: (d.method as any) || undefined,
      reference: (d.reference as any) || undefined,
      note: d.description || undefined, // ✅ FIXED: استفاده از description
      receiptUrl: (d.receiptUrl as any) || undefined,
      meta: d.meta as any,
      user: {
        id: d.user.id,
        firstName: d.user.firstName,
        lastName: d.user.lastName,
        phone: d.user.phone
      }
    })),
    ...withdrawals.map((w) => ({
      id: w.id,
      type: 'WITHDRAWAL' as const,
      createdAt: w.createdAt.toISOString(),
      status: w.status,
      unifiedStatus: normalizeStatus('WITHDRAWAL', w.status as any),
      amount: Number(w.amount),
      currency: 'IRR' as const,
      bankAccount: (w.method as any) || undefined,
      note: w.description || undefined, // ✅ FIXED: استفاده از description
      meta: w.meta as any,
      user: {
        id: w.user.id,
        firstName: w.user.firstName,
        lastName: w.user.lastName,
        phone: w.user.phone
      }
    })),
    ...transfers.map((t) => ({
      id: t.id,
      type: 'TRANSFER' as const,
      createdAt: t.createdAt.toISOString(),
      status: t.status,
      unifiedStatus: normalizeStatus('TRANSFER', t.status as any),
      amount: Number(t.amount),
      currency: 'IRR' as const,
      note: undefined, // ✅ FIXED: Transfer فیلد note ندارد
      meta: t.meta as any,
      fromUser: {
        id: t.fromUser.id,
        firstName: t.fromUser.firstName,
        lastName: t.fromUser.lastName,
        phone: t.fromUser.phone
      },
      toUser: {
        id: t.toUser.id,
        firstName: t.toUser.firstName,
        lastName: t.toUser.lastName,
        phone: t.toUser.phone
      }
    }))
  ]

  requests.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  const counts = {
    trades: tradeCount,
    deposits: depositCount,
    withdrawals: withdrawalCount,
    transfers: transferCount,
    total: tradeCount + depositCount + withdrawalCount + transferCount
  }

  return {
    ok: true as const,
    requests,
    counts,
    timestamp: Date.now()
  }
}

export async function fetchPendingAdminRequests(): Promise<AdminPendingRequestsResult> {
  // ✅ FIXED: استفاده از memory cache به جای unstable_cache
  const now = Date.now()
  if (
    cachedPendingRequests &&
    now - cachedPendingRequestsTime < PENDING_REQUESTS_CACHE_TTL
  ) {
    return cachedPendingRequests
  }

  const result = await fetchPendingAdminRequestsInternal()
  cachedPendingRequests = result
  cachedPendingRequestsTime = now
  return result
}
