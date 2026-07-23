/**
 * Cache TTL Configuration
 * تنظیمات TTL برای انواع مختلف داده‌ها
 */

export const CACHE_TTL = {
  // Settings - تغییرات نادر
  SETTINGS: 300, // 5 دقیقه

  // Dashboard - داده‌های کاربر
  DASHBOARD: 60, // 1 دقیقه
  DASHBOARD_BALANCE: 30, // 30 ثانیه

  // Admin - داده‌های مدیریتی
  ADMIN_OVERVIEW: 120, // 2 دقیقه
  ADMIN_REQUESTS: 15, // 15 ثانیه (افزایش از 10 به 15 برای بهبود عملکرد)
  ADMIN_METRICS: 60, // 1 دقیقه

  // Products - محصولات
  PRODUCTS: 300, // 5 دقیقه
  PRODUCT_PRICES: 5, // 5 ثانیه (قیمت‌ها سریع تغییر می‌کنند)

  // Trading - معاملات
  TRADES: 30, // 30 ثانیه
  PENDING_TRADES: 5, // 5 ثانیه

  // User - اطلاعات کاربر
  USER_PROFILE: 300, // 5 دقیقه
  USER_BALANCE: 30, // 30 ثانیه

  // Inventory - موجودی
  INVENTORY: 60, // 1 دقیقه

  // Transactions - تراکنش‌ها
  TRANSACTIONS: 30, // 30 ثانیه

  // Default
  DEFAULT: 60 // 1 دقیقه
} as const

/**
 * Get cache key with TTL
 */
export function getCacheConfig(type: keyof typeof CACHE_TTL) {
  return {
    ttl: CACHE_TTL[type],
    key: type
  }
}

/**
 * Cache key generators
 */
export const CacheKeys = {
  settings: () => 'settings',
  dashboard: (userId: string) => `dashboard:${userId}`,
  dashboardBalance: (userId: string) => `dashboard:balance:${userId}`,
  adminOverview: () => 'admin:overview',
  adminRequests: () => 'admin:requests',
  products: () => 'products',
  productPrices: () => 'products:prices',
  userProfile: (userId: string) => `user:profile:${userId}`,
  userBalance: (userId: string) => `user:balance:${userId}`,
  inventory: (userId: string) => `inventory:${userId}`,
  transactions: (userId: string, page?: number) =>
    `transactions:${userId}${page ? `:page:${page}` : ''}`
} as const
