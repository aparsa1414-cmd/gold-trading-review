/**
 * Enhanced Brute-Force Protection
 * Applies per-IP + per-identifier rate limits for sensitive operations
 */

import {
  enhancedRateLimiter,
  EnhancedRateLimitConfig
} from './rate-limit-enhanced'
import { getClientIP } from './ip-reputation'
import { RateLimitError } from '@/lib/error-handler'
import { logger } from '@/lib/logger'

export type BruteForceOperation =
  | 'login'
  | 'password_reset'
  | 'email_verification'
  | 'otp_verification'

export interface BruteForceConfig {
  operation: BruteForceOperation
  identifier?: string // User ID, phone, email
  ipAddress?: string
  req?: Request // If provided, IP will be extracted automatically
}

/**
 * Rate limit configurations for different operations
 */
export const BRUTE_FORCE_LIMITS: Record<
  BruteForceOperation,
  { maxRequests: number; windowMs: number }
> = {
  login: {
    maxRequests: 5, // 5 attempts
    windowMs: 15 * 60 * 1000 // 15 minutes
  },
  password_reset: {
    maxRequests: 3, // 3 attempts
    windowMs: 60 * 60 * 1000 // 1 hour
  },
  email_verification: {
    maxRequests: 5, // 5 attempts
    windowMs: 15 * 60 * 1000 // 15 minutes
  },
  otp_verification: {
    maxRequests: 5, // 5 attempts
    windowMs: 15 * 60 * 1000 // 15 minutes
  }
}

/**
 * Check if operation is allowed (not rate limited)
 * Throws RateLimitError if rate limited
 */
export async function checkBruteForceProtection(
  config: BruteForceConfig
): Promise<void> {
  const { operation, identifier, ipAddress, req } = config

  // Get IP from request if not provided
  const clientIP = ipAddress || (req ? getClientIP(req) : undefined)

  if (!clientIP && !identifier) {
    // No way to identify the request, allow it
    logger.warn('Brute force check: no IP or identifier provided', {
      operation
    })
    return
  }

  // Get limits for this operation
  const limits = BRUTE_FORCE_LIMITS[operation]
  if (!limits) {
    logger.warn('Unknown brute force operation', { operation })
    return
  }

  // Create rate limit config
  const rateLimitConfig: EnhancedRateLimitConfig = {
    maxRequests: limits.maxRequests,
    windowMs: limits.windowMs,
    identifier: identifier ? `${operation}:${identifier}` : undefined,
    ipAddress: clientIP ? `${operation}:${clientIP}` : undefined
  }

  try {
    // Check rate limit (throws RateLimitError if exceeded)
    await enhancedRateLimiter.check(rateLimitConfig)

    // Log successful check in development
    if (process.env.NODE_ENV === 'development') {
      logger.debug('Brute force check passed', {
        operation,
        identifier: identifier ? '***' : undefined,
        ipAddress: clientIP ? '***' : undefined
      })
    }
  } catch (error) {
    // Log brute force attempt
    logger.warn('Brute force protection triggered', {
      operation,
      identifier: identifier ? '***' : undefined,
      ipAddress: clientIP ? '***' : undefined,
      maxRequests: limits.maxRequests,
      windowMs: limits.windowMs
    })

    // Re-throw RateLimitError
    throw error
  }
}

/**
 * Reset brute force protection for an identifier
 * Useful after successful operation (e.g., successful login)
 */
export async function resetBruteForceProtection(
  operation: BruteForceOperation,
  identifier?: string,
  ipAddress?: string
): Promise<void> {
  if (identifier) {
    await enhancedRateLimiter.reset(`ratelimit:id:${operation}:${identifier}`)
  }
  if (ipAddress) {
    await enhancedRateLimiter.reset(`ratelimit:ip:${operation}:${ipAddress}`)
  }
}

/**
 * Get remaining attempts for an operation
 */
export async function getRemainingAttempts(
  operation: BruteForceOperation,
  identifier?: string,
  ipAddress?: string
): Promise<number> {
  const limits = BRUTE_FORCE_LIMITS[operation]
  if (!limits) return 0

  // Get remaining for both identifier and IP, return the minimum
  const results: number[] = []

  if (identifier) {
    const remaining = await enhancedRateLimiter.getRemaining(
      `ratelimit:id:${operation}:${identifier}`,
      limits.maxRequests
    )
    results.push(remaining)
  }

  if (ipAddress) {
    const remaining = await enhancedRateLimiter.getRemaining(
      `ratelimit:ip:${operation}:${ipAddress}`,
      limits.maxRequests
    )
    results.push(remaining)
  }

  return results.length > 0 ? Math.min(...results) : limits.maxRequests
}
