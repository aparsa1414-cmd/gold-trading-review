'use client'

import * as React from 'react'
import dynamic from 'next/dynamic'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent
} from '@/components/ui/collapsible'
import { FileText, BarChart3, ChevronDown } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { useDashboardStore } from '@/stores/dashboard-store'
import { useDashboardData } from '@/hooks/useDashboardData'
import { useRealTimeCustomerRequests } from '@/hooks/useRealTimeCustomerRequests'
import { apiFetch } from '@/lib/api'
import { SkeletonDashboard } from '@/components/ui/skeleton-loaders'
import { useSettings } from '@/components/layout/settings-provider'
import { ErrorBoundary } from '@/components/ui/error-boundary'

// ✅ FIXED: Use dynamic import for Overview to prevent server component bundling issues
// Overview is a server component, but when imported directly in a client component,
// it can cause "Cannot read properties of undefined (reading 'call')" errors during webpack bundling
const Overview = dynamic(
  () =>
    import('@/components/dashboard/overview').then((m) => ({
      default: m.Overview
    })),
  {
    ssr: false
  }
)
// ✅ FIXED: Use dynamic imports with ssr: false to prevent Server Component import errors
// This ensures components are only loaded on the client side, preventing "Cannot read properties of undefined (reading 'call')" errors
const DashboardHeader = dynamic(
  () =>
    import('@/components/dashboard/dashboard-header').then((m) => ({
      default: m.DashboardHeader
    })),
  { ssr: false }
)
const DashboardDescriptions = dynamic(
  () =>
    import('@/components/dashboard/dashboard-descriptions').then((m) => ({
      default: m.DashboardDescriptions
    })),
  { ssr: false }
)
const DashboardProductsSection = dynamic(
  () =>
    import('@/components/dashboard/dashboard-products-section').then((m) => ({
      default: m.DashboardProductsSection
    })),
  { ssr: false }
)
const DashboardPendingSection = dynamic(
  () =>
    import('@/components/dashboard/dashboard-pending-section').then((m) => ({
      default: m.DashboardPendingSection
    })),
  { ssr: false }
)

// ✅ Code-split heavy collapsible components (lazy-load, no SSR)
const AllocationTable = dynamic(
  () =>
    import('@/components/data/allocation-table').then((m) => ({
      default: m.AllocationTable
    })),
  {
    loading: () => <div className="h-32 animate-pulse rounded-lg bg-muted" />
  }
)

const CustomerInventory = dynamic(
  () =>
    import('@/components/dashboard/customer-inventory').then((m) => ({
      default: m.CustomerInventory
    })),
  {
    loading: () => <div className="h-64 animate-pulse rounded-lg bg-muted" />
  }
)

const InvoiceSummary = dynamic(
  () =>
    import('@/components/dashboard/invoice-summary').then((m) => ({
      default: m.InvoiceSummary
    })),
  {
    loading: () => <div className="h-32 animate-pulse rounded-lg bg-muted" />
  }
)

interface DashboardClientProps {
  initialData: any | null
  initialProducts: any[]
  initialQuotes: Record<string, any>
  initialPending: {
    deposits: any[]
    withdrawals: any[]
    transfers: any[]
    trades: any[]
  }
  initialCustomerRequests: any[]
  initialDescriptions: any[]
  initialInvoice: any | null
  initialInventory: { items: any[]; summary: any } | null
}

