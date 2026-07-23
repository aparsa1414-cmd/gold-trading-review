// Comprehensive caching strategy for Gold Trading Platform

import { getRedis, cacheManager } from './redis'
import { measureAsync } from './performance'

export interface CacheConfig {
  ttl: number
  strategy: 'cache-first' | 'network-first' | 'stale-while-revalidate'
  compression: boolean
  versioning: boolean
  invalidation: {
    patterns: string[]
    events: string[]
  }
}

export interface CacheEntry<T = any> {
  key: string
  value: T
  ttl: number
  createdAt: Date
  version: string
  tags: string[]
  metadata: Record<string, any>
}

export class CachingStrategy {
  private static instance: CachingStrategy
  private redis: any
  private configs: Map<string, CacheConfig> = new Map()
  private invalidationPatterns: Map<string, string[]> = new Map()
  private stats = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    invalidations: 0
  }

  static getInstance(): CachingStrategy {
    if (!CachingStrategy.instance) {
      CachingStrategy.instance = new CachingStrategy()
    }
    return CachingStrategy.instance
  }

  constructor() {
    this.redis = getRedis()
    this.setupDefaultConfigs()
    this.setupInvalidationPatterns()
  }

  // Setup default cache configurations
  private setupDefaultConfigs(): void {
    const defaultConfigs: Record<string, CacheConfig> = {
      // User data caching
      user: {
        ttl: 300, // 5 minutes
        strategy: 'cache-first',
        compression: true,
        versioning: true,
        invalidation: {
          patterns: ['user:*', 'user:${userId}:*'],
          events: ['user:updated', 'user:deleted']
        }
      },

      // Product data caching
      product: {
        ttl: 600, // 10 minutes
        strategy: 'cache-first',
        compression: true,
        versioning: true,
        invalidation: {
          patterns: ['product:*', 'products:*', 'product:${productId}:*'],
          events: [
            'product:updated',
            'product:deleted',
            'product:price_changed'
          ]
        }
      },

      // Price data caching
      price: {
        ttl: 60, // 1 minute
        strategy: 'stale-while-revalidate',
        compression: false,
        versioning: false,
        invalidation: {
          patterns: ['price:*', 'prices:*'],
          events: ['price:updated']
        }
      },

      // Transaction data caching
      transaction: {
        ttl: 180, // 3 minutes
        strategy: 'network-first',
        compression: true,
        versioning: true,
        invalidation: {
          patterns: [
            'transaction:*',
            'transactions:*',
            'user:${userId}:transactions:*'
          ],
          events: ['transaction:created', 'transaction:updated']
        }
      },

      // Dashboard data caching
      dashboard: {
        ttl: 120, // 2 minutes
        strategy: 'cache-first',
        compression: true,
        versioning: true,
        invalidation: {
          patterns: ['dashboard:*', 'user:${userId}:dashboard:*'],
          events: ['user:updated', 'transaction:created', 'balance:updated']
        }
      },

      // API response caching
      api: {
        ttl: 300, // 5 minutes
        strategy: 'network-first',
        compression: true,
        versioning: false,
        invalidation: {
          patterns: ['api:*'],
          events: ['data:updated']
        }
      },

      // Static content caching
      static: {
        ttl: 86400, // 24 hours
        strategy: 'cache-first',
        compression: true,
        versioning: true,
        invalidation: {
          patterns: ['static:*'],
          events: ['static:updated']
        }
      }
    }

    for (const [key, config] of Object.entries(defaultConfigs)) {
      this.configs.set(key, config)
    }
  }

  // Setup invalidation patterns
  private setupInvalidationPatterns(): void {
    this.invalidationPatterns.set('user', ['user:*', 'user:${userId}:*'])
    this.invalidationPatterns.set('product', [
      'product:*',
      'products:*',
      'product:${productId}:*'
    ])
    this.invalidationPatterns.set('price', ['price:*', 'prices:*'])
    this.invalidationPatterns.set('transaction', [
      'transaction:*',
      'transactions:*',
      'user:${userId}:transactions:*'
    ])
    this.invalidationPatterns.set('dashboard', [
      'dashboard:*',
      'user:${userId}:dashboard:*'
    ])
  }

  // Get cache configuration
  getConfig(category: string): CacheConfig {
    return (
      this.configs.get(category) || {
        ttl: 300,
        strategy: 'cache-first',
        compression: true,
        versioning: false,
        invalidation: {
          patterns: [],
          events: []
        }
      }
    )
  }

  // Set cache configuration
  setConfig(category: string, config: CacheConfig): void {
    this.configs.set(category, config)
  }

  // Cache with strategy
  async cache<T>(
    category: string,
    key: string,
    value: T | (() => Promise<T>),
    options: Partial<CacheConfig> = {}
  ): Promise<T> {
    const config = { ...this.getConfig(category), ...options }
    const cacheKey = this.buildCacheKey(category, key, config.versioning)

    try {
      switch (config.strategy) {
        case 'cache-first':
          return await this.cacheFirst(cacheKey, value, config)
        case 'network-first':
          return await this.networkFirst(cacheKey, value, config)
        case 'stale-while-revalidate':
          return await this.staleWhileRevalidate(cacheKey, value, config)
        default:
          return await this.cacheFirst(cacheKey, value, config)
      }
    } catch (error) {
      console.error(`Cache error for ${cacheKey}:`, error)
      throw error
    }
  }

  // Cache-first strategy
  private async cacheFirst<T>(
    key: string,
    value: T | (() => Promise<T>),
    config: CacheConfig
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.get<T>(key)
    if (cached !== null) {
      this.stats.hits++
      return cached
    }

    // Cache miss - get from source
    this.stats.misses++
    const result =
      typeof value === 'function' ? await (value as () => Promise<T>)() : value

    // Store in cache
    await this.set(key, result, config)
    return result
  }

  // Network-first strategy
  private async networkFirst<T>(
    key: string,
    value: T | (() => Promise<T>),
    config: CacheConfig
  ): Promise<T> {
    try {
      // Try to get from source first
      const result =
        typeof value === 'function'
          ? await (value as () => Promise<T>)()
          : value

      // Store in cache
      await this.set(key, result, config)
      this.stats.sets++

      return result
    } catch (error) {
      // Fallback to cache on error
      const cached = await this.get<T>(key)
      if (cached !== null) {
        this.stats.hits++
        return cached
      }
      throw error
    }
  }

  // Stale-while-revalidate strategy
  private async staleWhileRevalidate<T>(
    key: string,
    value: T | (() => Promise<T>),
    config: CacheConfig
  ): Promise<T> {
    // Get from cache (may be stale)
    const cached = await this.get<T>(key)

    if (cached !== null) {
      this.stats.hits++

      // Revalidate in background
      setImmediate(async () => {
        try {
          const fresh =
            typeof value === 'function'
              ? await (value as () => Promise<T>)()
              : value
          await this.set(key, fresh, config)
        } catch (error) {
          console.warn(`Background revalidation failed for ${key}:`, error)
        }
      })

      return cached
    }

    // Cache miss - get from source
    this.stats.misses++
    const result =
      typeof value === 'function' ? await (value as () => Promise<T>)() : value
    await this.set(key, result, config)
    return result
  }

  // Get from cache
  async get<T>(key: string): Promise<T | null> {
    try {
      return await measureAsync(`cache:get:${key}`, async () => {
        return await cacheManager.get(key, { useLocalCache: true })
      })
    } catch (error) {
      console.warn(`Cache get error for ${key}:`, error)
      return null
    }
  }

  // Set cache
  async set<T>(key: string, value: T, config: CacheConfig): Promise<void> {
    try {
      await measureAsync(`cache:set:${key}`, async () => {
        await cacheManager.set(key, value, {
          ttl: config.ttl,
          useLocalCache: true,
          compress: config.compression
        })
      })
      this.stats.sets++
    } catch (error) {
      console.warn(`Cache set error for ${key}:`, error)
    }
  }

  // Delete from cache
  async delete(key: string): Promise<void> {
    try {
      await measureAsync(`cache:delete:${key}`, async () => {
        await (cacheManager as any).redis.del(key)
      })
      this.stats.deletes++
    } catch (error) {
      console.warn(`Cache delete error for ${key}:`, error)
    }
  }

  // Invalidate cache by pattern
  async invalidatePattern(pattern: string): Promise<number> {
    try {
      const count = await measureAsync(
        `cache:invalidate:${pattern}`,
        async () => {
          return await cacheManager.invalidatePattern(pattern)
        }
      )
      this.stats.invalidations += count
      return count
    } catch (error) {
      console.warn(`Cache invalidation error for ${pattern}:`, error)
      return 0
    }
  }

  // Invalidate cache by category
  async invalidateCategory(
    category: string,
    params: Record<string, string> = {}
  ): Promise<number> {
    const patterns = this.invalidationPatterns.get(category) || []
    let totalInvalidated = 0

    for (const pattern of patterns) {
      // Replace placeholders in pattern
      let resolvedPattern = pattern
      for (const [param, value] of Object.entries(params)) {
        resolvedPattern = resolvedPattern.replace(`\${${param}}`, value)
      }

      const invalidated = await this.invalidatePattern(resolvedPattern)
      totalInvalidated += invalidated
    }

    return totalInvalidated
  }

  // Warm cache
  async warmCache(
    category: string,
    keys: string[],
    dataFetcher: (key: string) => Promise<any>
  ): Promise<void> {
    const config = this.getConfig(category)

    for (const key of keys) {
      try {
        const data = await dataFetcher(key)
        const cacheKey = this.buildCacheKey(category, key, config.versioning)
        await this.set(cacheKey, data, config)
      } catch (error) {
        console.warn(`Cache warming failed for ${key}:`, error)
      }
    }
  }

  // Build cache key
  private buildCacheKey(
    category: string,
    key: string,
    versioning: boolean
  ): string {
    const version = versioning ? `:v1` : ''
    return `${category}:${key}${version}`
  }

  // Get cache statistics
  getStats(): any {
    return {
      ...this.stats,
      hitRate: this.stats.hits / (this.stats.hits + this.stats.misses) || 0,
      cacheManagerStats: cacheManager.getStats()
    }
  }

  // Clear all caches
  async clearAll(): Promise<void> {
    try {
      await cacheManager.clearAll()
      this.stats = {
        hits: 0,
        misses: 0,
        sets: 0,
        deletes: 0,
        invalidations: 0
      }
    } catch (error) {
      console.error('Clear all caches error:', error)
    }
  }

  // Cache middleware for API routes
  cacheMiddleware(category: string, ttl?: number) {
    return async (req: any, res: any, next: any) => {
      const key = `${req.method}:${req.path}:${JSON.stringify(req.query)}`
      const config = {
        ...this.getConfig(category),
        ttl: ttl || this.getConfig(category).ttl
      }

      try {
        const cached = await this.get(key)
        if (cached) {
          return res.json(cached)
        }

        // Store original res.json
        const originalJson = res.json.bind(res)

        // Override res.json to cache response
        res.json = (data: any) => {
          this.set(key, data, config)
          return originalJson(data)
        }

        next()
      } catch (error) {
        console.warn('Cache middleware error:', error)
        next()
      }
    }
  }
}

