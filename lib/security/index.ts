/**
 * Security Module Index
 * Centralized exports for all security features
 */

// Enhanced Rate Limiting
export {
  enhancedRateLimiter,
  EnhancedRateLimiter,
  type EnhancedRateLimitConfig,
  type RateLimitResult
} from './rate-limit-enhanced'

// Brute-Force Protection
export {
  checkBruteForceProtection,
  resetBruteForceProtection,
  getRemainingAttempts,
  type BruteForceOperation,
  type BruteForceConfig,
  BRUTE_FORCE_LIMITS
} from './brute-force-protection'

// Account Lockout
export {
  checkAccountLockout,
  registerFailedAttempt,
  registerFailedAttemptByPhone,
  resetFailedAttempts,
  unlockAccount,
  requireAccountUnlocked,
  getLockoutStatus,
  type LockoutConfig,
  DEFAULT_LOCKOUT_CONFIG
} from './account-lockout'

// IP Reputation
export {
  ipReputationManager,
  IPReputationManager,
  type IPReputationConfig,
  DEFAULT_IP_REPUTATION_CONFIG,
  getClientIP
} from './ip-reputation'

// Admin Hardening
export {
  requireAdminAuth,
  logAdminAction,
  withAdminProtection,
  getClientIPFromRequest,
  type AdminHardeningConfig,
  DEFAULT_ADMIN_CONFIG
} from './admin-hardening'

// API Handler
export {
  withApiHandler,
  createApiHandler,
  type ApiHandlerConfig
} from './api-handler'
