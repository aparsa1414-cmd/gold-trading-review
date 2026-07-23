'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatDateJalali } from '@/lib/format'
import {
  X,
  Clock,
  CheckCircle,
  XCircle,
  ShoppingCart,
  TrendingUp,
  TrendingDown
} from 'lucide-react'

interface Trade {
  id: string
  side: 'BUY' | 'SELL'
  quantity: number
  price: number
  status: 'PENDING' | 'EXECUTED' | 'REJECTED' | 'CANCELLED' | 'FAILED'
  createdAt: string
  updatedAt: string
  executedAt?: string
  product: {
    id: string
    name: string
    symbol: string
    unit?: string
  }
  note?: string
  resolutionNotificationId?: string | null
  expiresAt?: string | null
  isExpired?: boolean
}

interface PendingOrdersCardsProps {
  trades: Trade[]
  onDismiss?: (trade: Trade) => void
  className?: string
}


export function PendingOrdersCards({
  trades,
  onDismiss,
  className = ''
}: PendingOrdersCardsProps) {
  const [dismissedIds, setDismissedIds] = React.useState<Set<string>>(new Set())
  const [mounted, setMounted] = React.useState(false)
  const [now, setNow] = React.useState(() => Date.now())
  const dismissedExpiredRef = React.useRef<Set<string>>(new Set())
  const dismissedProcessedRef = React.useRef<Set<string>>(new Set())
  const storageKeyExpired = 'dashboard:expired-trade-dismissed'
  const storageKeyProcessed = 'dashboard:processed-trade-dismissed'
  const timerRef = React.useRef<number | null>(null)

  // Only start timer after mount to avoid hydration mismatch
  React.useEffect(() => {
    setMounted(true)
  }, [])

  // ✅ FIXED: Load dismissed IDs from localStorage (both expired and processed)
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      // Load expired trades
      const rawExpired = window.localStorage.getItem(storageKeyExpired)
      if (rawExpired) {
        const parsedExpired: unknown = JSON.parse(rawExpired)
        if (Array.isArray(parsedExpired)) {
          const storedExpiredIds = parsedExpired.filter(
            (id) => typeof id === 'string'
          ) as string[]
          dismissedExpiredRef.current = new Set(storedExpiredIds)
          if (storedExpiredIds.length) {
            setDismissedIds(
              (prev) => new Set([...Array.from(prev), ...storedExpiredIds])
            )
          }
        }
      }

      // Load processed trades
      const rawProcessed = window.localStorage.getItem(storageKeyProcessed)
      if (rawProcessed) {
        const parsedProcessed: unknown = JSON.parse(rawProcessed)
        if (Array.isArray(parsedProcessed)) {
          const storedProcessedIds = parsedProcessed.filter(
            (id) => typeof id === 'string'
          ) as string[]
          dismissedProcessedRef.current = new Set(storedProcessedIds)
          if (storedProcessedIds.length) {
            setDismissedIds(
              (prev) => new Set([...Array.from(prev), ...storedProcessedIds])
            )
          }
        }
      }
    } catch (err) {
      console.error('Failed to load dismissed trades from storage', err)
    }
  }, [storageKeyExpired, storageKeyProcessed])

  const persistDismissedExpired = React.useCallback(() => {
    if (typeof window === 'undefined') return
    try {
      const list = Array.from(dismissedExpiredRef.current)
      window.localStorage.setItem(storageKeyExpired, JSON.stringify(list))
    } catch (err) {
      console.error('Failed to persist dismissed expired trades', err)
    }
  }, [storageKeyExpired])

  // ✅ FIXED: Persist dismissed processed trades
  const persistDismissedProcessed = React.useCallback(() => {
    if (typeof window === 'undefined') return
    try {
      const list = Array.from(dismissedProcessedRef.current)
      window.localStorage.setItem(storageKeyProcessed, JSON.stringify(list))
    } catch (err) {
      console.error('Failed to persist dismissed processed trades', err)
    }
  }, [storageKeyProcessed])

  const computeExpiryState = React.useCallback(
    (trade: Trade) => {
      const createdAtMs = new Date(trade.createdAt).getTime()

      // Derive expiresAt if not provided by API (fallback to 5 minutes from createdAt)
      const explicitExpiresAtMs = trade.expiresAt
        ? new Date(trade.expiresAt).getTime()
        : null
      const fallbackExpiresAtMs =
        !isNaN(createdAtMs) && createdAtMs > 0
          ? createdAtMs + 5 * 60 * 1000
          : null
      const expiresAtMs = explicitExpiresAtMs ?? fallbackExpiresAtMs
      const expiresAtDate = expiresAtMs !== null ? new Date(expiresAtMs) : null

      // Calculate timeLeftMs
      const timeLeftMs = expiresAtMs !== null ? expiresAtMs - now : null

      // ✅ FIXED: Always calculate expired based on timeLeftMs (client-side timer)
      // Don't rely on server's isExpired because it's stale after initial render
      const expired =
        trade.status === 'PENDING' &&
        expiresAtMs !== null &&
        timeLeftMs !== null &&
        timeLeftMs <= 0
        
      const totalWindow = 5 * 60 * 1000
      const elapsedMs = Math.max(0, now - createdAtMs)
      const progress = Math.max(0, Math.min(1, elapsedMs / totalWindow))
      return { expiresAtDate, expiresAtMs, expired, timeLeftMs, progress }
    },
    [now]
  )

  const updateNow = React.useCallback(() => {
    setNow(Date.now())
  }, [])
  const stopTimer = React.useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])
  const startTimer = React.useCallback(() => {
    if (timerRef.current !== null) return
    updateNow()
    // Use 1 second interval for more accurate expiry detection
    timerRef.current = window.setInterval(updateNow, 1000)
  }, [updateNow])

  const handleDismiss = (trade: Trade) => {
    const { expired } = computeExpiryState(trade)
    const isProcessed = [
      'EXECUTED',
      'REJECTED',
      'CANCELLED',
      'FAILED'
    ].includes(trade.status)

    setDismissedIds((prev) => {
      const next = new Set(prev)
      next.add(trade.id)
      return next
    })

    // ✅ FIXED: ذخیره dismissed IDs برای trade های پردازش شده در localStorage
    if (trade.status === 'PENDING' && expired) {
      dismissedExpiredRef.current.add(trade.id)
      persistDismissedExpired()
    } else if (isProcessed) {
      dismissedProcessedRef.current.add(trade.id)
      persistDismissedProcessed()
    }

    onDismiss?.(trade)
  }

  // Filter out dismissed cards
  const dismissedIdsArray = React.useMemo(
    () => Array.from(dismissedIds),
    [dismissedIds.size]
  )
  const visibleTrades = React.useMemo(
    () => trades.filter((trade) => !dismissedIds.has(trade.id)),
    [trades, dismissedIdsArray]
  )

  // Separate pending and completed/rejected trades
  const pendingTrades = React.useMemo(
    () => visibleTrades.filter((t) => t.status === 'PENDING'),
    [visibleTrades]
  )
  const completedTrades = React.useMemo(
    () =>
      visibleTrades.filter((t) =>
        ['EXECUTED', 'REJECTED', 'CANCELLED', 'FAILED'].includes(t.status)
      ),
    [visibleTrades]
  )

  const { activePendingTrades, expiredPendingTrades } = React.useMemo(() => {
    const active: Trade[] = []
    const expired: Trade[] = []
    pendingTrades.forEach((trade) => {
      const { expired: isExpired } = computeExpiryState(trade)
      if (isExpired) {
        expired.push(trade)
      } else {
        active.push(trade)
      }
    })
    return { activePendingTrades: active, expiredPendingTrades: expired }
  }, [pendingTrades, computeExpiryState])

  React.useEffect(() => {
    // Clean up timer first
    stopTimer()

    // Start timer if there are any pending trades (active or expired)
    if (pendingTrades.length > 0) {
      startTimer()
    }

    return () => {
      stopTimer()
    }
  }, [pendingTrades.length, startTimer, stopTimer])

  if (visibleTrades.length === 0) {
    return null
  }

  const getUnitLabel = (unit?: string) => {
    switch (unit) {
      case 'GRAM':
        return 'گرم'
      case 'PIECE':
        return 'عدد'
      case 'UNIT':
        return 'واحد'
      case 'MESGHAL':
        return 'مثقال'
      default:
        return 'گرم'
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return (
          <Badge
            variant="outline"
            className="border-yellow-200 bg-yellow-50 text-yellow-700 dark:border-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400"
          >
            <Clock className="ml-1 h-3 w-3" />
            در انتظار تایید
          </Badge>
        )
      case 'EXECUTED':
        return (
          <Badge
            variant="outline"
            className="border-green-200 bg-green-50 text-green-700 dark:border-green-700 dark:bg-green-900/20 dark:text-green-400"
          >
            <CheckCircle className="ml-1 h-3 w-3" />
            اجرا شد
          </Badge>
        )
      case 'REJECTED':
      case 'CANCELLED':
      case 'FAILED':
        return (
          <Badge
            variant="outline"
            className="border-red-200 bg-red-50 text-red-700 dark:border-red-700 dark:bg-red-900/20 dark:text-red-400"
          >
            <XCircle className="ml-1 h-3 w-3" />
            {status === 'REJECTED'
              ? 'رد شد'
              : status === 'CANCELLED'
                ? 'لغو شد'
                : 'ناموفق'}
          </Badge>
        )
      default:
        return null
    }
  }

  const activePendingCount = activePendingTrades.length
  const expiredPendingCount = expiredPendingTrades.length
  const orderedPendingTrades = [...activePendingTrades, ...expiredPendingTrades]

  const renderTradeCard = (trade: Trade) => {
    const isBuy = trade.side === 'BUY'
    const isPending = trade.status === 'PENDING'
    const isExecuted = trade.status === 'EXECUTED'
    const isRejected = ['REJECTED', 'CANCELLED', 'FAILED'].includes(
      trade.status
    )
    const {
      expiresAtDate,
      expired: isExpired,
      timeLeftMs,
      progress
    } = computeExpiryState(trade)

    const totalAmount = Number(trade.quantity) * Number(trade.price)
    const unitLabel = getUnitLabel(trade.product.unit)
    const formatRemaining = () => {
      if (!timeLeftMs || timeLeftMs <= 0) return '۰ ثانیه'
      const totalSeconds = Math.max(Math.floor(timeLeftMs / 1000), 0)
      const minutes = Math.floor(totalSeconds / 60)
      const seconds = totalSeconds % 60
      if (minutes > 0) {
        return `${minutes.toLocaleString('fa-IR')} دقیقه و ${seconds.toLocaleString('fa-IR')} ثانیه`
      }
      return `${seconds.toLocaleString('fa-IR')} ثانیه`
    }

    return (
      <Card
        key={trade.id}
        className={`relative rounded-xl p-3 transition-all duration-300 sm:p-4 ${
          isPending
            ? isExpired
              ? 'border-gray-200 bg-gray-100/60 opacity-80 dark:border-gray-700 dark:bg-gray-800/40'
              : 'border-yellow-200 bg-yellow-50/50 dark:border-yellow-700/50 dark:bg-yellow-900/10'
            : isExecuted
              ? 'border-green-200 bg-green-50/50 dark:border-green-700/50 dark:bg-green-900/10'
              : 'border-red-200 bg-red-50/50 dark:border-red-700/50 dark:bg-red-900/10'
        }`}
      >
        {/* Close button */}
        {!isPending && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute left-2 top-2 h-6 w-6 rounded-full p-0 hover:bg-gray-200 dark:hover:bg-gray-700"
            onClick={() => handleDismiss(trade)}
          >
            <X className="h-4 w-4" />
          </Button>
        )}

        {/* Header */}
        <div className="mb-2 flex items-start justify-between gap-2 sm:mb-3">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className={`shrink-0 rounded-lg p-1.5 sm:p-2 ${
                isBuy
                  ? 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400'
              }`}
            >
              {isBuy ? (
                <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <TrendingDown className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold sm:text-base">
                {trade.product.name}
              </div>
              <div className="text-[10px] text-muted-foreground sm:text-xs">
                {trade.product.symbol}
              </div>
            </div>
          </div>
          <div className="shrink-0">{getStatusBadge(trade.status)}</div>
        </div>

        {/* Details */}
        <div className="mb-2 space-y-1.5 sm:mb-3 sm:space-y-2">
          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-muted-foreground">نوع:</span>
            <span
              className={`font-medium ${isBuy ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}
            >
              {isBuy ? 'خرید' : 'فروش'}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-muted-foreground">مقدار:</span>
            <span className="font-medium">
              {Number(trade.quantity).toLocaleString('fa-IR')} {unitLabel}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs sm:text-sm">
            <span className="text-muted-foreground">قیمت واحد:</span>
            <span className="font-medium">
              {Number(trade.price).toLocaleString('fa-IR')}{' '}
              <span className="text-[10px] sm:text-xs">تومان</span>
            </span>
          </div>

          <div className="flex items-center justify-between border-t pt-1.5 text-xs dark:border-gray-700 sm:pt-2 sm:text-sm">
            <span className="font-semibold text-muted-foreground">
              مبلغ کل:
            </span>
            <span className="text-sm font-bold sm:text-lg">
              {totalAmount.toLocaleString('fa-IR')}{' '}
              <span className="text-[10px] font-medium sm:text-xs">تومان</span>
            </span>
          </div>
        </div>

        {/* Note */}
        {trade.note && (
          <div className="mb-3 rounded bg-gray-50 p-2 text-sm dark:bg-gray-800/50">
            <span className="text-muted-foreground">توضیحات: </span>
            <span>{trade.note}</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t pt-1.5 text-[10px] text-muted-foreground dark:border-gray-700 sm:pt-2 sm:text-xs">
          <span className="truncate">
            تاریخ: {formatDateJalali(trade.createdAt)}
          </span>
          <span className="shrink-0 text-gray-400">
            #{trade.id.slice(0, 6)}
          </span>
        </div>

        {/* Pending timeline - only render after mount to avoid hydration mismatch */}
        {isPending && mounted && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>زمان باقی‌مانده</span>
              <span>
                {isExpired ? '۰ ثانیه (منقضی شده)' : formatRemaining()}
              </span>
            </div>
            <div className="h-[6px] w-full overflow-hidden rounded-full bg-muted/40">
              <div
                className={`h-full transition-all duration-700 ${
                  isExpired ? 'bg-red-500' : 'bg-yellow-500'
                }`}
                style={{
                  width: `${isExpired ? 100 : Math.floor(progress * 100)}%`
                }}
              />
            </div>
          </div>
        )}
        {/* Placeholder for SSR to avoid layout shift */}
        {isPending && !mounted && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>زمان باقی‌مانده</span>
              <span>در حال محاسبه...</span>
            </div>
            <div className="h-[6px] w-full overflow-hidden rounded-full bg-muted/40">
              <div className="h-full bg-yellow-500" style={{ width: '0%' }} />
            </div>
          </div>
        )}

        {/* Pending expiry message */}
        {isPending && isExpired && (
          <div className="mt-3 rounded bg-red-100 p-2 text-center text-sm font-medium text-red-800 dark:bg-red-900/40 dark:text-red-300">
            <div>زمان سفارش شما به پایان رسید؛ لطفاً دوباره درخواست دهید.</div>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => handleDismiss(trade)}
            >
              باشه
            </Button>
          </div>
        )}

        {/* Status message */}
        {!isPending && (
          <div
            className={`mt-3 rounded p-2 text-center text-sm font-medium ${
              isExecuted
                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
            }`}
          >
            {isExecuted
              ? '✓ سفارش شما اجرا شد'
              : '✗ سفارش شما ' +
                (trade.status === 'REJECTED'
                  ? 'رد شد'
                  : trade.status === 'CANCELLED'
                    ? 'لغو شد'
                    : 'ناموفق بود')}
          </div>
        )}
      </Card>
    )
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Pending Orders */}
      {pendingTrades.length > 0 && (
        <div>
          <div className="mb-2 flex items-start gap-2 sm:mb-3">
            <ShoppingCart className="mt-0.5 h-4 w-4 shrink-0 text-yellow-600 dark:text-yellow-400 sm:h-5 sm:w-5" />
            <div className="flex min-w-0 flex-col gap-0.5 sm:gap-1">
              <h3 className="text-sm font-semibold leading-tight sm:text-base">
                شما {activePendingCount.toLocaleString('fa-IR')} سفارش فعال در
                انتظار دارید
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground sm:text-xs">
                <span>فعال: {activePendingCount.toLocaleString('fa-IR')}</span>
                {expiredPendingCount > 0 && (
                  <span className="text-red-600 dark:text-red-300">
                    منقضی: {expiredPendingCount.toLocaleString('fa-IR')}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            {orderedPendingTrades.map(renderTradeCard)}
          </div>
        </div>
      )}

      {/* Completed/Rejected Orders */}
      {completedTrades.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-2 sm:mb-3">
            <CheckCircle className="h-4 w-4 text-gray-600 dark:text-gray-400 sm:h-5 sm:w-5" />
            <h3 className="text-sm font-semibold sm:text-base">
              سفارشات پردازش شده
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
            {completedTrades.map(renderTradeCard)}
          </div>
        </div>
      )}
    </div>
  )
}
