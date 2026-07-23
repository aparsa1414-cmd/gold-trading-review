import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { getDashboardInventoryData } from '@/lib/dashboard-data'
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
 * - Read-only snapshot of inventory data at query time
 * - Inventory changes only via admin-approved trades
 * - 5-second cache reduces DB load significantly without affecting UX
 * - Cache automatically invalidates via TTL
 */
const inventoryCache = new InMemoryCache<any>(5000)

export async function GET() {
  const startTime = Date.now()

  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }

    const userId = session.user.id

    // Check cache first
    const cacheKey = `inventory:${userId}`
    const cached = inventoryCache.get(cacheKey)
    if (cached) {
      const duration = Date.now() - startTime
      // ✅ HARDENED: Reduced log noise - only in development
      logCacheHit('/api/dashboard/inventory', userId, duration)
      return NextResponse.json(cached, {
        headers: CACHE_HIT_HEADERS
      })
    }

    // Fetch from database
    const inventory = await getDashboardInventoryData(userId)

    // Cache the result
    inventoryCache.set(cacheKey, inventory)

    const duration = Date.now() - startTime
    // ✅ HARDENED: Reduced log noise - only in development
    logCacheMiss('/api/dashboard/inventory', userId, duration)

    return NextResponse.json(inventory, {
      headers: STANDARD_CACHE_HEADERS
    })
  } catch (error) {
    console.error('Dashboard inventory API error:', error)
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' }
      }
    )
  }
}
