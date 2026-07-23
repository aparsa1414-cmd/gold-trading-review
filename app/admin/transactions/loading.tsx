'use client'

import { TableSkeleton } from '@/components/ui/loading-skeletons'

export default function TransactionsLoading() {
  return <TableSkeleton rows={10} cols={7} />
}
