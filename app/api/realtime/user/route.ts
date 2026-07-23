import { auth } from '@/auth'
import prisma from '@/lib/prisma'
import { getCashBalance, getAllAssetBalances } from '@/lib/finance'
import { logSSE } from '@/lib/log-helpers'
import { InMemoryCache } from '@/lib/api-cache'
import { getCorsHeaders } from '@/lib/cors'

export const runtime = 'nodejs'

// Short-lived snapshot cache to dedupe concurrent polling across multiple SSE connections.
const realtimeUserSnapshotCache = new InMemoryCache<any>(5000)

/**
 * Invalidate the snapshot cache for a specific user.
 * Called by customer-events broadcaster after approve/reject so the next poll gets fresh data.
 */
export function invalidateRealtimeUserCache(userId: string) {
  realtimeUserSnapshotCache.invalidate(`realtimeUser:${userId}`)
}

async function getUserRealtimeSnapshot(userId: string) {
  const cacheKey = `realtimeUser:${userId}`
  const cached = realtimeUserSnapshotCache.get(cacheKey)
  if (cached) return cached

  const [cash, products, lastTx] = await Promise.all([
    getCashBalance(userId),
    prisma.product.findMany({ where: { isActive: true }, select: { symbol: true } }),
    prisma.transaction.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, type: true, amount: true, createdAt: true }
    })
  ])

  const symbols = products.map((p: { symbol: string }) => p.symbol)
  const assetSummary = await getAllAssetBalances(userId, symbols)

  const snapshot = { cash, assetSummary, lastTx }
  realtimeUserSnapshotCache.set(cacheKey, snapshot)
  return snapshot
}

function snapshotSignature(snapshot: any): string {
  const cash = Number(snapshot?.cash ?? 0)
  const lastTxId = snapshot?.lastTx?.id ?? ''
  const assets: Record<string, number> = snapshot?.assetSummary ?? {}
  const keys = Object.keys(assets).sort()
  const assetsSig = keys.map((k) => `${k}=${Number(assets[k] ?? 0)}`).join('|')
  return `${cash}|${lastTxId}|${assetsSig}`
}

function createRealtimeStream(userId: string, request: Request) {
  let closed = false
  let lastSig: string | null = null
  let intervalId: ReturnType<typeof setInterval> | null = null
  let heartbeatIntervalId: ReturnType<typeof setInterval> | null = null

  // ✅ HARDENED: Reduced log noise - only in development
  logSSE('New connection', userId)

  // ✅ FIXED: Use Web Streams API compatible with Next.js 15 and Edge runtime
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder()

      // ✅ FIXED: Send initial connection event
      try {
        controller.enqueue(encoder.encode('event: connected\n'))
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}\n\n`
          )
        )
      } catch (e) {
        // Ignore if controller is already closed
      }

      // ✅ FIXED: Heartbeat to prevent ERR_INCOMPLETE_CHUNKED_ENCODING
      // Send ping every 45 seconds to keep connection alive (increased for less overhead)
      heartbeatIntervalId = setInterval(() => {
        if (closed) {
          if (heartbeatIntervalId) {
            clearInterval(heartbeatIntervalId)
            heartbeatIntervalId = null
          }
          return
        }

        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'))
          // ✅ HARDENED: Reduced log noise - only in development
          // logSSE('Heartbeat sent to', userId) // حذف لاگ heartbeat برای کاهش noise
        } catch (e) {
          // Controller closed, stop heartbeat
          closed = true
          if (heartbeatIntervalId) {
            clearInterval(heartbeatIntervalId)
            heartbeatIntervalId = null
          }
          if (intervalId) {
            clearInterval(intervalId)
            intervalId = null
          }
          try {
            controller.close()
          } catch {}
        }
      }, 45000) // 45 seconds heartbeat (increased from 30)

      const push = async () => {
        if (closed) return

        try {
          const newData = await getUserRealtimeSnapshot(userId)
          const sig = snapshotSignature(newData)

          // Only send if data changed AND controller is not closed
          if (sig !== lastSig) {
            try {
              const payload = JSON.stringify(newData)
              // ✅ FIXED: Use Uint8Array for better compatibility
              const chunk = encoder.encode(`data: ${payload}\n\n`)
              controller.enqueue(chunk)
              lastSig = sig
              // ✅ HARDENED: Reduced log noise - only in development
              logSSE('Data pushed to', userId)
            } catch (enqueueError) {
              // Controller is closed, stop the interval
              closed = true
              if (intervalId) {
                clearInterval(intervalId)
                intervalId = null
              }
              if (heartbeatIntervalId) {
                clearInterval(heartbeatIntervalId)
                heartbeatIntervalId = null
              }
              try {
                controller.close()
              } catch {}
            }
          }
        } catch (error) {
          console.error('Realtime stream error:', error)
          // Don't close stream on error, just log it
          // Only close if it's a critical error
          if (error instanceof Error && error.message.includes('closed')) {
            closed = true
            if (intervalId) {
              clearInterval(intervalId)
              intervalId = null
            }
            if (heartbeatIntervalId) {
              clearInterval(heartbeatIntervalId)
              heartbeatIntervalId = null
            }
            try {
              controller.close()
            } catch {}
          }
        }
      }

      // Initial data
      push()

      // Update every 15 seconds (increased for less DB load)
      intervalId = setInterval(push, 15000)
    },
    cancel() {
      // ✅ FIXED: Proper cleanup to prevent memory leaks
      closed = true
      // ✅ HARDENED: Reduced log noise - only in development
      logSSE('Connection closed', userId)
      if (intervalId) {
        clearInterval(intervalId)
        intervalId = null
      }
      if (heartbeatIntervalId) {
        clearInterval(heartbeatIntervalId)
        heartbeatIntervalId = null
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // Disable nginx buffering
      ...getCorsHeaders(request)
    }
  })
}

export async function GET(request: Request) {
  try {
    const session = await auth()

    // ✅ CRITICAL: Reject safely if no session or no user ID
    if (!session || !session.user) {
      // ✅ DEBUG: Log unauthorized access attempts
      const ip =
        request.headers.get('x-forwarded-for') ||
        request.headers.get('x-real-ip') ||
        'unknown'
      console.warn('⚠️ Realtime called without valid session:', {
        hasSession: !!session,
        hasUser: !!session?.user,
        ip,
        userAgent:
          request.headers.get('user-agent')?.substring(0, 50) || 'unknown'
      })

      return new Response(
        JSON.stringify({ ok: false, error: 'unauthorized' }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        }
      )
    }

    // Fast path for authenticated users
    let userId =
      (session as any)?.userId ||
      (session as any)?.user?.id ||
      (session?.user as any)?.id

    // ✅ CRITICAL: Ensure userId exists and is a valid string
    if (!userId || typeof userId !== 'string' || userId.trim() === '') {
      // ✅ DEBUG: Log invalid userId attempts
      const ip =
        request.headers.get('x-forwarded-for') ||
        request.headers.get('x-real-ip') ||
        'unknown'
      console.warn('⚠️ Realtime called without valid userId:', {
        hasSession: !!session,
        hasUser: !!session?.user,
        userId,
        userIdType: typeof userId,
        ip,
        userAgent:
          request.headers.get('user-agent')?.substring(0, 50) || 'unknown'
      })

      return new Response(
        JSON.stringify({ ok: false, error: 'unauthorized' }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' }
        }
      )
    }

    return createRealtimeStream(userId, request)
  } catch (error) {
    console.error('Realtime API error:', error)
    // ✅ CRITICAL: Return safe error response, no crashes
    return new Response(JSON.stringify({ ok: false, error: 'server_error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}
