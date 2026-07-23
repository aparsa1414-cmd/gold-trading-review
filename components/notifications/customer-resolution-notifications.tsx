'use client'

import * as React from 'react'
import {
  Bell,
  RefreshCw,
  CheckCheck,
  AlertCircle,
  Inbox,
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useResolutionNotifications } from '@/hooks/useResolutionNotifications'
import {
  getEntityTypeLabel,
  getStatusLabel,
  getStatusColorClass,
  formatNotificationDescription
} from '@/lib/resolution-notifications-utils'
import { getRelativeTime } from '@/lib/date-utils'
import type { ResolutionNotification } from '@/lib/resolution-notifications-types'
import { cn } from '@/lib/utils'

/**
 * Customer Resolution Notifications Component
 *
 * Displays a bell icon with badge showing unseen notification count.
 * Clicking opens a dropdown panel with list of resolution notifications.
 */
export function CustomerResolutionNotifications() {
  const {
    notifications,
    loading,
    error,
    acknowledging,
    unseenCount,
    fetchNotifications,
    acknowledgeNotifications,
    acknowledgeAll
  } = useResolutionNotifications()

  const [open, setOpen] = React.useState(false)
  const dropdownRef = React.useRef<HTMLDivElement>(null)

  // Fetch notifications when dropdown opens
  React.useEffect(() => {
    if (open) {
      fetchNotifications()
    }
  }, [open, fetchNotifications])

  // Listen for custom event to open notification center and scroll to specific notification
  React.useEffect(() => {
    const handleOpenEvent = async (event: Event) => {
      const customEvent = event as CustomEvent<{ notificationId?: string }>
      const notificationId = customEvent.detail?.notificationId

      // Fetch latest notifications first
      await fetchNotifications()

      setOpen(true)

      // After opening, scroll to the specific notification if ID provided
      if (notificationId) {
        setTimeout(() => {
          const element = document.querySelector(
            `[data-notification-id="${notificationId}"]`
          )
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' })
            // Highlight briefly
            element.classList.add('ring-2', 'ring-blue-500')
            setTimeout(() => {
              element.classList.remove('ring-2', 'ring-blue-500')
            }, 2000)
          }

          // Acknowledge the notification when viewed
          acknowledgeNotifications([notificationId]).catch((err) => {
            console.error('Failed to acknowledge notification:', err)
          })
        }, 300) // Wait for dropdown to render
      }
    }

    window.addEventListener('open-resolution-notifications', handleOpenEvent)
    return () => {
      window.removeEventListener(
        'open-resolution-notifications',
        handleOpenEvent
      )
    }
  }, [fetchNotifications, acknowledgeNotifications])

  // Handle acknowledge all
  const handleAcknowledgeAll = React.useCallback(async () => {
    try {
      await acknowledgeAll()
    } catch (err) {
      console.error('Failed to acknowledge all notifications:', err)
    }
  }, [acknowledgeAll])

  // Format notification date
  const formatDate = React.useCallback((date: string | Date) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date
    return getRelativeTime(dateObj.toISOString())
  }, [])

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label="اعلان‌های نتیجه درخواست‌ها"
          className="relative rounded-xl hover:bg-slate-100 dark:hover:bg-amber-500/10"
        >
          <Bell className="size-5" />
          {unseenCount > 0 && (
            <span className="absolute -end-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-red-600 px-1.5 text-[10px] font-bold text-white shadow-lg shadow-red-500/30 ring-2 ring-white dark:ring-slate-900">
              {unseenCount > 99 ? '99+' : unseenCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-[360px] overflow-hidden rounded-xl border-slate-200 p-0 shadow-xl dark:border-slate-700 dark:bg-[#0e203f] sm:w-96"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-l from-slate-50 to-white px-4 py-3 dark:border-slate-700 dark:from-slate-800/50 dark:to-[#0e203f]">
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-amber-500" />
            <span className="text-sm font-semibold text-slate-800 dark:text-white">
              نتیجه درخواست‌ها
            </span>
            {unseenCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                {unseenCount} جدید
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1.5 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                fetchNotifications()
              }}
              disabled={loading}
            >
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
              <span className="hidden sm:inline">بروزرسانی</span>
            </Button>
            {notifications.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 gap-1.5 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleAcknowledgeAll()
                }}
                disabled={acknowledging || notifications.length === 0}
              >
                <CheckCheck className="size-3.5" />
                <span className="hidden sm:inline">همه خوانده</span>
              </Button>
            )}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mt-3 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-300">
            <AlertCircle className="size-4 flex-shrink-0" />
            <span>خطا در بارگذاری اعلان‌ها. لطفاً دوباره تلاش کنید.</span>
          </div>
        )}

        {/* Content */}
        <div className="max-h-[60vh] overflow-y-auto">
          {loading && notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <RefreshCw className="mb-3 size-8 animate-spin text-slate-400" />
              <p className="text-sm text-slate-600 dark:text-slate-400">
                در حال بارگذاری...
              </p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 rounded-full bg-slate-100 p-4 dark:bg-slate-800">
                <Inbox className="size-8 text-slate-400 dark:text-slate-500" />
              </div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                اعلانی ندارید
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                نتیجه درخواست‌های شما اینجا نمایش داده می‌شود
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  data-notification-id={notification.id}
                >
                  <NotificationItem
                    notification={notification}
                    acknowledgeNotifications={acknowledgeNotifications}
                    formatDate={formatDate}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Get icon and colors based on notification status
 */
function getStatusConfig(status: string) {
  switch (status) {
    case 'APPROVED':
    case 'COMPLETED':
      return {
        icon: CheckCircle2,
        iconColor: 'text-emerald-500 dark:text-emerald-400',
        bgColor: 'bg-emerald-50/50 dark:bg-emerald-500/5',
        borderColor: 'border-s-emerald-500'
      }
    case 'REJECTED':
    case 'CANCELLED':
      return {
        icon: XCircle,
        iconColor: 'text-red-500 dark:text-red-400',
        bgColor: 'bg-red-50/50 dark:bg-red-500/5',
        borderColor: 'border-s-red-500'
      }
    case 'PENDING':
      return {
        icon: Clock,
        iconColor: 'text-amber-500 dark:text-amber-400',
        bgColor: 'bg-amber-50/50 dark:bg-amber-500/5',
        borderColor: 'border-s-amber-500'
      }
    case 'EXPIRED':
      return {
        icon: AlertTriangle,
        iconColor: 'text-orange-500 dark:text-orange-400',
        bgColor: 'bg-orange-50/50 dark:bg-orange-500/5',
        borderColor: 'border-s-orange-500'
      }
    default:
      return {
        icon: FileText,
        iconColor: 'text-blue-500 dark:text-blue-400',
        bgColor: 'bg-blue-50/50 dark:bg-blue-500/5',
        borderColor: 'border-s-blue-500'
      }
  }
}

/**
 * Individual notification item component
 */
function NotificationItem({
  notification,
  acknowledgeNotifications,
  formatDate
}: {
  notification: ResolutionNotification
  acknowledgeNotifications: (ids: string[]) => Promise<void>
  formatDate: (date: string | Date) => string
}) {
  const [acknowledging, setAcknowledging] = React.useState(false)

  const handleAcknowledge = React.useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setAcknowledging(true)
      try {
        await acknowledgeNotifications([notification.id])
      } catch (err) {
        console.error('Failed to acknowledge notification:', err)
      } finally {
        setAcknowledging(false)
      }
    },
    [notification.id, acknowledgeNotifications]
  )

  const entityLabel = getEntityTypeLabel(notification.entityType)
  const statusLabel = getStatusLabel(notification.status)
  const description = formatNotificationDescription(
    notification.entityType,
    notification.status,
    notification.payload
  )
  const isUnseen = notification.seenAt === null
  const config = getStatusConfig(notification.status)
  const Icon = config.icon

  return (
    <div
      className={cn(
        'group relative border-s-4 px-4 py-3 transition-all duration-200',
        config.borderColor,
        isUnseen ? config.bgColor : 'bg-white opacity-60 dark:bg-transparent',
        'hover:bg-slate-50 dark:hover:bg-slate-800/50'
      )}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={cn('mt-0.5 flex-shrink-0', config.iconColor)}>
          <Icon className="size-5" />
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className="border-slate-200 text-[10px] dark:border-slate-600"
              >
                {entityLabel}
              </Badge>
              <span className={cn('text-xs font-semibold', config.iconColor)}>
                {statusLabel}
              </span>
            </div>
            {isUnseen && (
              <span className="mt-0.5 h-2 w-2 flex-shrink-0 rounded-full bg-blue-500" />
            )}
          </div>

          {/* Description */}
          {description && (
            <p className="mb-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {description}
            </p>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between">
            <time className="text-[11px] text-slate-400 dark:text-slate-500">
              {formatDate(notification.createdAt)}
            </time>

            {/* Actions */}
            {isUnseen && (
              <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 rounded-md px-2 text-[11px] text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                  onClick={handleAcknowledge}
                  disabled={acknowledging}
                >
                  {acknowledging ? '...' : 'خواندم'}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
