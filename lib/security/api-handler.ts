/**
 * Enhanced API Handler Wrapper
 * Combines error handling, rate limiting, and security checks
 */

import { NextRequest, NextResponse } from 'next/server'
import { withErrorHandler, handleError } from '@/lib/error-handler'
import {
  enhancedRateLimiter,
  EnhancedRateLimitConfig
} from './rate-limit-enhanced'
import { ipReputationManager, getClientIP } from './ip-reputation'
import {
  checkBruteForceProtection,
  BruteForceConfig
} from './brute-force-protection'
import { logger } from '@/lib/logger'

export interface ApiHandlerConfig {
  rateLimit?: EnhancedRateLimitConfig
  bruteForce?: BruteForceConfig
  checkIPReputation?: boolean
  requireAuth?: boolean
  identifier?: string // For rate limiting (user ID, phone, etc.)
}

/**
 * Enhanced API handler wrapper
 * Combines error handling, rate limiting, IP reputation, and brute-force protection
 */
export function withApiHandler<T extends any[]>(
  handler: (req: NextRequest, ...args: T) => Promise<NextResponse>,
  config: ApiHandlerConfig = {}
) {
  return withErrorHandler(
    async (req: NextRequest, ...args: T): Promise<NextResponse> => {
      try {
        const clientIP = getClientIP(req as any)

        // Check IP reputation
        if (config.checkIPReputation !== false) {
          await ipReputationManager.requireIPAllowed(clientIP)
        }

        // Check brute-force protection
        if (config.bruteForce) {
          await checkBruteForceProtection({
            ...config.bruteForce,
            req: req as any,
            ipAddress: clientIP
          })
        }

        // Apply rate limiting
        if (config.rateLimit) {
          const rateLimitConfig: EnhancedRateLimitConfig = {
            ...config.rateLimit,
            ipAddress: clientIP,
            identifier: config.identifier || config.rateLimit.identifier
          }

          await enhancedRateLimiter.check(rateLimitConfig)
        }

        // Call handler
        const response = await handler(req, ...args)

        // Add security headers
        response.headers.set('X-Content-Type-Options', 'nosniff')
        response.headers.set('X-Frame-Options', 'DENY')
        response.headers.set('X-XSS-Protection', '1; mode=block')

        // Add rate limit headers if rate limiting was applied
        if (config.rateLimit) {
          const remaining = await enhancedRateLimiter.getRemaining(
            `ratelimit:ip:${clientIP}`,
            config.rateLimit.maxRequests
          )
          response.headers.set('X-RateLimit-Remaining', remaining.toString())
          response.headers.set(
            'X-RateLimit-Limit',
            config.rateLimit.maxRequests.toString()
          )
        }

        return response
      } catch (error) {
        // Log error with context
        logger.error('API handler error', {
          path: req.nextUrl.pathname,
          method: req.method,
          error: error instanceof Error ? error.message : String(error)
        })

        // Re-throw to be handled by withErrorHandler
        throw error
      }
    }
  )
}

/**
 * Simplified API handler for common use cases
 */
export function createApiHandler(
  handler: (req: NextRequest) => Promise<NextResponse>,
  options: {
    rateLimit?: { maxRequests: number; windowMs: number }
    bruteForce?: BruteForceConfig
    requireAuth?: boolean
  } = {}
) {
  return withApiHandler(handler, {
    rateLimit: options.rateLimit
      ? {
          maxRequests: options.rateLimit.maxRequests,
          windowMs: options.rateLimit.windowMs
        }
      : undefined,
    bruteForce: options.bruteForce,
    checkIPReputation: true,
    requireAuth: options.requireAuth
  })
}
