'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Users, ArrowDownCircle, ArrowUpCircle, Activity } from 'lucide-react'
import { RecentRequests } from './recent-requests'
import dynamic from 'next/dynamic'
import type { AdminPendingRequestsResult } from '@/lib/admin-requests'
import { useToast } from '@/hooks/use-toast'
import { AdminDashboardSkeleton } from '@/components/ui/loading-skeletons'
import { showAdminApiError } from '@/lib/admin-notify'
import {
  AdminRealtimeRequestsProvider,
  useAdminRealtimeRequestsContext
} from '@/contexts/admin-realtime-requests-provider'

// Lazy load heavy components
const PriceChart = dynamic(
  () =>
    import('@/components/data/price-chart').then((m) => ({
      default: m.PriceChart
    })),
  {
    ssr: false,
    loading: () => <div className="h-64 animate-pulse rounded bg-gray-100" />
  }
)

interface AdminDashboardProps {
  initialMetrics?: any
  initialPending?: AdminPendingRequestsResult | null
}

const STORAGE_KEY = 'admin_dismissed_request_ids'

/**
 * Inner dashboard component that consumes realtime context
 */
function OptimizedAdminDashboardInner({
  initialMetrics
}: {
  initialMetrics?: any
}) {
  const { toast } = useToast()
  const [metrics, setMetrics] = React.useState<any | null>(
    initialMetrics || null
  )
  const [error, setError] = React.useState<string | null>(null)
  const [volumeData, setVolumeData] = React.useState<any | null>(null)
  const [loading, setLoading] = React.useState(!initialMetrics)

  // ✅ FIXED: Get realtime data from context (single source of truth)
  const {
    requests,
    counts,
    lastUpdate,
    isConnected,
    error: realtimeError,
    refresh: refreshRealtime,
    isLoading: fallbackLoading,
    setRequests
  } = useAdminRealtimeRequestsContext()

  // Load dismissed IDs from localStorage (client-only, after hydration)
  // ⚠️ IMPORTANT: The initial value MUST match between server and client to avoid hydration mismatch.
  // Therefore we start with an empty Set() and then rehydrate from localStorage in a useEffect.
  const [dismissedRequestIds, setDismissedRequestIds] = React.useState<
    Set<string>
  >(() => new Set())

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const ids = JSON.parse(stored) as string[]
        setDismissedRequestIds(new Set(ids))
      }
    } catch (error) {
      console.warn(
        'Failed to load dismissed request IDs from localStorage:',
        error
      )
    }
  }, [])

  // ✅ FIXED: State برای تاریخ و زمان برای جلوگیری از hydration mismatch
  const [currentDate, setCurrentDate] = React.useState<string>('')
  const [lastUpdateTime, setLastUpdateTime] = React.useState<string>('')

  // ✅ FIXED: Track previous requests to detect new ones for toast notification
  const prevRequestsRef = React.useRef<Set<string>>(new Set())

  React.useEffect(() => {
    const currentRequestIds = new Set(requests.map((r) => r.id))
    const prevRequestIds = prevRequestsRef.current

    // تعداد درخواست‌های جدید نسبت به دفعه قبل
    const newCount = Array.from(currentRequestIds).filter(
      (id) => !prevRequestIds.has(id)
    ).length

    if (newCount > 0) {
      toast({
        title: 'درخواست جدید',
        description:
          newCount === 1
            ? 'یک درخواست جدید ثبت شد'
            : `${newCount} درخواست جدید ثبت شد`,
        variant: 'default'
      })
    }

    prevRequestsRef.current = currentRequestIds
  }, [requests, toast])

  // ✅ FIXED: Update date and time only on client side
  React.useEffect(() => {
    setCurrentDate(new Date().toLocaleDateString('fa-IR'))
  }, [])

  React.useEffect(() => {
    setLastUpdateTime(new Date(lastUpdate).toLocaleTimeString('fa-IR'))
  }, [lastUpdate])

  // Save dismissed IDs to localStorage whenever they change
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const idsArray = Array.from(dismissedRequestIds)
      if (idsArray.length > 0) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(idsArray))
      } else {
        localStorage.removeItem(STORAGE_KEY)
      }
    } catch (error) {
      console.warn(
        'Failed to save dismissed request IDs to localStorage:',
        error
      )
    }
  }, [dismissedRequestIds])

  // Clean up old dismissed IDs that are no longer in the requests list
  React.useEffect(() => {
    if (requests.length === 0) return

    const currentRequestIds = new Set(requests.map((req) => req.id))
    setDismissedRequestIds((prev) => {
      const filtered = Array.from(prev).filter((id) =>
        currentRequestIds.has(id)
      )
      if (filtered.length !== prev.size) {
        return new Set(filtered)
      }
      return prev
    })
  }, [requests])

  // Filter out dismissed requests
  const visibleRequests = React.useMemo(() => {
    return requests.filter((req) => !dismissedRequestIds.has(req.id))
  }, [requests, dismissedRequestIds])

  const load = React.useCallback(async () => {
    if (loading) return // Prevent multiple simultaneous loads

    setLoading(true)
    try {
      const [overviewRes, volumeRes] = await Promise.all([
        fetch('/api/admin/overview', {
          next: { revalidate: 30 },
          headers: { 'Cache-Control': 'max-age=30' }
        }),
        fetch('/api/admin/volume?range=7d', {
          next: { revalidate: 60 },
          headers: { 'Cache-Control': 'max-age=60' }
        })
      ])

      const overview = await overviewRes.json()
      const volume = await volumeRes.json()

      if (!overviewRes.ok || overview?.ok === false) {
        setError(overview?.error || 'خطا در بارگذاری')
      } else {
        setMetrics(overview)
        setError(null)
      }

      if (volumeRes.ok && volume?.ok) {
        setVolumeData(volume)
      }
      await refreshRealtime()
    } catch (e: any) {
      setError('خطای شبکه')
    } finally {
      setLoading(false)
    }
  }, [loading, refreshRealtime])

  React.useEffect(() => {
    if (!initialMetrics) {
      load()
    }
  }, [load, initialMetrics])

  const handleRequestAction = React.useCallback(
    async (requestId: string, action: 'approve' | 'reject', type: string) => {
      try {
        const response = await fetch(`/api/admin/requests/${requestId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, type })
        })

        if (!response.ok) {
          const errorData = await response
            .json()
            .catch(() => ({ error: 'خطای شبکه' }))
          showAdminApiError('admin.requests', errorData?.error, {
            status: response.status,
            onRetry: () => handleRequestAction(requestId, action, type),
            retryLabel: 'تلاش مجدد'
          })
          throw new Error(errorData?.error || `HTTP ${response.status}`)
        }

        const result = await response.json()

        if (result.ok) {
          toast({
            title: 'موفق',
            description: `درخواست ${action === 'approve' ? 'تایید' : 'رد'} شد`
          })
          // Optimistic update - remove from list immediately
          setRequests((prev) => prev.filter((req) => req.id !== requestId))
          // Update counts optimistically - counts will be refreshed by realtime hook
          // Reload in background to get fresh data
          setTimeout(() => {
            refreshRealtime()
          }, 500)
        } else {
          showAdminApiError('admin.requests', result.error, {
            onRetry: () => handleRequestAction(requestId, action, type),
            retryLabel: 'تلاش مجدد'
          })
          throw new Error(result.error || 'unknown_error')
        }
      } catch (error) {
        console.error('Error handling request:', error)

        showAdminApiError('admin.requests', error, {
          onRetry: () => handleRequestAction(requestId, action, type),
          retryLabel: 'تلاش مجدد'
        })
        // Re-throw to let caller know it failed
        throw error
      }
    },
    [refreshRealtime, toast]
  )

  const handleViewAllRequests = React.useCallback(() => {
    window.location.href = '/admin/requests'
  }, [])

  const handleDismissRequest = React.useCallback(
    (requestId: string) => {
      // Add to dismissed set - this will filter it out from visible requests
      setDismissedRequestIds((prev) => new Set([...prev, requestId]))
      // Show toast notification
      toast({
        title: 'بسته شد',
        description: 'درخواست منقضی شده بسته شد'
      })
    },
    [toast]
  )

  // ✅ UX: استفاده از skeleton loader به جای spinner ساده
  if (loading) {
    return (
      <main className="space-y-8">
        <AdminDashboardSkeleton />
      </main>
    )
  }

  if (error)
    return <main className="py-10 text-center text-red-600">{error}</main>
  if (!metrics || !metrics.ok)
    return <main className="py-10 text-center">در حال بارگذاری...</main>

  const deposits = Number(metrics?.deposits ?? 0)
  const withdrawals = Number(metrics?.withdrawals ?? 0)
  const customers = Number(metrics?.customers ?? 0)

  return (
    <main className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="gradient-text text-3xl font-bold">داشبورد مدیریت</h1>
        <div className="flex items-center gap-2">
          <div className="hidden text-sm text-muted-foreground sm:block">
            {currentDate || '...'}
          </div>
          <Button asChild variant="outline" size="sm">
            <a href="/admin/settings">تنظیمات</a>
          </Button>
        </div>
      </div>

      {/* ✅ FIXED: Realtime data now comes from context, no wrapper needed */}

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="p-5 transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted-foreground">
                تعداد مشتریان
              </div>
              <div className="mt-2 text-3xl font-bold">
                {customers.toLocaleString('fa-IR')}
              </div>
            </div>
            <div className="rounded-lg bg-primary/10 p-3 text-primary">
              <Users className="size-6" />
            </div>
          </div>
        </Card>
        <Card className="p-5 transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted-foreground">
                جمع واریز
              </div>
              <div className="mt-2 text-3xl font-bold text-emerald-700">
                {deposits.toLocaleString('fa-IR')}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-600/10 p-3 text-emerald-700">
              <ArrowDownCircle className="size-6" />
            </div>
          </div>
        </Card>
        <Card className="p-5 transition-transform hover:-translate-y-0.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-muted-foreground">
                جمع برداشت
              </div>
              <div className="mt-2 text-3xl font-bold text-amber-700">
                {withdrawals.toLocaleString('fa-IR')}
              </div>
            </div>
            <div className="rounded-lg bg-amber-600/10 p-3 text-amber-700">
              <ArrowUpCircle className="size-6" />
            </div>
          </div>
        </Card>
      </div>

      {/* درخواست‌های اخیر - بخش بزرگ با اطلاعات کامل */}
      <Card className="p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-100 p-2 dark:bg-emerald-900/30">
              <Activity className="size-5 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold">درخواست‌های اخیر</h2>
              <p className="text-xs text-muted-foreground">
                مدیریت و بررسی درخواست‌های در انتظار | مجموع:{' '}
                {counts.total.toLocaleString('fa-IR')}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground/70">
                آخرین به‌روزرسانی: {lastUpdateTime || '...'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs ${
                isConnected
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                  : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
              }`}
            >
              <div
                className={`h-2 w-2 rounded-full ${
                  isConnected ? 'animate-pulse bg-emerald-500' : 'bg-yellow-500'
                }`}
              ></div>
              {isConnected
                ? 'به‌روزرسانی خودکار فعال است'
                : 'در حال تلاش برای اتصال مجدد'}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => (window.location.href = '/admin/requests')}
              className="text-xs"
            >
              مشاهده همه →
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshRealtime}
              disabled={fallbackLoading}
              className="text-xs"
            >
              {fallbackLoading ? 'در حال بروزرسانی...' : 'بروزرسانی دستی'}
            </Button>
          </div>
        </div>
        {realtimeError && (
          <div className="mb-3 text-xs text-red-500">
            خطای ارتباط زنده: {realtimeError}
          </div>
        )}
        <RecentRequests
          requests={visibleRequests.map((req) => {
            if (req.type === 'TRANSFER') {
              return {
                ...req,
                fromUser: req.fromUser
                  ? {
                      ...req.fromUser,
                      firstName: req.fromUser.firstName ?? undefined,
                      lastName: req.fromUser.lastName ?? undefined,
                      phone: req.fromUser.phone ?? undefined
                    }
                  : undefined,
                toUser: (req as any).toUser
                  ? {
                      ...(req as any).toUser,
                      firstName: (req as any).toUser.firstName ?? undefined,
                      lastName: (req as any).toUser.lastName ?? undefined,
                      phone: (req as any).toUser.phone ?? undefined
                    }
                  : undefined
              } as any
            }
            return {
              ...req,
              user:
                'user' in req && req.user
                  ? {
                      ...req.user,
                      firstName: req.user.firstName ?? undefined,
                      lastName: req.user.lastName ?? undefined,
                      phone: req.user.phone ?? undefined
                    }
                  : undefined,
              reference:
                'reference' in req ? (req.reference ?? undefined) : undefined,
              bankAccount:
                'bankAccount' in req
                  ? (req.bankAccount ?? undefined)
                  : undefined
            } as any
          })}
          onViewAll={handleViewAllRequests}
          onAction={handleRequestAction}
          onDismiss={handleDismissRequest}
          variant="compact"
        />
      </Card>

      {/* حجم روزانه */}
      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">حجم معاملات 7 روز اخیر</h2>
          {volumeData?.summary && (
            <div className="text-sm text-muted-foreground">
              مجموع: {volumeData.summary.total.toLocaleString('fa-IR')} ریال
            </div>
          )}
        </div>
        {volumeData?.daily && volumeData.daily.length > 0 ? (
          <PriceChart data={volumeData.daily} />
        ) : (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            <div className="text-center">
              <p className="text-sm">داده‌ای برای نمایش وجود ندارد</p>
              <p className="mt-1 text-xs">
                احتمالاً تراکنشی در 7 روز گذشته ثبت نشده است
              </p>
            </div>
          </div>
        )}
      </Card>

      <Card className="p-5">
        <div className="mb-3 text-base font-semibold">
          درخواست‌های در انتظار
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {metrics.pending.deposits}
            </span>
            <span>واریز</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700">
              {metrics.pending.withdrawals}
            </span>
            <span>برداشت</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
              {metrics.pending.trades}
            </span>
            <span>معامله</span>
          </div>
        </div>
      </Card>
    </main>
  )
}

/**
 * Admin dashboard component
 *
 * ✅ FIXED: Wrapped with AdminRealtimeRequestsProvider for single source of truth
 * - Initial data comes from server-side props
 * - Real-time updates come via SSE from context
 * - All child components consume from context
 */
export function OptimizedAdminDashboard({
  initialMetrics,
  initialPending
}: AdminDashboardProps) {
  return (
    <AdminRealtimeRequestsProvider initialData={initialPending || undefined}>
      <OptimizedAdminDashboardInner initialMetrics={initialMetrics} />
    </AdminRealtimeRequestsProvider>
  )
}
