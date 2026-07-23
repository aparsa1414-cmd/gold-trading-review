'use client'

import { TableSkeleton } from '@/components/ui/loading-skeletons'

export default function InventoryLoading() {
  return <TableSkeleton rows={8} cols={5} />
}
