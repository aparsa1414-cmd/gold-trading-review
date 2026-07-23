import Redis from 'ioredis'
import { gzip, gunzip } from 'zlib'
import { promisify } from 'util'
import { measureAsync } from './performance'

const gzipAsync = promisify(gzip)
const gunzipAsync = promisify(gunzip)

let redisInstance: any = null
let redisCluster: any = null

// Redis configuration for high performance
const redisConfig = {
  // Single instance config
  single: {
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    keepAlive: 30000,
    connectTimeout: 10000,
    commandTimeout: 5000,
    // Connection pool settings
    family: 4,
    db: 0,
    // Performance optimizations
    enableReadyCheck: true,
    maxLoadingTimeout: 10000,
    // Memory optimization
    maxMemoryPolicy: 'allkeys-lru',
    // Compression settings
    compression: 'gzip',
    compressionThreshold: 1024
  },
  // Cluster config for high availability
  cluster: {
    enableReadyCheck: true,
    redisOptions: {
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      keepAlive: 30000,
      connectTimeout: 10000,
      commandTimeout: 5000
    },
    clusterRetryDelayOnFailover: 100,
    clusterRetryDelayOnClusterDown: 300,
    clusterMaxRedirections: 16,
    clusterRefreshSlots: true,
    clusterScaleReads: 'slave'
  }
}

export function getRedis(): any {
  if (!redisInstance) {
    const queueEnabled = process.env.QUEUE_ENABLED === 'true'
    const url = process.env.REDIS_URL
    const clusterNodes =
      process.env.REDIS_CLUSTER_NODES?.split(',').filter(Boolean)

    if (!queueEnabled || !url) {
      // Safe no-op client to avoid connection attempts in dev when Redis is disabled
      const noop = () => noop
      const multi = () => ({
        incr: noop,
        ttl: noop,
        set: noop,
        expire: noop,
        exec: async () => [
          [null, 0],
          [null, -1]
        ]
      })
      redisInstance = {
        multi,
        incr: async () => 0,
        ttl: async () => -1,
        set: async () => 'OK',
        setex: async () => 'OK',
        expire: async () => 1,
        get: async () => null,
        del: async () => 0,
        mget: async () => [],
        mset: async () => 'OK',
        hget: async () => null,
        hset: async () => 1,
        hgetall: async () => ({}),
        hdel: async () => 0,
        zadd: async () => 1,
        zrange: async () => [],
        zrem: async () => 0,
        exists: async () => 0,
        keys: async () => [],
        scan: async () => ['0', []],
        ping: async () => 'PONG',
        info: async () => '',
        flushdb: async () => 'OK',
        publish: async () => 0,
        subscribe: () => {},
        psubscribe: () => {},
        on: () => {},
        quit: async () => {},
        disconnect: () => {},
        duplicate: () => redisInstance
      }
    } else if (clusterNodes && clusterNodes.length > 1) {
      // Use Redis Cluster for high availability
      redisCluster = new Redis.Cluster(clusterNodes, redisConfig.cluster)
      redisInstance = redisCluster

      // Add error handling for cluster connection failures
      redisInstance.on('error', (error: any) => {
        console.warn('Redis cluster connection error:', error.message)
      })

      redisInstance.on('connect', () => {
        console.log('Redis cluster connected successfully')
      })
    } else {
      // Use single Redis instance with optimizations
      redisInstance = new Redis(url, redisConfig.single)

      // Add error handling for connection failures
      redisInstance.on('error', (error: any) => {
        console.warn('Redis connection error:', error.message)
        // Don't throw the error, just log it
      })

      redisInstance.on('connect', () => {
        console.log('Redis connected successfully')
      })
    }
  }
  return redisInstance
}

// Advanced caching strategies
export class CacheManager {
  private redis: any
  private localCache: Map<string, { value: any; expiry: number }> = new Map()
  private cacheStats = {
    hits: 0,
    misses: 0,
    localHits: 0,
    redisHits: 0
  }

  constructor() {
    this.redis = getRedis()
    this.startLocalCacheCleanup()
  }

  // Multi-level caching strategy
  async get(
    key: string,
    options: {
      ttl?: number
      useLocalCache?: boolean
      fallback?: () => Promise<any>
    } = {}
  ): Promise<any> {
    const { ttl = 300, useLocalCache = true, fallback } = options

    // Level 1: Local cache
    if (useLocalCache) {
      const local = this.localCache.get(key)
      if (local && Date.now() < local.expiry) {
        this.cacheStats.hits++
        this.cacheStats.localHits++
        return local.value
      }
    }

    // Level 2: Redis cache
    try {
      const redisValue = await measureAsync(`redis:get:${key}`, () =>
        this.redis.get(key)
      )
      if (redisValue) {
        this.cacheStats.hits++
        this.cacheStats.redisHits++
        const parsed = JSON.parse(redisValue as string)

        // Store in local cache
        if (useLocalCache) {
          this.localCache.set(key, {
            value: parsed,
            expiry: Date.now() + ttl * 1000
          })
        }

        return parsed
      }
    } catch (error) {
      console.warn('Redis get error:', error)
    }

    // Level 3: Fallback function
    if (fallback) {
      this.cacheStats.misses++
      const value = await fallback()
      await this.set(key, value, { ttl, useLocalCache })
      return value
    }

    this.cacheStats.misses++
    return null
  }

