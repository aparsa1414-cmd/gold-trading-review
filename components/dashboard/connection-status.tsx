'use client'

import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Wifi, WifiOff, AlertCircle } from 'lucide-react'

interface ConnectionStatusProps {
  isConnected: boolean
  error?: string | null
  className?: string
}

export function ConnectionStatus({
  isConnected,
  error,
  className
}: ConnectionStatusProps) {
  // ✅ FIXED: Determine status info without storing icon components in variables
  // This prevents "Cannot read properties of undefined (reading 'call')" errors in Next.js 15
  const getStatusInfo = () => {
    if (error) {
      return {
        text: 'خطا در اتصال',
        color: 'text-red-500',
        bgColor: 'bg-red-50 dark:bg-red-900/20',
        borderColor: 'border-red-200 dark:border-red-800'
      }
    }

    if (isConnected) {
      return {
        text: 'اتصال برقرار',
        color: 'text-green-500',
        bgColor: 'bg-green-50 dark:bg-green-900/20',
        borderColor: 'border-green-200 dark:border-green-800'
      }
    }

    return {
      text: 'قطع اتصال',
      color: 'text-orange-500',
      bgColor: 'bg-orange-50 dark:bg-orange-900/20',
      borderColor: 'border-orange-200 dark:border-orange-800'
    }
  }

  const statusInfo = getStatusInfo()
  const iconClassName = `h-4 w-4 ${statusInfo.color}`

  return (
    <Card
      className={`p-2 ${statusInfo.bgColor} ${statusInfo.borderColor} ${className || ''}`}
    >
      <div className="flex items-center gap-2">
        {/* ✅ FIXED: Render icons directly in JSX to avoid bundling issues with Next.js 15 */}
        {error ? (
          <AlertCircle className={iconClassName} />
        ) : isConnected ? (
          <Wifi className={iconClassName} />
        ) : (
          <WifiOff className={iconClassName} />
        )}
        <span className={`text-sm font-medium ${statusInfo.color}`}>
          {statusInfo.text}
        </span>
        {error && (
          <Badge variant="destructive" className="text-xs">
            خطا
          </Badge>
        )}
      </div>
    </Card>
  )
}
