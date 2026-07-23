/**
 * Lightweight price update signal broadcaster
 * Sends signals (not data) to all connected SSE clients when prices are updated
 *
 * ✅ با Redis Pub/Sub: در محیط PM2 cluster، همهٔ workerها به Redis subscribe می‌شوند
 * و هر پیامی که یک worker منتشر کند به همهٔ workerها می‌رسد.
 */

import { invalidatePriceCache } from '@/lib/price-cache'
import { getRedis } from '@/lib/redis'

type PriceSignalListener = (signal: {
  type: 'price-updated'
  timestamp: number
}) => void

// Store all active listeners (SSE connections)
const listeners = new Set<PriceSignalListener>()

// Redis Pub/Sub singleton
let subscriberInitialized = false

/**
 * Local fan-out to all listeners
 */
function broadcastToLocalListeners(signal: {
  type: 'price-updated'
  timestamp: number
}) {
  let successCount = 0
  let errorCount = 0

  listeners.forEach((listener) => {
    try {
      listener(signal)
      successCount++
    } catch (error) {
      errorCount++
      console.error('[PriceSignal] Error delivering signal:', error)
    }
  })

  if (errorCount > 0) {
    console.warn(
      `[PriceSignal] Broadcasted to ${successCount}/${listeners.size} clients (${errorCount} errors)`
    )
  } else if (listeners.size > 0 && process.env.NODE_ENV === 'development') {
    console.log(
      `[PriceSignal] Broadcasted price update to ${listeners.size} clients`
    )
  }
}

/**
 * Initialize Redis subscriber for price updates (call once per process)
 */
export function initPriceSubscriber() {
  if (subscriberInitialized) return
  subscriberInitialized = true

  const redis = getRedis()
  const subscriber = redis.duplicate()

  subscriber.on('message', (channel: string, message: string) => {
    if (channel !== 'price-updates') return

    try {
      const signal = JSON.parse(message)
      // Invalidate local cache
      invalidatePriceCache()

      // Broadcast to local SSE listeners
      broadcastToLocalListeners(signal)
    } catch (error) {
      console.error('[PriceSignal] Error parsing Redis message:', error)
    }
  })

  subscriber.subscribe('price-updates', (err: any) => {
    if (err) {
      console.error('[PriceSignal] Redis subscribe error:', err)
    } else {
      console.log('[PriceSignal] ✅ Subscribed to price-updates channel')
    }
  })
}

/**
 * Broadcast a price update signal to all connected clients
 * This is called after admin updates prices
 */
export function broadcastPriceUpdate() {
  const signal = {
    type: 'price-updated' as const,
    timestamp: Date.now()
  }

  // ✅ FIX: Always invalidate local cache first
  invalidatePriceCache()

  const redis = getRedis()
  const queueEnabled = process.env.QUEUE_ENABLED === 'true'

  if (!queueEnabled) {
    // ✅ FIX: Fallback to local broadcast when Redis is disabled
    broadcastToLocalListeners(signal)
    return
  }

  // Publish to Redis (will be received by all workers)
  redis
    .publish('price-updates', JSON.stringify(signal))
    .then((receiverCount: number) => {
      if (receiverCount === 0) {
        // ✅ FIX: Fallback to local if no Redis subscribers
        broadcastToLocalListeners(signal)
      } else if (process.env.NODE_ENV === 'development') {
        console.log(
          `[PriceSignal] Published to ${receiverCount} Redis subscribers`
        )
      }
    })
    .catch((error: any) => {
      console.error('[PriceSignal] Redis publish error:', error)
      // ✅ FIX: Fallback to local on publish failure
      broadcastToLocalListeners(signal)
    })
}

/**
 * Register a listener (SSE connection) to receive price update signals
 * Returns unsubscribe function
 */
export function subscribePriceUpdates(
  listener: PriceSignalListener
): () => void {
  // Initialize Redis subscriber on first SSE connection
  initPriceSubscriber()

  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Get current number of connected clients
 */
export function getPriceSignalSubscriberCount(): number {
  return listeners.size
}
