'use client'

import { useEffect, useRef, useState } from 'react'

/**
 * Lightweight hook to listen for price update signals via SSE
 * When signal received, calls refetch function to update prices
 *
 * @param refetch - Function to call when price update signal is received
 * @param enabled - Whether to enable the signal listener (default: true)
 */
export function usePriceUpdateSignal(
  refetch: () => void | Promise<void>,
  enabled: boolean = true
) {
  const refetchRef = useRef(refetch)
  const eventSourceRef = useRef<EventSource | null>(null)
  const mountedRef = useRef(true)

  // Keep refetch function up to date
  useEffect(() => {
    refetchRef.current = refetch
  }, [refetch])

  useEffect(() => {
    if (!enabled) {
      // Clean up if disabled
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
      return
    }

    mountedRef.current = true

    // Connect to price signal SSE endpoint
    const eventSource = new EventSource('/api/realtime/price-signal')
    eventSourceRef.current = eventSource

    eventSource.onopen = () => {
      if (mountedRef.current) {
        setIsConnected(true)
        if (process.env.NODE_ENV === 'development') {
          console.log('[PriceSignal] Connected to price update signals')
        }
      }
    }

    eventSource.addEventListener('price-updated', (event) => {
      if (!mountedRef.current) return

      try {
        const data = JSON.parse(event.data)
        if (data.type === 'price-updated') {
          // Call refetch function to update prices
          refetchRef.current()
        }
      } catch (error) {
        console.error('[PriceSignal] Error parsing signal:', error)
      }
    })

    eventSource.onerror = (error) => {
      if (!mountedRef.current) return

      const readyState = eventSource.readyState
      setIsConnected(readyState === EventSource.OPEN)

      if (readyState === EventSource.CLOSED) {
        // EventSource will auto-reconnect, only log in dev
        if (process.env.NODE_ENV === 'development') {
          console.warn(
            '[PriceSignal] Connection closed, will reconnect automatically'
          )
        }
      }
    }

    return () => {
      mountedRef.current = false
      if (eventSourceRef.current) {
        eventSourceRef.current.close()
        eventSourceRef.current = null
      }
    }
  }, [enabled])

  // ✅ FIXED: Use state to track connection status (refs can be stale)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    if (!enabled) {
      setIsConnected(false)
      return
    }

    const eventSource = eventSourceRef.current
    if (!eventSource) {
      setIsConnected(false)
      return
    }

    // Update state based on current readyState
    setIsConnected(eventSource.readyState === EventSource.OPEN)

    // Update on open/error events
    const onOpen = () => setIsConnected(true)
    const onError = () => setIsConnected(false)

    eventSource.addEventListener('open', onOpen)
    eventSource.addEventListener('error', onError)

    return () => {
      eventSource.removeEventListener('open', onOpen)
      eventSource.removeEventListener('error', onError)
    }
  }, [enabled])

  return {
    isConnected
  }
}
