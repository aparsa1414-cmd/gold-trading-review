import prisma from '@/lib/prisma'
import { cacheGetJSON, cacheSetJSON, cacheDel } from '@/lib/redis'

export type CustomerDashboardSectionsConfig = {
  /** خلاصه وضعیت مالی (کارت‌های بالا) */
  overview?: boolean
  /** توضیحات داشبورد (متن راهنما) */
  descriptions?: boolean
  /** بخش محصولات قابل معامله */
  products?: boolean
  /** بخش درخواست‌ها / عملیات در انتظار */
  pending?: boolean
  /** کارت «صورتحساب حساب» (خلاصه فاکتور روی داشبورد) */
  invoiceCard?: boolean
  /** کارت لینک «موجودی و گزارش تراکنش‌ها» */
  transactionsLink?: boolean
  /** موجودی محصولات به تفکیک (CustomerInventory) */
  inventory?: boolean
}

export type PlatformSettings = {
  publicSiteName: string
  internalSiteName?: string
  // Deprecated (back-compat only)
  siteName?: string
  siteNameFa?: string
  logoUrl?: string
  headerLogoUrl?: string
  primaryColor?: string
  secondaryColor?: string
  loginBackgroundUrl?: string
  buyFormDesign?: string
  // Invoice / statements
  invoiceHeaderTitle?: string
  // Customer dashboard visibility config (admin controlled)
  customerDashboardSections?: CustomerDashboardSectionsConfig
  smsConfig?: any
  fraudConfig?: any
  reconConfig?: any
  // Weight conversion: allow showing mesghal products in grams
  misqalConversionEnabled?: boolean
  misqalToGramFactor?: number
  // ✅ NEW: Purchase mode control (default: false = credit only)
  enableCashPurchaseMode?: boolean
  // ✅ NEW: تنظیمات انقضای درخواست‌ها
  tradeRequestExpiryMinutes?: number
  showExpiredRequestsInAdmin?: boolean
  showExpiredRequestsToCustomer?: boolean
  autoDeleteExpiredRequests?: boolean
  expiredRequestRetentionHours?: number
  maintenanceMode?: boolean
  debtCalculationMode?: string
}

let cache: PlatformSettings | null = null
let cacheAt = 0
const MEMORY_TTL = 5000 // 5s memory cache to avoid stale values across processes
let last: PlatformSettings | null = null

const CACHE_KEY = 'platform_settings'
const CACHE_TTL = 300 // 5 minutes
const SINGLETON_ID = 'singleton'

const DEFAULT_DASHBOARD_SECTIONS: CustomerDashboardSectionsConfig = {
  overview: false,
  descriptions: false,
  products: true,
  pending: false,
  invoiceCard: false,
  transactionsLink: false,
  inventory: false
}

const DEFAULT_MISQAL_FACTOR = 4.608

function buildPersistentSettings(s: PlatformSettings) {
  return {
    publicSiteName: s.publicSiteName,
    internalSiteName: s.internalSiteName,
    logoUrl: s.logoUrl,
    headerLogoUrl: s.headerLogoUrl,
    primaryColor: s.primaryColor,
    secondaryColor: s.secondaryColor,
    invoiceHeaderTitle: s.invoiceHeaderTitle,
    smsConfig: s.smsConfig as any,
    fraudConfig: s.fraudConfig as any,
    reconConfig: s.reconConfig as any,
    debtCalculationMode: s.debtCalculationMode,
  }
}

