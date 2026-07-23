'use client'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAdminRealtimeRequestsContext } from '@/contexts/admin-realtime-requests-provider'
import { showAdminApiError, showAdminApiSuccess } from '@/lib/admin-notify'
import { SkeletonRequestList } from '@/components/ui/skeleton-loaders'

// ✅ Code-split heavy admin components (lazy-load, no SSR)
// ✅ UX: استفاده از skeleton loader به جای simple pulse
const RequestCards = dynamic(
  () =>
    import('@/components/admin/request-cards').then((m) => ({
      default: m.RequestCards
    })),
  {
    loading: () => <SkeletonRequestList count={6} />
  }
)

const SmsPreview = dynamic(
  () =>
    import('@/components/admin/sms-preview').then((m) => ({
      default: m.SmsPreview
    })),
  {
    loading: () => null, // Optional component, no loading state needed
    ssr: false // Only needed client-side
  }
)

/**
 * Admin requests client component
 *
 * ✅ FIXED: Now uses AdminRealtimeRequestsProvider context as single source of truth
 * - Removed manual polling (was polling every 60 seconds)
 * - Removed local state management (requests, counts)
 * - All data comes from realtime context, updated via SSE
 */
export function AdminRequestsClient() {
  // ✅ FIXED: Get data from realtime context (single source of truth)
  const {
    requests,
    counts,
    isLoading,
    refresh,
    setRequests,
    setCounts,
    isConnected,
    error
  } = useAdminRealtimeRequestsContext()
  const [filter, setFilter] = React.useState<
    'ALL' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'TRADE'
  >('ALL')

  // ✅ FIXED: Memoize filtered requests برای جلوگیری از re-compute غیرضروری
  const filteredRequests = React.useMemo(() => {
    return filter === 'ALL'
      ? requests
      : requests.filter((req) => req.type === filter)
  }, [requests, filter])

  // ✅ FIXED: Memoize filter info
  const getFilterInfo = React.useCallback((type: string) => {
    switch (type) {
      case 'DEPOSIT':
        return {
          label: 'واریزها',
          icon: '💰',
          color:
            'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
        }
      case 'WITHDRAWAL':
        return {
          label: 'برداشت‌ها',
          icon: '💸',
          color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
        }
      case 'TRANSFER':
        return {
          label: 'حواله‌ها',
          icon: '🔄',
          color:
            'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
        }
      case 'TRADE':
        return {
          label: 'معاملات',
          icon: '⚖️',
          color:
            'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'
        }
      default:
        return {
          label: 'همه',
          icon: '📋',
          color:
            'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
        }
    }
  }, [])

  // ✅ FIXED: Removed manual polling - realtime updates come via SSE from context
  // The refresh function from context can be used for manual refresh if needed

  const handleAction = React.useCallback(
    async (requestId: string, action: 'approve' | 'reject', type: string) => {
      try {
        const response = await fetch(`/api/admin/requests/${requestId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, type })
        })

        const result = await response.json().catch(() => ({}))

        if ((result as any).ok) {
          showAdminApiSuccess(
            'admin.requests',
            `درخواست ${action === 'approve' ? 'تایید' : 'رد'} شد`
          )
          // Optimistic update - remove from list immediately
          setRequests((prev) => prev.filter((req) => req.id !== requestId))
          // Update counts optimistically
          setCounts((prev) => ({
            ...prev,
            [type.toLowerCase() + 's']: Math.max(
              0,
              prev[(type.toLowerCase() + 's') as keyof typeof prev] - 1
            ),
            total: Math.max(0, prev.total - 1)
          }))
          // ✅ FIXED: Use refresh from context instead of manual loadRequests
          // Realtime updates will come via SSE automatically
          setTimeout(() => {
            refresh()
          }, 500)
        } else {
          // ✅ UX: استفاده از helper مرکزی اعلان ادمین
          showAdminApiError(
            'admin.requests',
            (result as any).error || new Error('خطای نامشخص'),
            {
              onRetry: () => handleAction(requestId, action, type),
              retryLabel: 'تلاش مجدد',
              status: response.status
            }
          )
        }
      } catch (error) {
        console.error('Error handling request:', error)
        // ✅ UX: استفاده از helper مرکزی اعلان ادمین
        showAdminApiError('admin.requests', error, {
          onRetry: () => handleAction(requestId, action, type),
          retryLabel: 'تلاش مجدد'
        })
      }
    },
    [refresh, setRequests, setCounts]
  )

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="gradient-text heading-gold text-3xl font-bold">
            درخواست‌های مشتریان
          </h1>
          {error && (
            <div className="text-xs text-red-500">خطای ارتباط: {error}</div>
          )}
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
            {isConnected ? 'به‌روزرسانی خودکار فعال' : 'در حال اتصال...'}
          </div>
        </div>
        <Button onClick={refresh} variant="outline" disabled={isLoading}>
          {isLoading ? 'در حال بروزرسانی...' : 'بروزرسانی دستی'}
        </Button>
      </div>

      {/* آمار کلی */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">
            {counts.deposits}
          </div>
          <div className="text-sm text-muted-foreground">واریز</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-red-600 dark:text-red-400">
            {counts.withdrawals}
          </div>
          <div className="text-sm text-muted-foreground">برداشت</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
            {counts.transfers}
          </div>
          <div className="text-sm text-muted-foreground">حواله</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {counts.trades}
          </div>
          <div className="text-sm text-muted-foreground">معامله</div>
        </Card>
        <Card className="p-4 text-center">
          <div className="text-2xl font-bold">{counts.total}</div>
          <div className="text-sm text-muted-foreground">کل</div>
        </Card>
      </div>

      {/* فیلترها */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-2">
          {['ALL', 'DEPOSIT', 'WITHDRAWAL', 'TRANSFER', 'TRADE'].map((type) => {
            const info = getFilterInfo(type)
            const isActive = filter === type
            return (
              <Button
                key={type}
                variant={isActive ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter(type as any)}
                className={`${isActive ? '' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}`}
              >
                <span className="mr-1">{info.icon}</span>
                {info.label}
              </Button>
            )
          })}
        </div>
      </Card>

      {/* کارت‌های درخواست */}
      {isLoading ? (
        // ✅ UX: نمایش skeleton loader به جای spinner
        <SkeletonRequestList count={6} />
      ) : (
        <RequestCards
          requests={filteredRequests.map((req) => {
            const base: any = {
              ...req,
              reference:
                req.type === 'DEPOSIT' && 'reference' in req
                  ? (req.reference ?? undefined)
                  : req.type === 'TRANSFER'
                    ? undefined
                    : 'reference' in req
                      ? req.reference
                      : undefined,
              bankAccount:
                'bankAccount' in req
                  ? (req.bankAccount ?? undefined)
                  : undefined,
              note: 'note' in req ? (req.note ?? undefined) : undefined,
              receiptUrl:
                req.type === 'DEPOSIT' && 'receiptUrl' in req
                  ? (req.receiptUrl ?? undefined)
                  : undefined,
              quantity:
                req.type === 'TRADE' && 'quantity' in req
                  ? (req.quantity ?? undefined)
                  : undefined,
              settlementMode:
                req.type === 'TRADE' && 'settlementMode' in req
                  ? (req.settlementMode ?? undefined)
                  : undefined
            }

            if ('user' in req && req.user) {
              base.user = {
                ...req.user,
                firstName: req.user.firstName ?? undefined,
                lastName: req.user.lastName ?? undefined,
                phone: req.user.phone ?? undefined
              }
            }

            if ('fromUser' in req && req.fromUser) {
              base.fromUser = {
                ...req.fromUser,
                firstName: req.fromUser.firstName ?? undefined,
                lastName: req.fromUser.lastName ?? undefined,
                phone: req.fromUser.phone ?? undefined
              }
            }

            if ('toUser' in req && (req as any).toUser) {
              base.toUser = {
                ...(req as any).toUser,
                firstName: (req as any).toUser.firstName ?? undefined,
                lastName: (req as any).toUser.lastName ?? undefined,
                phone: (req as any).toUser.phone ?? undefined
              }
            }

            return base
          })}
          onAction={handleAction}
          onDismiss={(id) => {
            // بستن دستی درخواست‌های منقضی شده در صفحه لیست کامل
            setRequests((prev) => prev.filter((req) => req.id !== id))
          }}
        />
      )}

      {/* پیش‌نمایش پیام‌های پیامک */}
      <SmsPreview />
    </main>
  )
}
