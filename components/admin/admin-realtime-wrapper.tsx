'use client'
import * as React from 'react'
import { useAdminRealtimeRequests } from '@/hooks/useAdminRealtimeRequests'
import type { AdminPendingRequestsResult } from '@/lib/admin-requests'

interface AdminRealtimeWrapperProps {
  initialPending?: AdminPendingRequestsResult | null
  onDataChange: (data: ReturnType<typeof useAdminRealtimeRequests>) => void
}

export function AdminRealtimeWrapper({
  initialPending,
  onDataChange
}: AdminRealtimeWrapperProps) {
  const hookData = useAdminRealtimeRequests(initialPending || undefined)
  const onDataChangeRef = React.useRef(onDataChange)
  const lastDataRef = React.useRef<string>('')
  const prevHookDataRef = React.useRef(hookData)

  // ✅ FIXED: Update ref when callback changes
  React.useEffect(() => {
    onDataChangeRef.current = onDataChange
  }, [onDataChange])

  // ✅ FIXED: فقط زمانی update کن که داده واقعاً تغییر کرده باشد
  React.useLayoutEffect(() => {
    const current = hookData
    const prev = prevHookDataRef.current

    // Create a stable key from the data to detect actual changes
    const requestsIds = current.requests
      .map((r) => r.id)
      .sort()
      .join(',')
    const prevRequestsIds = prev.requests
      .map((r) => r.id)
      .sort()
      .join(',')
    const countsStr = JSON.stringify(current.counts)
    const prevCountsStr = JSON.stringify(prev.counts)

    const dataKey = `${current.requests.length}-${current.counts.total}-${current.isConnected}-${current.lastUpdate}-${requestsIds}-${countsStr}`

    // Only call onDataChange if data actually changed
    if (dataKey !== lastDataRef.current) {
      lastDataRef.current = dataKey
      prevHookDataRef.current = current
      onDataChangeRef.current(current)
    } else {
      prevHookDataRef.current = current
    }
    // ✅ FIXED: فقط primitive values در dependency array
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hookData.requests.length,
    hookData.counts.total,
    hookData.isConnected,
    hookData.lastUpdate,
    hookData.error,
    hookData.fallbackLoading
  ])

  return null
}
