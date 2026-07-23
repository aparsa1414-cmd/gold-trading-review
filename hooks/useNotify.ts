/**
 * Backward Compatibility Layer for useNotify
 *
 * این فایل برای سازگاری با کدهای قدیمی است که از useNotify استفاده می‌کنند.
 * تمام فراخوانی‌های قدیمی را به سیستم Unified هدایت می‌کند.
 */

'use client'

import {
  useNotifications,
  useNotificationActions
} from '@/contexts/unified-notification-provider'

export function useNotify() {
  const { toasts } = useNotifications()
  const {
    showToast,
    hideToast,
    markToastRead,
    markAllToastsRead,
    clearToasts,
    unreadToastCount,
    showModal,
    hideModal,
    modal
  } = useNotificationActions()

  return {
    toasts,
    show: showToast,
    hide: hideToast,
    markRead: markToastRead,
    markAllRead: markAllToastsRead,
    clear: clearToasts,
    unreadCount: unreadToastCount,
    showModal,
    hideModal,
    modal
  }
}

export function useNotifyActions() {
  const {
    showToast,
    hideToast,
    markToastRead,
    markAllToastsRead,
    clearToasts,
    unreadToastCount,
    showModal,
    hideModal,
    modal
  } = useNotificationActions()

  return {
    show: showToast,
    hide: hideToast,
    markRead: markToastRead,
    markAllRead: markAllToastsRead,
    clear: clearToasts,
    unreadCount: unreadToastCount,
    showModal,
    hideModal,
    modal
  }
}

export function useToasts() {
  const { toasts } = useNotifications()
  return { toasts }
}
