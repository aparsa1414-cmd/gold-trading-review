'use client'

import { TableSkeleton } from '@/components/ui/loading-skeletons'

export default function RequestsLoading() {
  return <TableSkeleton rows={10} cols={6} />
}
