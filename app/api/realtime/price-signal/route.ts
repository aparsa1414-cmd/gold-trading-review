import { NextResponse } from 'next/server'
import { subscribePriceUpdates } from '@/lib/broadcasters/price-signal'

export const runtime = 'nodejs'

/**
 * Lightweight SSE endpoint for price update signals
 * Only sends signals (not data) - clients refetch /api/price when signal received
 */
export async function GET() {
  const encoder = new TextEncoder()
  let closed = false

  const stream = new ReadableStream({
    start(controller) {
      try {
        // Send initial connection confirmation
        controller.enqueue(encoder.encode('event: connected\n'))
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: 'connected', timestamp: Date.now() })}\n\n`
          )
        )

        // Subscribe to price update signals
        const unsubscribe = subscribePriceUpdates((signal) => {
          if (closed) return

          try {
            // Send lightweight signal (no heavy data)
            controller.enqueue(encoder.encode('event: price-updated\n'))
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(signal)}\n\n`)
            )
          } catch (error) {
            console.error('Error sending price signal:', error)
            closed = true
            unsubscribe()
            try {
              controller.close()
            } catch {}
          }
        })

        // Cleanup on stream close
        const cleanup = () => {
          if (!closed) {
            closed = true
            unsubscribe()
            try {
              controller.close()
            } catch {}
          }
        }

        // Store cleanup for cancel handler
        ;(controller as any)._cleanup = cleanup
      } catch (error) {
        console.error('Error starting price signal stream:', error)
        closed = true
        try {
          controller.close()
        } catch {}
      }
    },
    cancel() {
      closed = true
      // ✅ FIXED: Call cleanup to unsubscribe listener and prevent memory leaks
      const cleanup = (this as any)?._cleanup
      if (cleanup) {
        cleanup()
      }
    }
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  })
}
