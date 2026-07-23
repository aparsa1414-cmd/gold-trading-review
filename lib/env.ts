import { z } from 'zod'

/**
 * Environment Variables Schema
 * تمام متغیرهای محیطی را validate می‌کند
 */
const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url('DATABASE_URL باید یک URL معتبر باشد'),

  // NextAuth
  NEXTAUTH_SECRET: z
    .string()
    .min(32, 'NEXTAUTH_SECRET باید حداقل 32 کاراکتر باشد'),
  NEXTAUTH_URL: z
    .string()
    .url('NEXTAUTH_URL باید یک URL معتبر باشد')
    .optional(),

  // Redis (optional)
  REDIS_URL: z.string().url('REDIS_URL باید یک URL معتبر باشد').optional(),

  // Node Environment
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  // SMS Configuration (optional)
  SMS_API_KEY: z.string().optional(),
  SMS_API_SECRET: z.string().optional(),
  SMS_SENDER: z.string().optional(),

  // Application Settings
  APP_URL: z.string().url('APP_URL باید یک URL معتبر باشد').optional(),

  // Feature Flags (optional)
  ENABLE_RATE_LIMITING: z
    .string()
    .transform((val) => val === 'true')
    .optional(),
  ENABLE_CACHING: z
    .string()
    .transform((val) => val === 'true')
    .optional()
})

/**
 * Validated environment variables
 * این object شامل تمام متغیرهای محیطی validated شده است
 *
 * ✅ PRODUCTION READY: Does not crash at build time
 * - During build (SKIP_DB_DURING_BUILD), only validates non-DB vars
 * - At runtime, validates all required vars and throws clear errors
 */
export const env = (() => {
  // During build, skip strict validation to allow builds without DB
  const isBuildTime =
    process.env.SKIP_DB_DURING_BUILD === '1' || process.env.NODE_ENV === 'test'

  if (isBuildTime) {
    // Loose validation during build - only check format, not existence
    const buildSchema = envSchema.partial().extend({
      DATABASE_URL: z.string().url().optional(),
      NEXTAUTH_SECRET: z.string().min(32).optional()
    })
    try {
      return buildSchema.parse(process.env) as z.infer<typeof envSchema>
    } catch {
      // During build, return defaults to prevent build failures
      return {
        DATABASE_URL:
          process.env.DATABASE_URL || 'postgresql://localhost:5432/gold-dev',
        NEXTAUTH_SECRET:
          process.env.NEXTAUTH_SECRET ||
          'build-time-placeholder-secret-minimum-32-characters',
        NEXTAUTH_URL: process.env.NEXTAUTH_URL,
        REDIS_URL: process.env.REDIS_URL,
        NODE_ENV:
          (process.env.NODE_ENV as 'development' | 'production' | 'test') ||
          'development',
        SMS_API_KEY: process.env.SMS_API_KEY,
        SMS_API_SECRET: process.env.SMS_API_SECRET,
        SMS_SENDER: process.env.SMS_SENDER,
        APP_URL: process.env.APP_URL,
        ENABLE_RATE_LIMITING: process.env.ENABLE_RATE_LIMITING === 'true',
        ENABLE_CACHING: process.env.ENABLE_CACHING === 'true'
      } as z.infer<typeof envSchema>
    }
  }

  // Runtime: strict validation
  try {
    return envSchema.parse(process.env)
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missingVars = error.errors
        .map((err) => `${err.path.join('.')}: ${err.message}`)
        .join('\n')
      throw new Error(
        `❌ خطا در متغیرهای محیطی:\n${missingVars}\n\nلطفاً فایل .env را بررسی کنید.`
      )
    }
    throw error
  }
})()

/**
 * Type-safe environment variables
 */
export type Env = z.infer<typeof envSchema>

/**
 * Helper functions for environment checks
 */
export const isDevelopment = env.NODE_ENV === 'development'
export const isProduction = env.NODE_ENV === 'production'
export const isTest = env.NODE_ENV === 'test'
