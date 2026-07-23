/**
 * Backward Compatibility Layer for useResolutionNotifications
 *
 * این فایل برای سازگاری با کدهای قدیمی است که از useResolutionNotifications استفاده می‌کنند.
 * تمام فراخوانی‌های قدیمی را به سیستم Unified هدایت می‌کند.
 */

'use client'

import {
  useNotifications,
  useNotificationActions
} from '@/contexts/unified-notification-provider'

export function useResolutionNotifications() {
  const { resolutions } = useNotifications()
  const {
    fetchResolutions,
    acknowledgeResolutions,
    acknowledgeAllResolutions,
    unseenResolutionCount,
    loadingResolutions,
    acknowledgingResolutions,
    resolutionsError
  } = useNotificationActions()

  return {
    notifications: resolutions,
    loading: loadingResolutions,
    error: resolutionsError,
    acknowledging: acknowledgingResolutions,
    unseenCount: unseenResolutionCount,
    fetchNotifications: fetchResolutions,
    acknowledgeNotifications: acknowledgeResolutions,
    acknowledgeAll: acknowledgeAllResolutions
  }
}
