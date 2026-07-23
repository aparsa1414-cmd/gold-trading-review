'use client'

import { useState, useEffect, useCallback } from 'react'
import { usePriceFeed } from './usePriceFeed'

export interface ProductPrice {
  buy?: number
  sell?: number
  product?: {
    id: string
    name: string
    symbol: string
  }
  lastUpdate?: number
}

/**
 * @deprecated This hook is deprecated. Use usePriceFeed() instead for simple price fetching.
 * This wrapper maintains backward compatibility but removes EventSource/SSE for prices.
 * Prices are now fetched once on mount (no realtime updates needed).
 */
export function useRealTimePrices() {
  const [prices, setPrices] = useState<Record<string, ProductPrice>>({})
  const [lastUpdate, setLastUpdate] = useState<number>(Date.now())

  // ✅ FIXED: Use simple price feed (no realtime, no EventSource)
  // Fetch prices once on mount - no polling, no SSE
  const { tick, error } = usePriceFeed() // Default: fetch once, no polling

  // Convert tick to prices format for backward compatibility
  useEffect(() => {
    if (tick) {
      // Convert single tick to prices object format
      const productId = 'default' // Use default product ID
      setPrices({
        [productId]: {
          buy: tick.buy,
          sell: tick.sell,
          product: {
            id: productId,
            name: tick.symbol,
            symbol: tick.symbol
          },
          lastUpdate: tick.ts
        }
      })
      setLastUpdate(tick.ts)
    }
  }, [tick])

  // Fallback function to get prices via regular API call
  // ✅ FIXED: Use default cache to respect server Cache-Control headers
  const refreshPrices = useCallback(async () => {
    try {
      const response = await fetch('/api/price', {
        cache: 'default',
        next: { revalidate: 5 } // Next.js revalidation
      })
      if (response.ok) {
        const data = await response.json()
        if (data.prices) {
          setPrices(data.prices)
          setLastUpdate(data.ts || Date.now())
        }
      }
    } catch (error) {
      console.error('Error refreshing prices:', error)
    }
  }, [])

  return {
    prices,
    lastUpdate,
    isConnected: false, // ✅ FIXED: No realtime connection for prices
    error,
    refreshPrices
  }
}
