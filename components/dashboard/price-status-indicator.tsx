'use client'

import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { RefreshCw, Wifi, WifiOff, Clock } from 'lucide-react'

interface PriceStatusIndicatorProps {
  isConnected: boolean
  lastUpdate?: number
  onRefresh?: () => void
  className?: string
}

const formatTimeAgo = (timestamp: number): string => {
  const now = Date.now()
  const diff = now - timestamp
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)

  if (seconds < 60) {
    return 'همین الان'
  } else if (minutes < 60) {
    return `${minutes} دقیقه پیش`
  } else if (hours < 24) {
    return `${hours} ساعت پیش`
  } else {
    return new Date(timestamp).toLocaleDateString('fa-IR')
  }
}

export function PriceStatusIndicator({
  isConnected,
  lastUpdate,
  onRefresh,
  className
}: PriceStatusIndicatorProps) {
  const [isRefreshing, setIsRefreshing] = React.useState(false)

  const handleRefresh = async () => {
    if (onRefresh && !isRefreshing) {
      setIsRefreshing(true)
      try {
        await onRefresh()
      } finally {
        setTimeout(() => setIsRefreshing(false), 1000)
      }
    }
  }

  return (
    <Card
      className={`hover-golden p-3 dark:border-slate-700 dark:bg-[#0e203f] ${className}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {/* Status Icon */}
          <div className="flex items-center gap-2">
            {isConnected ? (
              <Wifi className="h-4 w-4 text-green-500" />
            ) : (
              <WifiOff className="h-4 w-4 text-red-500" />
            )}
            <span className="text-sm font-medium">
              {isConnected ? 'اتصال برقرار' : 'قطع اتصال'}
            </span>
          </div>

          {/* Last Update Time */}
          {lastUpdate && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>آخرین بروزرسانی: {formatTimeAgo(lastUpdate)}</span>
            </div>
          )}
        </div>

        {/* Refresh Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="text-xs"
        >
          <RefreshCw
            className={`mr-1 h-3 w-3 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          {isRefreshing ? 'در حال بروزرسانی...' : 'بروزرسانی'}
        </Button>
      </div>
    </Card>
  )
}
