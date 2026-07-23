/**
 * Admin events broadcaster
 * Sends real-time events to admin panel when customer requests are created or processed
 *
 * ✅ با Redis Pub/Sub: در محیط PM2 cluster، همهٔ workerها به Redis subscribe می‌شوند
 */

import { getRedis } from '@/lib/redis'

export type AdminEvent =
  | {
      type: 'NEW_CUSTOMER_REQUEST'
      requestId: string
      userId: string
      requestType: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
      timestamp: number
    }
  | {
      type: 'REQUEST_PROCESSED'
      requestId: string
      userId: string
      requestType: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
      action: 'approve' | 'reject'
      timestamp: number
    }

type AdminEventListener = (event: AdminEvent) => void

// Store all active listeners (SSE connections)
const listeners = new Set<AdminEventListener>()
const listenerIds = new Map<AdminEventListener, string>()

// Redis Pub/Sub singleton
let subscriberInitialized = false

/**
 * Local fan-out to all admin listeners
 */
function broadcastToLocalListeners(event: AdminEvent) {
  if (listeners.size === 0) {
    console.warn(
      `[AdminEvents] ⚠️ No active admin SSE connections. Event ${event.type} for ${event.requestId} will not be delivered in real-time.`
    )
    return
  }

  let successCount = 0
  let errorCount = 0

  listeners.forEach((listener) => {
    try {
      listener(event)
      successCount++
    } catch (error) {
      errorCount++
      console.error('[AdminEvents] Error broadcasting event:', error)
    }
  })

  if (errorCount > 0) {
    console.warn(
      `[AdminEvents] Broadcasted to ${successCount}/${listeners.size} admins (${errorCount} errors)`
    )
  }
}

/**
 * Initialize Redis subscriber for admin events (call once per process)
 */
export function initAdminSubscriber() {
  if (subscriberInitialized) return
  subscriberInitialized = true

  const redis = getRedis()
  const subscriber = redis.duplicate()

  subscriber.on('message', (channel: string, message: string) => {
    if (channel !== 'admin-events') return

    try {
      const event = JSON.parse(message) as AdminEvent

      // Invalidate caches for remote events only
      Promise.all([
        import('@/lib/admin-requests')
          .then((m) => m.invalidatePendingAdminRequestsCache())
          .catch(() => {}),
        import('@/app/api/admin/requests/route')
          .then((m) => {
            if ('invalidateAdminRequestsCache' in m) {
              m.invalidateAdminRequestsCache()
            }
          })
          .catch(() => {})
      ]).catch(() => {})

      // Broadcast to local SSE listeners
      broadcastToLocalListeners(event)
    } catch (error) {
      console.error('[AdminEvents] Error parsing Redis message:', error)
    }
  })

  subscriber.subscribe('admin-events', (err: any) => {
    if (err) {
      console.error('[AdminEvents] Redis subscribe error:', err)
    } else {
      console.log('[AdminEvents] ✅ Subscribed to admin-events channel')
    }
  })
}

/**
 * Broadcast a new customer request event to all connected admin clients
 * This is called after a customer creates a trade, deposit, withdrawal, or transfer
 */
export function broadcastToAdmins(event: AdminEvent) {
  // ✅ FIX: Invalidate caches locally before publishing
  Promise.all([
    import('@/lib/admin-requests')
      .then((m) => m.invalidatePendingAdminRequestsCache())
      .catch(() => {}),
    import('@/app/api/admin/requests/route')
      .then((m) => {
        if ('invalidateAdminRequestsCache' in m) {
          m.invalidateAdminRequestsCache()
        }
      })
      .catch(() => {})
  ]).catch((error) => {
    console.error('[AdminEvents] Failed to invalidate cache:', error)
  })

  const redis = getRedis()
  const queueEnabled = process.env.QUEUE_ENABLED === 'true'

  if (!queueEnabled) {
    // ✅ FIX: Fallback to local broadcast when Redis is disabled
    broadcastToLocalListeners(event)
    return
  }

  // Publish to Redis (will be received by all workers)
  redis
    .publish('admin-events', JSON.stringify(event))
    .then((receiverCount: number) => {
      if (receiverCount === 0) {
        // ✅ FIX: Fallback to local if no Redis subscribers
        broadcastToLocalListeners(event)
      }
    })
    .catch((error: any) => {
      console.error('[AdminEvents] Redis publish error:', error)
      // ✅ FIX: Fallback to local on publish failure
      broadcastToLocalListeners(event)
    })
}

/**
 * Register a listener (SSE connection) to receive admin events
 * Returns unsubscribe function
 */
export function subscribeAdminEvents(listener: AdminEventListener): () => void {
  // Initialize Redis subscriber on first SSE connection
  initAdminSubscriber()

  const id = Math.random().toString(36).slice(2, 8)
  listeners.add(listener)
  listenerIds.set(listener, id)
  console.log(
    `[AdminEvents] ✅ Admin SSE connection registered (id=${id}). Total connections: ${listeners.size}`
  )
  return () => {
    listeners.delete(listener)
    const removedId = listenerIds.get(listener) ?? id
    listenerIds.delete(listener)
    console.log(
      `[AdminEvents] ❌ Admin SSE connection removed (id=${removedId}). Remaining connections: ${listeners.size}`
    )
  }
}

/**
 * Get current number of connected admin clients
 */
export function getAdminEventSubscriberCount(): number {
  return listeners.size
}
