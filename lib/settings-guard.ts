import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'

initZodFa()

export const hexColorRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/

export const ReconConfigSchema = z.object({
  lockOnClose: z.boolean().default(false),
  requireBackupBeforeClose: z.boolean().default(false),
})

export const SettingsSchema = z.object({
  // New fields
  publicSiteName: z.string().min(2).max(100).optional().nullable(),
  internalSiteName: z.string().min(2).max(100).optional().nullable(),
  invoiceHeaderTitle: z.string().min(2).max(200).optional().nullable(),
  // Backward compatibility (deprecated)
  siteName: z.string().min(2).max(100).optional().nullable(),
  siteNameFa: z.string().min(2).max(100).optional().nullable(),
  // Branding
  logoUrl: z.string().url().max(1024).optional().nullable(),
  headerLogoUrl: z.string().url().max(1024).optional().nullable(),
  loginBackgroundUrl: z.string().url().max(1024).optional().nullable(),
  // UI
  buyFormDesign: z
    .enum(['design1', 'design2', 'design3'])
    .optional()
    .nullable(),
  primaryColor: z
    .string()
    .regex(hexColorRegex, 'رنگ نامعتبر')
    .optional()
    .nullable(),
  secondaryColor: z
    .string()
    .regex(hexColorRegex, 'رنگ نامعتبر')
    .optional()
    .nullable(),
  // Customer dashboard visibility config
  customerDashboardSections: z
    .object({
      overview: z.boolean().optional(),
      descriptions: z.boolean().optional(),
      products: z.boolean().optional(),
      pending: z.boolean().optional(),
      invoiceCard: z.boolean().optional(),
      transactionsLink: z.boolean().optional(),
      inventory: z.boolean().optional()
    })
    .optional()
    .nullable(),
  // Weight conversion (mesghal → gram for UI entry)
  misqalConversionEnabled: z.boolean().optional().nullable(),
  misqalToGramFactor: z
    .number()
    .min(0.001)
    .max(100)
    .optional()
    .nullable(),
  // Cash purchase mode
  enableCashPurchaseMode: z.boolean().optional().nullable(),
  // تنظیمات انقضای درخواست‌ها
  tradeRequestExpiryMinutes: z.number().int().min(1).max(60).optional().nullable(),
  showExpiredRequestsInAdmin: z.boolean().optional().nullable(),
  showExpiredRequestsToCustomer: z.boolean().optional().nullable(),
  autoDeleteExpiredRequests: z.boolean().optional().nullable(),
  expiredRequestRetentionHours: z.number().int().min(1).max(720).optional().nullable(),
  maintenanceMode: z.boolean().optional().nullable(),
  debtCalculationMode: z.enum(['FROZEN_SUM', 'MARK_TO_MARKET']).optional().nullable(),
  // Other configs
  smsConfig: z.any().optional(),
  fraudConfig: z.object({
    largeWithdrawal: z.number().min(0).optional(),
    manyTransfers: z.number().int().min(0).optional(),
  }).passthrough().optional().nullable(),
  reconConfig: ReconConfigSchema.optional().nullable()
})

// ── SMS Template Key ────────────────────────────────────────────
export type SmsTemplateKey =
  | 'otp.login'
  | 'otp.adminLogin'
  | 'otp.passwordReset'
  | 'otp.withdrawal'
  | 'otp.transfer'

// ── Per-provider template config ────────────────────────────────
export const SmsProviderTemplateConfigSchema = z.object({
  providerTemplateId: z.string().max(64).nullable().default(null),
})

// ── Single provider block ───────────────────────────────────────
export const SmsProviderConfigSchema = z.object({
  enabled: z.boolean().default(false),
  usernameSet: z.boolean().default(false),
  passwordSet: z.boolean().default(false),
  templates: z.record(SmsProviderTemplateConfigSchema).default({}),
})

// ── Provider block for non-MeliPayamak providers ────────────────
export const SmsGenericProviderConfigSchema = z.object({
  enabled: z.boolean().default(true),
  apiKeySet: z.boolean().default(false),
  templates: z.record(SmsProviderTemplateConfigSchema).default({}),
})

// ── New SMS config schema (extends old, adds new fields) ────────
export const SmsConfigSchema = z.object({
  // NEW fields
  enabled: z.boolean().default(true),
  activeProvider: z
    .enum(['MELIPAYAMAK', 'SMSIR', 'KAVENEGAR', 'GHASEDAK'])
    .default('SMSIR'),
  emergencyOtpBypassWhenDisabled: z.boolean().default(false),
  disabledReason: z.string().max(500).optional().nullable(),
  disabledAt: z.string().optional().nullable(),
  disabledByAdminId: z.string().optional().nullable(),

  providers: z.object({
    MELIPAYAMAK: SmsProviderConfigSchema.default({}),
    SMSIR: SmsGenericProviderConfigSchema.default({}),
    KAVENEGAR: SmsGenericProviderConfigSchema.default({}),
    GHASEDAK: SmsGenericProviderConfigSchema.default({}),
  }).default({}),

  // EXISTING fields (backward compatibility)
  provider: z.enum(['SMSIR', 'KAVENEGAR', 'GHASEDAK']).default('SMSIR'),
  failover: z.enum(['SMSIR', 'KAVENEGAR', 'GHASEDAK']).default('KAVENEGAR'),
  sender: z.string().max(128).optional().default(''),
  templates: z
    .object({
      VERIFY: z
        .object({
          name: z.string().max(64).default('Code'),
          id: z.string().max(128).default(''),
        })
        .default({ name: 'Code', id: '' }),
    })
    .default({ VERIFY: { name: 'Code', id: '' } }),
  limits: z
    .object({
      windowStart: z.string().regex(/^\d{2}:\d{2}$/).default('08:00'),
      windowEnd: z.string().regex(/^\d{2}:\d{2}$/).default('22:00'),
      perUserPerDay: z.number().int().min(1).max(100).default(10),
      emergencyOverride: z.boolean().default(true),
    })
    .default({
      windowStart: '08:00',
      windowEnd: '22:00',
      perUserPerDay: 10,
      emergencyOverride: true,
    }),
  credentials: z.record(z.any()).default({}),
  costs: z
    .object({
      perSms: z.number().min(0).default(0),
      monthlyBudget: z.number().min(0).default(0),
      alertAt: z.number().min(0).max(1).default(0.8),
    })
    .default({ perSms: 0, monthlyBudget: 0, alertAt: 0.8 }),
  blacklist: z.array(z.string()).default([]),
})

// Keep old name as alias for backward compat exports
export const SmsSettingsSchema = SmsConfigSchema

export function validateSettingsInput(input: unknown) {
  return SettingsSchema.partial().parse(input)
}

export function validateSmsSettingsInput(input: unknown) {
  return SmsConfigSchema.partial().parse(input)
}

const SECRET_KEYS = new Set([
  'apiKey',
  'token',
  'secret',
  'password',
  'auth',
  'Authorization',
])

export function maskSecrets<T>(obj: T): T {
  function mask(value: any): any {
    if (Array.isArray(value)) return value.map(mask)
    if (value && typeof value === 'object') {
      const out: any = {}
      for (const [k, v] of Object.entries(value)) {
        // Never mask boolean flags ending in "Set"
        if (k.endsWith('Set') && typeof v === 'boolean') {
          out[k] = v
        } else if (SECRET_KEYS.has(k) || /key|secret|password|token/i.test(k)) {
          out[k] = v ? '***' : v
        } else {
          out[k] = mask(v)
        }
      }
      return out
    }
    return value
  }
  return mask(obj)
}
