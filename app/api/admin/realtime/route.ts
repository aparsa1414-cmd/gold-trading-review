import { requireAdmin } from '@/lib/authz'

export const runtime = 'nodejs'

export async function GET() {
  await requireAdmin()
  let closed = false
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder()
      try {
        controller.enqueue(encoder.encode('event: open\n\n'))
      } catch {}
      const interval = setInterval(() => {
        if (closed) return
        try {
          const payload = JSON.stringify({
            type: 'HEALTH',
            ts: Date.now(),
            status: 'ok'
          })
          controller.enqueue(encoder.encode(`data: ${payload}\n\n`))
        } catch {
          // likely closed
        }
      }, 5000)
      return () => {
        closed = true
        clearInterval(interval)
      }
    }
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    }
  })
}
