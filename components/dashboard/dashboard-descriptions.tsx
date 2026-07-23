'use client'

import * as React from 'react'
import { Card } from '@/components/ui/card'
import { useDashboardStore } from '@/stores/dashboard-store'

export const DashboardDescriptions = React.memo(
  function DashboardDescriptions() {
    const descriptions = useDashboardStore((state) => state.descriptions)

    if (!descriptions || descriptions.length === 0) return null

    return (
      <div className="space-y-3 sm:space-y-4">
        {descriptions.map((description) => (
          <Card
            key={description.id}
            className="hover-golden p-4 dark:border-slate-700 dark:bg-[#0e203f] sm:p-6"
          >
            <h3 className="mb-2 text-lg font-semibold text-amber-600 dark:text-amber-400 sm:mb-3 sm:text-xl">
              {description.title}
            </h3>
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground sm:text-base">
              {description.content}
            </div>
          </Card>
        ))}
      </div>
    )
  }
)
