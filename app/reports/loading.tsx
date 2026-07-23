'use client'

import { TableSkeleton } from '@/components/ui/loading-skeletons'

export default function ReportsLoading() {
  return (
    <div className="container mx-auto py-6">
      <TableSkeleton rows={8} cols={6} />
    </div>
  )
}
