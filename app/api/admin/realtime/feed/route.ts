import { requireAdmin } from '@/lib/authz'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'

export async function GET() {
  try {
    await requireAdmin()
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' }
    })
  }

  let lastTs = new Date(Date.now() - 60_000)
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder()
      controller.enqueue(enc.encode('event: open\n\n'))
      const interval = setInterval(async () => {
        try {
          const items = await prisma.activity.findMany({
            where: { createdAt: { gt: lastTs } },
            orderBy: { createdAt: 'asc' },
            take: 50
          })
          if (items.length) {
            lastTs = items[items.length - 1].createdAt
            for (const it of items) {
              const payload = JSON.stringify({
                type: it.action,
                at: it.createdAt,
                meta: it.meta,
                entity: it.entity,
                entityId: it.entityId
              })
              controller.enqueue(enc.encode(`data: ${payload}\n\n`))
            }
          }
        } catch {}
      }, 3000)
      return () => clearInterval(interval)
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
