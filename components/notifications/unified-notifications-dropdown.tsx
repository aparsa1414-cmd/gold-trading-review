'use client'

import * as React from 'react'
import { Bell, CheckCheck, X, Inbox, CheckCircle2, AlertCircle, AlertTriangle, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  useNotifications,
  type ToastNotification
} from '@/contexts/unified-notification-provider'
import { getRelativeTime } from '@/lib/date-utils'
import { cn } from '@/lib/utils'

/**
 * Unified Notifications Dropdown (Customer)
 *
 * Enhanced UI with better visual hierarchy and RTL support.
 */
export function UnifiedNotificationsDropdown() {
  const {
    toasts,
    unreadToastCount,
    markToastRead,
    markAllToastsRead,
    hideToast,
    clearToasts
  } = useNotifications()

  const [open, setOpen] = React.useState(false)

  const formatDate = React.useCallback((date: string | Date | number) => {
    const dateObj =
      typeof date === 'string'
        ? new Date(date)
        : typeof date === 'number'
          ? new Date(date)
          : date
    return getRelativeTime(dateObj.toISOString())
  }, [])

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label="اعلان‌ها"
          className="relative rounded-xl hover:bg-slate-100 dark:hover:bg-amber-500/10"
        >
          <Bell className="size-5" />
          {unreadToastCount > 0 && (
            <span className="absolute -end-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gradient-to-br from-red-500 to-red-600 px-1.5 text-[10px] font-bold text-white shadow-lg shadow-red-500/30 ring-2 ring-white dark:ring-slate-900">
              {unreadToastCount > 99 ? '99+' : unreadToastCount}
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
            <Bell className="size-4 text-amber-500" />
            <span className="text-sm font-semibold text-slate-800 dark:text-white">پیام‌های سیستم</span>
            {unreadToastCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                {unreadToastCount} جدید
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {toasts.length > 0 && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1.5 rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    markAllToastsRead()
                  }}
                >
                  <CheckCheck className="size-3.5" />
                  <span className="hidden sm:inline">همه خوانده</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 gap-1.5 rounded-lg px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    clearToasts()
                  }}
                >
                  <X className="size-3.5" />
                  <span className="hidden sm:inline">پاک‌کردن</span>
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="max-h-[60vh] overflow-y-auto">
          {toasts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 rounded-full bg-slate-100 p-4 dark:bg-slate-800">
                <Inbox className="size-8 text-slate-400 dark:text-slate-500" />
              </div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">پیامی ندارید</p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">اعلان‌های جدید اینجا نمایش داده می‌شوند</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {toasts
                .slice()
                .reverse()
                .map((toast) => (
                  <ToastItem
                    key={toast.id}
                    notification={toast}
                    markRead={markToastRead}
                    hide={hideToast}
                    formatDate={formatDate}
                  />
                ))}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ToastItem({
  notification,
  markRead,
  hide,
  formatDate
}: {
  notification: ToastNotification
  markRead: (id: string) => void
  hide: (id: string) => void
  formatDate: (date: string | Date | number) => string
}) {
  const variantConfig = {
    success: {
      icon: CheckCircle2,
      iconColor: 'text-emerald-500 dark:text-emerald-400',
      bgColor: 'bg-emerald-50/50 dark:bg-emerald-500/5',
      borderColor: 'border-s-emerald-500'
    },
    error: {
      icon: AlertCircle,
      iconColor: 'text-red-500 dark:text-red-400',
      bgColor: 'bg-red-50/50 dark:bg-red-500/5',
      borderColor: 'border-s-red-500'
    },
    warning: {
      icon: AlertTriangle,
      iconColor: 'text-amber-500 dark:text-amber-400',
      bgColor: 'bg-amber-50/50 dark:bg-amber-500/5',
      borderColor: 'border-s-amber-500'
    },
    default: {
      icon: Info,
      iconColor: 'text-blue-500 dark:text-blue-400',
      bgColor: 'bg-blue-50/50 dark:bg-blue-500/5',
      borderColor: 'border-s-blue-500'
    }
  }

  const config = variantConfig[notification.variant || 'default']
  const Icon = config.icon

  return (
    <div
      data-notification-id={notification.id}
      className={cn(
        'group relative border-s-4 px-4 py-3 transition-all duration-200',
        config.borderColor,
        notification.read 
          ? 'bg-white opacity-60 dark:bg-transparent' 
          : config.bgColor,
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
            <h4 className="text-sm font-semibold text-slate-800 dark:text-white">
              {notification.title}
            </h4>
            {!notification.read && (
              <span className="mt-0.5 h-2 w-2 flex-shrink-0 rounded-full bg-blue-500" />
            )}
          </div>
          
          {notification.description && (
            <p className="mb-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {notification.description}
            </p>
          )}
          
          <div className="flex items-center justify-between">
            <time className="text-[11px] text-slate-400 dark:text-slate-500">
              {formatDate(notification.createdAt)}
            </time>
            
            {/* Actions */}
            <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
              {!notification.read && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 rounded-md px-2 text-[11px] text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    markRead(notification.id)
                  }}
                >
                  خواندم
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-6 rounded-md px-2 text-[11px] text-rose-500 hover:bg-rose-100 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  hide(notification.id)
                }}
              >
                حذف
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
