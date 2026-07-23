import prisma from '@/lib/prisma'
import { unstable_cache } from 'next/cache'
import { getPriceQuote } from '@/lib/pricing'

export interface TradingProductSummary {
  id: string
  name: string
  symbol: string
  unit: string
  minOrderQty: number | null
}

export interface QuoteSide {
  available: boolean
  price?: number
  updatedAt?: string
}

export interface ProductQuotes {
  BUY?: QuoteSide
  SELL?: QuoteSide
}

const DEFAULT_BUY_PRICE = 2500
const DEFAULT_SELL_PRICE = DEFAULT_BUY_PRICE + 100

/**
 * Unified helper to get product quotes using getPriceQuote (single source of truth)
 *
 * This function wraps getPriceQuote() to produce the ProductQuotes structure
 * expected by customer-facing APIs (/api/pricing/[id], /api/pricing/bulk)
 *
 * @param productId - Product ID to get quotes for
 * @returns ProductQuotes with BUY and/or SELL quotes, matching existing API contract
 */
export async function getUnifiedProductQuotes(
  productId: string
): Promise<ProductQuotes> {
  const quotes: ProductQuotes = {}

  // Get BUY quote (shop sells to customer - higher price)
  try {
    const buyQuote = await getPriceQuote({
      productId,
      side: 'BUY',
      quantity: 1 // Use quantity 1 for quote display
    })
    quotes.BUY = {
      available: true,
      price: buyQuote.price,
      updatedAt: buyQuote.updatedAt
    }
  } catch (err: any) {
    // If BUY price is not available, mark as unavailable
    // This handles 'unavailable', 'product_not_found', and other errors
    const errorCode = String(err?.message || '').toLowerCase()
    if (errorCode === 'product_not_found') {
      // Product doesn't exist - return empty quotes
      return {}
    }
    // For 'unavailable' or other errors, mark as unavailable
    quotes.BUY = {
      available: false
      // price field omitted to match existing behavior
    } as QuoteSide
  }

  // Get SELL quote (shop buys from customer - lower price)
  try {
    const sellQuote = await getPriceQuote({
      productId,
      side: 'SELL',
      quantity: 1 // Use quantity 1 for quote display
    })
    quotes.SELL = {
      available: true,
      price: sellQuote.price,
      updatedAt: sellQuote.updatedAt
    }
  } catch (err: any) {
    // If SELL price is not available, mark as unavailable
    const errorCode = String(err?.message || '').toLowerCase()
    if (errorCode === 'product_not_found') {
      // Product doesn't exist - return empty quotes (already handled above)
      return quotes
    }
    // For 'unavailable' or other errors, mark as unavailable
    quotes.SELL = {
      available: false
      // price field omitted to match existing behavior
    } as QuoteSide
  }

  // If no quotes available (both failed), return default prices to match existing behavior
  if (!quotes.BUY?.available && !quotes.SELL?.available) {
    quotes.BUY = { available: true, price: DEFAULT_BUY_PRICE }
    quotes.SELL = { available: true, price: DEFAULT_SELL_PRICE }
  }

  return quotes
}

export async function getActiveTradingProducts(): Promise<
  TradingProductSummary[]
> {
  // ✅ FIXED: استفاده از cache برای سرعت بیشتر
  const getCachedProducts = unstable_cache(
    async () => {
      const products = await prisma.product.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, symbol: true, unit: true, minOrderQty: true }
      })

      return products.map((p) => ({
        id: p.id,
        name: p.name,
        symbol: p.symbol,
        unit: p.unit ?? 'GRAM',
        minOrderQty:
          p.minOrderQty === null || p.minOrderQty === undefined
            ? null
            : typeof (p.minOrderQty as any).toNumber === 'function'
              ? (p.minOrderQty as any).toNumber()
              : Number(p.minOrderQty as any) || 0
      }))
    },
    ['active-trading-products'],
    { revalidate: 60 } // Cache for 60 seconds
  )

  return getCachedProducts()
}

export async function getQuotesForProducts(
  productIds: string[]
): Promise<Record<string, ProductQuotes>> {
  if (!productIds.length) {
    return {}
  }

  // ✅ FIXED: استفاده از cache برای سرعت بیشتر
  // ✅ REFACTORED: Now uses getUnifiedProductQuotes which calls getPriceQuote (single source of truth)
  const getCachedQuotes = unstable_cache(
    async (ids: string[]) => {
      const results: Record<string, ProductQuotes> = {}

      // Use Promise.all for parallel execution
      await Promise.all(
        ids.map(async (id) => {
          try {
            results[id] = await getUnifiedProductQuotes(id)
          } catch (err) {
            // If something goes wrong, set to default quotes to match previous behavior
            console.error(`Error getting quotes for product ${id}:`, err)
            results[id] = {
              BUY: { available: true, price: DEFAULT_BUY_PRICE },
              SELL: { available: true, price: DEFAULT_SELL_PRICE }
            }
          }
        })
      )

      return results
    },
    ['product-quotes'],
    { revalidate: 30 } // Cache for 30 seconds (quotes change more frequently)
  )

  // ✅ FIXED: Sort productIds for consistent cache key
  const sortedIds = [...productIds].sort()
  return getCachedQuotes(sortedIds)
}
