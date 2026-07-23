'use client'

import { FormSkeleton } from '@/components/ui/loading-skeletons'

export default function TransferLoading() {
  return (
    <div className="container mx-auto max-w-2xl py-6">
      <FormSkeleton fields={5} />
    </div>
  )
}
