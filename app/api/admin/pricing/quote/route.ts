import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import {
  getPriceQuote,
  getEffectiveTradePrice,
  isPricingFormulaSafe
} from '@/lib/pricing'
import { z } from 'zod'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'

export const runtime = 'nodejs'

const overrideConfigSchema = z
  .object({
    mode: z.enum(['SPOT', 'FIXED', 'FORMULA']).optional(),
    formula: z.string().optional().nullable(),
    fixedPrice: z.number().optional().nullable(),
    rates: z.record(z.number()).optional().nullable(),
    buySpread: z.number().optional(),
    sellSpread: z.number().optional(),
    buySpreadType: z.enum(['FIXED', 'PERCENT']).optional(),
    sellSpreadType: z.enum(['FIXED', 'PERCENT']).optional()
  })
  .optional()

const quoteSchema = z.object({
  productId: z.string().min(1, 'productId is required'),
  side: z.enum(['BUY', 'SELL'], { required_error: 'side must be BUY or SELL' }),
  quantity: z.number().positive('quantity must be positive').default(1),
  overrideConfig: overrideConfigSchema
})

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('CONTENT', req, adminId)

    const body = await req.json().catch(() => ({}))
    const parsed = quoteSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: 'invalid_input',
          details: parsed.error.errors.map(
            (e) => `${e.path.join('.')}: ${e.message}`
          )
        },
        { status: 400 }
      )
    }

    const { productId, side, quantity, overrideConfig } = parsed.data

    if (overrideConfig) {
      const fakeConfig = {
        mode: overrideConfig.mode ?? 'FORMULA',
        formula: overrideConfig.formula ?? null,
        fixedPrice: overrideConfig.fixedPrice ?? null,
        rates: overrideConfig.rates ?? {},
        buySpread: overrideConfig.buySpread ?? 0,
        sellSpread: overrideConfig.sellSpread ?? 0,
        buySpreadType: overrideConfig.buySpreadType ?? 'FIXED',
        sellSpreadType: overrideConfig.sellSpreadType ?? 'FIXED',
        available: true,
        side
      }

      const basePrice = Number(overrideConfig.rates?.BASE ?? 0)

      if (fakeConfig.mode === 'FIXED' && fakeConfig.fixedPrice != null) {
        const price = Number(fakeConfig.fixedPrice)
        return NextResponse.json({
          ok: true,
          price,
          total: price * quantity
        })
      }

      if (fakeConfig.mode === 'FORMULA' && fakeConfig.formula) {
        if (!isPricingFormulaSafe(fakeConfig.formula)) {
          return NextResponse.json(
            {
              ok: false,
              error: 'unsafe_formula',
              message:
                'فرمول فقط می‌تواند شامل متغیرها (BASE, LABOR, ...) و عملگرهای ریاضی باشد'
            },
            { status: 400 }
          )
        }
      }

      const result = getEffectiveTradePrice({
        side,
        basePrice,
        buyConfig: side === 'BUY' ? (fakeConfig as any) : null,
        sellConfig: side === 'SELL' ? (fakeConfig as any) : null,
        quantity
      })

      return NextResponse.json({
        ok: true,
        price: result.price,
        total: result.price * quantity
      })
    }

    // Get price quote using the same logic as trades
    const quote = await getPriceQuote({
      productId,
      side,
      quantity
    })

    // Calculate total
    const total = quote.price * quantity

    return NextResponse.json({
      ok: true,
      price: quote.price,
      total: total
    })
  } catch (e: any) {
    const code = String(e?.message || '').toLowerCase()

    // Handle authentication errors
    if (code === 'unauthorized' || code === 'forbidden') {
      return NextResponse.json(
        {
          ok: false,
          error: 'unauthorized',
          message: 'دسترسی غیرمجاز'
        },
        { status: 401 }
      )
    }

    // Handle pricing errors
    if (code === 'unavailable') {
      return NextResponse.json(
        {
          ok: false,
          error: 'unavailable',
          message: 'قیمت‌گذاری برای این محصول و جهت معامله در دسترس نیست'
        },
        { status: 400 }
      )
    }

    if (code === 'product_not_found') {
      return NextResponse.json(
        {
          ok: false,
          error: 'product_not_found',
          message: 'محصول یافت نشد'
        },
        { status: 404 }
      )
    }

    // Generic error
    console.error('Price quote API error:', e)
    return NextResponse.json(
      {
        ok: false,
        error: 'server_error',
        message: 'خطا در محاسبه قیمت'
      },
      { status: 500 }
    )
  }
}
