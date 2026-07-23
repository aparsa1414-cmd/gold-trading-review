import prisma from '@/lib/prisma'
import { logActivity } from './activity'

export interface SecurityEvent {
  type:
    | 'LOGIN_FAILED'
    | 'RATE_LIMIT_EXCEEDED'
    | 'SUSPICIOUS_ACTIVITY'
    | 'CSRF_VIOLATION'
    | 'SQL_INJECTION_ATTEMPT'
  userId?: string
  ip: string
  userAgent: string
  details: Record<string, any>
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
}

export class SecurityMonitor {
  private static instance: SecurityMonitor
  private suspiciousIPs: Set<string> = new Set()
  private failedAttempts: Map<string, number> = new Map()

  static getInstance(): SecurityMonitor {
    if (!SecurityMonitor.instance) {
      SecurityMonitor.instance = new SecurityMonitor()
    }
    return SecurityMonitor.instance
  }

  /**
   * Log security event
   */
  async logSecurityEvent(event: SecurityEvent): Promise<void> {
    try {
      // Log to database
      await prisma.securityLog.create({
        data: {
          type: event.type,
          userId: event.userId,
          ip: event.ip,
          userAgent: event.userAgent,
          details: JSON.stringify(event.details),
          severity: event.severity,
          createdAt: new Date()
        }
      })

      // Log to activity system
      await logActivity({
        action: `SECURITY_${event.type}`,
        entity: 'SECURITY_EVENT',
        actorUserId: event.userId,
        entityId: event.userId || undefined
        // Note: details field doesn't exist in LogParams
        // details: event.details
      })

      // Check for suspicious patterns
      await this.checkSuspiciousPatterns(event)

      console.log(
        `🔒 Security Event: ${event.type} - ${event.severity} - IP: ${event.ip}`
      )
    } catch (error) {
      console.error('Failed to log security event:', error)
    }
  }

  /**
   * Check for suspicious patterns
   */
  private async checkSuspiciousPatterns(event: SecurityEvent): Promise<void> {
    const { ip, type, userId } = event

    // Track failed login attempts
    if (type === 'LOGIN_FAILED') {
      const attempts = this.failedAttempts.get(ip) || 0
      this.failedAttempts.set(ip, attempts + 1)

      if (attempts + 1 >= 5) {
        this.suspiciousIPs.add(ip)
        await this.logSecurityEvent({
          type: 'SUSPICIOUS_ACTIVITY',
          ip,
          userAgent: event.userAgent,
          details: {
            reason: 'Multiple failed login attempts',
            attempts: attempts + 1
          },
          severity: 'HIGH'
        })
      }
    }

    // Check for SQL injection patterns
    if (this.detectSQLInjection(event.details)) {
      await this.logSecurityEvent({
        type: 'SQL_INJECTION_ATTEMPT',
        userId,
        ip,
        userAgent: event.userAgent,
        details: { ...event.details, detected: true },
        severity: 'CRITICAL'
      })
    }
  }

  /**
   * Detect SQL injection patterns
   */
  private detectSQLInjection(details: Record<string, any>): boolean {
    const sqlPatterns = [
      /union\s+select/i,
      /drop\s+table/i,
      /delete\s+from/i,
      /insert\s+into/i,
      /update\s+set/i,
      /or\s+1\s*=\s*1/i,
      /'\s*or\s*'/i,
      /;\s*drop/i,
      /--/,
      /\/\*/,
      /\*\//
    ]

    const inputString = JSON.stringify(details).toLowerCase()
    return sqlPatterns.some((pattern) => pattern.test(inputString))
  }

  /**
   * Check if IP is suspicious
   */
  isSuspiciousIP(ip: string): boolean {
    return this.suspiciousIPs.has(ip)
  }

  /**
   * Get security statistics
   */
  async getSecurityStats(): Promise<{
    totalEvents: number
    criticalEvents: number
    suspiciousIPs: number
    recentEvents: any[]
  }> {
    const now = new Date()
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000)

    const [totalEvents, criticalEvents, recentEvents] = await Promise.all([
      prisma.securityLog.count(),
      prisma.securityLog.count({ where: { severity: 'CRITICAL' } }),
      prisma.securityLog.findMany({
        where: { createdAt: { gte: last24Hours } },
        orderBy: { createdAt: 'desc' },
        take: 10
      })
    ])

    return {
      totalEvents,
      criticalEvents,
      suspiciousIPs: this.suspiciousIPs.size,
      recentEvents
    }
  }

  /**
   * Clear old security logs
   */
  async clearOldLogs(daysToKeep: number = 30): Promise<void> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)

    await prisma.securityLog.deleteMany({
      where: {
        createdAt: {
          lt: cutoffDate
        }
      }
    })

    console.log(`🧹 Cleared security logs older than ${daysToKeep} days`)
  }
}

export const securityMonitor = SecurityMonitor.getInstance()