  // Set with compression and optimization
  async set(
    key: string,
    value: any,
    options: {
      ttl?: number
      useLocalCache?: boolean
      compress?: boolean
    } = {}
  ): Promise<boolean> {
    const { ttl = 300, useLocalCache = true, compress = true } = options

    try {
      // Store in local cache
      if (useLocalCache) {
        this.localCache.set(key, {
          value,
          expiry: Date.now() + ttl * 1000
        })
      }

      // Store in Redis with compression
      const serialized = JSON.stringify(value)

      if (compress && serialized.length > 1024) {
        const compressed = await gzipAsync(Buffer.from(serialized, 'utf8'))
        await measureAsync(`redis:set:${key}`, () =>
          this.redis.setex(
            `compressed:${key}`,
            ttl,
            compressed.toString('base64')
          )
        )
      } else {
        await measureAsync(`redis:set:${key}`, () =>
          this.redis.setex(key, ttl, serialized)
        )
      }

      return true
    } catch (error) {
      console.warn('Redis set error:', error)
      return false
    }
  }

  // Batch operations for better performance
  async mget(keys: string[]): Promise<Record<string, any>> {
    const results: Record<string, any> = {}

    try {
      const values = await measureAsync(`redis:mget:${keys.length}`, () =>
        this.redis.mget(...keys)
      )

      keys.forEach((key, index) => {
        if ((values as any[])[index]) {
          results[key] = JSON.parse((values as any[])[index])
        }
      })
    } catch (error) {
      console.warn('Redis mget error:', error)
    }

    return results
  }

  async mset(
    keyValuePairs: Record<string, any>,
    ttl: number = 300
  ): Promise<boolean> {
    try {
      const pipeline = this.redis.pipeline()

      Object.entries(keyValuePairs).forEach(([key, value]) => {
        pipeline.setex(key, ttl, JSON.stringify(value))
      })

      await measureAsync(
        `redis:mset:${Object.keys(keyValuePairs).length}`,
        () => pipeline.exec()
      )

      return true
    } catch (error) {
      console.warn('Redis mset error:', error)
      return false
    }
  }

  // Hash operations for structured data
  async hget(hashKey: string, field: string): Promise<any> {
    try {
      const value = await measureAsync(`redis:hget:${hashKey}:${field}`, () =>
        this.redis.hget(hashKey, field)
      )
      return value ? JSON.parse(value as string) : null
    } catch (error) {
      console.warn('Redis hget error:', error)
      return null
    }
  }

  async hset(
    hashKey: string,
    field: string,
    value: any,
    ttl: number = 300
  ): Promise<boolean> {
    try {
      await measureAsync(`redis:hset:${hashKey}:${field}`, () =>
        this.redis.hset(hashKey, field, JSON.stringify(value))
      )

      if (ttl > 0) {
        await this.redis.expire(hashKey, ttl)
      }

      return true
    } catch (error) {
      console.warn('Redis hset error:', error)
      return false
    }
  }

  async hgetall(hashKey: string): Promise<Record<string, any>> {
    try {
      const hash = await measureAsync(`redis:hgetall:${hashKey}`, () =>
        this.redis.hgetall(hashKey)
      )

      const result: Record<string, any> = {}
      Object.entries(hash as Record<string, any>).forEach(([field, value]) => {
        result[field] = JSON.parse(value as string)
      })

      return result
    } catch (error) {
      console.warn('Redis hgetall error:', error)
      return {}
    }
  }

  // Sorted set operations for leaderboards and rankings
  async zadd(key: string, score: number, member: string): Promise<boolean> {
    try {
      await measureAsync(`redis:zadd:${key}`, () =>
        this.redis.zadd(key, score, member)
      )
      return true
    } catch (error) {
      console.warn('Redis zadd error:', error)
      return false
    }
  }

  async zrange(
    key: string,
    start: number,
    stop: number,
    withScores: boolean = false
  ): Promise<any[]> {
    try {
      const args = withScores
        ? [key, start, stop, 'WITHSCORES']
        : [key, start, stop]
      return await measureAsync(`redis:zrange:${key}`, () =>
        this.redis.zrange(...args)
      )
    } catch (error) {
      console.warn('Redis zrange error:', error)
      return []
    }
  }

  // Cache invalidation patterns
  async invalidatePattern(pattern: string): Promise<number> {
    try {
      const keys = await measureAsync(`redis:keys:${pattern}`, () =>
        this.redis.keys(pattern)
      )

      if ((keys as string[]).length > 0) {
        await measureAsync(`redis:del:${(keys as string[]).length}`, () =>
          this.redis.del(...(keys as string[]))
        )
      }

      // Clear local cache entries matching pattern
      for (const [key] of this.localCache) {
        if (key.includes(pattern.replace('*', ''))) {
          this.localCache.delete(key)
        }
      }

      return (keys as string[]).length
    } catch (error) {
      console.warn('Redis invalidate pattern error:', error)
      return 0
    }
  }

