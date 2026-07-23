'use client'

import { useState, useCallback, useMemo } from 'react'
import { apiFetch, apiPostJson } from '@/lib/api'
import type {
  ResolutionNotificationsResponse,
  ResolutionNotification,
  AcknowledgeResolutionsRequest,
  AcknowledgeResolutionsResponse
} from '@/lib/resolution-notifications-types'

/**
 * Hook for fetching and managing customer resolution notifications
 *
 * Features:
 * - Fetches unseen notifications from /api/customer/resolutions
 * - Supports manual refresh
 * - Handles acknowledgment (mark as seen)
 * - Error handling
 * - No automatic polling (refresh on demand)
 */
export function useResolutionNotifications() {
  const [notifications, setNotifications] = useState<ResolutionNotification[]>(
    []
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [acknowledging, setAcknowledging] = useState(false)

  /**
   * Fetch resolution notifications from API
   */
  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await apiFetch<ResolutionNotificationsResponse>(
        '/api/customer/resolutions',
        { cache: 'no-store' }
      )

      if (response.ok && Array.isArray(response.items)) {
        // Normalize dates
        const normalized = response.items.map((item) => ({
          ...item,
          createdAt:
            typeof item.createdAt === 'string'
              ? new Date(item.createdAt)
              : item.createdAt,
          seenAt: item.seenAt
            ? typeof item.seenAt === 'string'
              ? new Date(item.seenAt)
              : item.seenAt
            : null
        }))
        setNotifications(normalized)
      } else {
        setNotifications([])
        if (response.error) {
          setError(new Error(response.error))
        }
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      setError(error)
      setNotifications([])
      console.error('Failed to fetch resolution notifications:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  /**
   * Acknowledge (mark as seen) one or more notifications
   */
  const acknowledgeNotifications = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return

    try {
      setAcknowledging(true)
      setError(null)

      const response = await apiPostJson<AcknowledgeResolutionsResponse>(
        '/api/customer/resolutions/ack',
        { ids } as AcknowledgeResolutionsRequest
      )

      if (response.ok) {
        // Remove acknowledged notifications from state
        setNotifications((prev) => prev.filter((n) => !ids.includes(n.id)))
      } else {
        const errorMsg = response.error || 'خطا در ثبت مشاهده اعلان‌ها'
        setError(new Error(errorMsg))
        throw new Error(errorMsg)
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      setError(error)
      console.error('Failed to acknowledge notifications:', error)
      throw error
    } finally {
      setAcknowledging(false)
    }
  }, [])

  /**
   * Acknowledge all current notifications
   */
  const acknowledgeAll = useCallback(async () => {
    const allIds = notifications.map((n) => n.id)
    if (allIds.length === 0) return

    await acknowledgeNotifications(allIds)
  }, [notifications, acknowledgeNotifications])

  // Unseen count
  const unseenCount = useMemo(() => {
    return notifications.filter((n) => n.seenAt === null).length
  }, [notifications])

  return {
    notifications,
    loading,
    error,
    acknowledging,
    unseenCount,
    fetchNotifications,
    acknowledgeNotifications,
    acknowledgeAll
  }
}
