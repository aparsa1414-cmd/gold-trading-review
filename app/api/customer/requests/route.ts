import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { normalizeStatus } from '@/lib/status-map'
import { InMemoryCache, CACHE_HIT_HEADERS, STANDARD_CACHE_HEADERS } from '@/lib/api-cache'

export const runtime = 'nodejs'

const customerPendingRequestsCache = new InMemoryCache<any>(5000)

export function invalidateCustomerPendingRequestsCache(userId: string) {
  customerPendingRequestsCache.invalidate(`customerPendingRequests:${userId}`)
}

export async function GET(req: Request) {
  try {
    // Get current user session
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

    const cacheKey = `customerPendingRequests:${userId}`
    const cached = customerPendingRequestsCache.get(cacheKey)
    if (cached) {
      return NextResponse.json(cached, { headers: CACHE_HIT_HEADERS })
    }

    // ✅ PERFORMANCE: Run all queries in parallel using Promise.all
    const [trades, deposits, withdrawals, transfersFrom, transfersTo] = await Promise.all([
      // Get user's pending trades
      prisma.trade.findMany({
        where: {
          userId,
          status: 'PENDING'
        },
        include: {
          product: {
            select: { id: true, name: true, symbol: true, unit: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 50
      }),
      // Get user's pending deposits
      prisma.deposit.findMany({
        where: { userId, status: 'PENDING' },
        select: {
          id: true,
          status: true,
          amount: true,
          method: true,
          reference: true,
          description: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      }),
      // Get user's pending withdrawals
      prisma.withdrawal.findMany({
        where: { userId, status: 'PENDING' },
        select: {
          id: true,
          status: true,
          amount: true,
          method: true,
          description: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      }),
      // ✅ PERFORMANCE: Split OR query into two separate queries for better index usage
      prisma.transfer.findMany({
        where: { fromUserId: userId, status: 'PENDING' },
        select: {
          id: true,
          status: true,
          amount: true,
          meta: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      }),
      prisma.transfer.findMany({
        where: { toUserId: userId, status: 'PENDING' },
        select: {
          id: true,
          status: true,
          amount: true,
          meta: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: 20
      })
    ])

    // ✅ PERFORMANCE: Merge and deduplicate transfers
    const transfersMap = new Map<string, typeof transfersFrom[0]>()
    for (const t of transfersFrom) transfersMap.set(t.id, t)
    for (const t of transfersTo) transfersMap.set(t.id, t)
    const transfers = Array.from(transfersMap.values())

    // Format requests
    const requests = [
      // Format trades
      ...trades.map((trade) => ({
        id: trade.id,
        type: 'TRADE' as const,
        status: trade.status,
        unifiedStatus: normalizeStatus('TRADE', trade.status as any),
        createdAt: trade.createdAt.toISOString(),
        productName: trade.product.name,
        productSymbol: trade.product.symbol,
        side: trade.side,
        quantity: Number(trade.quantity),
        price: Number(trade.price),
        note: trade.note || undefined
      })),

      // Format deposits
      ...deposits.map((deposit) => ({
        id: deposit.id,
        type: 'DEPOSIT' as const,
        status: deposit.status,
        unifiedStatus: normalizeStatus('DEPOSIT', deposit.status as any),
        createdAt: deposit.createdAt.toISOString(),
        amount: Number(deposit.amount),
        bank: (deposit.method as any) || undefined,
        trackingNumber: (deposit.reference as any) || undefined,
        note: deposit.description || undefined // ✅ FIXED: استفاده از description به جای note
      })),

      // Format withdrawals
      ...withdrawals.map((withdrawal) => ({
        id: withdrawal.id,
        type: 'WITHDRAWAL' as const,
        status: withdrawal.status,
        unifiedStatus: normalizeStatus('WITHDRAWAL', withdrawal.status as any),
        createdAt: withdrawal.createdAt.toISOString(),
        amount: Number(withdrawal.amount),
        bank: withdrawal.method || undefined, // ✅ FIXED: استفاده از method به جای bank
        note: withdrawal.description || undefined // ✅ FIXED: استفاده از description به جای note
      })),

      // Format transfers
      ...transfers.map((transfer) => {
        const meta = transfer.meta as Record<string, any> | null
        return {
          id: transfer.id,
          type: 'TRANSFER' as const,
          status: transfer.status,
          unifiedStatus: normalizeStatus('TRANSFER', transfer.status as any),
          createdAt: transfer.createdAt.toISOString(),
          amount: Number(transfer.amount),
          recipientPhone: meta?.toPhone || undefined,
          note: meta?.note || undefined // ✅ FIXED: استفاده از meta.note به جای transfer.note
        }
      })
    ]

    // Sort by creation date (newest first)
    requests.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )

    const payload = {
      ok: true,
      requests
    }
    customerPendingRequestsCache.set(cacheKey, payload)

    return NextResponse.json(payload, {
      headers: STANDARD_CACHE_HEADERS
    })
  } catch (error) {
    console.error('Customer requests API error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        requests: []
      },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
