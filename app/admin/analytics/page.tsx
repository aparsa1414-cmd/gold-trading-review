import { Suspense } from 'react'
import { getAdminAnalyticsData } from '@/lib/admin-analytics-data'
import { AnalyticsClient } from '@/components/admin/analytics-client'
import { Spinner } from '@/components/ui/spinner'

export const dynamic = 'force-dynamic'

async function AnalyticsContent() {
  // Fetch initial data server-side
  const initialData = await getAdminAnalyticsData('30d')

  return <AnalyticsClient initialData={initialData} />
}

export default function AdminAnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spinner />
        </div>
      }
    >
      <AnalyticsContent />
    </Suspense>
  )
}
