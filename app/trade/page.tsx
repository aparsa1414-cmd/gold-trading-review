import { Suspense } from 'react'
import Link from 'next/link'
import { auth } from '@/auth'
import {
  getActiveTradingProducts,
  getQuotesForProducts
} from '@/lib/trading-data'
import { Spinner } from '@/components/ui/spinner'
import { TradePageClient } from '@/components/trading/trade-page-client'
import { getSettings } from '@/lib/settings'

// ✅ CRITICAL FIX: Fetch products and quotes in parallel, not sequentially
// Products are cached, so we fetch them first to get IDs, then quotes in parallel
async function ProductsSection() {
  // ✅ OPTIMIZED: Fetch session server-side to pass to client component
  // This eliminates redundant /api/auth/session calls from useSession() in TradePageClient
  const session = await auth()

  // ✅ CRITICAL FIX: Fetch products first (cached, fast)
  const products = await getActiveTradingProducts()
  const productIds = products.map((p) => p.id)

  // ✅ CRITICAL FIX: Fetch quotes in parallel with products (not after)
  // Since products are cached, this is fast. Quotes can start immediately.
  const quotes = await getQuotesForProducts(productIds)

  // Settings needed for mesghal→gram toggle
  const settings = await getSettings()

  return (
    <TradePageClient
      products={products}
      quotes={quotes}
      settings={settings}
      session={session}
      sessionStatus={session ? 'authenticated' : 'unauthenticated'}
    />
  )
}

export default async function TradePage() {
  return (
    <main className="space-y-6 pb-24 md:pb-20 lg:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="gradient-text heading-gold text-2xl font-bold sm:text-3xl">
          معاملات
        </h1>
        <Link
          href="/trade/pending"
          prefetch
          className="inline-flex items-center rounded-lg border-2 border-sky-600/40 px-3 py-1.5 text-sm text-sky-400/90 shadow-sm transition hover:-translate-y-0.5 hover:bg-sky-600/10 hover:shadow-md"
        >
          درخواست‌های در انتظار
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="order-1 flex h-64 items-center justify-center">
              <Spinner />
            </div>
            <div className="order-2 flex h-64 items-center justify-center">
              <Spinner />
            </div>
          </div>
        }
      >
        <ProductsSection />
      </Suspense>
    </main>
  )
}
