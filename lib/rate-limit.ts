import { NextResponse } from 'next/server'
import { RateLimitError } from './error-handler'
import { logger } from './logger'

/**
 * Simple in-memory rate limiter
 * برای production بهتر است از Redis استفاده شود
 */
interface RateLimitStore {
  [key: string]: {
    count: number
    resetTime: number
  }
}

class RateLimiter {
  private store: RateLimitStore = {}
  private cleanupInterval: NodeJS.Timeout

  constructor() {
    // Cleanup expired entries every 5 minutes
    this.cleanupInterval = setInterval(
      () => {
        const now = Date.now()
        Object.keys(this.store).forEach((key) => {
          if (this.store[key].resetTime < now) {
            delete this.store[key]
          }
        })
      },
      5 * 60 * 1000
    )
  }

  /**
   * Check if request should be rate limited
   * @param identifier - Unique identifier for the rate limit (e.g., IP address, user ID)
   * @param maxRequests - Maximum number of requests allowed
   * @param windowMs - Time window in milliseconds
   * @returns true if rate limited, false otherwise
   */
  check(identifier: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now()
    const entry = this.store[identifier]

    if (!entry || entry.resetTime < now) {
      // Create new entry or reset expired one
      this.store[identifier] = {
        count: 1,
        resetTime: now + windowMs
      }
      return false
    }

    if (entry.count >= maxRequests) {
      logger.warn('Rate limit exceeded', { identifier, maxRequests, windowMs })
      return true
    }

    entry.count++
    return false
  }

  /**
   * Get remaining requests for an identifier
   */
  getRemaining(identifier: string, maxRequests: number): number {
    const entry = this.store[identifier]
    if (!entry || entry.resetTime < Date.now()) {
      return maxRequests
    }
    return Math.max(0, maxRequests - entry.count)
  }

  /**
   * Get reset time for an identifier
   */
  getResetTime(identifier: string): number | null {
    const entry = this.store[identifier]
    if (!entry || entry.resetTime < Date.now()) {
      return null
    }
    return entry.resetTime
  }

  /**
   * Cleanup method
   */
  cleanup(): void {
    clearInterval(this.cleanupInterval)
    this.store = {}
  }
}

// Singleton instance
const rateLimiter = new RateLimiter()

// Export the rate limiter instance
export { rateLimiter }

/**
 * Rate limit configuration
 */
export interface RateLimitConfig {
  maxRequests: number
  windowMs: number
  identifier?: string // Custom identifier, defaults to IP address
}

/**
 * Default rate limit configurations
 */
export const RATE_LIMITS = {
  // General API endpoints
  API: { maxRequests: 100, windowMs: 60 * 1000 }, // 100 requests per minute

  // Trade endpoints (more restrictive)
  TRADE: { maxRequests: 20, windowMs: 60 * 1000 }, // 20 requests per minute

  // Auth endpoints (very restrictive)
  AUTH: { maxRequests: 5, windowMs: 15 * 60 * 1000 }, // 5 requests per 15 minutes

  // Admin endpoints
  ADMIN: { maxRequests: 200, windowMs: 60 * 1000 } // 200 requests per minute
} as const

/**
 * Rate limit middleware
 * Use this in API routes to apply rate limiting
 */
export function withRateLimit(
  config: RateLimitConfig,
  handler: (req: Request) => Promise<NextResponse>
) {
  return async (req: Request): Promise<NextResponse> => {
    // Get identifier (IP address or custom)
    const identifier = config.identifier || getClientIP(req)

    // Check rate limit
    if (rateLimiter.check(identifier, config.maxRequests, config.windowMs)) {
      const resetTime = rateLimiter.getResetTime(identifier)
      throw new RateLimitError(
        `درخواست‌های بیش از حد. لطفاً بعد از ${resetTime ? Math.ceil((resetTime - Date.now()) / 1000) : 60} ثانیه دوباره تلاش کنید.`
      )
    }

    // Add rate limit headers to response
    const response = await handler(req)
    const remaining = rateLimiter.getRemaining(identifier, config.maxRequests)
    const resetTime = rateLimiter.getResetTime(identifier)

    response.headers.set('X-RateLimit-Limit', config.maxRequests.toString())
    response.headers.set('X-RateLimit-Remaining', remaining.toString())
    if (resetTime) {
      response.headers.set(
        'X-RateLimit-Reset',
        Math.ceil(resetTime / 1000).toString()
      )
    }

    return response
  }
}

/**
 * Get client IP address from request
 */
function getClientIP(req: Request): string {
  // Try to get IP from headers (when behind proxy)
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }

  const realIP = req.headers.get('x-real-ip')
  if (realIP) {
    return realIP
  }

  // Fallback to a default identifier
  return 'unknown'
}

/**
 * Helper function to combine rate limiting with error handling
 */
export async function withRateLimitAndErrorHandler(
  config: RateLimitConfig,
  handler: (req: Request) => Promise<NextResponse>
) {
  const { withErrorHandler } = await import('./error-handler')
  return withErrorHandler(withRateLimit(config, handler))
}

/**
 * Rate limit check by key
 * @param key - Unique identifier for the rate limit
 * @param maxRequests - Maximum number of requests allowed
 * @param windowSeconds - Time window in seconds
 * @returns Object with allowed boolean property
 */
export async function rateLimitKey(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean }> {
  const windowMs = windowSeconds * 1000
  const isRateLimited = rateLimiter.check(key, maxRequests, windowMs)
  return { allowed: !isRateLimited }
}
