/**
 * Enhanced Rate Limiting with Redis Backend
 * Supports per-IP + per-identifier rate limiting with reset windows
 */

import { getRedis } from '@/lib/redis'
import { RateLimitError } from '@/lib/error-handler'
import { logger } from '@/lib/logger'

export interface EnhancedRateLimitConfig {
  maxRequests: number
  windowMs: number
  identifier?: string // User ID, phone, email, etc.
  ipAddress?: string
  useRedis?: boolean // Default: true if Redis available
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetTime: number | null
  retryAfter?: number // Seconds until reset
}

/**
 * Enhanced rate limiter with Redis backend and dual-key support (IP + identifier)
 */
export class EnhancedRateLimiter {
  private redis: any
  private memoryStore: Map<string, { count: number; resetTime: number }> =
    new Map()
  private useRedis: boolean

  constructor() {
    this.redis = getRedis()
    // Check if Redis is available (not a no-op client)
    this.useRedis = this.redis && typeof this.redis.setex === 'function'
  }

  /**
   * Check rate limit with dual keys (IP + identifier)
   * Returns true if rate limited, false if allowed
   */
  async check(config: EnhancedRateLimitConfig): Promise<RateLimitResult> {
    const { maxRequests, windowMs, identifier, ipAddress } = config

    // Create keys for both IP and identifier
    const keys: string[] = []
    if (ipAddress) {
      keys.push(`ratelimit:ip:${ipAddress}`)
    }
    if (identifier) {
      keys.push(`ratelimit:id:${identifier}`)
    }

    if (keys.length === 0) {
      // No keys provided, allow request
      return {
        allowed: true,
        remaining: maxRequests,
        resetTime: null
      }
    }

    // Check all keys - if any is rate limited, block the request
    const results = await Promise.all(
      keys.map((key) => this.checkKey(key, maxRequests, windowMs))
    )

    // Find the most restrictive result
    const mostRestrictive = results.reduce((prev, curr) => {
      if (!curr.allowed) return curr
      if (!prev.allowed) return prev
      return curr.remaining < prev.remaining ? curr : prev
    })

    if (!mostRestrictive.allowed) {
      const retryAfter = mostRestrictive.resetTime
        ? Math.ceil((mostRestrictive.resetTime - Date.now()) / 1000)
        : Math.ceil(windowMs / 1000)

      logger.warn('Rate limit exceeded', {
        keys,
        maxRequests,
        windowMs,
        retryAfter
      })

      throw new RateLimitError(
        `درخواست‌های بیش از حد. لطفاً بعد از ${retryAfter} ثانیه دوباره تلاش کنید.`
      )
    }

    return mostRestrictive
  }

  /**
   * Check a single rate limit key
   */
  private async checkKey(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<RateLimitResult> {
    const now = Date.now()
    const resetTime = now + windowMs

    if (this.useRedis) {
      return this.checkRedisKey(key, maxRequests, windowMs, now, resetTime)
    } else {
      return this.checkMemoryKey(key, maxRequests, windowMs, now, resetTime)
    }
  }

  /**
   * Check rate limit using Redis
   */
  private async checkRedisKey(
    key: string,
    maxRequests: number,
    windowMs: number,
    now: number,
    resetTime: number
  ): Promise<RateLimitResult> {
    try {
      // Use Redis pipeline for atomic operations
      const pipeline = this.redis.pipeline()

      // Get current count
      pipeline.get(key)
      // Increment counter
      pipeline.incr(key)
      // Set expiry
      pipeline.expire(key, Math.ceil(windowMs / 1000))

      const results = await pipeline.exec()

      if (!results || results.length < 3) {
        // Fallback to memory if Redis fails
        return this.checkMemoryKey(key, maxRequests, windowMs, now, resetTime)
      }

      const currentCount = (results[1]?.[1] as number) || 1
      const remaining = Math.max(0, maxRequests - currentCount)
      const allowed = currentCount <= maxRequests

      return {
        allowed,
        remaining,
        resetTime: allowed ? resetTime : null,
        retryAfter: allowed ? undefined : Math.ceil(windowMs / 1000)
      }
    } catch (error) {
      logger.warn('Redis rate limit check failed, falling back to memory', {
        error
      })
      return this.checkMemoryKey(key, maxRequests, windowMs, now, resetTime)
    }
  }

  /**
   * Check rate limit using in-memory store
   */
  private checkMemoryKey(
    key: string,
    maxRequests: number,
    windowMs: number,
    now: number,
    resetTime: number
  ): RateLimitResult {
    const entry = this.memoryStore.get(key)

    if (!entry || entry.resetTime < now) {
      // Create new entry or reset expired one
      this.memoryStore.set(key, {
        count: 1,
        resetTime
      })
      return {
        allowed: true,
        remaining: maxRequests - 1,
        resetTime
      }
    }

    const currentCount = entry.count + 1
    const remaining = Math.max(0, maxRequests - currentCount)
    const allowed = currentCount <= maxRequests

    if (allowed) {
      entry.count = currentCount
    }

    return {
      allowed,
      remaining,
      resetTime: allowed ? entry.resetTime : null,
      retryAfter: allowed
        ? undefined
        : Math.ceil((entry.resetTime - now) / 1000)
    }
  }

  /**
   * Get remaining requests for a key
   */
  async getRemaining(key: string, maxRequests: number): Promise<number> {
    if (this.useRedis) {
      try {
        const count = await this.redis.get(key)
        return Math.max(0, maxRequests - parseInt(count || '0', 10))
      } catch {
        return maxRequests
      }
    } else {
      const entry = this.memoryStore.get(key)
      if (!entry || entry.resetTime < Date.now()) {
        return maxRequests
      }
      return Math.max(0, maxRequests - entry.count)
    }
  }

  /**
   * Reset rate limit for a key
   */
  async reset(key: string): Promise<void> {
    if (this.useRedis) {
      try {
        await this.redis.del(key)
      } catch (error) {
        logger.warn('Failed to reset Redis rate limit', { key, error })
      }
    } else {
      this.memoryStore.delete(key)
    }
  }

  /**
   * Cleanup expired entries (for memory store)
   */
  cleanup(): void {
    const now = Date.now()
    for (const [key, entry] of this.memoryStore.entries()) {
      if (entry.resetTime < now) {
        this.memoryStore.delete(key)
      }
    }
  }
}

// Singleton instance
export const enhancedRateLimiter = new EnhancedRateLimiter()

// Cleanup memory store every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(
    () => {
      enhancedRateLimiter.cleanup()
    },
    5 * 60 * 1000
  )
}

// getClientIP is exported from ip-reputation.ts
