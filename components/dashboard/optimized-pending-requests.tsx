'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import Link from 'next/link'

interface PendingData {
  deposits: any[]
  withdrawals: any[]
  transfers: any[]
  trades: any[]
}

interface PendingRequestsProps {
  pending: PendingData
}

// Memoized pending request item
const PendingItem = React.memo(
  ({ href, label, count }: { href: string; label: string; count: number }) => (
    <Link
      href={href}
      className="rounded-lg border p-2 transition-colors hover:bg-muted dark:border-slate-700 dark:hover:bg-slate-800/40 sm:p-3"
    >
      <div className="text-[11px] text-muted-foreground sm:text-sm">
        {label}
      </div>
      <div className="text-sm font-semibold sm:text-base">{count}</div>
    </Link>
  )
)

PendingItem.displayName = 'PendingItem'

export function OptimizedPendingRequests({ pending }: PendingRequestsProps) {
  // Memoize the pending items to prevent unnecessary re-renders
  const pendingItems = React.useMemo(
    () => [
      { href: '/deposit', label: 'واریزها', count: pending.deposits.length },
      {
        href: '/withdraw',
        label: 'برداشت‌ها',
        count: pending.withdrawals.length
      },
      { href: '/transfer', label: 'حواله‌ها', count: pending.transfers.length },
      { href: '/trade/pending', label: 'معاملات', count: pending.trades.length }
    ],
    [pending]
  )

  return (
    <Card className="rounded-xl p-2.5 dark:border-slate-700 dark:bg-[#0e203f] sm:p-4">
      <div className="mb-2 px-0.5 text-sm font-semibold sm:mb-3 sm:text-lg">
        درخواست‌های در انتظار
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {pendingItems.map((item) => (
          <PendingItem
            key={item.href}
            href={item.href}
            label={item.label}
            count={item.count}
          />
        ))}
      </div>
    </Card>
  )
}
