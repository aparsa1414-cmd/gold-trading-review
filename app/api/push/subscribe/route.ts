import { NextRequest } from 'next/server'
import { getRedis } from '@/lib/redis'
import { rateLimiter } from '@/lib/rate-limit'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const PushSubscribeSchema = z.object({
  endpoint: z.string().url().min(1),
  keys: z.object({
    auth: z.string().min(1),
    p256dh: z.string().min(1),
  }).optional(),
}).passthrough()

export async function POST(req: NextRequest) {
  try {
    // Per-IP rate limit: 10 requests / minute
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || req.headers.get('x-real-ip')
      || 'unknown'
    if (rateLimiter.check(`push:${ip}`, 10, 60_000)) {
      return new Response(JSON.stringify({ ok: false, error: 'rate_limited' }), { status: 429 })
    }

    // Origin validation: reject requests from unexpected origins
    const origin = req.headers.get('origin')
    const host = req.headers.get('host')
    if (origin && host) {
      try {
        if (new URL(origin).host !== host) {
          return new Response(JSON.stringify({ ok: false, error: 'invalid_origin' }), { status: 403 })
        }
      } catch {
        return new Response(JSON.stringify({ ok: false, error: 'invalid_origin' }), { status: 403 })
      }
    }

    const raw = await req.json().catch(() => ({}))
    const rawLength = JSON.stringify(raw).length
    if (rawLength > 4096) {
      return new Response(JSON.stringify({ ok: false, error: 'payload_too_large' }), { status: 400 })
    }
    const parsed = PushSubscribeSchema.safeParse(raw)
    if (!parsed.success) {
      return new Response(JSON.stringify({ ok: false, error: 'invalid' }), { status: 400 })
    }
    const body = parsed.data
    const redisDisabled =
      process.env.QUEUE_ENABLED !== 'true' || !process.env.REDIS_URL
    if (!redisDisabled) {
      const redis = getRedis()
      await redis.set(`webpush:${body.endpoint}`, JSON.stringify(body), 'EX', 30 * 24 * 60 * 60)
    }
    return Response.json({ ok: true })
  } catch (e) {
    return new Response(JSON.stringify({ ok: false }), { status: 500 })
  }
}