// Global caching strategy instance
export const cachingStrategy = CachingStrategy.getInstance()

// CDN configuration
export const cdnConfig = {
  // CloudFlare configuration
  cloudflare: {
    zoneId: process.env.CLOUDFLARE_ZONE_ID,
    apiToken: process.env.CLOUDFLARE_API_TOKEN,
    purgeUrl:
      'https://api.cloudflare.com/client/v4/zones/{zone_id}/purge_cache',
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
      'Content-Type': 'application/json'
    }
  },

  // AWS CloudFront configuration
  cloudfront: {
    distributionId: process.env.CLOUDFRONT_DISTRIBUTION_ID,
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
}

// CDN cache invalidation
export class CDNCacheManager {
  private static instance: CDNCacheManager

  static getInstance(): CDNCacheManager {
    if (!CDNCacheManager.instance) {
      CDNCacheManager.instance = new CDNCacheManager()
    }
    return CDNCacheManager.instance
  }

  // Purge CloudFlare cache
  async purgeCloudFlare(urls: string[]): Promise<boolean> {
    try {
      const response = await fetch(
        cdnConfig.cloudflare.purgeUrl.replace(
          '{zone_id}',
          cdnConfig.cloudflare.zoneId!
        ),
        {
          method: 'POST',
          headers: cdnConfig.cloudflare.headers,
          body: JSON.stringify({
            files: urls
          })
        }
      )

      const result = await response.json()
      return result.success
    } catch (error) {
      console.error('CloudFlare cache purge error:', error)
      return false
    }
  }

