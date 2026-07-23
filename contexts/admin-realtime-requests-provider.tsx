'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { useAdminRealtimeRequests } from '@/hooks/useAdminRealtimeRequests'
import type {
  AdminPendingRequestsResult,
  AdminRequest
} from '@/lib/admin-requests'

type AdminRealtimeRequestsContextType = {
  requests: AdminRequest[]
  counts: {
    trades: number
    deposits: number
    withdrawals: number
    transfers: number
    total: number
  }
  lastUpdate: number
  isConnected: boolean
  error: string | null
  isLoading: boolean
  refresh: () => Promise<void>
  setRequests: (updater: (prev: AdminRequest[]) => AdminRequest[]) => void
  setCounts: (
    updater: (
      prev: AdminRealtimeRequestsContextType['counts']
    ) => AdminRealtimeRequestsContextType['counts']
  ) => void
}

const AdminRealtimeRequestsContext = createContext<
  AdminRealtimeRequestsContextType | undefined
>(undefined)

interface AdminRealtimeRequestsProviderProps {
  children: ReactNode
  initialData?: AdminPendingRequestsResult | null
}

/**
 * Provider that manages admin realtime requests state
 *
 * This is the single source of truth for pending admin requests on the client.
 * - Initial data comes from server-side props
 * - Updates come from SSE via useAdminRealtimeRequests hook
 * - All admin components should consume this context instead of managing their own state
 */
export function AdminRealtimeRequestsProvider({
  children,
  initialData
}: AdminRealtimeRequestsProviderProps) {
  const hookData = useAdminRealtimeRequests(initialData || undefined)

  const contextValue: AdminRealtimeRequestsContextType = {
    requests: hookData.requests,
    counts: hookData.counts,
    lastUpdate: hookData.lastUpdate,
    isConnected: hookData.isConnected,
    error: hookData.error,
    isLoading: hookData.fallbackLoading,
    refresh: hookData.refresh,
    setRequests: hookData.setRequests,
    setCounts: hookData.setCounts
  }

  return (
    <AdminRealtimeRequestsContext.Provider value={contextValue}>
      {children}
    </AdminRealtimeRequestsContext.Provider>
  )
}

/**
 * Hook to access admin realtime requests state
 *
 * @throws Error if used outside AdminRealtimeRequestsProvider
 */
export function useAdminRealtimeRequestsContext() {
  const context = useContext(AdminRealtimeRequestsContext)
  if (!context) {
    throw new Error(
      'useAdminRealtimeRequestsContext must be used within AdminRealtimeRequestsProvider'
    )
  }
  return context
}
