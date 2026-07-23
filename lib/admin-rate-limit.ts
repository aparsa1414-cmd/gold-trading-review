import { enhancedRateLimiter } from './security/rate-limit-enhanced'
import { getClientIP } from './security/ip-reputation'

export type AdminRateLimitCategory = keyof typeof ADMIN_RATE_LIMITS

export const ADMIN_RATE_LIMITS = {
  FINANCIAL_CRITICAL: { maxRequests: 10, windowMs: 60_000 },
  ADMINISTRATIVE: { maxRequests: 30, windowMs: 60_000 },
  COMMUNICATION: { maxRequests: 5, windowMs: 60_000 },
  CONTENT: { maxRequests: 60, windowMs: 60_000 },
} as const

export async function checkAdminRateLimit(
  category: AdminRateLimitCategory,
  req: Request,
  adminId: string,
): Promise<void> {
  const config = ADMIN_RATE_LIMITS[category]
  const ip = getClientIP(req)
  await enhancedRateLimiter.check({
    maxRequests: config.maxRequests,
    windowMs: config.windowMs,
    identifier: `admin:${category}:${adminId}`,
    ipAddress: ip,
  })
}
