'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useSession } from 'next-auth/react'

interface CustomerRequest {
  id: string
  type: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXECUTED'
  createdAt: string
  note?: string

  // Trade specific fields
  productName?: string
  productSymbol?: string
  side?: 'BUY' | 'SELL'
  quantity?: number
  price?: number

  // Transaction specific fields
  amount?: number
  bank?: string
  trackingNumber?: string
  recipientPhone?: string
}

interface RealTimeCustomerRequestsData {
  requests: CustomerRequest[]
  timestamp: number
}

// ✅ FIXED: Global singleton using globalThis to survive Fast Refresh and Hot Reload
const globalObj = globalThis as any

if (!globalObj.__CUSTOMER_REQUESTS_SSE__) {
  globalObj.__CUSTOMER_REQUESTS_SSE__ = {
    eventSource: null,
    listeners: new Set<
      (requests: CustomerRequest[], timestamp: number) => void
    >(),
    connectionId: null
  }
}

const globalCustomerRequestsSse = globalObj.__CUSTOMER_REQUESTS_SSE__ as {
  eventSource: EventSource | null
  listeners: Set<(requests: CustomerRequest[], timestamp: number) => void>
  connectionId: string | null
}

const isDev = process.env.NODE_ENV !== 'production'

export function useRealTimeCustomerRequests() {
  const [requests, setRequests] = useState<CustomerRequest[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdate, setLastUpdate] = useState<number>(Date.now())
  const isMountedRef = useRef(true)

  // ✅ FIXED: Generate connectionId once per hook instance
  const connectionIdRef = useRef<string>(Math.random().toString(36).slice(2, 8))
  const connectionId = connectionIdRef.current

  // ✅ CRITICAL: Check session before connecting
  const { data: session, status: sessionStatus } = useSession()
  const userId =
    (session?.user as any)?.id || (session?.user as any)?.userId || null
  const canConnect =
    sessionStatus === 'authenticated' && userId && typeof userId === 'string'

  // ✅ FIXED: Subscribe to global EventSource
  // ✅ CRITICAL: Memoize listener to prevent re-creation on every render
  const updateListener = useCallback(
    (newRequests: CustomerRequest[], timestamp: number) => {
      if (isMountedRef.current) {
        setRequests(newRequests)
        setLastUpdate(timestamp)
      }
    },
    []
  ) // Empty deps - listener function should be stable

  // ✅ FIXED: Memoize connection logic with stable dependencies
  const connectToRequestsStream = useCallback(() => {
    // ✅ CRITICAL: Don't connect if not authenticated
    if (!canConnect) {
      return
    }

    // ✅ FIXED: Use singleton EventSource - only create if doesn't exist
    if (
      globalCustomerRequestsSse.eventSource &&
      globalCustomerRequestsSse.eventSource.readyState !== EventSource.CLOSED
    ) {
      // Already connected, just add this listener
      globalCustomerRequestsSse.listeners.add(updateListener)
      setIsConnected(true)
      return
    }

    try {
      // ✅ FIXED: Create singleton EventSource only once
      if (!globalCustomerRequestsSse.connectionId) {
        globalCustomerRequestsSse.connectionId = Math.random()
          .toString(36)
          .slice(2, 8)
      }
      if (isDev) console.log('[SSE CONNECT]', globalCustomerRequestsSse.connectionId)

      globalCustomerRequestsSse.eventSource = new EventSource(
        '/api/realtime/stream'
      )
      globalCustomerRequestsSse.listeners.add(updateListener)

      globalCustomerRequestsSse.eventSource.onopen = () => {
        setIsConnected(true)
        setError(null)
        if (isDev) console.log('[SSE] Connected to real-time stream')
      }

      globalCustomerRequestsSse.eventSource.onmessage = (event) => {
        try {
          // ✅ FIXED: Filter events by type
          const message = JSON.parse(event.data)
          if (message.type === 'requests' && message.payload) {
            const data = message.payload as RealTimeCustomerRequestsData
            if (data && typeof data === 'object') {
              // ✅ FIXED: Notify all listeners
              globalCustomerRequestsSse.listeners.forEach((listener) => {
                try {
                  listener(
                    Array.isArray(data.requests) ? data.requests : [],
                    typeof data.timestamp === 'number'
                      ? data.timestamp
                      : Date.now()
                  )
                } catch (err) {
                  console.error('[SSE] Error in listener:', err)
                }
              })

              // ✅ NEW: Dispatch window event when approved/rejected requests are detected
              if (data.requests) {
                const hasApprovedOrRejected = data.requests.some(
                  (r) =>
                    r.status === 'EXECUTED' ||
                    r.status === 'REJECTED' ||
                    r.status === 'CONFIRMED' ||
                    r.status === 'APPROVED'
                )
                if (hasApprovedOrRejected && typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('request-approved'))
                }
              }
            }
          }
        } catch (parseError) {
          console.error(
            '[SSE] Error parsing customer requests data:',
            parseError
          )
          setError('خطا در دریافت داده‌های درخواست‌ها')
        }
      }

      globalCustomerRequestsSse.eventSource.onerror = () => {
        const readyState = globalCustomerRequestsSse.eventSource?.readyState

        if (readyState === EventSource.CLOSED) {
          setIsConnected(false)
          if (isDev) console.warn('[SSE] Stream connection closed unexpectedly')

          // Cleanup global connection
          if (globalCustomerRequestsSse.eventSource) {
            try {
              globalCustomerRequestsSse.eventSource.close()
            } catch (e) {
              // Ignore
            }
            globalCustomerRequestsSse.eventSource = null
            globalCustomerRequestsSse.connectionId = null
            globalCustomerRequestsSse.listeners.clear()
          }
        } else if (readyState === EventSource.CONNECTING) {
          setIsConnected(false)
        }
      }
    } catch (error) {
      console.error('[SSE] Error creating EventSource:', error)
      setError('خطا در ایجاد اتصال')
      globalCustomerRequestsSse.eventSource = null
      globalCustomerRequestsSse.connectionId = null
    }
  }, [canConnect, updateListener]) // ✅ FIXED: Dependencies are stable (canConnect from session, updateListener memoized)

  // ✅ CRITICAL FIX: Effect should only run when auth state (canConnect/userId) changes
  // Use ref to track previous auth state to prevent unnecessary re-subscriptions
  const prevCanConnectRef = useRef(canConnect)
  const prevUserIdRef = useRef(userId)

  useEffect(() => {
    isMountedRef.current = true

    // ✅ CRITICAL: Only reconnect if auth state actually changed
    const authStateChanged =
      prevCanConnectRef.current !== canConnect ||
      prevUserIdRef.current !== userId
    prevCanConnectRef.current = canConnect
    prevUserIdRef.current = userId || null

    // ✅ CRITICAL: Only connect when authenticated
    if (!canConnect) {
      setIsConnected(false)
      // Remove this listener from global set
      globalCustomerRequestsSse.listeners.delete(updateListener)
      return
    }

    // ✅ FIXED: Only call connectToRequestsStream if auth state changed or not already connected
    // This prevents re-subscription on every render
    if (
      authStateChanged ||
      !globalCustomerRequestsSse.eventSource ||
      globalCustomerRequestsSse.eventSource.readyState === EventSource.CLOSED
    ) {
      connectToRequestsStream()
    } else {
      // Already connected, just ensure listener is registered
      globalCustomerRequestsSse.listeners.add(updateListener)
      setIsConnected(true)
    }

    return () => {
      isMountedRef.current = false
      setIsConnected(false)

      if (isDev) console.log('[SSE DISCONNECT]', connectionId)

      // ✅ FIXED: Remove this listener from global set
      globalCustomerRequestsSse.listeners.delete(updateListener)

      // ✅ FIXED: Only close global EventSource if no listeners remain
      if (
        globalCustomerRequestsSse.listeners.size === 0 &&
        globalCustomerRequestsSse.eventSource
      ) {
        try {
          globalCustomerRequestsSse.eventSource.close()
          globalCustomerRequestsSse.eventSource = null
          globalCustomerRequestsSse.connectionId = null
          if (isDev)
            console.log('[SSE] Connection closed - no listeners remaining')
        } catch (e) {
          // Ignore cleanup errors
        }
      }
    }
    // ✅ CRITICAL: Only depend on canConnect and userId - these should be stable after initial auth
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canConnect, userId, connectToRequestsStream, updateListener]) // ✅ FIXED: Include all dependencies but use refs to prevent loops

  // Fallback function to get requests via regular API call
  const refreshRequests = useCallback(async () => {
    try {
      const response = await fetch('/api/customer/requests', {
        cache: 'no-store'
      })
      const data = await response.json()

      if (data.ok) {
        setRequests(data.requests || [])
        setLastUpdate(Date.now())
      } else {
        setError('خطا در بارگذاری درخواست‌ها')
      }
    } catch (error) {
      console.error('Error refreshing customer requests:', error)
      setError('خطا در بارگذاری درخواست‌ها')
    }
  }, [])

  return {
    requests,
    isConnected,
    error,
    lastUpdate,
    refreshRequests
  }
}
