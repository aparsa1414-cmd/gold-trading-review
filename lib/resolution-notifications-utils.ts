/**
 * Utility functions for ResolutionNotification labels and formatting
 */

import type {
  ResolutionEntityType,
  ResolutionStatus
} from './resolution-notifications-types'

/**
 * Get Persian label for entity type
 */
export function getEntityTypeLabel(type: ResolutionEntityType): string {
  const labels: Record<ResolutionEntityType, string> = {
    TRADE: 'معامله',
    DEPOSIT: 'واریز',
    WITHDRAWAL: 'برداشت',
    TRANSFER: 'حواله'
  }
  return labels[type] || type
}

/**
 * Get Persian label for resolution status
 */
export function getStatusLabel(status: ResolutionStatus): string {
  const labels: Record<ResolutionStatus, string> = {
    EXECUTED: 'انجام شد',
    REJECTED: 'رد شد',
    CONFIRMED: 'تایید شد',
    APPROVED: 'تایید شد',
    COMPLETED: 'تکمیل شد'
  }
  return labels[status] || status
}

/**
 * Get status color class for UI
 */
export function getStatusColorClass(status: ResolutionStatus): string {
  const colors: Record<ResolutionStatus, string> = {
    EXECUTED: 'text-green-600 dark:text-green-400',
    CONFIRMED: 'text-green-600 dark:text-green-400',
    APPROVED: 'text-green-600 dark:text-green-400',
    COMPLETED: 'text-green-600 dark:text-green-400',
    REJECTED: 'text-red-600 dark:text-red-400'
  }
  return colors[status] || 'text-gray-600 dark:text-gray-400'
}

/**
 * Get status badge variant
 */
export function getStatusBadgeVariant(
  status: ResolutionStatus
): 'default' | 'destructive' | 'outline' {
  if (status === 'REJECTED') {
    return 'destructive'
  }
  if (['EXECUTED', 'CONFIRMED', 'APPROVED', 'COMPLETED'].includes(status)) {
    return 'default'
  }
  return 'outline'
}

/**
 * Format notification description from payload
 */
export function formatNotificationDescription(
  entityType: ResolutionEntityType,
  status: ResolutionStatus,
  payload: any
): string {
  // If payload has a message, use it
  if (payload?.message && typeof payload.message === 'string') {
    return payload.message
  }

  // Otherwise, build description from payload data
  const parts: string[] = []

  switch (entityType) {
    case 'TRADE':
      if (payload?.productName) {
        parts.push(payload.productName)
      }
      if (payload?.side === 'BUY') {
        parts.push('خرید')
      } else if (payload?.side === 'SELL') {
        parts.push('فروش')
      }
      if (payload?.quantity) {
        parts.push(`${Number(payload.quantity).toLocaleString('fa-IR')} گرم`)
      }
      if (payload?.totalAmount) {
        parts.push(
          `مبلغ: ${Number(payload.totalAmount).toLocaleString('fa-IR')} تومان`
        )
      }
      break

    case 'DEPOSIT':
      if (payload?.amount) {
        parts.push(
          `مبلغ: ${Number(payload.amount).toLocaleString('fa-IR')} ریال`
        )
      }
      break

    case 'WITHDRAWAL':
      if (payload?.amount) {
        parts.push(
          `مبلغ: ${Number(payload.amount).toLocaleString('fa-IR')} ریال`
        )
      }
      break

    case 'TRANSFER':
      if (payload?.amount) {
        parts.push(
          `مبلغ: ${Number(payload.amount).toLocaleString('fa-IR')} ریال`
        )
      }
      if (payload?.toUserName) {
        parts.push(`به: ${payload.toUserName}`)
      }
      break
  }

  if (parts.length === 0) {
    return `${getEntityTypeLabel(entityType)} ${getStatusLabel(status)}`
  }

  return parts.join(' - ')
}
