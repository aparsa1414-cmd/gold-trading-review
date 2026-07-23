'use client'
import * as React from 'react'
import { SkeletonRequestList } from '@/components/ui/skeleton-loaders'
import { AdminRealtimeRequestsProvider } from '@/contexts/admin-realtime-requests-provider'
import { AdminRequestsClient } from './admin-requests-client'
import type { AdminPendingRequestsResult } from '@/lib/admin-requests'

interface AdminRequestsWrapperProps {
  initialData: AdminPendingRequestsResult
}

/**
 * Wrapper that provides realtime admin requests context
 * This is the single source of truth for admin requests on the /admin/requests page
 */
export function AdminRequestsWrapper({
  initialData
}: AdminRequestsWrapperProps) {
  const [mounted, setMounted] = React.useState(false)
  
  React.useEffect(() => {
    setMounted(true)
  }, [])
  
  // Show skeleton until mounted
  if (!mounted) {
    return <SkeletonRequestList count={6} />
  }
  
  return (
    <AdminRealtimeRequestsProvider initialData={initialData}>
      <AdminRequestsClient />
    </AdminRealtimeRequestsProvider>
  )
}
