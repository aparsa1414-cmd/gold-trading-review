'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDateJalali } from '@/lib/format'
import { Clock, RefreshCw, CheckCircle } from 'lucide-react'

interface PriceUpdateTimestampProps {
  className?: string
  showRefresh?: boolean
}

export function PriceUpdateTimestamp({ className, showRefresh = true }: PriceUpdateTimestampProps) {
  const [lastUpdate, setLastUpdate] = React.useState<Date | null>(null)
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [updateStatus, setUpdateStatus] = React.useState<
    'success' | 'error' | null
  >(null)

  const loadLastUpdate = async () => {
    try {
      const response = await fetch('/api/price/last-update', {
        cache: 'no-store'
      })
      const data = await response.json()

      if (data.ok && data.timestamp) {
        setLastUpdate(new Date(data.timestamp))
        setUpdateStatus('success')
      } else {
        setUpdateStatus('error')
      }
    } catch (error) {
      console.error('Failed to load last update:', error)
      setUpdateStatus('error')
    }
  }

  const handleRefresh = async () => {
    setIsUpdating(true)
    setUpdateStatus(null)

    try {
      // Trigger a price refresh
      await fetch('/api/price/refresh', { method: 'POST' })

      // Wait a moment then reload the timestamp
      setTimeout(async () => {
        await loadLastUpdate()
        setIsUpdating(false)
      }, 1000)
    } catch (error) {
      console.error('Failed to refresh prices:', error)
      setUpdateStatus('error')
      setIsUpdating(false)
    }
  }

  React.useEffect(() => {
    loadLastUpdate()

    // Auto-refresh every 30 seconds
    const interval = setInterval(loadLastUpdate, 30000)
    return () => clearInterval(interval)
  }, [])

  const formatTimeAgo = (date: Date) => {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffSeconds = Math.floor(diffMs / 1000)
    const diffMinutes = Math.floor(diffSeconds / 60)
    const diffHours = Math.floor(diffMinutes / 60)

    if (diffSeconds < 60) {
      return 'همین الان'
    } else if (diffMinutes < 60) {
      return `${diffMinutes} دقیقه پیش`
    } else if (diffHours < 24) {
      return `${diffHours} ساعت پیش`
    } else {
      return formatDateJalali(date)
    }
  }

  const getStatusColor = () => {
    if (!lastUpdate) return 'bg-gray-100 text-gray-600'

    const now = new Date()
    const diffMinutes = Math.floor(
      (now.getTime() - lastUpdate.getTime()) / (1000 * 60)
    )

    if (diffMinutes < 5)
      return 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-300'
    if (diffMinutes < 15)
      return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-300'
    return 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-300'
  }

  const getStatusText = () => {
    if (!lastUpdate) return 'نامشخص'

    const now = new Date()
    const diffMinutes = Math.floor(
      (now.getTime() - lastUpdate.getTime()) / (1000 * 60)
    )

    if (diffMinutes < 5) return 'بروز'
    if (diffMinutes < 15) return 'نسبتاً بروز'
    return 'قدیمی'
  }

  return (
    <Card className={`p-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">آخرین بروزرسانی قیمت</span>
          </div>

          {lastUpdate && (
            <Badge className={`text-xs ${getStatusColor()}`}>
              {getStatusText()}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {lastUpdate && (
            <div className="text-right">
              <div className="text-sm font-medium">
                {formatTimeAgo(lastUpdate)}
              </div>
              <div className="text-xs text-muted-foreground">
                {formatDateJalali(lastUpdate)}
              </div>
            </div>
          )}

          {showRefresh && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleRefresh}
              disabled={isUpdating}
              className="btn-golden-hover"
            >
              {isUpdating ? (
                <RefreshCw className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
            </Button>
          )}
        </div>
      </div>

      {updateStatus === 'success' && (
        <div className="mt-2 flex items-center gap-1 text-xs text-green-600">
          <CheckCircle className="h-3 w-3" />
          قیمت‌ها با موفقیت بروزرسانی شد
        </div>
      )}

      {updateStatus === 'error' && (
        <div className="mt-2 text-xs text-red-600">
          خطا در بروزرسانی قیمت‌ها
        </div>
      )}
    </Card>
  )
}
