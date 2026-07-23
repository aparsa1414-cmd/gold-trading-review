import { getRedis } from '@/lib/redis'

const PRICE_CACHE_TTL = 5000

let priceCache: { data: any; expires: number } | null = null

// Redis Pub/Sub for cache invalidation across workers
let invalidationSubscriberInitialized = false

function initInvalidationSubscriber() {
  if (invalidationSubscriberInitialized) return
  invalidationSubscriberInitialized = true

  const redis = getRedis()
  const subscriber = redis.duplicate()

  subscriber.on('message', (channel: string) => {
    if (channel === 'price-cache-invalidate') {
      priceCache = null
    }
  })

  subscriber.subscribe('price-cache-invalidate', (err: any) => {
    if (err) {
      console.error('[PriceCache] Redis subscribe error:', err)
    } else {
      console.log('[PriceCache] ✅ Subscribed to price-cache-invalidate channel')
    }
  })
}

export function getCachedPrice(): any | null {
  // Initialize subscriber on first cache access
  initInvalidationSubscriber()

  if (priceCache && priceCache.expires > Date.now()) {
    return priceCache.data
  }
  return null
}

export function setCachedPrice(data: any) {
  priceCache = { data, expires: Date.now() + PRICE_CACHE_TTL }
}

export function invalidatePriceCache() {
  priceCache = null

  // Broadcast invalidation to all workers via Redis
  const redis = getRedis()
  redis
    .publish('price-cache-invalidate', Date.now().toString())
    .catch((error: any) => {
      console.error('[PriceCache] Redis publish error:', error)
    })
}
