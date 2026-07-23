/**
 * Enhanced Account Lockout with Escalating Durations
 * Supports temporary lockout, escalating durations, and unlock mechanisms
 */

import prisma from '@/lib/prisma'
import { PermissionError } from '@/lib/error-handler'
import { logger } from '@/lib/logger'
import { getRedis } from '@/lib/redis'

export interface LockoutConfig {
  maxFailedAttempts: number // Default: 5
  baseLockoutMinutes: number // Default: 15
  maxLockoutMinutes: number // Default: 1440 (24 hours)
  escalationMultiplier: number // Default: 2 (doubles each time)
}

export const DEFAULT_LOCKOUT_CONFIG: LockoutConfig = {
  maxFailedAttempts: Number(process.env.AUTH_MAX_FAILED_ATTEMPTS ?? 5),
  baseLockoutMinutes: Number(process.env.AUTH_LOCK_MINUTES ?? 15),
  maxLockoutMinutes: Number(process.env.AUTH_MAX_LOCK_MINUTES ?? 1440),
  escalationMultiplier: Number(process.env.AUTH_LOCK_ESCALATION ?? 2)
}

/**
 * Check if user account is locked
 * Returns lockout info if locked, null if not locked
 */
export async function checkAccountLockout(
  userId: string,
  config: LockoutConfig = DEFAULT_LOCKOUT_CONFIG
): Promise<{ lockedUntil: Date; reason: string } | null> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        lockedUntil: true,
        failedLoginAttempts: true,
        lockoutCount: true
      }
    })

    if (!user) {
      return null
    }

    // Check if currently locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return {
        lockedUntil: user.lockedUntil,
        reason:
          'Account temporarily locked due to multiple failed login attempts'
      }
    }

    return null
  } catch (error) {
    logger.error('Error checking account lockout', { userId, error })
    return null
  }
}

/**
 * Register a failed login attempt
 * Automatically locks account if max attempts reached
 */
export async function registerFailedAttempt(
  userId: string,
  config: LockoutConfig = DEFAULT_LOCKOUT_CONFIG
): Promise<{ locked: boolean; lockedUntil?: Date; attemptsRemaining: number }> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        failedLoginAttempts: true,
        lockoutCount: true,
        lockedUntil: true
      }
    })

    if (!user) {
      return { locked: false, attemptsRemaining: config.maxFailedAttempts }
    }

    const currentAttempts = (user.failedLoginAttempts ?? 0) + 1
    const lockoutCount = user.lockoutCount ?? 0

    // Calculate lockout duration with escalation
    const lockoutMinutes = Math.min(
      config.baseLockoutMinutes *
        Math.pow(config.escalationMultiplier, lockoutCount),
      config.maxLockoutMinutes
    )

    const updateData: any = {
      failedLoginAttempts: currentAttempts
    }

    let locked = false
    let lockedUntil: Date | undefined

    // Lock account if max attempts reached
    if (currentAttempts >= config.maxFailedAttempts) {
      lockedUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000)
      updateData.lockedUntil = lockedUntil
      updateData.failedLoginAttempts = 0 // Reset counter
      updateData.lockoutCount = lockoutCount + 1 // Increment lockout count
      locked = true

      logger.warn('Account locked due to failed attempts', {
        userId,
        attempts: currentAttempts,
        lockoutMinutes,
        lockoutCount: lockoutCount + 1
      })
    }

    await prisma.user.update({
      where: { id: userId },
      data: updateData
    })

    return {
      locked,
      lockedUntil,
      attemptsRemaining: Math.max(0, config.maxFailedAttempts - currentAttempts)
    }
  } catch (error) {
    logger.error('Error registering failed attempt', { userId, error })
    return { locked: false, attemptsRemaining: config.maxFailedAttempts }
  }
}

/**
 * Register failed attempt by phone number
 */
export async function registerFailedAttemptByPhone(
  phone: string,
  config: LockoutConfig = DEFAULT_LOCKOUT_CONFIG
): Promise<{ locked: boolean; lockedUntil?: Date }> {
  try {
    const user = await prisma.user.findFirst({
      where: { phone },
      select: { id: true }
    })

    if (!user) {
      // Don't reveal if user exists
      return { locked: false }
    }

    const result = await registerFailedAttempt(user.id, config)
    return {
      locked: result.locked,
      lockedUntil: result.lockedUntil
    }
  } catch (error) {
    logger.error('Error registering failed attempt by phone', { phone, error })
    return { locked: false }
  }
}

/**
 * Reset failed attempts and unlock account
 * Called on successful login or admin unlock
 */
export async function resetFailedAttempts(userId: string): Promise<void> {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null
        // Note: We don't reset lockoutCount to allow escalation to persist
      }
    })

    logger.info('Failed attempts reset', { userId })
  } catch (error) {
    logger.error('Error resetting failed attempts', { userId, error })
  }
}

/**
 * Unlock account manually (admin action)
 */
export async function unlockAccount(
  userId: string,
  adminId?: string
): Promise<void> {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lockoutCount: 0 // Reset escalation on manual unlock
      }
    })

    logger.info('Account unlocked manually', { userId, adminId })
  } catch (error) {
    logger.error('Error unlocking account', { userId, adminId, error })
    throw error
  }
}

/**
 * Check if account is locked and throw PermissionError if so
 */
export async function requireAccountUnlocked(
  userId: string,
  config: LockoutConfig = DEFAULT_LOCKOUT_CONFIG
): Promise<void> {
  const lockout = await checkAccountLockout(userId, config)

  if (lockout) {
    const minutesRemaining = Math.ceil(
      (lockout.lockedUntil.getTime() - Date.now()) / (60 * 1000)
    )

    throw new PermissionError(
      `حساب کاربری شما به طور موقت قفل شده است. لطفاً ${minutesRemaining} دقیقه دیگر تلاش کنید.`
    )
  }
}

/**
 * Get lockout status for a user
 */
export async function getLockoutStatus(userId: string): Promise<{
  isLocked: boolean
  lockedUntil: Date | null
  failedAttempts: number
  lockoutCount: number
  attemptsRemaining: number
}> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        lockedUntil: true,
        failedLoginAttempts: true,
        lockoutCount: true
      }
    })

    if (!user) {
      return {
        isLocked: false,
        lockedUntil: null,
        failedAttempts: 0,
        lockoutCount: 0,
        attemptsRemaining: DEFAULT_LOCKOUT_CONFIG.maxFailedAttempts
      }
    }

    const isLocked = !!(user.lockedUntil && user.lockedUntil > new Date())
    const attemptsRemaining = Math.max(
      0,
      DEFAULT_LOCKOUT_CONFIG.maxFailedAttempts - (user.failedLoginAttempts ?? 0)
    )

    return {
      isLocked,
      lockedUntil: user.lockedUntil,
      failedAttempts: user.failedLoginAttempts ?? 0,
      lockoutCount: user.lockoutCount ?? 0,
      attemptsRemaining
    }
  } catch (error) {
    logger.error('Error getting lockout status', { userId, error })
    return {
      isLocked: false,
      lockedUntil: null,
      failedAttempts: 0,
      lockoutCount: 0,
      attemptsRemaining: DEFAULT_LOCKOUT_CONFIG.maxFailedAttempts
    }
  }
}
