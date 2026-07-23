'use client'

import { FormSkeleton } from '@/components/ui/loading-skeletons'

export default function DepositLoading() {
  return (
    <div className="container mx-auto max-w-2xl py-6">
      <FormSkeleton fields={4} />
    </div>
  )
}
