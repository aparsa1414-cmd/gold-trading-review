'use client'

import { memo, useCallback, useMemo } from 'react'
import { PendingOrdersCards } from '@/components/dashboard/pending-orders-cards'
import { OptimizedPendingRequests } from '@/components/dashboard/optimized-pending-requests'
import { useDashboardStore } from '@/stores/dashboard-store'
import { apiFetch } from '@/lib/api'

export const DashboardPendingSection = memo(function DashboardPendingSection() {
  const pending = useDashboardStore((state) => state.pending)
  const dismissTrade = useDashboardStore((state) => state.dismissTrade)
  const setPending = useDashboardStore((state) => state.setPending)

  const handleTradeDismiss = useCallback(
    async (trade: any) => {
      // Acknowledge resolution notification if exists
      if (trade.resolutionNotificationId) {
        try {
          await fetch('/api/customer/resolutions/ack', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: [trade.resolutionNotificationId] })
          })
        } catch (err) {
          console.error('Failed to acknowledge resolution notification', err)
        }
      }
      // Remove from store
      dismissTrade(trade.id)
    },
    [dismissTrade]
  )

  const hasPendingTrades = useMemo(
    () => pending?.trades && pending.trades.length > 0,
    [pending?.trades]
  )
  const hasPendingRequests = useMemo(
    () =>
      (pending?.deposits?.length ?? 0) > 0 ||
      (pending?.withdrawals?.length ?? 0) > 0 ||
      (pending?.transfers?.length ?? 0) > 0,
    [
      pending?.deposits?.length,
      pending?.withdrawals?.length,
      pending?.transfers?.length
    ]
  )

  if (!hasPendingTrades && !hasPendingRequests) return null

  return (
    <>
      {hasPendingTrades && (
        <PendingOrdersCards
          trades={pending.trades}
          onDismiss={handleTradeDismiss}
        />
      )}
      {hasPendingRequests && <OptimizedPendingRequests pending={pending} />}
    </>
  )
})
