import { NextResponse } from 'next/server'
import { getUnifiedProductQuotes } from '@/lib/trading-data'

export const runtime = 'nodejs'

/**
 * GET /api/pricing/[id]
 *
 * ✅ REFACTORED: Now uses getUnifiedProductQuotes which calls getPriceQuote (single source of truth)
 * - Removed duplicate manual pricing calculation logic
 * - Maintains backward compatibility with existing response shapes
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const resolvedParams = await params
  try {
    const url = new URL(req.url)
    const sideParam = url.searchParams.get('side')?.toUpperCase()
    const { id: productId } = resolvedParams

    // Get quotes using unified helper (which uses getPriceQuote internally)
    const quotes = await getUnifiedProductQuotes(productId)

    // Return specific side if requested (matching existing behavior)
    if (sideParam === 'BUY' && quotes.BUY) {
      return NextResponse.json({
        ok: true,
        available: quotes.BUY.available,
        quote: { price: quotes.BUY.price }
      })
    }

    if (sideParam === 'SELL' && quotes.SELL) {
      return NextResponse.json({
        ok: true,
        available: quotes.SELL.available,
        quote: { price: quotes.SELL.price }
      })
    }

    // Return both BUY and SELL (matching existing response shape)
    return NextResponse.json({
      ok: true,
      quotes
    })
  } catch (e: any) {
    console.error('Pricing API error:', e)
    return NextResponse.json(
      { ok: false, error: e?.message ?? 'error' },
      { status: 400 }
    )
  }
}
