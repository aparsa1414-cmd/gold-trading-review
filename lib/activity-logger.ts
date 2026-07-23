import prisma from '@/lib/prisma'
import { NextRequest } from 'next/server'

/**
 * ✅ HARDENED: Activity log data with required actor
 *
 * Rule: Every activity log MUST have an actor (actorUserId OR actorAdminId).
 */
export interface ActivityLogData {
  action: string
  entity: string
  // ✅ REQUIRED: At least one actor must be provided
  actorAdminId?: string
  actorUserId?: string
  // ✅ OPTIONAL: entityId is nullable when entity doesn't exist yet
  entityId?: string | null
  details?: any
  meta?: any
  ipAddress?: string
  userAgent?: string
}

/**
 * ✅ HARDENED: Validate that actor is present
 */
function validateActivityActor(data: ActivityLogData): void {
  if (!data.actorUserId && !data.actorAdminId) {
    throw new Error(
      `Activity log requires actor: action="${data.action}", entity="${data.entity}". ` +
        `Provide either actorUserId or actorAdminId.`
    )
  }
}

export async function logActivity(data: ActivityLogData, req?: NextRequest) {
  // ✅ HARDENED: Validate actor before logging
  validateActivityActor(data)

  try {
    // Get IP and User Agent from request
    const ipAddress =
      req?.headers.get('x-forwarded-for') ||
      req?.headers.get('x-real-ip') ||
      req?.headers.get('x-client-ip') ||
      'unknown'

    const userAgent = req?.headers.get('user-agent') || 'unknown'

    // Create activity log
    await prisma.activity.create({
      data: {
        userId: data.actorUserId,
        action: data.action,
        details: {
          ...data.details,
          actorAdminId: data.actorAdminId,
          entity: data.entity,
          entityId: data.entityId,
          ipAddress,
          userAgent,
          timestamp: new Date().toISOString()
        },
        meta: data.meta,
        entity: data.entity,
        entityId: data.entityId
      }
    })

    // Activity logged - silent in dev (disabled to reduce console noise)
  } catch (error) {
    // Don't throw error for logging failures
    console.error('Failed to log activity:', error)
  }
}

// Helper function to mask sensitive data
export function maskSecrets(data: any): any {
  if (!data || typeof data !== 'object') return data

  const sensitiveKeys = ['password', 'token', 'secret', 'key', 'hash']
  const masked = { ...data }

  for (const key in masked) {
    if (
      sensitiveKeys.some((sensitive) => key.toLowerCase().includes(sensitive))
    ) {
      masked[key] = '***MASKED***'
    } else if (typeof masked[key] === 'object') {
      masked[key] = maskSecrets(masked[key])
    }
  }

  return masked
}

// Security events to track
export const SecurityEvents = {
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILED: 'LOGIN_FAILED',
  LOGOUT: 'LOGOUT',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  SUSPICIOUS_ACTIVITY: 'SUSPICIOUS_ACTIVITY',
  DATA_EXPORT: 'DATA_EXPORT',
  SETTINGS_CHANGE: 'SETTINGS_CHANGE',
  USER_ACTION: 'USER_ACTION',
  SYSTEM_ERROR: 'SYSTEM_ERROR'
} as const
