/**
 * Admin Route Hardening
 * Enforces 2FA, IP restrictions, and structured logging for admin actions
 */

import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import prisma from '@/lib/prisma'
import { require2FA, enforce2FAForAdmin } from '@/lib/2fa-middleware'
import { ipReputationManager } from './ip-reputation'
import { getClientIP } from './ip-reputation'
import { PermissionError, AuthenticationError } from '@/lib/error-handler'
import { logger } from '@/lib/logger'

export interface AdminHardeningConfig {
  require2FA: boolean // Default: true
  allowedIPRanges?: string[] // CIDR notation (e.g., ['192.168.1.0/24'])
  allowedRoles?: ('ADMIN' | 'SUPER_ADMIN' | 'FINANCE')[] // Default: ['ADMIN', 'SUPER_ADMIN']
  logActions: boolean // Default: true
}

export const DEFAULT_ADMIN_CONFIG: AdminHardeningConfig = {
  require2FA: process.env.ADMIN_REQUIRE_2FA !== 'false',
  allowedRoles: ['ADMIN', 'SUPER_ADMIN'],
  logActions: true
}

/**
 * Check if IP is in allowed ranges
 */
function isIPInRange(ip: string, ranges: string[]): boolean {
  if (!ranges || ranges.length === 0) {
    return true // No restrictions
  }

  // Simple CIDR check (for production, use a proper CIDR library)
  for (const range of ranges) {
    if (range.includes('/')) {
      // CIDR notation
      const [network, prefixLength] = range.split('/')
      const prefix = parseInt(prefixLength, 10)

      // Convert IPs to numbers for comparison
      const ipNum = ipToNumber(ip)
      const networkNum = ipToNumber(network)
      const mask = (0xffffffff << (32 - prefix)) >>> 0

      if ((ipNum & mask) === (networkNum & mask)) {
        return true
      }
    } else {
      // Exact match
      if (ip === range) {
        return true
      }
    }
  }

  return false
}

/**
 * Convert IP to number
 */
function ipToNumber(ip: string): number {
  const parts = ip.split('.').map(Number)
  return (parts[0] << 24) + (parts[1] << 16) + (parts[2] << 8) + parts[3]
}

/**
 * Require admin authentication and authorization
 */
export async function requireAdminAuth(
  req: NextRequest,
  config: AdminHardeningConfig = DEFAULT_ADMIN_CONFIG
): Promise<{ userId: string; role: string; admin: any }> {
  // Get session
  const session = await auth()
  const userId = (session as any)?.userId || (session as any)?.user?.id
  const role = (session as any)?.user?.role

  if (!userId) {
    throw new AuthenticationError('دسترسی غیرمجاز. لطفاً وارد شوید.')
  }

  // Verify admin status
  const admin = await prisma.admin.findUnique({
    where: { userId },
    select: {
      id: true,
      userId: true,
      role: true,
      isActive: true
    }
  })

  if (!admin || !admin.isActive) {
    throw new PermissionError('شما دسترسی لازم را ندارید.')
  }

  // Check role
  const allowedRoles =
    config.allowedRoles || DEFAULT_ADMIN_CONFIG.allowedRoles || []
  if (
    !allowedRoles.includes(role as any) &&
    !allowedRoles.includes(admin.role as any)
  ) {
    throw new PermissionError('شما دسترسی لازم را ندارید.')
  }

  // Check IP restrictions
  const clientIP = getClientIP(req as any)
  if (
    config.allowedIPRanges &&
    !isIPInRange(clientIP, config.allowedIPRanges)
  ) {
    logger.warn('Admin access denied: IP not in allowed range', {
      userId,
      ip: clientIP.substring(0, 8) + '***'
    })
    throw new PermissionError('دسترسی از این آدرس IP مجاز نیست.')
  }

  // Check IP reputation
  await ipReputationManager.requireIPAllowed(clientIP)

  // Enforce 2FA
  if (config.require2FA) {
    const has2FA = await require2FA(userId)
    if (!has2FA) {
      logger.warn('Admin access denied: 2FA not enabled', { userId })
      throw new PermissionError(
        'احراز هویت دو مرحله‌ای برای دسترسی ادمین الزامی است.'
      )
    }
  }

  return { userId, role: role || admin.role, admin }
}

/**
 * Log admin action with structured logging
 */
export function logAdminAction(
  userId: string,
  action: string,
  details?: Record<string, any>
): void {
  logger.info('Admin action', {
    type: 'admin_action',
    userId,
    action,
    timestamp: new Date().toISOString(),
    ...details
  })
}

/**
 * Enhanced admin route middleware
 * Combines authentication, authorization, 2FA, IP checks, and logging
 */
export function withAdminProtection(
  handler: (
    req: NextRequest,
    context: { userId: string; role: string; admin: any }
  ) => Promise<NextResponse>,
  config: AdminHardeningConfig = DEFAULT_ADMIN_CONFIG
) {
  return async (req: NextRequest, ...args: any[]): Promise<NextResponse> => {
    try {
      // Require admin auth (includes 2FA, IP checks, etc.)
      const { userId, role, admin } = await requireAdminAuth(req, config)

      // Log admin access
      if (config.logActions) {
        logAdminAction(userId, 'admin_access', {
          path: req.nextUrl.pathname,
          method: req.method
        })
      }

      // Call handler
      return await handler(req, { userId, role, admin })
    } catch (error) {
      // Log failed admin access attempt
      if (config.logActions) {
        const clientIP = getClientIP(req as any)
        logger.warn('Admin access denied', {
          type: 'admin_access_denied',
          path: req.nextUrl.pathname,
          method: req.method,
          ip: clientIP.substring(0, 8) + '***',
          error: error instanceof Error ? error.message : String(error)
        })
      }

      // Re-throw error (will be handled by error handler)
      throw error
    }
  }
}

/**
 * Helper to get client IP from request
 */
export function getClientIPFromRequest(req: NextRequest): string {
  return getClientIP(req)
}
