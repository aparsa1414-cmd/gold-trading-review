'use client'

import * as React from 'react'
import { useEventSource } from '@/hooks/useEventSource'
import type {
  AdminPendingRequestsResult,
  AdminRequest
} from '@/lib/admin-requests'

// ✅ FIXED: Type for NEW_CUSTOMER_REQUEST event
type AdminEvent =
  | AdminPendingRequestsResult
  | {
      type: 'NEW_CUSTOMER_REQUEST'
      requestId: string
      userId: string
      requestType?: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
      timestamp: number
    }
  | {
      type: 'REQUEST_PROCESSED'
      requestId: string
      userId: string
      requestType?: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
      action?: 'approve' | 'reject'
      timestamp: number
    }

type Counts = AdminPendingRequestsResult['counts']

const emptyCounts: Counts = {
  trades: 0,
  deposits: 0,
  withdrawals: 0,
  transfers: 0,
  total: 0
}

// ✅ FIXED: Fallback polling interval (10 ثانیه) برای اطمینان از بروزرسانی حتی اگر SSE دچار مشکل شود
const FALLBACK_POLL_INTERVAL = 10000

const isDev = process.env.NODE_ENV !== 'production'

export function useAdminRealtimeRequests(
  initial?: AdminPendingRequestsResult | null
) {
  // Step 1: All useState hooks first
  const [requests, setRequests] = React.useState<AdminRequest[]>(
    initial?.requests ?? []
  )
  const [counts, setCounts] = React.useState<Counts>(
    initial?.counts ?? emptyCounts
  )
  const [lastUpdate, setLastUpdate] = React.useState<number>(
    initial?.timestamp ?? Date.now()
  )
  const [fallbackLoading, setFallbackLoading] = React.useState(false)

  // ✅ FIXED: Track pending event to trigger refresh if full payload doesn't arrive
  const pendingEventRef = React.useRef<{
    requestId: string
    timestamp: number
  } | null>(null)
  const pendingEventTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)

  // Step 2: Get **admin** session for SSE connection via dedicated endpoint
  const [adminSessionStatus, setAdminSessionStatus] = React.useState<
    'loading' | 'authenticated' | 'unauthenticated'
  >('loading')
  const [adminUserId, setAdminUserId] = React.useState<string | null>(null)

  // ✅ IMPORTANT: If the server already provided initial admin data, we know the user
  // passed admin auth on the server. In that case, don't block SSE/polling on the
  // dedicated admin-session cookie check (some deployments may fall back to a different session).
  const hasBootstrappedAdminData = Boolean(initial?.ok)
  const effectiveSessionStatus = hasBootstrappedAdminData
    ? 'authenticated'
    : adminSessionStatus
  const effectiveSessionUserId = hasBootstrappedAdminData
    ? '__admin__'
    : adminUserId

  React.useEffect(() => {
    let cancelled = false

    async function fetchAdminSession() {
      try {
        const res = await fetch('/api/auth/admin/session', {
          method: 'GET',
          cache: 'no-store'
        })

        if (cancelled) return

        if (!res.ok) {
          setAdminSessionStatus('unauthenticated')
          setAdminUserId(null)
          return
        }

        const data = await res.json().catch(() => ({ user: null }))
        const userId = (data?.user?.id ?? null) as string | null

        if (userId && typeof userId === 'string' && userId.trim() !== '') {
          setAdminSessionStatus('authenticated')
          setAdminUserId(userId)
        } else {
          setAdminSessionStatus('unauthenticated')
          setAdminUserId(null)
        }
      } catch {
        if (cancelled) return
        setAdminSessionStatus('unauthenticated')
        setAdminUserId(null)
      }
    }

    fetchAdminSession()

    return () => {
      cancelled = true
    }
  }, [])

  // Step 3: Other hooks that don't depend on refresh
  const { data, error, open } = useEventSource<AdminEvent>(
    '/api/realtime/admin/requests',
    {
      sessionStatus: effectiveSessionStatus,
      sessionUserId: effectiveSessionUserId
    }
  )

  // Step 4: Define refresh callback BEFORE any useEffect that uses it
  // ✅ FIXED: This must be defined before any code that references refresh
  // State setters from useState are stable and don't need to be in dependency array
  const refresh = React.useCallback(async () => {
    try {
      setFallbackLoading(true)
      const res = await fetch('/api/admin/requests', {
        cache: 'no-store'
      })
      const json = (await res.json()) as
        | AdminPendingRequestsResult
        | { ok: false }
      if (res.ok && (json as AdminPendingRequestsResult).ok) {
        const payload = json as AdminPendingRequestsResult
        setRequests(payload.requests)
        setCounts(payload.counts)
        setLastUpdate(payload.timestamp ?? Date.now())
      }
    } catch {
      // ✅ Silent fail for network errors - prevents console spam
    } finally {
      setFallbackLoading(false)
    }
  }, [])

  // Step 5: useEffect hooks that may reference refresh
  React.useEffect(() => {
    if (initial) {
      setRequests(initial.requests)
      setCounts(initial.counts)
      setLastUpdate(initial.timestamp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ✅ FIXED: Fallback polling only when SSE is disconnected
  React.useEffect(() => {
    if (effectiveSessionStatus !== 'authenticated') return

    // If SSE is connected, rely on SSE updates (no polling)
    if (open) {
      return
    }

    // Initial fetch to sync state
    refresh()

    const intervalId = setInterval(() => {
      refresh()
    }, FALLBACK_POLL_INTERVAL)

    return () => {
      clearInterval(intervalId)
    }
  }, [effectiveSessionStatus, refresh, open])

  // Handle data updates from SSE
  // The SSE endpoint now sends full payload updates on events (event-driven, no polling)
  // Heartbeat messages use comment-style format and don't trigger this handler
  React.useEffect(() => {
    if (!data || typeof data !== 'object') return

    // Handle full payload updates (with 'ok' property)
    if ('ok' in data && data.ok) {
      const payload = data as AdminPendingRequestsResult
      // Normal data update (full payload from SSE)
      // This is sent: 1) on initial connection, 2) after admin events (NEW_CUSTOMER_REQUEST, etc.)
      setRequests(payload.requests)
      setCounts(payload.counts)
      setLastUpdate(payload.timestamp)

      // ✅ FIXED: Clear pending event timeout if full payload received
      if (pendingEventTimeoutRef.current) {
        clearTimeout(pendingEventTimeoutRef.current)
        pendingEventTimeoutRef.current = null
      }
      pendingEventRef.current = null
      return
    }

    // Handle NEW_CUSTOMER_REQUEST events
    // The SSE endpoint sends the event first, then immediately sends a full payload update
    if ('type' in data && data.type === 'NEW_CUSTOMER_REQUEST') {
      const event = data as {
        type: 'NEW_CUSTOMER_REQUEST'
        requestId: string
        userId: string
        timestamp: number
      }

      // ✅ FIXED: Set a timeout to trigger refresh if full payload doesn't arrive within 3 seconds
      // This handles cases where the SSE stream is working but the full payload is lost
      pendingEventRef.current = {
        requestId: event.requestId,
        timestamp: event.timestamp
      }

      if (pendingEventTimeoutRef.current) {
        clearTimeout(pendingEventTimeoutRef.current)
      }

      pendingEventTimeoutRef.current = setTimeout(() => {
        if (pendingEventRef.current?.requestId === event.requestId) {
          refresh()
          pendingEventRef.current = null
        }
      }, 3000)
      return
    }

    if ('type' in data && data.type === 'REQUEST_PROCESSED') {
      const event = data as {
        type: 'REQUEST_PROCESSED'
        requestId: string
        userId: string
        requestType?: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
        action?: 'approve' | 'reject'
        timestamp: number
      }

      pendingEventRef.current = {
        requestId: event.requestId,
        timestamp: event.timestamp
      }

      if (pendingEventTimeoutRef.current) {
        clearTimeout(pendingEventTimeoutRef.current)
      }

      pendingEventTimeoutRef.current = setTimeout(() => {
        if (pendingEventRef.current?.requestId === event.requestId) {
          refresh()
          pendingEventRef.current = null
        }
      }, 3000)
    }
  }, [data, refresh])

  // Cleanup timeout on unmount
  React.useEffect(() => {
    return () => {
      if (pendingEventTimeoutRef.current) {
        clearTimeout(pendingEventTimeoutRef.current)
      }
    }
  }, [])

  return {
    requests,
    counts,
    lastUpdate,
    isConnected: open,
    error,
    refresh,
    fallbackLoading,
    setRequests,
    setCounts
  }
}