export async function getSettings(): Promise<PlatformSettings> {
  // Try memory cache first
  if (cache && Date.now() - cacheAt < MEMORY_TTL) return cache

  // Try Redis cache
  const cached = await cacheGetJSON<PlatformSettings>(CACHE_KEY)
  if (cached) {
    // Back-compat mapping
    const publicName =
      cached.publicSiteName ||
      cached.siteNameFa ||
      cached.siteName ||
      'سامانه معاملات طلا'
    const internalName = cached.internalSiteName || publicName
cache = {
  ...cached,
  publicSiteName: publicName,
  internalSiteName: internalName,
  customerDashboardSections:
    cached.customerDashboardSections ?? DEFAULT_DASHBOARD_SECTIONS,
  misqalConversionEnabled: cached.misqalConversionEnabled ?? false,
  misqalToGramFactor: cached.misqalToGramFactor ?? DEFAULT_MISQAL_FACTOR,
  maintenanceMode: cached.maintenanceMode ?? false,
  debtCalculationMode: cached.debtCalculationMode ?? undefined,
}
    // Normalize cache shape in Redis as well
    await cacheSetJSON(CACHE_KEY, cache, CACHE_TTL)
    cacheAt = Date.now()
    return cache
  }

  // Fallback: Load from DB (persistent source for critical fields)
  // Ensure a single row exists in site_settings with a stable id
  let dbSettings = await prisma.siteSettings
    .findUnique({ where: { id: SINGLETON_ID } })
    .catch(() => null as any)
  if (!dbSettings) {
    try {
      dbSettings = await prisma.siteSettings.create({
        data: { id: SINGLETON_ID } as any
      })
    } catch {}
  }

  const fromDbBuyFormDesign = dbSettings?.buyFormDesign || 'design1'
  const fromDbDashboardSections =
    (dbSettings?.customerDashboardSections as any) ?? DEFAULT_DASHBOARD_SECTIONS
  const fromDbMisqalEnabled = dbSettings?.misqalConversionEnabled ?? false
  const fromDbMisqalFactor =
    (dbSettings?.misqalToGramFactor as any)?.toNumber?.() ??
    Number(dbSettings?.misqalToGramFactor) ??
    DEFAULT_MISQAL_FACTOR
  const fromDbEnableCashMode = dbSettings?.enableCashPurchaseMode ?? false
  const fromDbTradeRequestExpiryMinutes = (dbSettings as any)?.tradeRequestExpiryMinutes ?? 5
  const fromDbShowExpiredRequestsInAdmin = (dbSettings as any)?.showExpiredRequestsInAdmin ?? true
  const fromDbShowExpiredRequestsToCustomer = (dbSettings as any)?.showExpiredRequestsToCustomer ?? true
  const fromDbAutoDeleteExpiredRequests = (dbSettings as any)?.autoDeleteExpiredRequests ?? true
  const fromDbExpiredRequestRetentionHours = (dbSettings as any)?.expiredRequestRetentionHours ?? 24
  const fromDbPublicSiteName = (dbSettings as any)?.publicSiteName ?? undefined
  const fromDbInternalSiteName = (dbSettings as any)?.internalSiteName ?? undefined
  const fromDbLogoUrl = (dbSettings as any)?.logoUrl ?? undefined
  const fromDbHeaderLogoUrl = (dbSettings as any)?.headerLogoUrl ?? undefined
  const fromDbPrimaryColor = (dbSettings as any)?.primaryColor ?? undefined
  const fromDbSecondaryColor = (dbSettings as any)?.secondaryColor ?? undefined
  const fromDbInvoiceHeaderTitle = (dbSettings as any)?.invoiceHeaderTitle ?? undefined
  const fromDbSmsConfig = (dbSettings as any)?.smsConfig ?? undefined
  const fromDbFraudConfig = (dbSettings as any)?.fraudConfig ?? undefined
  const fromDbReconConfig = (dbSettings as any)?.reconConfig ?? undefined
  const fromDbMaintenanceMode = dbSettings?.maintenanceMode ?? false
  const fromDbDebtCalculationMode = (dbSettings as any)?.debtCalculationMode ?? undefined

  cache = {
    publicSiteName: fromDbPublicSiteName ?? 'سامانه معاملات طلا',
    internalSiteName: fromDbInternalSiteName ?? fromDbPublicSiteName ?? 'سامانه معاملات طلا',
    logoUrl: fromDbLogoUrl,
    headerLogoUrl: fromDbHeaderLogoUrl,
    primaryColor: fromDbPrimaryColor,
    secondaryColor: fromDbSecondaryColor,
    loginBackgroundUrl: dbSettings?.loginBackgroundUrl ?? undefined,
    buyFormDesign: fromDbBuyFormDesign,
    invoiceHeaderTitle: fromDbInvoiceHeaderTitle,
    customerDashboardSections: fromDbDashboardSections,
    smsConfig: fromDbSmsConfig,
    fraudConfig: fromDbFraudConfig,
    reconConfig: fromDbReconConfig,
    misqalConversionEnabled: fromDbMisqalEnabled,
    misqalToGramFactor: fromDbMisqalFactor,
    enableCashPurchaseMode: fromDbEnableCashMode,
    tradeRequestExpiryMinutes: fromDbTradeRequestExpiryMinutes,
    showExpiredRequestsInAdmin: fromDbShowExpiredRequestsInAdmin,
    showExpiredRequestsToCustomer: fromDbShowExpiredRequestsToCustomer,
    autoDeleteExpiredRequests: fromDbAutoDeleteExpiredRequests,
    expiredRequestRetentionHours: fromDbExpiredRequestRetentionHours,
    maintenanceMode: fromDbMaintenanceMode,
    debtCalculationMode: fromDbDebtCalculationMode,
  }

  await cacheSetJSON(CACHE_KEY, cache, CACHE_TTL)
  cacheAt = Date.now()
  return cache
}

