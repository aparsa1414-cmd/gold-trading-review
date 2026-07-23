'use client'
import * as React from 'react'
import { Suspense } from 'react'
import dynamic from 'next/dynamic'
import { Spinner } from '@/components/ui/spinner'

// Lazy load heavy components with better loading states
const Overview = dynamic(
  () => import('./overview').then((m) => ({ default: m.Overview })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[200px] items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const AccountBalance = dynamic(
  () =>
    import('./account-balance').then((m) => ({ default: m.AccountBalance })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[150px] items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const OptimizedProductCards = dynamic(
  () =>
    import('./optimized-product-cards').then((m) => ({
      default: m.OptimizedProductCards
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[200px] items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const OptimizedPendingRequests = dynamic(
  () =>
    import('./optimized-pending-requests').then((m) => ({
      default: m.OptimizedPendingRequests
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[300px] items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

const PriceUpdateTimestamp = dynamic(
  () =>
    import('./price-update-timestamp').then((m) => ({
      default: m.PriceUpdateTimestamp
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[50px] items-center justify-center">
        <Spinner />
      </div>
    )
  }
)

// Memoized components for better performance
const MemoizedOverview = React.memo(Overview)
const MemoizedAccountBalance = React.memo(AccountBalance)
const MemoizedOptimizedProductCards = React.memo(OptimizedProductCards)
const MemoizedOptimizedPendingRequests = React.memo(OptimizedPendingRequests)
const MemoizedPriceUpdateTimestamp = React.memo(PriceUpdateTimestamp)

// Error boundary for dashboard components
class DashboardErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Dashboard component error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-lg bg-red-50 p-4 text-center text-red-600">
          <h3 className="font-semibold">خطا در بارگذاری داشبورد</h3>
          <p className="mt-1 text-sm">لطفاً صفحه را رفرش کنید</p>
        </div>
      )
    }

    return this.props.children
  }
}

interface OptimizedDashboardProps {
  data: any
  products: any[]
  quotes: Record<string, any>
  pending: any
  customerRequests: any[]
  loading: boolean
  productsLoading: boolean
  quotesLoading: boolean
  requestsLoading: boolean
  settings?: {
    enableCashPurchaseMode?: boolean
  }
}

export function OptimizedDashboard({
  data,
  products,
  quotes,
  pending,
  customerRequests,
  loading,
  productsLoading,
  quotesLoading,
  requestsLoading,
  settings
}: OptimizedDashboardProps) {
  // Memoize expensive calculations
  const cash = React.useMemo(() => data?.cash ?? 0, [data?.cash])
  const debt = React.useMemo(() => data?.debt ?? undefined, [data?.debt])
  const debtMode = React.useMemo(
    () => data?.debtMode ?? undefined,
    [data?.debtMode]
  )
  const alloc = React.useMemo(
    () => data?.assetSummary ?? {},
    [data?.assetSummary]
  )
  const recent = React.useMemo(
    () =>
      (data?.recent ?? []).map((t: any, index: number) => ({
        id: t.id ?? `${t.type || 'UNKNOWN'}-${t.createdAt || ''}-${index}`,
        type: t.type || 'UNKNOWN',
        amount: Number(t.amount) || 0,
        createdAt: t.createdAt || new Date().toISOString()
      })),
    [data?.recent]
  )
  const total = React.useMemo(
    () => (typeof data?.totalValue === 'number' ? data.totalValue : cash * 10),
    [data?.totalValue, cash]
  )
  const perf = React.useMemo(
    () => (data?.performance ?? []) as Array<{ t: string; v: number }>,
    [data?.performance]
  )

  // Memoize loading state for products
  const isProductsLoading = React.useMemo(
    () => productsLoading || quotesLoading,
    [productsLoading, quotesLoading]
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="text-center text-red-600">خطا در بارگذاری داده‌ها</div>
    )
  }

  return (
    <DashboardErrorBoundary>
      <main className="space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="gradient-text heading-gold text-3xl font-bold">
            داشبورد
          </h1>
          <div className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString('fa-IR')}
          </div>
        </div>

        {/* Products Section */}
        <div className="hover-golden rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="mb-3 text-lg font-semibold">کالاها</div>
          <Suspense
            fallback={
              <div className="flex h-[200px] items-center justify-center">
                <Spinner />
              </div>
            }
          >
            <MemoizedOptimizedProductCards
              products={products}
              quotes={quotes}
              loading={isProductsLoading}
              settings={settings}
            />
          </Suspense>
        </div>

        {/* Account Balance */}
        <Suspense
          fallback={
            <div className="flex h-[150px] items-center justify-center">
              <Spinner />
            </div>
          }
        >
          <MemoizedAccountBalance />
        </Suspense>

        {/* Price Update Timestamp */}
        <Suspense
          fallback={
            <div className="flex h-[50px] items-center justify-center">
              <Spinner />
            </div>
          }
        >
          <MemoizedPriceUpdateTimestamp />
        </Suspense>

        {/* Overview */}
        <Suspense
          fallback={
            <div className="flex h-[200px] items-center justify-center">
              <Spinner />
            </div>
          }
        >
          <MemoizedOverview
            cash={cash}
            debt={debt}
            debtMode={debtMode}
            total={total}
          />
        </Suspense>

        {/* Pending Requests */}
        <Suspense
          fallback={
            <div className="flex h-[300px] items-center justify-center">
              <Spinner />
            </div>
          }
        >
          <MemoizedOptimizedPendingRequests pending={pending} />
        </Suspense>
      </main>
    </DashboardErrorBoundary>
  )
}

// Export with display name for debugging
OptimizedDashboard.displayName = 'OptimizedDashboard'
