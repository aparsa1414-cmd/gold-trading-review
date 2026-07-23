'use client'

import { CardGridSkeleton } from '@/components/ui/loading-skeletons'

export default function FundsLoading() {
  return (
    <div className="container mx-auto py-6">
      <CardGridSkeleton count={4} />
    </div>
  )
}