function DashboardClientInner({
  initialData,
  initialProducts,
  initialQuotes,
  initialPending,
  initialCustomerRequests,
  initialDescriptions,
  initialInvoice,
  initialInventory
}: DashboardClientProps) {
  // ✅ FIXED: Runtime safety check for missing props
  if (process.env.NODE_ENV === 'development' && !initialData) {
    console.error('[DashboardClient] initialData is missing')
  }

  const router = useRouter()
  // Session is shared via SessionProvider context - useDashboardData also uses same session
  const { data: session, status } = useSession({ required: false })
  const [sessionTimeout, setSessionTimeout] = React.useState(false)

  // Initialize store with initial data
  // ✅ FIXED: Include all initial props in dependency array to prevent stale data
  // But use ref to ensure we only initialize once per mount
  const hasInitializedRef = React.useRef(false)
  React.useEffect(() => {
    if (!hasInitializedRef.current) {
      useDashboardStore.getState().initialize({
        data: initialData,
        products: initialProducts,
        quotes: initialQuotes,
        pending: initialPending,
        customerRequests: initialCustomerRequests,
        descriptions: initialDescriptions,
        invoice: initialInvoice,
        inventory: initialInventory
      })
      hasInitializedRef.current = true
    }
  }, [
    initialData,
    initialProducts,
    initialQuotes,
    initialPending,
    initialCustomerRequests,
    initialDescriptions,
    initialInvoice,
    initialInventory
  ])

  // ✅ FIXED: Single source of truth for realtime requests - call hook at DashboardClient level
  // This prevents duplicate SSE connections when DashboardHeader also called the hook
  const { requests: realTimeRequests, error: requestsError, lastUpdate } =
    useRealTimeCustomerRequests()
  const setCustomerRequests = useDashboardStore(
    (state) => state.setCustomerRequests
  )
  const setPending = useDashboardStore((state) => state.setPending)

  // SSE: only sync lightweight request list (counts / notifications)
  React.useEffect(() => {
    if (realTimeRequests) {
      setCustomerRequests(realTimeRequests)
    }
  }, [realTimeRequests, setCustomerRequests])

  // SSE: refresh pending cards from /api/pending (same shape as trade page)
  React.useEffect(() => {
    if (status !== 'authenticated' || !session) return
    if (!hasInitializedRef.current) return

    const refreshPendingFromApi = async () => {
      try {
        const res = await apiFetch<any>(
          `/api/pending?_t=${Date.now()}&_refresh=1`
        )
        const pendingData = res?.data ?? res
        if (res?.ok && pendingData) {
          setPending({
            deposits: pendingData.deposits || [],
            withdrawals: pendingData.withdrawals || [],
            transfers: pendingData.transfers || [],
            trades: pendingData.trades || []
          })
        }
      } catch (err) {
        console.error('Failed to refresh dashboard pending from realtime:', err)
      }
    }

    refreshPendingFromApi()
  }, [lastUpdate, status, session, setPending])

  // Use dashboard data hook for data fetching and real-time updates
  useDashboardData()

  // Session timeout handling
  React.useEffect(() => {
    if (status === 'loading') {
      const timer = setTimeout(() => {
        setSessionTimeout(true)
        router.push('/auth/signin')
      }, 2000)
      return () => clearTimeout(timer)
    } else {
      setSessionTimeout(false)
    }
  }, [status, router])

  // Get state from store (selectors prevent unnecessary re-renders)
  const data = useDashboardStore((state) => state.data)
  const loading = useDashboardStore((state) => state.loading)
  const error = useDashboardStore((state) => state.error)
  const invoiceData = useDashboardStore((state) => state.invoiceData)
  const inventoryState = useDashboardStore((state) => state.inventoryState)

  // Redirect if unauthenticated
  React.useEffect(() => {
    if (status === 'loading') return
    if (status === 'unauthenticated' || !session) {
      router.push('/auth/signin')
    }
  }, [session, status, router])

  // Computed values from store
  const cash = React.useMemo(() => data?.cash ?? 0, [data?.cash])
  const debt = React.useMemo(() => data?.debt ?? undefined, [data?.debt])
  const debtMode = React.useMemo(
    () => data?.debtMode ?? undefined,
    [data?.debtMode]
  )
  const total = React.useMemo(
    () => data?.totalValue ?? cash,
    [data?.totalValue, cash]
  )
  const hasInventory = React.useMemo(
    () => inventoryState?.items && inventoryState.items.length > 0,
    [inventoryState?.items]
  )
  const hasInvoice = React.useMemo(() => invoiceData !== null, [invoiceData])
  const hasAllocation = React.useMemo(
    () =>
      data?.assetSummary && Object.keys(data?.assetSummary ?? {}).length > 0,
    [data?.assetSummary]
  )

  const allocationSummary = React.useMemo(() => {
    const summary = data?.assetSummary || {}
    const weightSummary: Record<string, number> = {}
    Object.entries(summary).forEach(([symbol, asset]: [string, any]) => {
      if (asset && typeof asset === 'object' && 'weight' in asset) {
        weightSummary[asset.name || symbol] = Number(asset.weight) || 0
      } else if (typeof asset === 'number') {
        weightSummary[symbol] = asset
      }
    })
    return weightSummary
  }, [data?.assetSummary])

  // تنظیمات نمایشی داشبورد مشتری (از تنظیمات پلتفرم)
  const settings = useSettings()
  const dashboardSections = settings?.customerDashboardSections
  const showOverview = dashboardSections?.overview ?? true
  const showDescriptions = dashboardSections?.descriptions ?? true
  const showProducts = dashboardSections?.products ?? true
  const showPending = dashboardSections?.pending ?? true
  const showInvoiceCard = dashboardSections?.invoiceCard ?? true
  const showTransactionsLink = dashboardSections?.transactionsLink ?? true
  const showInventory = dashboardSections?.inventory ?? true

  // ✅ FIXED: اگر session timeout شده یا loading خیلی طول کشیده، سریع redirect کنیم
  // ✅ UX: استفاده از skeleton loader به جای spinner ساده
  if (status === 'loading' && !sessionTimeout) {
    return <SkeletonDashboard />
  }

  // ✅ FIXED: اگر timeout شده، نشان دهیم که در حال redirect هستیم
  if (sessionTimeout) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <Spinner />
          <p className="mt-4 text-gray-600 dark:text-gray-400">
            در حال هدایت به صفحه ورود...
          </p>
        </div>
      </div>
    )
  }

  if (status === 'unauthenticated' || !session) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <p className="text-gray-600 dark:text-gray-400">
            در حال هدایت به صفحه ورود...
          </p>
        </div>
      </div>
    )
  }

  // ✅ FIXED: استفاده از Skeleton loader به جای Spinner ساده
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    )
  }
  if (error) return <div className="text-center text-red-600">{error}</div>
  if (!data) return null

  return (
    <div className="space-y-4 pb-20 sm:space-y-6 md:pb-6">
      <DashboardHeader requestsError={requestsError} />
      {/* نمایش کالاها در اولویت اول برای مشتری */}
      {showProducts && <DashboardProductsSection />}
      {/* خلاصه وضعیت مالی کاربر (موجودی نقدی / بدهی نقدی / ارزش بازار طلا) */}
      {showOverview && (
        <Overview cash={cash} debt={debt} debtMode={debtMode} total={total} />
      )}
      {showDescriptions && <DashboardDescriptions />}
      {showPending && <DashboardPendingSection />}

      {/* 7. InvoiceSummary - Collapsible (اولویت هفتم) */}
      {showInvoiceCard && hasInvoice && (
        <Collapsible
          defaultOpen={false}
          className="overflow-hidden rounded-xl border dark:border-slate-700 dark:bg-[#0e203f]"
        >
          <CollapsibleTrigger className="group flex w-full items-center justify-between rounded-t-xl p-3 transition-colors hover:bg-muted/50 sm:p-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate text-sm font-semibold sm:text-base">
                صورتحساب حساب
              </span>
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent className="p-0">
            <InvoiceSummary initialData={invoiceData} />
          </CollapsibleContent>
        </Collapsible>
      )}

      {/* 8. لینک ساده به صفحه موجودی و تراکنش‌ها به‌جای گزارش تخصیص دارایی */}
      {showTransactionsLink && (
        <Card className="overflow-hidden rounded-xl border-dashed border-amber-500/40 bg-muted/40 dark:bg-[#0e203f]">
          <div className="flex flex-col items-start justify-between gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="space-y-1">
                <span className="text-sm font-semibold sm:text-base">
                  موجودی و گزارش تراکنش‌ها
                </span>
                <p className="text-[11px] text-muted-foreground sm:text-xs">
                  برای دیدن جزئیات کامل موجودی طلا و سوابق واریز، برداشت و
                  معاملات، به صفحه «موجودی و تراکنش‌ها» بروید.
                </p>
              </div>
            </div>
            <Button
              asChild
              size="sm"
              className="btn-golden-hover text-xs sm:text-sm"
            >
              <Link href="/transactions">رفتن به موجودی و تراکنش‌ها</Link>
            </Button>
          </div>
        </Card>
      )}
      {/* CustomerInventory - موجودی به تفکیک */}
      {showInventory && hasInventory && (
        <CustomerInventory
          initialItems={inventoryState?.items}
          initialSummary={inventoryState?.summary}
        />
      )}
    </div>
  )
}

export function DashboardClient(props: DashboardClientProps) {
  return (
    <ErrorBoundary>
      <DashboardClientInner {...props} />
    </ErrorBoundary>
  )
}