  // Purge CloudFront cache
  async purgeCloudFront(paths: string[]): Promise<boolean> {
    try {
      // This would use AWS SDK to create invalidation
      console.log('CloudFront cache purge:', paths)
      return true
    } catch (error) {
      console.error('CloudFront cache purge error:', error)
      return false
    }
  }

  // Purge all CDN caches
  async purgeAll(urls: string[]): Promise<boolean> {
    const results = await Promise.allSettled([
      this.purgeCloudFlare(urls),
      this.purgeCloudFront(urls)
    ])

    return results.every(
      (result) => result.status === 'fulfilled' && result.value
    )
  }
}

// Browser caching configuration
export const browserCacheConfig = {
  // Static assets (CSS, JS, images)
  static: {
    'Cache-Control': 'public, max-age=31536000, immutable',
    Expires: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toUTCString()
  },

  // API responses
  api: {
    'Cache-Control': 'public, max-age=300, s-maxage=600',
    Vary: 'Accept-Encoding, Authorization'
  },

  // HTML pages
  html: {
    'Cache-Control': 'public, max-age=3600, s-maxage=7200',
    Vary: 'Accept-Encoding'
  },

  // User-specific content
  user: {
    'Cache-Control': 'private, max-age=300',
    Vary: 'Authorization'
  }
}

// Global CDN cache manager instance
export const cdnCacheManager = CDNCacheManager.getInstance()
