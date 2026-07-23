import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { getQuotesForProducts } from '@/lib/trading-data'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const PricingBulkSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(500),
}).strict()

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const session = await auth()
    const userId = (session as any)?.userId || (session as any)?.user?.id
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }

    const raw = await req.json().catch(() => ({}))
    const parsed = PricingBulkSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }

    const results = await getQuotesForProducts(parsed.data.ids)

    return NextResponse.json({ ok: true, quotes: results })
  } catch (e: any) {
    console.error('Bulk pricing API error:', e)
    const message = e?.message ?? ''
    if (message === 'FORBIDDEN') {
      return NextResponse.json(
        { ok: false, error: 'forbidden' },
        { status: 403 }
      )
    }
    if (message === 'UNAUTHORIZED') {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}
