import { Suspense, cache } from 'react'
import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { DashboardClient } from '@/components/dashboard/dashboard-client'
import {
  getDashboardOverview,
  getDashboardBalanceData,
  getDashboardInventoryData,
  getPendingData
} from '@/lib/dashboard-data'
import {
  getActiveTradingProducts,
  getQuotesForProducts
} from '@/lib/trading-data'
import { DashboardSkeleton } from '@/components/ui/loading-skeletons'

// ✅ OPTIMIZED: Cache functions to deduplicate requests across Suspense boundaries
const getOverview = cache((userId: string) => getDashboardOverview(userId))
const getBalance = cache((userId: string) => getDashboardBalanceData(userId))
const getInventory = cache((userId: string) =>
  getDashboardInventoryData(userId)
)
const getPending = cache((userId: string) => getPendingData(userId))
const getProducts = cache(() => getActiveTradingProducts())
const getQuotes = cache((productIds: string[]) =>
  getQuotesForProducts(productIds)
)

// ✅ CRITICAL FIX: Real async components that fetch data but return null
// They only exist to trigger Suspense boundaries and cache data for DashboardContent
// Returning null prevents extra spacing at the top of the dashboard
async function OverviewSection({ userId }: { userId: string }) {
  await getOverview(userId)
  return null
}

async function BalanceSection({ userId }: { userId: string }) {
  await getBalance(userId)
  return null
}

async function InventorySection({ userId }: { userId: string }) {
  await getInventory(userId)
  return null
}

async function PendingSection({ userId }: { userId: string }) {
  await getPending(userId)
  return null
}

async function ProductsSection() {
  await getProducts()
  return null
}

async function DashboardContent({ userId }: { userId: string }) {
  // ✅ CRITICAL FIX: Fetch products first (cached, fast), then everything else in parallel
  // Products must be fetched first to get productIds for quotes
  const products = await getProducts()
  const productIds = products.map((p) => p.id)

  // ✅ CRITICAL FIX: All remaining data fetches in parallel including quotes (no waterfall)
  // Quotes now fetch in parallel with other data, not sequentially after products
  const [overview, balanceData, inventoryData, pendingData, quotes] =
    await Promise.all([
      getOverview(userId),
      getBalance(userId),
      getInventory(userId),
      getPending(userId),
      getQuotes(productIds) // Now in parallel, not sequential
    ])

  const cashRial = balanceData ? (balanceData.cash || 0) * 10 : 0
  const invoiceData = balanceData
    ? {
        cashBalance: balanceData.cash || 0,
        totalAssets: (balanceData.totalValue || 0) - cashRial,
        totalValue: balanceData.totalValue ?? 0,
        assetBreakdown: Object.entries(balanceData.assetSummary || {}).map(
          ([symbol, asset]: [string, any]) => ({
            symbol,
            name: asset.name || symbol,
            weight: asset.weight || 0,
            unit: asset.unit || 'GRAM',
            value: asset.value || 0,
            price:
              asset.weight && asset.weight > 0
                ? (asset.value || 0) / asset.weight
                : 0
          })
        ),
        lastUpdated: balanceData.lastUpdated || new Date().toISOString()
      }
    : null

  const inventoryState = inventoryData?.ok
    ? {
        items: inventoryData.items,
        summary: inventoryData.summary
      }
    : null

  return (
    <DashboardClient
      initialData={overview}
      initialProducts={products}
      initialQuotes={quotes}
      initialPending={pendingData}
      initialCustomerRequests={[]}
      initialDescriptions={[]}
      initialInvoice={invoiceData}
      initialInventory={inventoryState}
    />
  )
}

export default async function DashboardPage() {
  const session = await auth()
  const userId = (session as any)?.userId || (session as any)?.user?.id

  if (!userId) {
    redirect('/auth/signin')
  }

  // ✅ OPTIMIZED: Real Suspense boundaries with meaningful fallbacks for progressive rendering
  // Each section fetches in parallel, enabling streaming SSR
  // ✅ FIXED: Removed mb-4 from fallbacks to prevent extra spacing at top of dashboard
  return (
    <>
      <Suspense fallback={null}>
        <OverviewSection userId={userId} />
      </Suspense>
      <Suspense fallback={null}>
        <BalanceSection userId={userId} />
      </Suspense>
      <Suspense fallback={null}>
        <InventorySection userId={userId} />
      </Suspense>
      <Suspense fallback={null}>
        <PendingSection userId={userId} />
      </Suspense>
      <Suspense fallback={null}>
        <ProductsSection />
      </Suspense>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent userId={userId} />
      </Suspense>
    </>
  )
}
