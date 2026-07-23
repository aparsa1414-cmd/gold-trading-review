import { useEffect, useState, useCallback, useRef } from 'react'
import { usePriceUpdateSignal } from './usePriceUpdateSignal'

export type PriceTick = {
  symbol: string
  buy: number
  sell: number
  ts: number
}

// ✅ FIXED: Minimum polling interval to prevent spam (3 seconds) - only if enabled
const MIN_POLL_INTERVAL = 3000

export function usePriceFeed(options?: {
  enabled?: boolean
  pollMs?: number
  enableSignal?: boolean
}) {
  const [tick, setTick] = useState<PriceTick | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ✅ HARDENED: Multiple guards to prevent re-fetch loops
  const fetchingRef = useRef(false) // Track in-flight requests to prevent duplicates
  const hasFetchedRef = useRef(false) // Track if initial fetch has happened
  const mountedRef = useRef(true) // Track if component is mounted
  const lastFetchTimeRef = useRef(0) // Track last fetch time for debouncing
  const debounceMs = 1000 // Minimum time between fetches (1 second)

  // ✅ FIXED: Default behavior - only fetch once on mount (no polling)
  // Polling only happens if explicitly enabled
  const enabled = options?.enabled === true
  const pollMs = options?.pollMs
  const actualPollMs =
    enabled && pollMs ? Math.max(pollMs, MIN_POLL_INTERVAL) : 0
  const enableSignal = options?.enableSignal !== false // Default: true

  const fetchOnce = useCallback(async () => {
    // ✅ HARDENED: Multiple guards to prevent duplicate fetches
    // Guard 1: Prevent if already fetching
    if (fetchingRef.current) {
      return
    }

    // Guard 2: Prevent if component is unmounted
    if (!mountedRef.current) {
      return
    }

    // Guard 3: Debounce - prevent rapid successive calls
    const now = Date.now()
    const timeSinceLastFetch = now - lastFetchTimeRef.current
    if (timeSinceLastFetch < debounceMs) {
      return
    }

    try {
      fetchingRef.current = true
      lastFetchTimeRef.current = now
      setLoading(true)
      // ✅ FIXED: Use default cache to respect server Cache-Control headers
      // Server now sends Cache-Control: public, s-maxage=5, stale-while-revalidate=10
      // Client will respect these headers and benefit from CDN/browser caching
      const res = await fetch('/api/price', {
        cache: 'default',
        next: { revalidate: 5 } // Next.js revalidation (works in client components via Next.js fetch polyfill)
      })
      if (!res.ok) throw new Error('Failed to fetch price')

      try {
        const data = await res.json()

        // Handle new API format with prices object
        if (data.prices && typeof data.prices === 'object') {
          // Find the first product with both buy and sell prices
          const firstProduct = Object.values(data.prices).find(
            (product: any) => product.buy && product.sell
          ) as any

          if (firstProduct) {
            const priceTick: PriceTick = {
              symbol: firstProduct.product?.symbol || 'GOLD',
              buy: firstProduct.buy,
              sell: firstProduct.sell,
              ts: data.ts || Date.now()
            }
            setTick(priceTick)
            setError(null)
          } else {
            setError('No valid price data found')
          }
        } else if (data.buy && data.sell) {
          // Handle old API format
          const priceTick: PriceTick = {
            symbol: data.symbol || 'GOLD',
            buy: data.buy,
            sell: data.sell,
            ts: data.ts || Date.now()
          }
          setTick(priceTick)
          setError(null)
        } else {
          setError('Invalid price data format')
        }
      } catch (jsonError) {
        console.error('Error parsing price JSON:', jsonError)
        setError('Invalid price data received')
      }
    } catch (e: any) {
      setError(e?.message ?? 'Unknown error')
    } finally {
      setLoading(false)
      fetchingRef.current = false
    }
  }, [])

  // ✅ FIXED: Listen for price update signals and refetch when signal received
  usePriceUpdateSignal(fetchOnce, enableSignal)

  // ✅ HARDENED: Mount/unmount tracking
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // ✅ HARDENED: Initial fetch only once on mount, polling only if enabled
  useEffect(() => {
    // Guard: Only fetch once on initial mount
    if (hasFetchedRef.current) {
      return
    }

    let timer: number | undefined

    // ✅ FIXED: Always fetch once on mount (default behavior)
    fetchOnce()
    hasFetchedRef.current = true

    // ✅ FIXED: Only start polling if explicitly enabled
    if (actualPollMs > 0) {
      timer = window.setInterval(fetchOnce, actualPollMs)
    }

    return () => {
      if (timer) window.clearInterval(timer)
    }
    // ✅ HARDENED: Only depend on actualPollMs - fetchOnce is stable and guarded
    // This effect should only re-run if polling interval changes
  }, [actualPollMs]) // eslint-disable-line react-hooks/exhaustive-deps

  return { tick, loading, error }
}
