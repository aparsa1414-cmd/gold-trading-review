'use client'
import * as React from 'react'
import { useToast } from '@/hooks/use-toast'
import { useAdminData } from '@/components/admin/admin-data-provider'

export interface AdminNotification {
  id: string
  type:
    | 'pending_request'
    | 'expired_request'
    | 'suspicious_activity'
    | 'system_error'
    | 'info'
  title: string
  description: string
  link?: string
  createdAt: Date
  read: boolean
}

/**
 * Hook to manage admin notifications.
 * If initialNotifications are provided via AdminDataProvider context, uses those instead of fetching.
 * This eliminates redundant API calls when notifications are already fetched at the layout level.
 */
export function useAdminNotifications() {
  const { toast } = useToast()
  const { notifications: contextNotifications } = useAdminData()

  // Initialize from context if available, otherwise empty
  const initialNotifications = React.useMemo(() => {
    if (contextNotifications?.ok && contextNotifications.notifications) {
      return contextNotifications.notifications.map((n: any) => ({
        ...n,
        createdAt:
          n.createdAt instanceof Date ? n.createdAt : new Date(n.createdAt)
      })) as AdminNotification[]
    }
    return []
  }, [contextNotifications])

  const [notifications, setNotifications] =
    React.useState<AdminNotification[]>(initialNotifications)
  const [unreadCount, setUnreadCount] = React.useState(
    () => initialNotifications.filter((n: AdminNotification) => !n.read).length
  )
  const [loading, setLoading] = React.useState(false)
  const [hasInitialized, setHasInitialized] =
    React.useState(!!contextNotifications)

  const loadNotifications = React.useCallback(async () => {
    // ✅ Skip if we're in a context where fetch might fail (SSR, server restart, etc.)
    if (typeof window === 'undefined') return
    
    try {
      setLoading(true)
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 5000) // 5s timeout
      
      const response = await fetch('/api/admin/notifications', {
        cache: 'no-store',
        signal: controller.signal
      }).catch(() => null) // ✅ Catch network errors silently
      
      clearTimeout(timeoutId)
      
      if (!response || !response.ok) {
        // Silent fail for non-200 responses or network errors
        return
      }
      
      const data = await response.json()

      if (data.ok) {
        const formatted = data.notifications.map((n: any) => ({
          ...n,
          createdAt: new Date(n.createdAt)
        }))
        setNotifications(formatted)
        setUnreadCount(
          formatted.filter((n: AdminNotification) => !n.read).length
        )
      }
    } catch {
      // ✅ Silent fail for ALL errors
      // Network errors are expected during server restart, network changes, etc.
    } finally {
      setLoading(false)
    }
  }, [])

  const markAsRead = React.useCallback(async (id: string) => {
    try {
      await fetch(`/api/admin/notifications/${id}/read`, { method: 'POST' })
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch {
      // Silent fail - will retry on next interaction
    }
  }, [])

  const markAllAsRead = React.useCallback(async () => {
    try {
      await fetch('/api/admin/notifications/read-all', { method: 'POST' })
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setUnreadCount(0)
    } catch {
      // Silent fail - will retry on next interaction
    }
  }, [])

  const removeNotification = React.useCallback(async (id: string) => {
    try {
      await fetch(`/api/admin/notifications/${id}`, { method: 'DELETE' })
      setNotifications((prev) => {
        const removed = prev.find((n) => n.id === id)
        if (removed && !removed.read) {
          setUnreadCount((prevCount) => Math.max(0, prevCount - 1))
        }
        return prev.filter((n) => n.id !== id)
      })
    } catch {
      // Silent fail - notification may still exist server-side
    }
  }, [])

  const showNotification = React.useCallback(
    (notification: Omit<AdminNotification, 'id' | 'createdAt' | 'read'>) => {
      const newNotification: AdminNotification = {
        ...notification,
        id: `admin-${Date.now()}-${Math.random()}`,
        createdAt: new Date(),
        read: false
      }

      setNotifications((prev) => [newNotification, ...prev])
      setUnreadCount((prev) => prev + 1)

      // Show toast
      toast({
        title: newNotification.title,
        description: newNotification.description,
        variant:
          newNotification.type === 'system_error' ? 'destructive' : 'default'
      })
    },
    [toast]
  )

  // ✅ OPTIMIZED: Only fetch if we don't have initial data from context
  // With persistent notifications + SSE for admin requests, we can reduce polling frequency
  React.useEffect(() => {
    if (!hasInitialized && !contextNotifications) {
      // No context data available, fetch immediately
      loadNotifications()
      setHasInitialized(true)
    } else if (contextNotifications && !hasInitialized) {
      // Context data available, use it and mark as initialized
      setHasInitialized(true)
    }

    // ✅ OPTIMIZED: Reduced polling from 30s to 5 minutes
    // Persistent notifications don't change frequently, and SSE handles real-time admin request updates
    // This reduces server load while still keeping notifications reasonably fresh
    const interval = setInterval(loadNotifications, 5 * 60 * 1000) // 5 minutes
    return () => clearInterval(interval)
  }, [loadNotifications, hasInitialized, contextNotifications])

  return {
    notifications,
    unreadCount,
    loading,
    loadNotifications,
    markAsRead,
    markAllAsRead,
    removeNotification,
    showNotification
  }
}
