/**
 * Customer events broadcaster
 * Sends real-time events to customer dashboard when their requests are created, approved, or rejected
 *
 * ✅ با Redis Pub/Sub: در محیط PM2 cluster، همهٔ workerها به Redis subscribe می‌شوند
 */

import { getRedis } from '@/lib/redis'

export type CustomerEvent =
  | {
      type: 'REQUEST_CREATED'
      requestId: string
      requestType: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
      timestamp: number
    }
  | {
      type: 'REQUEST_APPROVED' | 'REQUEST_REJECTED' | 'REQUEST_EXPIRED'
      requestId: string
      requestType: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
      timestamp: number
    }

export type CustomerEventListener = (event: CustomerEvent) => void

// Store listeners per user: Map<userId, Set<listener>>
const listenersByUser = new Map<string, Set<CustomerEventListener>>()

// Redis Pub/Sub singleton
let subscriberInitialized = false

/**
 * Local fan-out to listeners for a specific user
 */
function broadcastToLocalListeners(userId: string, event: CustomerEvent) {
  const set = listenersByUser.get(userId)
  if (!set || set.size === 0) return

  let successCount = 0
  let errorCount = 0

  for (const listener of set) {
    try {
      listener(event)
      successCount++
    } catch (err) {
      errorCount++
      console.error('[CustomerEvents] listener error for user', userId, err)
    }
  }

  if (errorCount > 0) {
    console.warn(
      `[CustomerEvents] Broadcasted to ${successCount}/${set.size} listeners for user ${userId} (${errorCount} errors)`
    )
  } else if (set.size > 0 && process.env.NODE_ENV === 'development') {
    console.log(
      `[CustomerEvents] Broadcasted ${event.type} to ${set.size} listeners for user ${userId}:`,
      event.requestId
    )
  }
}

function invalidateCustomerDataCaches(userId: string) {
  import('@/app/api/pending/route')
    .then((m) => {
      if ('invalidatePendingCache' in m) {
        ;(m as any).invalidatePendingCache(userId)
      }
    })
    .catch(() => {})

  import('@/app/api/realtime/stream/route')
    .then((m) => {
      if ('invalidateCustomerRequestsCache' in m) {
        ;(m as any).invalidateCustomerRequestsCache(userId)
      }
    })
    .catch(() => {})

  import('@/app/api/customer/requests/route')
    .then((m) => {
      if ('invalidateCustomerPendingRequestsCache' in m) {
        ;(m as any).invalidateCustomerPendingRequestsCache(userId)
      }
    })
    .catch(() => {})

  import('@/app/api/dashboard/balance/route')
    .then((m) => {
      if ('invalidateBalanceCache' in m) {
        ;(m as any).invalidateBalanceCache(userId)
      }
    })
    .catch(() => {})

  import('@/app/api/realtime/user/route')
    .then((m) => {
      if ('invalidateRealtimeUserCache' in m) {
        ;(m as any).invalidateRealtimeUserCache(userId)
      }
    })
    .catch(() => {})
}

/**
 * Initialize Redis subscriber for customer events (call once per process)
 */
export function initCustomerSubscriber() {
  if (subscriberInitialized) return
  subscriberInitialized = true

  const redis = getRedis()
  const subscriber = redis.duplicate()

  // ✅ FIX: Use pmessage for pattern subscriptions
  subscriber.on('pmessage', (pattern: string, channel: string, message: string) => {
    if (!channel.startsWith('customer-events:')) return

    try {
      const userId = channel.replace('customer-events:', '')
      const event = JSON.parse(message) as CustomerEvent

      invalidateCustomerDataCaches(userId)

      // Broadcast to local SSE listeners for this user
      broadcastToLocalListeners(userId, event)
    } catch (error) {
      console.error('[CustomerEvents] Error parsing Redis message:', error)
    }
  })

  subscriber.psubscribe('customer-events:*', (err: any) => {
    if (err) {
      console.error('[CustomerEvents] Redis psubscribe error:', err)
    } else {
      console.log('[CustomerEvents] ✅ Subscribed to customer-events:* pattern')
    }
  })
}

/**
 * Subscribe to customer events for a specific user
 * Returns unsubscribe function
 */
export function subscribeCustomerEvents(
  userId: string,
  listener: CustomerEventListener
): () => void {
  // Initialize Redis subscriber on first SSE connection
  initCustomerSubscriber()

  let set = listenersByUser.get(userId)
  if (!set) {
    set = new Set()
    listenersByUser.set(userId, set)
  }
  set.add(listener)

  return () => {
    const current = listenersByUser.get(userId)
    if (!current) return
    current.delete(listener)
    if (current.size === 0) {
      listenersByUser.delete(userId)
    }
  }
}

/**
 * Broadcast an event to a specific customer
 * This is called when:
 * - Customer creates a request (REQUEST_CREATED)
 * - Admin approves/rejects a request (REQUEST_APPROVED / REQUEST_REJECTED)
 */
export function broadcastToCustomer(userId: string, event: CustomerEvent) {
  invalidateCustomerDataCaches(userId)

  const redis = getRedis()
  const queueEnabled = process.env.QUEUE_ENABLED === 'true'

  if (!queueEnabled) {
    // ✅ FIX: Fallback to local broadcast when Redis is disabled
    broadcastToLocalListeners(userId, event)
    return
  }

  // Publish to Redis on user-specific channel
  redis
    .publish(`customer-events:${userId}`, JSON.stringify(event))
    .then((receiverCount: number) => {
      if (receiverCount === 0) {
        // ✅ FIX: Fallback to local if no Redis subscribers
        broadcastToLocalListeners(userId, event)
      } else if (process.env.NODE_ENV === 'development') {
        console.log(
          `[CustomerEvents] Published ${event.type} to ${receiverCount} Redis subscribers for user ${userId}`
        )
      }
    })
    .catch((error: any) => {
      console.error('[CustomerEvents] Redis publish error:', error)
      // ✅ FIX: Fallback to local on publish failure
      broadcastToLocalListeners(userId, event)
    })
}

/**
 * Get current number of connected customer clients for a user
 */
export function getCustomerEventSubscriberCount(userId: string): number {
  return listenersByUser.get(userId)?.size || 0
}

/**
 * Get total number of users with active listeners
 */
export function getTotalCustomerSubscribers(): number {
  return listenersByUser.size
}
