import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import {
  InMemoryCache,
  STANDARD_CACHE_HEADERS,
  CACHE_HIT_HEADERS
} from '@/lib/api-cache'
import { logCacheHit, logCacheMiss } from '@/lib/log-helpers'

/**
 * Caching Strategy:
 * - In-memory cache: 30 seconds TTL (global, not per-user)
 * - HTTP cache: 30 seconds max-age, 60 seconds stale-while-revalidate
 *
 * Why safe:
 * - Read-only product descriptions (rarely change)
 * - Public data (no user-specific content)
 * - 30-second cache reduces DB load significantly
 * - Cache automatically invalidates via TTL
 */
const descriptionsCache = new InMemoryCache<any>(30000)

// GET /api/descriptions - Get active descriptions for customers
export async function GET() {
  const startTime = Date.now()

  try {
    // Check cache first (global cache key since descriptions are public)
    const cacheKey = 'descriptions:all'
    const cached = descriptionsCache.get(cacheKey)
    if (cached) {
      const duration = Date.now() - startTime
      // ✅ HARDENED: Reduced log noise - only in development
      logCacheHit('/api/descriptions', undefined, duration)
      return NextResponse.json(cached, {
        headers: {
          'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
          'X-Cache': 'HIT'
        }
      })
    }

    const descriptions = await prisma.productDescription.findMany({
      where: {
        isActive: true
      },
      select: {
        id: true,
        title: true,
        content: true,
        isActive: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    const result = { ok: true, items: descriptions }

    // Cache the result
    descriptionsCache.set(cacheKey, result)

    const duration = Date.now() - startTime
    // ✅ HARDENED: Reduced log noise - only in development
    logCacheMiss('/api/descriptions', undefined, duration)

    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
        'X-Cache': 'MISS'
      }
    })
  } catch (error) {
    console.error('Error fetching descriptions:', error)
    return NextResponse.json(
      { ok: false, error: 'Failed to fetch descriptions', items: [] },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' }
      }
    )
  }
}
