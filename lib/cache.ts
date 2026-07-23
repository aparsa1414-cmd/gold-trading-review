import { unstable_cache } from 'next/cache'
import { logger } from './logger'

/**
 * Cache configuration
 */
export interface CacheConfig {
  tags?: string[]
  revalidate?: number | false // Time in seconds
}

/**
 * Cache helper for server-side caching
 * Uses Next.js unstable_cache for server-side caching
 */
export function createCache<T>(
  key: string,
  fn: () => Promise<T>,
  config: CacheConfig = {}
): () => Promise<T> {
  const { tags = [], revalidate = 60 } = config

  return unstable_cache(
    async () => {
      logger.debug(`Cache miss for key: ${key}`)
      return await fn()
    },
    [key],
    {
      tags,
      revalidate: revalidate === false ? false : revalidate
    }
  )
}

/**
 * Cache tags for different data types
 */
export const CACHE_TAGS = {
  PRODUCTS: 'products',
  PRICING: 'pricing',
  USER: 'user',
  TRADE: 'trade',
  TRANSACTION: 'transaction',
  DASHBOARD: 'dashboard',
  ADMIN_CUSTOMERS: 'admin-customers'
} as const

/**
 * Helper to invalidate cache by tag
 */
export async function invalidateCache(tag: string): Promise<void> {
  const { revalidateTag } = await import('next/cache')
  revalidateTag(tag)
  logger.debug(`Cache invalidated for tag: ${tag}`)
}

/**
 * Helper to invalidate multiple cache tags
 */
export async function invalidateCaches(tags: string[]): Promise<void> {
  const { revalidateTag } = await import('next/cache')
  await Promise.all(tags.map((tag) => revalidateTag(tag)))
  logger.debug(`Cache invalidated for tags: ${tags.join(', ')}`)
}

/**
 * Simple in-memory cache for client-side or non-Next.js contexts
 */
class SimpleCache<T> {
  private cache: Map<string, { data: T; expiresAt: number }> = new Map()

  set(key: string, data: T, ttlMs: number): void {
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttlMs
    })
  }

  get(key: string): T | null {
    const entry = this.cache.get(key)
    if (!entry) {
      return null
    }

    if (entry.expiresAt < Date.now()) {
      this.cache.delete(key)
      return null
    }

    return entry.data
  }

  delete(key: string): void {
    this.cache.delete(key)
  }

  clear(): void {
    this.cache.clear()
  }

  // Cleanup expired entries
  cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiresAt < now) {
        this.cache.delete(key)
      }
    }
  }
}

// Singleton instance for simple cache
export const simpleCache = new SimpleCache()

// Cleanup expired entries every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(
    () => {
      simpleCache.cleanup()
    },
    5 * 60 * 1000
  )
}
