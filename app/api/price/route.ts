import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { getCachedPrice, setCachedPrice } from '@/lib/price-cache'
import { getPriceQuote } from '@/lib/pricing'

export { invalidatePriceCache } from '@/lib/price-cache'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
  'CDN-Cache-Control': 'public, s-maxage=5',
  'Vercel-CDN-Cache-Control': 'public, s-maxage=5'
}

/**
 * Get prices for all active products through the central pricing engine.
 * Extracted as a pure async function for testability.
 */
export async function getAllProductPrices(): Promise<{
  prices: Record<string, { buy?: number; sell?: number; product?: any }>
}> {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    select: { id: true, name: true, symbol: true }
  })

  const prices: Record<
    string,
    { buy?: number; sell?: number; product?: any }
  > = {}

  await Promise.all(
    products.map(async (product) => {
      prices[product.id] = { product }

      const [buyQuote, sellQuote] = await Promise.all([
        getPriceQuote({ productId: product.id, side: 'BUY' }).catch(() => null),
        getPriceQuote({ productId: product.id, side: 'SELL' }).catch(() => null)
      ])

      if (buyQuote) prices[product.id].buy = buyQuote.price
      if (sellQuote) prices[product.id].sell = sellQuote.price
    })
  )

  return { prices }
}

export async function GET() {
  try {
    const cached = getCachedPrice()
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          ...CACHE_HEADERS,
          'X-Cache': 'HIT'
        }
      })
    }

    if (process.env.SKIP_DB_DURING_BUILD === '1' || !process.env.DATABASE_URL) {
      const payload = {
        prices: {},
        ts: Date.now(),
        source: 'mock'
      }
      setCachedPrice(payload)
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
          'X-Cache': 'MISS'
        }
      })
    }

    const { prices } = await getAllProductPrices()

    if (Object.keys(prices).length === 0) {
      const bid = 2500 + Math.random() * 10
      const ask = bid + 2
      const payload = {
        symbol: 'XAUUSD',
        buy: ask,
        sell: bid,
        ts: Date.now(),
        source: 'mock'
      }
      setCachedPrice(payload)
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
          'X-Cache': 'MISS'
        }
      })
    }

    const payload = {
      prices,
      ts: Date.now(),
      source: 'database'
    }
    setCachedPrice(payload)

    return NextResponse.json(payload, {
      headers: {
        ...CACHE_HEADERS,
        'X-Cache': 'MISS'
      }
    })
  } catch (error) {
    console.error('Price API error:', error)
    if (process.env.NODE_ENV !== 'production') {
      const bid = 2500 + Math.random() * 10
      const ask = bid + 2
      const payload = {
        symbol: 'XAUUSD',
        buy: ask,
        sell: bid,
        ts: Date.now(),
        source: 'mock',
        error: 'Database error'
      }
      setCachedPrice(payload)
      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': 'public, s-maxage=5, stale-while-revalidate=10',
          'X-Cache': 'MISS'
        }
      })
    }
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}
