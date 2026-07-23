'use client'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { Spinner } from '@/components/ui/spinner'
import type { ProductQuotes, TradingProductSummary } from '@/lib/trading-data'
import type { Session } from 'next-auth'
import { apiFetch } from '@/lib/api'
import { useRealTimeCustomerRequests } from '@/hooks/useRealTimeCustomerRequests'
import type { PlatformSettings } from '@/lib/settings'
import { ErrorBoundary } from '@/components/ui/error-boundary'

// ✅ Dynamic imports with proper error handling and correct export pattern
// All components use named exports, so we use .then(m => ({ default: m.ComponentName })) pattern
// Added error handling to catch and log any import failures
const PendingOrdersCards = dynamic(
  () =>
    import('@/components/dashboard/pending-orders-cards')
      .then((m) => {
        if (!m || !m.PendingOrdersCards) {
          throw new Error('PendingOrdersCards export not found')
        }
        return { default: m.PendingOrdersCards }
      })
      .catch((error) => {
        console.error(
          '[TradePageClient] Failed to load PendingOrdersCards:',
          error
        )
        // Return a fallback component that doesn't crash
        return { default: () => null }
      }),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-32 items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const BuySellForm = dynamic(
  () =>
    import('@/components/trading/buy-sell-form')
      .then((m) => {
        if (!m || !m.BuySellForm) {
          throw new Error('BuySellForm export not found')
        }
        return { default: m.BuySellForm }
      })
      .catch((error) => {
        console.error('[TradePageClient] Failed to load BuySellForm:', error)
        // Return a fallback component that shows an error message
        return {
          default: () => (
            <div className="flex h-64 items-center justify-center p-4">
              <div className="text-center">
                <p className="mb-2 text-red-500">خطا در بارگذاری فرم معاملات</p>
                <p className="text-sm text-muted-foreground">
                  لطفاً صفحه را رفرش کنید
                </p>
              </div>
            </div>
          )
        }
      }),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const BuySellFormV2 = dynamic(
  () =>
    import('@/components/trading/buy-sell-form-v2')
      .then((m) => {
        if (!m || !m.BuySellFormV2) {
          throw new Error('BuySellFormV2 export not found')
        }
        return { default: m.BuySellFormV2 }
      })
      .catch((error) => {
        console.error('[TradePageClient] Failed to load BuySellFormV2:', error)
        return {
          default: () => (
            <div className="flex h-64 items-center justify-center p-4">
              <div className="text-center">
                <p className="mb-2 text-red-500">خطا در بارگذاری فرم معاملات</p>
                <p className="text-sm text-muted-foreground">
                  لطفاً صفحه را رفرش کنید
                </p>
              </div>
            </div>
          )
        }
      }),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const BuySellFormV3 = dynamic(
  () =>
    import('@/components/trading/buy-sell-form-v3')
      .then((m) => {
        if (!m || !m.BuySellFormV3) {
          throw new Error('BuySellFormV3 export not found')
        }
        return { default: m.BuySellFormV3 }
      })
      .catch((error) => {
        console.error('[TradePageClient] Failed to load BuySellFormV3:', error)
        return {
          default: () => (
            <div className="flex h-64 items-center justify-center p-4">
              <div className="text-center">
                <p className="mb-2 text-red-500">خطا در بارگذاری فرم معاملات</p>
                <p className="text-sm text-muted-foreground">
                  لطفاً صفحه را رفرش کنید
                </p>
              </div>
            </div>
          )
        }
      }),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const PriceCalculator = dynamic(
  () =>
    import('@/components/trading/price-calculator')
      .then((m) => {
        if (!m || !m.PriceCalculator) {
          throw new Error('PriceCalculator export not found')
        }
        return { default: m.PriceCalculator }
      })
      .catch((error) => {
        console.error(
          '[TradePageClient] Failed to load PriceCalculator:',
          error
        )
        // Return a fallback component that doesn't crash
        return { default: () => null }
      }),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

interface TradePageClientProps {
  products: TradingProductSummary[]
  quotes: Record<string, ProductQuotes>
  settings?: PlatformSettings
  session?: Session | null
  sessionStatus?: 'authenticated' | 'unauthenticated' | 'loading'
}

function TradePageClientInner({
  products,
  quotes,
  settings,
  session,
  sessionStatus
}: TradePageClientProps) {
  // ✅ OPTIMIZED: Session passed as prop from server component to eliminate useSession() call
  // This reduces redundant /api/auth/session network requests
  const [status, setStatus] = React.useState(
    sessionStatus || (session ? 'authenticated' : 'unauthenticated')
  )
  const [pending, setPending] = React.useState<{ trades: any[] }>({
    trades: []
  })
  const [pendingLoading, setPendingLoading] = React.useState(false)
  // ریل‌تایم وضعیت درخواست‌ها (SSE مشترک با داشبورد)
  const { lastUpdate } = useRealTimeCustomerRequests()

  // ✅ FIXED: Update status when sessionStatus prop changes
  React.useEffect(() => {
    const newStatus =
      sessionStatus || (session ? 'authenticated' : 'unauthenticated')
    setStatus(newStatus)
  }, [sessionStatus, session])

  // ✅ FIXED: Guard to prevent duplicate /api/pending fetches
  const hasFetchedPendingRef = React.useRef(false)

  // ✅ P0 FIX: Fetch pending trades once after authentication (بدون لودینگ مزاحم طولانی)
  React.useEffect(() => {
    // Skip if already fetched
    if (hasFetchedPendingRef.current) {
      return
    }

    // Skip if still loading session
    if (status === 'loading') {
      return
    }

    // If not authenticated, don't fetch
    if (status !== 'authenticated') {
      setPendingLoading(false)
      return
    }

    hasFetchedPendingRef.current = true
    setPendingLoading(true)

    const loadPending = async () => {
      try {
        const res = await apiFetch<any>(`/api/pending?_t=${Date.now()}&_refresh=1`)

        if (res?.ok && res.data?.trades) {
          setPending({ trades: res.data.trades || [] })
        }
      } catch (err) {
        // Silent fail for pending trades loading
      } finally {
        setPendingLoading(false)
      }
    }

    loadPending()
  }, [status])

  // ✅ FIXED: Listen for trade submission events to refresh pending trades - only when authenticated
  React.useEffect(() => {
    if (status !== 'authenticated') {
      return
    }

    const handleTradeSubmitted = async (event: Event) => {
      const customEvent = event as CustomEvent<{
        tradeId: string
        timestamp: number
        forceRefresh?: boolean
      }>

      try {
        // Set loading state only برای رفرش پس از ارسال
        setPendingLoading(true)

        // Use timestamp to bypass cache
        const timestamp = Date.now()
        const res = await apiFetch<any>(
          `/api/pending?_t=${timestamp}&_refresh=1`
        )

        // ✅ FIXED: /api/pending uses successResponse which wraps data in res.data
        if (res?.ok && res.data?.trades) {
          setPending({ trades: res.data.trades || [] })
          setPendingLoading(false)
        } else if (res?.ok && res.trades) {
          // Fallback: check if trades are directly in response
          setPending({ trades: res.trades || [] })
          setPendingLoading(false)
        } else {
          setPendingLoading(false)
        }
      } catch (err) {
        // On error, stop loading
        setPendingLoading(false)
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener(
        'trade-submitted',
        handleTradeSubmitted as EventListener
      )
      return () => {
        window.removeEventListener(
          'trade-submitted',
          handleTradeSubmitted as EventListener
        )
      }
    }
  }, [status])

  // ✅ ریل‌تایم: هر بار که SSE مشتری (useRealTimeCustomerRequests) به‌روزرسانی جدید بگیرد
  // لیست سفارش‌ها را از /api/pending با _refresh تازه می‌کنیم تا تأیید/رد ادمین در همین صفحه هم منعکس شود
  React.useEffect(() => {
    if (status !== 'authenticated') return
    // اگر هنوز بار اول pending را نگرفته‌ایم، اجازه بده همان افکت اولیه کارش را بکند
    if (!hasFetchedPendingRef.current) return

    const refreshFromRealtime = async () => {
      try {
        const timestamp = Date.now()
        const res = await apiFetch<any>(
          `/api/pending?_t=${timestamp}&_refresh=1`
        )

        if (res?.ok && res.data?.trades) {
          setPending({ trades: res.data.trades || [] })
        } else if (res?.ok && res.trades) {
          setPending({ trades: res.trades || [] })
        }
      } catch (err) {
        // Silent fail for realtime pending refresh
      }
    }

    refreshFromRealtime()
  }, [lastUpdate, status])

  const hasPendingTrades = React.useMemo(
    () => pending?.trades && pending.trades.length > 0,
    [pending?.trades]
  )

  // بخش ۵: تشخیص انقضای سمت کلاینت — بدون نیاز به SSE
  React.useEffect(() => {
    const id = setInterval(() => {
      setPending((prev) => {
        const now = Date.now()
        let changed = false
        const next = prev.trades.map((t) => {
          if (t.status === 'PENDING' && !t.isExpired && t.expiresAt) {
            if (new Date(t.expiresAt).getTime() <= now) {
              changed = true
              return { ...t, isExpired: true }
            }
          }
          return t
        })
        return changed ? { trades: next } : prev
      })
    }, 15000)
    return () => clearInterval(id)
  }, [])

  // ✅ FIXED: Move useCallback outside conditional render to follow Rules of Hooks
  const handleTradeDismiss = React.useCallback(async (trade: any) => {
    try {
      if (trade.resolutionNotificationId) {
        const response = await fetch('/api/customer/resolutions/ack', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: [trade.resolutionNotificationId] })
        })
        await response.json()
      }
      // Remove from local state
      setPending((prev) => ({
        ...prev,
        trades: prev.trades.filter((t) => t.id !== trade.id)
      }))
    } catch (err) {
      console.error('Failed to dismiss trade:', err)
    }
  }, [])

  return (
    <div className="space-y-6">
      {/* Pending Orders - نمایش درخواست‌های در انتظار
          ✅ UX: فقط وقتی سفارش در انتظار وجود دارد نمایش بده، بدون spinner دائمی */}
      {hasPendingTrades && (
        <PendingOrdersCards
          trades={pending.trades}
          onDismiss={handleTradeDismiss}
        />
      )}

      {/* بخش ۳: درخواست‌های اخیر با وضعیت real-time */}
      {status === 'authenticated' && pending.trades.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/50">
          <h3 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
            درخواست‌های اخیر
          </h3>
          <div className="space-y-2">
            {pending.trades.slice(0, 5).map((trade: any) => {
              const isExpiredNow = trade.isExpired
              const statusLabel =
                trade.status === 'EXECUTED'
                  ? { text: 'تایید شده ✅', cls: 'text-green-600 dark:text-green-400' }
                  : trade.status === 'REJECTED'
                    ? { text: 'رد شده ❌', cls: 'text-red-600 dark:text-red-400' }
                    : isExpiredNow
                      ? { text: 'منقضی شده ⏰', cls: 'text-orange-500 dark:text-orange-400' }
                      : { text: 'در انتظار ⏳', cls: 'text-amber-600 dark:text-amber-400' }
              return (
                <div
                  key={trade.id}
                  className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                    isExpiredNow || trade.status === 'REJECTED'
                      ? 'border-slate-200 opacity-60 dark:border-slate-700'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className="text-slate-700 dark:text-slate-300">
                    {trade.side === 'BUY' ? '🟢 خرید' : '🔴 فروش'}{' '}
                    {trade.product?.name ?? '—'} —{' '}
                    {Number(trade.quantity).toLocaleString('fa-IR')} گرم
                  </span>
                  <span className={`font-medium ${statusLabel.cls}`}>
                    {statusLabel.text}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Main Trade Form and Calculator */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="order-1">
          {settings?.buyFormDesign === 'design2' ? (
            <BuySellFormV2 settings={settings} isAuthenticated={status === 'authenticated'} />
          ) : settings?.buyFormDesign === 'design3' ? (
            <BuySellFormV3 settings={settings} isAuthenticated={status === 'authenticated'} />
          ) : (
            <BuySellForm
              initialProducts={products}
              initialQuotes={quotes}
              settings={settings}
              isAuthenticated={status === 'authenticated'}
            />
          )}
        </div>
        <div className="order-2">
          <PriceCalculator products={products} quotes={quotes} />
        </div>
      </div>
    </div>
  )
}

export function TradePageClient(props: TradePageClientProps) {
  return (
    <ErrorBoundary>
      <TradePageClientInner {...props} />
    </ErrorBoundary>
  )
}
