/**
 * ✅ HARDENED: Logging helpers for production noise reduction
 *
 * Rule: In production, only log warnings and errors for security/data integrity.
 * Debug logs (SSE, cache, auth) are only shown in development.
 */

export const isDev = process.env.NODE_ENV === 'development'
export const isProd = process.env.NODE_ENV === 'production'

/**
 * Log cache hit/miss (only in development)
 */
export function logCacheHit(
  endpoint: string,
  userId?: string,
  duration?: number
): void {
  // Disabled to reduce console noise
}

/**
 * Log cache miss (only in development)
 */
export function logCacheMiss(
  endpoint: string,
  userId?: string,
  duration?: number
): void {
  // Disabled to reduce console noise
}

/**
 * Log SSE events (only in development)
 */
export function logSSE(message: string, userId?: string): void {
  // Disabled to reduce console noise
}

/**
 * Log auth warnings (only in development, unless security-relevant)
 */
export function logAuthWarning(
  message: string,
  isSecurityRelevant = false
): void {
  if (isDev || isSecurityRelevant) {
    console.warn(`[auth] ${message}`)
  }
}
