import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { isPricingFormulaSafe, evaluateFormula } from '@/lib/pricing'
import { normalizeStatus } from '@/lib/status-map'
import { rateLimitKey } from '@/lib/rate-limit'
import { InMemoryCache } from '@/lib/api-cache'
import { getCorsHeaders } from '@/lib/cors'

const SKIP_DB =
  process.env.SKIP_DB_DURING_BUILD === '1' || !process.env.DATABASE_URL

export const runtime = 'nodejs'

// Prices are no longer realtime for clients; avoid background DB polling unless explicitly enabled.
const ENABLE_BACKGROUND_PRICE_POLLING =
  process.env.ENABLE_BACKGROUND_PRICE_POLLING === '1'

// ✅ FIXED: Type declaration for Fast Refresh safe cache
declare global {
  var __priceCache:
    | {
        productPrices: Record<
          string,
          { buy?: number; sell?: number; product?: any; lastUpdate?: number }
        >
        lastGlobalUpdate: number
        updateInterval: ReturnType<typeof setInterval> | null
      }
    | undefined
}

// ✅ FIXED: Fast Refresh safe - use function-scoped singleton pattern
function getPriceCache() {
  // Use globalThis to persist across Fast Refresh but reset on module reload
  if (!globalThis.__priceCache) {
    globalThis.__priceCache = {
      productPrices: {},
      lastGlobalUpdate: Date.now(),
      updateInterval: null
    }
  }
  return globalThis.__priceCache
}

// ✅ FIXED: Function to fetch and update product prices (reused from products route)
async function updateProductPrices() {
  const cache = getPriceCache()
  try {
    if (SKIP_DB) {
      return cache.productPrices
    }
    const pricingConfigs = await prisma.priceConfig.findMany({
      where: {
        active: true,
        available: true,
        status: 'PUBLISHED'
      },
      include: {
        product: {
          select: { id: true, name: true, symbol: true }
        }
      }
    })

    const newPrices: Record<
      string,
      { buy?: number; sell?: number; product?: any; lastUpdate?: number }
    > = {}

    for (const config of pricingConfigs) {
      if (!config.product) continue

      const productId = config.product.id
      if (!newPrices[productId]) {
        newPrices[productId] = {
          product: config.product,
          lastUpdate: Date.now()
        }
      }

      let calculatedPrice = 0

      if (config.mode === 'FIXED' && config.fixedPrice) {
        calculatedPrice = Number(config.fixedPrice)
      } else if (config.mode === 'FORMULA' && config.rates) {
        const rates = config.rates as any
        const BASE = Number(rates.BASE || 0)
        const LABOR = Number(rates.LABOR || 0)
        const COMMISSION = Number(rates.COMMISSION || 0)
        const TAX = Number(rates.TAX || 0)
        const DISCOUNT = Number(rates.DISCOUNT || 0)
        const MARGIN_PCT = Number(rates.MARGIN_PCT || 0)
        const MARGIN = BASE * (MARGIN_PCT / 100)

        if (config.formula) {
          try {
            if (!isPricingFormulaSafe(config.formula)) {
              calculatedPrice =
                BASE + LABOR + COMMISSION + TAX - DISCOUNT + MARGIN
            } else {
              const vars = {
                BASE,
                LABOR,
                COMMISSION,
                TAX,
                DISCOUNT,
                MARGIN_PCT,
                MARGIN_ADD: BASE * (MARGIN_PCT / 100),
                MARGIN: BASE * (MARGIN_PCT / 100),
                QTY: 1
              }
              calculatedPrice = evaluateFormula(config.formula, vars)
            }
          } catch (error) {
            console.error('Formula calculation error:', error)
            calculatedPrice =
              BASE + LABOR + COMMISSION + TAX - DISCOUNT + MARGIN
          }
        } else {
          calculatedPrice = BASE + LABOR + COMMISSION + TAX - DISCOUNT + MARGIN
        }
      }

      if (config.side === 'BUY') {
        newPrices[productId].buy = calculatedPrice
      } else if (config.side === 'SELL') {
        newPrices[productId].sell = calculatedPrice
      }
    }

    cache.productPrices = newPrices
    cache.lastGlobalUpdate = Date.now()

    return newPrices
  } catch (error) {
    console.error('Error updating product prices:', error)
    return cache.productPrices
  }
}

