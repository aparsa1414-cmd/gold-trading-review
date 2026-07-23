import { NextResponse } from 'next/server'
import { getPriceQuote } from '@/lib/pricing'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const PricingQuoteSchema = z.object({
  productId: z.string().min(1),
  side: z.enum(['BUY', 'SELL']),
  quantity: z.number().positive().finite().optional(),
}).strict()

export const runtime = 'nodejs'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const productId = searchParams.get('productId')
    const side = searchParams.get('side') as 'BUY' | 'SELL'
    const quantity = searchParams.get('quantity')

    if (!productId || !side) {
      return NextResponse.json(
        { ok: false, error: 'missing_params' },
        { status: 400 }
      )
    }

    const quote = await getPriceQuote({
      productId,
      side,
      quantity: quantity ? Number(quantity) : undefined
    })

    return NextResponse.json({
      ok: true,
      price: quote.price,
      components: quote.components
    })
  } catch (e: any) {
    const code = String(e?.message || '').toLowerCase()
    if (code === 'unavailable') {
      return NextResponse.json(
        { ok: false, error: 'unavailable' },
        { status: 400 }
      )
    }
    if (code === 'product_not_found') {
      return NextResponse.json(
        { ok: false, error: 'product_not_found' },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const raw = await req.json().catch(() => ({}))
    const parsed = PricingQuoteSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { productId, side, quantity } = parsed.data

    const quote = await getPriceQuote({
      productId,
      side,
      quantity
    })

    return NextResponse.json({
      ok: true,
      price: quote.price,
      components: quote.components
    })
  } catch (e: any) {
    const code = String(e?.message || '').toLowerCase()
    if (code === 'unavailable') {
      return NextResponse.json(
        { ok: false, error: 'unavailable' },
        { status: 400 }
      )
    }
    if (code === 'product_not_found') {
      return NextResponse.json(
        { ok: false, error: 'product_not_found' },
        { status: 404 }
      )
    }
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}