export async function updateSettings(input: Partial<PlatformSettings>) {
  const current = await getSettings()
  last = { ...current }
  // Back-compat input mapping
  const mapped: any = { ...input }
  if (!mapped.publicSiteName && (mapped.siteNameFa || mapped.siteName)) {
    mapped.publicSiteName = mapped.siteNameFa || mapped.siteName
  }
  if (!mapped.internalSiteName && mapped.publicSiteName) {
    // If internal not provided, keep previous or fallback to public
    mapped.internalSiteName = current.internalSiteName || mapped.publicSiteName
  }
  const data = { ...current, ...mapped }

  // Build new settings object
  const newSettings: PlatformSettings = {
    publicSiteName: data.publicSiteName,
    internalSiteName: data.internalSiteName ?? data.publicSiteName,
    siteName: data.siteName ?? undefined,
    siteNameFa: data.siteNameFa ?? undefined,
    logoUrl: data.logoUrl,
    headerLogoUrl: data.headerLogoUrl,
    primaryColor: data.primaryColor,
    secondaryColor: data.secondaryColor,
    loginBackgroundUrl: data.loginBackgroundUrl,
    buyFormDesign: data.buyFormDesign ?? 'design1',
    invoiceHeaderTitle: data.invoiceHeaderTitle,
    customerDashboardSections:
      data.customerDashboardSections ??
      current.customerDashboardSections ??
      DEFAULT_DASHBOARD_SECTIONS,
    smsConfig: data.smsConfig,
    fraudConfig: data.fraudConfig,
    reconConfig: data.reconConfig,
    misqalConversionEnabled: data.misqalConversionEnabled ?? false,
    misqalToGramFactor: data.misqalToGramFactor ?? DEFAULT_MISQAL_FACTOR,
    enableCashPurchaseMode: data.enableCashPurchaseMode ?? false,
    tradeRequestExpiryMinutes: data.tradeRequestExpiryMinutes ?? 5,
    showExpiredRequestsInAdmin: data.showExpiredRequestsInAdmin ?? true,
    showExpiredRequestsToCustomer: data.showExpiredRequestsToCustomer ?? true,
    autoDeleteExpiredRequests: data.autoDeleteExpiredRequests ?? true,
    expiredRequestRetentionHours: data.expiredRequestRetentionHours ?? 24,
    maintenanceMode: data.maintenanceMode ?? false,
    debtCalculationMode: data.debtCalculationMode ?? undefined,
  }

  const persistent = buildPersistentSettings(newSettings)

  try {
    await prisma.siteSettings.upsert({
      where: { id: SINGLETON_ID },
      create: {
        id: SINGLETON_ID,
        publicSiteName: persistent.publicSiteName ?? null,
        internalSiteName: persistent.internalSiteName ?? null,
        logoUrl: persistent.logoUrl ?? null,
        headerLogoUrl: persistent.headerLogoUrl ?? null,
        primaryColor: persistent.primaryColor ?? null,
        secondaryColor: persistent.secondaryColor ?? null,
        invoiceHeaderTitle: persistent.invoiceHeaderTitle ?? null,
        smsConfig: persistent.smsConfig ?? null,
        fraudConfig: persistent.fraudConfig ?? null,
        reconConfig: persistent.reconConfig ?? null,
        buyFormDesign: newSettings.buyFormDesign ?? 'design1',
        loginBackgroundUrl: (newSettings.loginBackgroundUrl ?? null) as any,
        customerDashboardSections:
          (newSettings.customerDashboardSections ??
            DEFAULT_DASHBOARD_SECTIONS) as any,
        misqalConversionEnabled: newSettings.misqalConversionEnabled ?? false,
        misqalToGramFactor: (newSettings.misqalToGramFactor ??
          DEFAULT_MISQAL_FACTOR) as any,
        enableCashPurchaseMode: newSettings.enableCashPurchaseMode ?? false,
        debtCalculationMode: persistent.debtCalculationMode ?? null,
        maintenanceMode: newSettings.maintenanceMode ?? false,
        tradeRequestExpiryMinutes: newSettings.tradeRequestExpiryMinutes ?? 5,
        showExpiredRequestsInAdmin: newSettings.showExpiredRequestsInAdmin ?? true,
        showExpiredRequestsToCustomer: newSettings.showExpiredRequestsToCustomer ?? true,
        autoDeleteExpiredRequests: newSettings.autoDeleteExpiredRequests ?? true,
        expiredRequestRetentionHours: newSettings.expiredRequestRetentionHours ?? 24
      } as any,
      update: {
        ...persistent,
        buyFormDesign: newSettings.buyFormDesign,
        loginBackgroundUrl: newSettings.loginBackgroundUrl,
        customerDashboardSections:
          (newSettings.customerDashboardSections ??
            DEFAULT_DASHBOARD_SECTIONS) as any,
        misqalConversionEnabled: newSettings.misqalConversionEnabled ?? false,
        misqalToGramFactor: (newSettings.misqalToGramFactor ??
          DEFAULT_MISQAL_FACTOR) as any,
        enableCashPurchaseMode: newSettings.enableCashPurchaseMode ?? false,
        maintenanceMode: newSettings.maintenanceMode,
        tradeRequestExpiryMinutes: newSettings.tradeRequestExpiryMinutes ?? 5,
        showExpiredRequestsInAdmin: newSettings.showExpiredRequestsInAdmin ?? true,
        showExpiredRequestsToCustomer: newSettings.showExpiredRequestsToCustomer ?? true,
        autoDeleteExpiredRequests: newSettings.autoDeleteExpiredRequests ?? true,
        expiredRequestRetentionHours: newSettings.expiredRequestRetentionHours ?? 24
      } as any
    })
  } catch {}

  // Clear both memory and Redis cache
  await cacheDel(CACHE_KEY)
  cache = null // Force clear memory cache in this process; others will refresh on next read
  cacheAt = 0

  // Update Redis cache with new data
  await cacheSetJSON(CACHE_KEY, newSettings, CACHE_TTL)

  // Update memory cache
  cache = newSettings
  cacheAt = Date.now()

  return newSettings
}

export async function rollbackSettings() {
  if (!last) return getSettings()
  const rolled = await updateSettings(last)
  last = null
  return rolled
}

export function hotApplyCssVars(vars: {
  primaryColor?: string
  secondaryColor?: string
}) {
  if (typeof window === 'undefined') return
  const root = document.documentElement
  if (vars.primaryColor) root.style.setProperty('--primary', vars.primaryColor)
  if (vars.secondaryColor)
    root.style.setProperty('--secondary', vars.secondaryColor)
}
