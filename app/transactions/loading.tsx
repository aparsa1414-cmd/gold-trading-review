'use client'

import { TableSkeleton } from '@/components/ui/loading-skeletons'

export default function TransactionsLoading() {
  return (
    <div className="container mx-auto py-6">
      <TableSkeleton rows={10} cols={5} />
    </div>
  )
}
