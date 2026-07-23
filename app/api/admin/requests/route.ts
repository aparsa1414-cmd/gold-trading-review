import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/authz'
import { rateLimitKey } from '@/lib/rate-limit'
import { fetchPendingAdminRequests } from '@/lib/admin-requests'
import { CACHE_TTL, CacheKeys } from '@/lib/utils/cache-config'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// ✅ FIXED: استفاده از cache config مرکزی
const cache = new Map<string, { data: any; expires: number }>()
const REQUEST_CACHE_TTL = CACHE_TTL.ADMIN_REQUESTS * 1000 // تبدیل به میلی‌ثانیه

function getCached(key: string) {
  const c = cache.get(key)
  if (c && c.expires > Date.now()) return c.data
  if (c) cache.delete(key)
  return null
}

function setCache(key: string, data: any) {
  cache.set(key, { data, expires: Date.now() + REQUEST_CACHE_TTL })
  // ✅ FIXED: محدود کردن اندازه cache برای جلوگیری از memory leak
  if (cache.size > 10) {
    const firstKey = cache.keys().next().value
    if (firstKey) cache.delete(firstKey)
  }
}

// ✅ FIXED: Export function to invalidate cache (called after approve/reject)
export function invalidateAdminRequestsCache() {
  const cacheKey = CacheKeys.adminRequests()
  cache.delete(cacheKey)
  if (process.env.NODE_ENV === 'development') {
    console.log('[AdminRequests] Route cache invalidated')
  }
}

export async function GET(req: Request) {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  try {
    // Cache first
    const cacheKey = CacheKeys.adminRequests()
    const cached = getCached(cacheKey)
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          'Cache-Control': `private, max-age=${CACHE_TTL.ADMIN_REQUESTS}`,
          'X-Cache': 'HIT'
        }
      })
    }

    // Basic rate limit: 60 req/min per endpoint
    const rl = await rateLimitKey('admin:requests:get', 60, 60)
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: 'rate_limited' },
        { status: 429 }
      )
    }
    const result = await fetchPendingAdminRequests()

    // set cache and return
    setCache(cacheKey, result)
    return NextResponse.json(result, {
      headers: {
        'Cache-Control': `private, max-age=${CACHE_TTL.ADMIN_REQUESTS}`,
        'X-Cache': 'MISS'
      }
    })
  } catch (error) {
    console.error('Error fetching admin requests:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
