/**
 * Admin Realtime Requests SSE Endpoint
 *
 * REFACTORED: Event-driven updates instead of DB polling
 *
 * Changes:
 * - Removed 2-second DB polling interval
 * - Updates are now triggered by admin events (NEW_CUSTOMER_REQUEST, REQUEST_PROCESSED)
 * - Heartbeat interval (30s) keeps connection alive without DB access
 * - Initial data fetch on connection (one DB query per connection)
 * - Subsequent updates only on events (one DB query per event)
 *
 * Behavior:
 * 1. On connection: Authenticate admin, fetch initial pending requests, send via SSE
 * 2. On admin event (NEW_CUSTOMER_REQUEST or REQUEST_PROCESSED): Re-fetch pending requests, send updated payload via SSE
 * 3. Heartbeat: Send keep-alive message every 30s (no DB access)
 * 4. Cleanup: Clear heartbeat interval and unsubscribe from events on disconnect
 *
 * Payload shape unchanged: AdminPendingRequestsResult (ok, requests, counts, timestamp)
 */

import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/authz'
import { rateLimitKey } from '@/lib/rate-limit'
import { fetchPendingAdminRequests } from '@/lib/admin-requests'
import { getCorsHeaders } from '@/lib/cors'
import { subscribeAdminEvents } from '@/lib/broadcasters/admin-events'

export const runtime = 'nodejs'

const isDev = process.env.NODE_ENV !== 'production'

// In development, Fast Refresh / StrictMode can briefly create multiple EventSource
// connections to the same SSE endpoint. This registry lets us keep only one active
// stream per admin userId to avoid duplicate listeners and confusing logs.
const devActiveByAdminId: Map<
  string,
  {
    id: string
    close: () => void
  }
> = (globalThis as any).__DEV_ADMIN_REQUESTS_SSE__ ??
  (((globalThis as any).__DEV_ADMIN_REQUESTS_SSE__ = new Map()) as any)

export async function GET(request: Request) {
  let adminUserId: string | null = null
  try {
    const admin = await requireAdmin()
    adminUserId = (admin as any)?.userId ?? null
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  try {
    const rl = await rateLimitKey('realtime:admin:requests', 120, 60)
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: 'rate_limited' },
        { status: 429 }
      )
    }

    const encoder = new TextEncoder()
    let heartbeatIntervalId: NodeJS.Timeout | null = null
    let unsubscribe: (() => void) | null = null
    let closed = false
    let lastPayload: string | null = null
    const connectionId = Math.random().toString(36).slice(2, 8)

    // Dev-only: if we already have an active stream for this admin user, close it.
    if (isDev && adminUserId) {
      const prev = devActiveByAdminId.get(adminUserId)
      if (prev) {
        try {
          prev.close()
        } catch {
          // ignore
        }
      }

      // Mark THIS connection as the latest immediately to avoid races where two
      // GETs arrive before the first stream's start() runs.
      devActiveByAdminId.set(adminUserId, { id: connectionId, close: () => {} })
    }

    const stream = new ReadableStream({
      async start(controller) {
        // Dev-only: if a newer connection replaced us before start() runs, abort.
        if (isDev && adminUserId) {
          const current = devActiveByAdminId.get(adminUserId)
          if (current?.id !== connectionId) {
            console.log(
              `[AdminRequests SSE][dev-dedupe] Aborting older connection (id=${connectionId}) for adminUserId=${adminUserId}`
            )
            try {
              controller.close()
            } catch {}
            closed = true
            return
          }
        }

        const closeNow = () => {
          if (closed) return
          closed = true

          if (heartbeatIntervalId) {
            clearInterval(heartbeatIntervalId)
            heartbeatIntervalId = null
          }

          if (unsubscribe) {
            try {
              unsubscribe()
            } catch {}
            unsubscribe = null
          }

          try {
            controller.close()
          } catch {}
        }

        if (isDev && adminUserId) {
          devActiveByAdminId.set(adminUserId, { id: connectionId, close: closeNow })
        }

        // Send initial connection event
        try {
          controller.enqueue(encoder.encode('event: open\n\n'))
        } catch (e) {
          // Controller may be closed, ignore
        }

        // Fetch and send initial pending requests data (one DB query per connection)
        const pushUpdate = async () => {
          if (closed) return

          try {
            const data = await fetchPendingAdminRequests()
            const payload = JSON.stringify(data)

            // Only send if payload changed (avoid duplicate sends)
            if (payload !== lastPayload) {
              lastPayload = payload
              try {
                controller.enqueue(encoder.encode(`data: ${payload}\n\n`))
              } catch (e) {
                // Controller closed, mark as closed
                closed = true
              }
            }
          } catch (error) {
            console.error(
              '[AdminRequests SSE] Error fetching pending requests:',
              error
            )
            // Don't close stream on error, just log it
          }
        }

        // Send initial data
        // Admin SSE connection established - silent in dev
        await pushUpdate()

        // Subscribe to admin events for event-driven updates
        unsubscribe = subscribeAdminEvents(async (event) => {
          if (closed) return

          try {
            // Send the event directly to the client (for client-side handling if needed)
            const eventPayload = JSON.stringify(event)
            try {
              controller.enqueue(encoder.encode(`event: ${event.type}\n`))
              controller.enqueue(encoder.encode(`data: ${eventPayload}\n\n`))
              // Event sent - silent in dev
            } catch (e) {
              closed = true
              return
            }

            // ✅ FIXED: Await the pushUpdate() to ensure fresh data is sent immediately after the event
            // This prevents race conditions where the event is received but the data isn't
            await pushUpdate()
            // Payload update sent - silent in dev
          } catch (error) {
            console.error(
              '[AdminRequests SSE] Error handling admin event:',
              error
            )
          }
        })

        // Heartbeat interval: keep connection alive without DB access
        // Uses comment-style heartbeat (': heartbeat\n\n') which doesn't trigger event handlers
        heartbeatIntervalId = setInterval(() => {
          if (closed) {
            if (heartbeatIntervalId) {
              clearInterval(heartbeatIntervalId)
              heartbeatIntervalId = null
            }
            return
          }

          try {
            // Send comment-style heartbeat (no DB access, no event handlers triggered)
            controller.enqueue(encoder.encode(': heartbeat\n\n'))
          } catch (e) {
            // Controller closed, stop heartbeat
            closed = true
            if (heartbeatIntervalId) {
              clearInterval(heartbeatIntervalId)
              heartbeatIntervalId = null
            }
            try {
              controller.close()
            } catch {}
          }
        }, 30000) // 30 seconds heartbeat
      },
      cancel() {
        // Cleanup on connection close
        closed = true

        if (heartbeatIntervalId) {
          clearInterval(heartbeatIntervalId)
          heartbeatIntervalId = null
        }

        if (unsubscribe) {
          unsubscribe()
          unsubscribe = null
        }

        if (isDev && adminUserId) {
          const current = devActiveByAdminId.get(adminUserId)
          if (current?.id === connectionId) {
            devActiveByAdminId.delete(adminUserId)
          }
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
        ...getCorsHeaders(request)
      }
    })
  } catch (error) {
    console.error('Realtime admin requests error:', error)
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'server_error'
      },
      { status: 500 }
    )
  }
}
