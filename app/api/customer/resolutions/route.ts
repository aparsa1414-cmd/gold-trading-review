import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import {
  InMemoryCache,
  STANDARD_CACHE_HEADERS,
  CACHE_HIT_HEADERS
} from '@/lib/api-cache'
import { logCacheHit, logCacheMiss } from '@/lib/log-helpers'

export const runtime = 'nodejs'

/**
 * Caching Strategy:
 * - In-memory cache: 5 seconds TTL (per-user)
 * - HTTP cache: 5 seconds max-age, 25 seconds stale-while-revalidate
 *
 * Why safe:
 * - Read-only snapshot of unseen notifications at query time
 * - Notifications are admin-generated (not user-initiated)
 * - 5-second cache reduces DB load without affecting UX
 * - Cache automatically invalidates via TTL
 */
const resolutionsCache = new InMemoryCache<any>(5000)

export async function GET() {
  const startTime = Date.now()

  try {
    const session = await auth().catch(() => null)
    const userId = (session as any)?.user?.id || (session as any)?.userId
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }

    // Check cache first
    const cacheKey = `resolutions:${userId}`
    const cached = resolutionsCache.get(cacheKey)
    if (cached) {
      const duration = Date.now() - startTime
      // ✅ HARDENED: Reduced log noise - only in development
      logCacheHit('/api/customer/resolutions', userId, duration)
      return NextResponse.json(cached, {
        headers: CACHE_HIT_HEADERS
      })
    }

    // ✅ PERFORMANCE: Index-friendly query - userId + seenAt + createdAt
    // Recommended index: CREATE INDEX ON resolution_notifications(userId, seenAt, createdAt DESC)
    const items = await prisma.resolutionNotification.findMany({
      where: { userId, seenAt: null },
      orderBy: { createdAt: 'desc' },
      take: 20 // ✅ HARDENED: Pagination enforced (max 20 items)
    })

    const result = { ok: true, items }

    // Cache the result
    resolutionsCache.set(cacheKey, result)

    const duration = Date.now() - startTime
    // ✅ HARDENED: Reduced log noise - only in development
    logCacheMiss('/api/customer/resolutions', userId, duration)

    return NextResponse.json(result, {
      headers: STANDARD_CACHE_HEADERS
    })
  } catch (e) {
    console.error('GET /api/customer/resolutions failed:', e)
    return NextResponse.json(
      { ok: false, error: 'server_error', items: [] },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' }
      }
    )
  }
}
