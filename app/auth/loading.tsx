'use client'

import { Spinner } from '@/components/ui/spinner'

export default function AuthLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Spinner size="xl" variant="gold" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
          در حال بارگذاری...
        </p>
      </div>
    </div>
  )
}
