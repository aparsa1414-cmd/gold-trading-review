'use client'

import * as React from 'react'
import { formatDateJalali } from '@/lib/format'

export const DashboardHeader = React.memo(function DashboardHeader({
  requestsError
}: {
  requestsError?: string | null
}) {
  // ✅ FIXED: Removed duplicate useRealTimeCustomerRequests call
  // Error is now passed as prop from parent to prevent duplicate SSE connections

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="gradient-text heading-gold text-xl font-bold sm:text-2xl md:text-3xl">
        داشبورد
      </h1>
      <div className="flex items-center gap-2 sm:gap-3">
        {requestsError && (
          <div className="max-w-[120px] truncate text-[10px] text-red-500 sm:text-xs">
            خطا: {requestsError}
          </div>
        )}
        <div className="whitespace-nowrap text-[11px] text-muted-foreground sm:text-sm">
          {formatDateJalali(new Date().toISOString())}
        </div>
      </div>
    </div>
  )
})