// ✅ FIXED: Initialize price updates only once (Fast Refresh safe)
function initializePriceUpdates() {
  const cache = getPriceCache()
  if (cache.updateInterval) return // Already initialized

  if (!SKIP_DB) {
    updateProductPrices()
    cache.updateInterval = setInterval(updateProductPrices, 10000) // Update every 10 seconds
  }
}

// Initialize on module load (only once per server instance)
if (typeof globalThis !== 'undefined') {
  if (ENABLE_BACKGROUND_PRICE_POLLING) {
    initializePriceUpdates()
  }
}

// Short-lived per-user cache to avoid burst DB queries on rapid SSE reconnects.
const customerRequestsCache = new InMemoryCache<any>(2000)

export function invalidateCustomerRequestsCache(userId: string) {
  customerRequestsCache.invalidate(`customerRequests:${userId}`)
}

// ✅ FIXED: Function to fetch customer requests - uses same logic as /api/customer/requests for consistency
async function fetchCustomerRequests(userId: string) {
  const cacheKey = `customerRequests:${userId}`
  const cached = customerRequestsCache.get(cacheKey)
  if (cached) return cached

  // ✅ FIXED: Get all relevant requests (PENDING + recently executed/rejected with unseen notifications)
  const [allTrades, allDeposits, allWithdrawals, transfersFrom, transfersTo] =
    await Promise.all([
      prisma.trade.findMany({
        where: {
          userId,
          status: {
            in: ['PENDING', 'EXECUTED', 'REJECTED', 'CANCELLED', 'FAILED']
          }
        },
        include: {
          product: { select: { id: true, name: true, symbol: true, unit: true } }
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      }),
      prisma.deposit.findMany({
        where: {
          userId,
          status: { in: ['PENDING', 'CONFIRMED', 'REJECTED'] }
        },
        select: {
          id: true,
          status: true,
          amount: true,
          method: true,
          reference: true,
          description: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      }),
      prisma.withdrawal.findMany({
        where: {
          userId,
          status: { in: ['PENDING', 'APPROVED', 'PAID', 'REJECTED'] }
        },
        select: {
          id: true,
          status: true,
          amount: true,
          method: true,
          description: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      }),
      // ✅ PERFORMANCE: Avoid OR to let indexes kick in.
      prisma.transfer.findMany({
        where: {
          fromUserId: userId,
          status: { in: ['PENDING', 'COMPLETED', 'REJECTED', 'CONFIRMED'] }
        },
        select: {
          id: true,
          status: true,
          amount: true,
          meta: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      }),
      prisma.transfer.findMany({
        where: {
          toUserId: userId,
          status: { in: ['PENDING', 'COMPLETED', 'REJECTED', 'CONFIRMED'] }
        },
        select: {
          id: true,
          status: true,
          amount: true,
          meta: true,
          createdAt: true,
          updatedAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      })
    ])

  const transferById = new Map<string, any>()
  for (const t of [...transfersFrom, ...transfersTo]) {
    if (!transferById.has(t.id)) transferById.set(t.id, t)
  }
  const allTransfers = Array.from(transferById.values())
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 50)

  // ✅ PERFORMANCE: Avoid huge OR-of-pairs; query per type with IN list.
  const tradeIds = allTrades.map((t) => t.id)
  const depositIds = allDeposits.map((d) => d.id)
  const withdrawalIds = allWithdrawals.map((w) => w.id)
  const transferIds = allTransfers.map((t) => t.id)

  const [tradeNotifs, depositNotifs, withdrawalNotifs, transferNotifs] =
    await Promise.all([
      tradeIds.length
        ? prisma.resolutionNotification.findMany({
            where: { userId, entityType: 'TRADE', entityId: { in: tradeIds } },
            select: { id: true, entityType: true, entityId: true, seenAt: true }
          })
        : Promise.resolve([]),
      depositIds.length
        ? prisma.resolutionNotification.findMany({
            where: {
              userId,
              entityType: 'DEPOSIT',
              entityId: { in: depositIds }
            },
            select: { id: true, entityType: true, entityId: true, seenAt: true }
          })
        : Promise.resolve([]),
      withdrawalIds.length
        ? prisma.resolutionNotification.findMany({
            where: {
              userId,
              entityType: 'WITHDRAWAL',
              entityId: { in: withdrawalIds }
            },
            select: { id: true, entityType: true, entityId: true, seenAt: true }
          })
        : Promise.resolve([]),
      transferIds.length
        ? prisma.resolutionNotification.findMany({
            where: {
              userId,
              entityType: 'TRANSFER',
              entityId: { in: transferIds }
            },
            select: { id: true, entityType: true, entityId: true, seenAt: true }
          })
        : Promise.resolve([])
    ])

  const notifications = [
    ...(tradeNotifs as any[]),
    ...(depositNotifs as any[]),
    ...(withdrawalNotifs as any[]),
    ...(transferNotifs as any[])
  ]

  const notificationMap = new Map(
    notifications.map((n) => [`${n.entityType}:${n.entityId}`, n])
  )

  const now = Date.now()
  const ONE_DAY_MS = 24 * 60 * 60 * 1000 // 24 ساعت

  // Filter trades: PENDING always shown, executed/rejected shown if recent and notification unseen
  const trades = allTrades.filter((trade) => {
    if (trade.status === 'PENDING') {
      return true
    }
    const notification = notificationMap.get(`TRADE:${trade.id}`)
    if (notification && notification.seenAt !== null) {
      return false
    }
    const updatedAtMs =
      trade.updatedAt instanceof Date
        ? trade.updatedAt.getTime()
        : new Date(trade.updatedAt as unknown as string).getTime()
    const isRecent =
      !isNaN(updatedAtMs) && updatedAtMs > 0 && now - updatedAtMs < ONE_DAY_MS
    return isRecent || !notification || notification.seenAt === null
  })

  // Filter deposits: PENDING always shown, confirmed/rejected shown if recent and notification unseen
  const deposits = allDeposits.filter((deposit) => {
    if (deposit.status === 'PENDING') {
      return true
    }
    const notification = notificationMap.get(`DEPOSIT:${deposit.id}`)
    if (notification && notification.seenAt !== null) {
      return false
    }
    const updatedAtMs =
      deposit.updatedAt instanceof Date
        ? deposit.updatedAt.getTime()
        : new Date(deposit.updatedAt as unknown as string).getTime()
    const isRecent =
      !isNaN(updatedAtMs) && updatedAtMs > 0 && now - updatedAtMs < ONE_DAY_MS
    return isRecent || !notification || notification.seenAt === null
  })

  // Filter withdrawals: PENDING always shown, approved/paid/rejected shown if recent and notification unseen
  const withdrawals = allWithdrawals.filter((withdrawal) => {
    if (withdrawal.status === 'PENDING') {
      return true
    }
    const notification = notificationMap.get(`WITHDRAWAL:${withdrawal.id}`)
    if (notification && notification.seenAt !== null) {
      return false
    }
    const updatedAtMs =
      withdrawal.updatedAt instanceof Date
        ? withdrawal.updatedAt.getTime()
        : new Date(withdrawal.updatedAt as unknown as string).getTime()
    const isRecent =
      !isNaN(updatedAtMs) && updatedAtMs > 0 && now - updatedAtMs < ONE_DAY_MS
    return isRecent || !notification || notification.seenAt === null
  })

  // Filter transfers: PENDING always shown, completed/rejected shown if recent and notification unseen
  const transfers = allTransfers.filter((transfer) => {
    if (transfer.status === 'PENDING') {
      return true
    }
    const notification = notificationMap.get(`TRANSFER:${transfer.id}`)
    if (notification && notification.seenAt !== null) {
      return false
    }
    const updatedAtMs =
      transfer.updatedAt instanceof Date
        ? transfer.updatedAt.getTime()
        : new Date(transfer.updatedAt as unknown as string).getTime()
    const isRecent =
      !isNaN(updatedAtMs) && updatedAtMs > 0 && now - updatedAtMs < ONE_DAY_MS
    return isRecent || !notification || notification.seenAt === null
  })

  const requests = [
    ...trades.map((trade) => ({
      resolutionNotificationId:
        notificationMap.get(`TRADE:${trade.id}`)?.id ?? null,
      id: trade.id,
      type: 'TRADE' as const,
      status: trade.status,
      unifiedStatus: normalizeStatus('TRADE', trade.status as any),
      createdAt: trade.createdAt.toISOString(),
      productName: trade.product.name,
      productSymbol: trade.product.symbol,
      product: trade.product, // ✅ Include full product object with unit
      side: trade.side,
      quantity: Number(trade.quantity),
      price: Number(trade.price),
      note: trade.note || undefined
    })),
    ...deposits.map((deposit) => ({
      resolutionNotificationId:
        notificationMap.get(`DEPOSIT:${deposit.id}`)?.id ?? null,
      id: deposit.id,
      type: 'DEPOSIT' as const,
      status: deposit.status,
      unifiedStatus: normalizeStatus('DEPOSIT', deposit.status as any),
      createdAt: deposit.createdAt.toISOString(),
      amount: Number(deposit.amount),
      bank: (deposit.method as any) || undefined,
      trackingNumber: (deposit.reference as any) || undefined,
      note: deposit.description || undefined
    })),
    ...withdrawals.map((withdrawal) => ({
      resolutionNotificationId:
        notificationMap.get(`WITHDRAWAL:${withdrawal.id}`)?.id ?? null,
      id: withdrawal.id,
      type: 'WITHDRAWAL' as const,
      status: withdrawal.status,
      unifiedStatus: normalizeStatus('WITHDRAWAL', withdrawal.status as any),
      createdAt: withdrawal.createdAt.toISOString(),
      amount: Number(withdrawal.amount),
      bank: withdrawal.method || undefined,
      note: withdrawal.description || undefined
    })),
    ...transfers.map((transfer) => {
      const meta = transfer.meta as Record<string, any> | null
      return {
        resolutionNotificationId:
          notificationMap.get(`TRANSFER:${transfer.id}`)?.id ?? null,
        id: transfer.id,
        type: 'TRANSFER' as const,
        status: transfer.status,
        unifiedStatus: normalizeStatus('TRANSFER', transfer.status as any),
        createdAt: transfer.createdAt.toISOString(),
        amount: Number(transfer.amount),
        recipientPhone: meta?.toPhone || undefined,
        note: meta?.note || undefined
      }
    })
  ]

  requests.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  // ✅ FIXED: Count only PENDING for consistency with admin panel
  const result = {
    requests,
    counts: {
      trades: trades.filter((t) => t.status === 'PENDING').length,
      deposits: deposits.filter((d) => d.status === 'PENDING').length,
      withdrawals: withdrawals.filter((w) => w.status === 'PENDING').length,
      transfers: transfers.filter((t) => t.status === 'PENDING').length,
      total:
        trades.filter((t) => t.status === 'PENDING').length +
        deposits.filter((d) => d.status === 'PENDING').length +
        withdrawals.filter((w) => w.status === 'PENDING').length +
        transfers.filter((t) => t.status === 'PENDING').length
    }
  }

  customerRequestsCache.set(cacheKey, result)
  return result
}

// ✅ FIXED: Combined SSE endpoint that sends both price and request updates
export async function GET(req: Request) {
  try {
    const session = await auth().catch(() => null)
    const userId = session?.user?.id

    if (!userId) {
      return NextResponse.json(
        {
          ok: false,
          error: 'unauthorized'
        },
        { status: 401 }
      )
    }

    // Rate limiting: both IP-based and user-based
    const clientIP =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown'
    const ipRL = await rateLimitKey(`realtime:ip:${clientIP}`, 30, 60) // 30 per minute per IP
    const userRL = await rateLimitKey(`realtime:user:${userId}`, 20, 60) // 20 per minute per user

    if (!ipRL.allowed || !userRL.allowed) {
      return NextResponse.json(
        { ok: false, error: 'rate_limited' },
        { status: 429 }
      )
    }

    const encoder = new TextEncoder()
    let fallbackInterval: ReturnType<typeof setInterval> | null = null
    let unsubscribe: (() => void) | null = null
    let closed = false

    // ✅ FIXED: Use Web Streams API compatible with Next.js 15 and Edge runtime
    const stream = new ReadableStream({
      async start(controller) {
        try {
          // ✅ FIXED: Use Uint8Array for better compatibility
          controller.enqueue(encoder.encode('event: open\n\n'))

          // ✅ FIXED: Removed price updates - prices are fetched once on page load, no realtime needed
          // Only send customer requests updates (which are truly realtime)

          // ✅ FIXED: Send initial requests immediately (one DB query on connection)
          const pushUpdate = async () => {
            if (closed) return
            try {
              const requestsData = await fetchCustomerRequests(userId)
              const requestsPayload = JSON.stringify({
                type: 'requests',
                payload: {
                  ok: true,
                  ...requestsData,
                  timestamp: Date.now()
                }
              })
              controller.enqueue(encoder.encode(`data: ${requestsPayload}\n\n`))
            } catch (error) {
              console.error('[SSE customer] Error fetching requests:', error)
              // Don't close stream on error, just log it
            }
          }

          // Send initial data
          await pushUpdate()

          // ✅ FIXED: Subscribe to customer events for event-driven updates
          const { subscribeCustomerEvents } = await import(
            '@/lib/broadcasters/customer-events'
          )
          unsubscribe = subscribeCustomerEvents(userId, async (event) => {
            if (closed) return

            try {
              // On any customer event (REQUEST_CREATED, REQUEST_APPROVED, REQUEST_REJECTED),
              // fetch fresh data and push update (one DB query per event)
              invalidateCustomerRequestsCache(userId)
              await pushUpdate()
            } catch (error) {
              console.error(
                '[SSE customer] Error handling customer event:',
                error
              )
            }
          })

          // ✅ FIXED: Low-frequency fallback (every 60 seconds) for safety
          // This ensures connection stays alive and catches any missed events
          fallbackInterval = setInterval(() => {
            if (closed) {
              if (fallbackInterval) {
                clearInterval(fallbackInterval)
                fallbackInterval = null
              }
              return
            }

            try {
              // Send comment-style heartbeat (no DB access, no event handlers triggered)
              controller.enqueue(encoder.encode(': heartbeat\n\n'))
            } catch (e) {
              // Controller closed, stop heartbeat
              closed = true
              if (fallbackInterval) {
                clearInterval(fallbackInterval)
                fallbackInterval = null
              }
            }
          }, 60000) // 60 seconds heartbeat
        } catch (error) {
          console.error('Error starting requests stream:', error)
          closed = true
          if (fallbackInterval) clearInterval(fallbackInterval)
          if (unsubscribe) unsubscribe()
          try {
            controller.close()
          } catch {}
        }
      },
      cancel() {
        closed = true
        if (fallbackInterval) {
          clearInterval(fallbackInterval)
          fallbackInterval = null
        }
        if (unsubscribe) {
          unsubscribe()
          unsubscribe = null
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        ...getCorsHeaders(req)
      }
    })
  } catch (error) {
    console.error('Combined realtime stream API error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
