// Utility functions for date formatting

/**
 * Format date for display in Persian
 */
export function formatPersianDate(dateString: string): string {
  try {
    const date = new Date(dateString)
    return date.toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch (error) {
    console.error('Error formatting Persian date:', error)
    return dateString
  }
}

/**
 * Format date with Persian month names
 */
export function formatPersianDateWithMonth(dateString: string): string {
  try {
    const date = new Date(dateString)
    return date.toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch (error) {
    console.error('Error formatting Persian date with month:', error)
    return dateString
  }
}

/**
 * Get relative time in Persian
 */
export function getRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMinutes = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    if (diffMinutes < 1) {
      return 'همین الان'
    } else if (diffMinutes < 60) {
      return `${diffMinutes} دقیقه پیش`
    } else if (diffHours < 24) {
      return `${diffHours} ساعت پیش`
    } else if (diffDays < 7) {
      return `${diffDays} روز پیش`
    } else {
      return formatPersianDate(dateString)
    }
  } catch (error) {
    console.error('Error getting relative time:', error)
    return dateString
  }
}
