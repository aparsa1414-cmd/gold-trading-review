/**
 * IP Reputation Scoring System
 * Tracks IP reputation, decays over time, and blocks/throttles high-risk IPs
 */

import { NextRequest } from 'next/server'
import { getRedis } from '@/lib/redis'
import { PermissionError, RateLimitError } from '@/lib/error-handler'
import { logger } from '@/lib/logger'

/**
 * Get client IP from request
 */
export function getClientIP(req: Request | NextRequest): string {
  const headers =
    req instanceof Request ? req.headers : (req as any).headers || new Headers()

  // Try to get IP from headers (when behind proxy)
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    return forwarded.split(',')[0].trim()
  }

  const realIP = headers.get('x-real-ip')
  if (realIP) {
    return realIP
  }

  // Fallback
  return 'unknown'
}

export interface IPReputationConfig {
  maxScore: number // Default: 100
  blockThreshold: number // Default: 80 (block if score >= this)
  throttleThreshold: number // Default: 50 (throttle if score >= this)
  decayRate: number // Default: 1 point per hour
  safeList: string[] // IPs that are always allowed
  internalList: string[] // Internal/trusted IPs
}

export const DEFAULT_IP_REPUTATION_CONFIG: IPReputationConfig = {
  maxScore: 100,
  blockThreshold: Number(process.env.IP_REPUTATION_BLOCK_THRESHOLD ?? 80),
  throttleThreshold: Number(process.env.IP_REPUTATION_THROTTLE_THRESHOLD ?? 50),
  decayRate: Number(process.env.IP_REPUTATION_DECAY_RATE ?? 1), // 1 point per hour
  safeList: (process.env.IP_SAFE_LIST?.split(',') || []).filter(Boolean),
  internalList: (process.env.IP_INTERNAL_LIST?.split(',') || []).filter(Boolean)
}

/**
 * IP Reputation Manager
 */
export class IPReputationManager {
  private redis: any
  private config: IPReputationConfig
  private useRedis: boolean
  private memoryStore: Map<string, { score: number; lastUpdate: number }> =
    new Map()

  constructor(config: IPReputationConfig = DEFAULT_IP_REPUTATION_CONFIG) {
    this.config = config
    this.redis = getRedis()
    this.useRedis = this.redis && typeof this.redis.setex === 'function'
  }

  /**
   * Check if IP is safe-listed or internal
   */
  private isSafeIP(ip: string): boolean {
    return (
      this.config.safeList.includes(ip) ||
      this.config.internalList.includes(ip) ||
      ip === '127.0.0.1' ||
      ip === '::1' ||
      ip.startsWith('192.168.') ||
      ip.startsWith('10.') ||
      ip.startsWith('172.16.') ||
      ip.startsWith('172.17.') ||
      ip.startsWith('172.18.') ||
      ip.startsWith('172.19.') ||
      ip.startsWith('172.20.') ||
      ip.startsWith('172.21.') ||
      ip.startsWith('172.22.') ||
      ip.startsWith('172.23.') ||
      ip.startsWith('172.24.') ||
      ip.startsWith('172.25.') ||
      ip.startsWith('172.26.') ||
      ip.startsWith('172.27.') ||
      ip.startsWith('172.28.') ||
      ip.startsWith('172.29.') ||
      ip.startsWith('172.30.') ||
      ip.startsWith('172.31.')
    )
  }

  /**
   * Get current reputation score for an IP
   */
  async getScore(ip: string): Promise<number> {
    if (this.isSafeIP(ip)) {
      return 0 // Safe IPs have 0 score
    }

    if (this.useRedis) {
      return this.getScoreFromRedis(ip)
    } else {
      return this.getScoreFromMemory(ip)
    }
  }

  /**
   * Get score from Redis
   */
  private async getScoreFromRedis(ip: string): Promise<number> {
    try {
      const key = `ip:reputation:${ip}`
      const data = await this.redis.get(key)

      if (!data) {
        return 0
      }

      const parsed = JSON.parse(data as string)
      const { score, lastUpdate } = parsed

      // Apply decay
      const hoursSinceUpdate = (Date.now() - lastUpdate) / (60 * 60 * 1000)
      const decayedScore = Math.max(
        0,
        score - hoursSinceUpdate * this.config.decayRate
      )

      return Math.min(decayedScore, this.config.maxScore)
    } catch (error) {
      logger.warn('Error getting IP reputation from Redis', { ip, error })
      return this.getScoreFromMemory(ip)
    }
  }