  // Cache warming
  async warmCache(
    key: string,
    dataFetcher: () => Promise<any>,
    ttl: number = 300
  ): Promise<void> {
    try {
      const data = await dataFetcher()
      await this.set(key, data, { ttl })
    } catch (error) {
      console.warn('Cache warming failed:', error)
    }
  }

  // Cache statistics
  getStats() {
    return {
      ...this.cacheStats,
      hitRate:
        this.cacheStats.hits /
          (this.cacheStats.hits + this.cacheStats.misses) || 0,
      localCacheSize: this.localCache.size
    }
  }

  // Local cache cleanup
  private startLocalCacheCleanup() {
    setInterval(() => {
      const now = Date.now()
      for (const [key, entry] of this.localCache) {
        if (now >= entry.expiry) {
          this.localCache.delete(key)
        }
      }
    }, 60000) // Clean up every minute
  }

  // Clear all caches
  async clearAll(): Promise<void> {
    try {
      await this.redis.flushdb()
      this.localCache.clear()
    } catch (error) {
      console.warn('Clear all caches failed:', error)
    }
  }
}

// Global cache manager instance
export const cacheManager = new CacheManager()

// Cache utilities
export async function cacheGet(key: string): Promise<string | null> {
  const redis = getRedis()
  try {
    return await redis.get(key)
  } catch (error) {
    console.warn('Redis get error:', error)
    return null
  }
}

export async function cacheSet(
  key: string,
  value: string,
  ttlSeconds: number = 300
): Promise<boolean> {
  const redis = getRedis()
  try {
    // Check if redis has setex method (real Redis) or use set + expire
    if (typeof redis.setex === 'function') {
      await redis.setex(key, ttlSeconds, value)
    } else {
      // For no-op client, use set + expire
      await redis.set(key, value)
      await redis.expire(key, ttlSeconds)
    }
    return true
  } catch (error) {
    console.warn('Redis set error:', error)
    return false
  }
}

export async function cacheDel(key: string): Promise<boolean> {
  const redis = getRedis()
  try {
    await redis.del(key)
    return true
  } catch (error) {
    console.warn('Redis del error:', error)
    return false
  }
}

export async function cacheGetJSON<T>(key: string): Promise<T | null> {
  const value = await cacheGet(key)
  if (!value) return null
  try {
    // Check if it's compressed Buffer (starts with compressed prefix)
    if (value.startsWith('__COMPRESSED__:')) {
      const base64Data = value.replace('__COMPRESSED__:', '')
      const compressedBuffer = Buffer.from(base64Data, 'base64')
      const decompressedBuffer = await gunzipAsync(compressedBuffer)
      return JSON.parse(decompressedBuffer.toString('utf8')) as T
    }
    // Check if it's a regular Buffer (starts with base64 prefix)
    else if (value.startsWith('__BUFFER__:')) {
      const base64Data = value.replace('__BUFFER__:', '')
      const buffer = Buffer.from(base64Data, 'base64')
      return JSON.parse(buffer.toString('utf8')) as T
    }
    return JSON.parse(value) as T
  } catch {
    return null
  }
}

export async function cacheSetJSON(
  key: string,
  value: any,
  ttlSeconds: number = 300
): Promise<boolean> {
  try {
    // Optimize data before serialization to reduce size
    const optimizedValue = optimizeDataForCaching(value)
    const jsonString = JSON.stringify(optimizedValue)

    // Use compression for very large strings (>128KB) to improve performance
    if (jsonString.length > 131072) {
      const buffer = Buffer.from(jsonString, 'utf8')
      const compressedBuffer = await gzipAsync(buffer)
      const base64Data = compressedBuffer.toString('base64')
      return await cacheSet(key, `__COMPRESSED__:${base64Data}`, ttlSeconds)
    }
    // Use Buffer for large strings (>64KB) to improve webpack cache performance
    else if (jsonString.length > 65536) {
      const buffer = Buffer.from(jsonString, 'utf8')
      const base64Data = buffer.toString('base64')
      return await cacheSet(key, `__BUFFER__:${base64Data}`, ttlSeconds)
    }

    return await cacheSet(key, jsonString, ttlSeconds)
  } catch {
    return false
  }
}

// Helper function to optimize data for caching
function optimizeDataForCaching(data: any): any {
  if (Array.isArray(data)) {
    return data.map(optimizeDataForCaching)
  }

  if (data && typeof data === 'object') {
    const optimized: any = {}
    for (const [key, value] of Object.entries(data)) {
      // Skip null/undefined values
      if (value === null || value === undefined) continue

      // Optimize nested objects
      if (typeof value === 'object') {
        optimized[key] = optimizeDataForCaching(value)
      } else {
        optimized[key] = value
      }
    }
    return optimized
  }

  return data
}
