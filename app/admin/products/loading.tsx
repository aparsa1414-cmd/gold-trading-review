'use client'

import { CardGridSkeleton } from '@/components/ui/loading-skeletons'

export default function ProductsLoading() {
  return <CardGridSkeleton count={6} />
}