  /**
   * Get score from memory
   */
  private getScoreFromMemory(ip: string): number {
    const entry = this.memoryStore.get(ip)
    if (!entry) {
      return 0
    }

    // Apply decay
    const hoursSinceUpdate = (Date.now() - entry.lastUpdate) / (60 * 60 * 1000)
    const decayedScore = Math.max(
      0,
      entry.score - hoursSinceUpdate * this.config.decayRate
    )

    return Math.min(decayedScore, this.config.maxScore)
  }

  /**
   * Increase reputation score (for suspicious activity)
   */
  async increaseScore(
    ip: string,
    points: number,
    reason?: string
  ): Promise<number> {
    if (this.isSafeIP(ip)) {
      return 0 // Don't penalize safe IPs
    }

    const currentScore = await this.getScore(ip)
    const newScore = Math.min(currentScore + points, this.config.maxScore)

    await this.setScore(ip, newScore)

    logger.warn('IP reputation increased', {
      ip: ip.substring(0, 8) + '***', // Partial IP for privacy
      score: newScore,
      reason
    })

    return newScore
  }

  /**
   * Decrease reputation score (for good behavior)
   */
  async decreaseScore(ip: string, points: number): Promise<number> {
    if (this.isSafeIP(ip)) {
      return 0
    }

    const currentScore = await this.getScore(ip)
    const newScore = Math.max(0, currentScore - points)

    await this.setScore(ip, newScore)

    return newScore
  }

  /**
   * Set reputation score directly
   */
  private async setScore(ip: string, score: number): Promise<void> {
    const data = {
      score,
      lastUpdate: Date.now()
    }

    if (this.useRedis) {
      try {
        const key = `ip:reputation:${ip}`
        // Store for 30 days
        await this.redis.setex(key, 30 * 24 * 60 * 60, JSON.stringify(data))
      } catch (error) {
        logger.warn('Error setting IP reputation in Redis', { ip, error })
        this.setScoreInMemory(ip, score)
      }
    } else {
      this.setScoreInMemory(ip, score)
    }
  }

  /**
   * Set score in memory
   */
  private setScoreInMemory(ip: string, score: number): void {
    this.memoryStore.set(ip, {
      score,
      lastUpdate: Date.now()
    })
  }

  /**
   * Check if IP should be blocked
   */
  async isBlocked(ip: string): Promise<boolean> {
    if (this.isSafeIP(ip)) {
      return false
    }

    const score = await this.getScore(ip)
    return score >= this.config.blockThreshold
  }

  /**
   * Check if IP should be throttled
   */
  async isThrottled(ip: string): Promise<boolean> {
    if (this.isSafeIP(ip)) {
      return false
    }

    const score = await this.getScore(ip)
    return score >= this.config.throttleThreshold
  }

  /**
   * Check IP and throw error if blocked
   */
  async requireIPAllowed(ip: string): Promise<void> {
    if (await this.isBlocked(ip)) {
      const score = await this.getScore(ip)
      logger.warn('Blocked IP attempt', {
        ip: ip.substring(0, 8) + '***',
        score
      })
      throw new PermissionError('آدرس IP شما مسدود شده است.')
    }
  }

  /**
   * Get throttle multiplier (higher score = more throttling)
   */
  async getThrottleMultiplier(ip: string): Promise<number> {
    if (this.isSafeIP(ip)) {
      return 1.0 // No throttling for safe IPs
    }

    const score = await this.getScore(ip)
    if (score < this.config.throttleThreshold) {
      return 1.0
    }

    // Calculate multiplier based on score
    // At throttle threshold: 1.5x
    // At block threshold: 5.0x
    const range = this.config.blockThreshold - this.config.throttleThreshold
    const excess = score - this.config.throttleThreshold
    const multiplier = 1.0 + (excess / range) * 4.0

    return Math.min(multiplier, 5.0)
  }

  /**
   * Reset IP reputation (admin action)
   */
  async resetReputation(ip: string): Promise<void> {
    if (this.useRedis) {
      try {
        await this.redis.del(`ip:reputation:${ip}`)
      } catch (error) {
        logger.warn('Error resetting IP reputation in Redis', { ip, error })
      }
    }
    this.memoryStore.delete(ip)

    logger.info('IP reputation reset', { ip: ip.substring(0, 8) + '***' })
  }

  /**
   * Cleanup expired entries (memory store)
   */
  cleanup(): void {
    const now = Date.now()
    const maxAge = 30 * 24 * 60 * 60 * 1000 // 30 days

    for (const [ip, entry] of this.memoryStore.entries()) {
      if (now - entry.lastUpdate > maxAge) {
        this.memoryStore.delete(ip)
      }
    }
  }
}

// Singleton instance
export const ipReputationManager = new IPReputationManager()

// Cleanup every hour
if (typeof setInterval !== 'undefined') {
  setInterval(
    () => {
      ipReputationManager.cleanup()
    },
    60 * 60 * 1000
  )
}
