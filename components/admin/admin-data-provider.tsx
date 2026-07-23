'use client'
import * as React from 'react'
import type { PlatformSettings } from '@/lib/settings'

export interface AdminNotificationsData {
  ok: boolean
  notifications: Array<{
    id: string
    type: string
    title: string
    description?: string
    link?: string
    createdAt: Date
    read: boolean
  }>
  counts: {
    unread: number
    pending: number
    expired: number
    suspicious: number
  }
}

interface AdminDataContextValue {
  settings: PlatformSettings | null
  notifications: AdminNotificationsData | null
  setSettings: (settings: PlatformSettings | null) => void
  setNotifications: (notifications: AdminNotificationsData | null) => void
}

const AdminDataContext = React.createContext<AdminDataContextValue>({
  settings: null,
  notifications: null,
  setSettings: () => {},
  setNotifications: () => {}
})

export function useAdminData() {
  return React.useContext(AdminDataContext)
}

/**
 * Provider that makes admin settings and notifications available to all admin page components
 * via React Context, eliminating the need for each component to fetch them separately.
 */
export function AdminDataProvider({
  children,
  initialSettings,
  initialNotifications
}: {
  children: React.ReactNode
  initialSettings: PlatformSettings | null
  initialNotifications: AdminNotificationsData | null
}) {
  // Settings and notifications are provided as-is from server
  // They can be updated client-side if needed (e.g., after mutations)
  const [settings, setSettings] = React.useState<PlatformSettings | null>(
    initialSettings
  )
  const [notifications, setNotifications] =
    React.useState<AdminNotificationsData | null>(initialNotifications)

  const value = React.useMemo(
    () => ({
      settings,
      notifications,
      setSettings,
      setNotifications
    }),
    [settings, notifications]
  )

  return (
    <AdminDataContext.Provider value={value}>
      {children}
    </AdminDataContext.Provider>
  )
}
