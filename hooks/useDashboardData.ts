'use client'

import * as React from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
// ✅ FIXED: Removed import - useRealTimeCustomerRequests is now called at DashboardClient level
import { useDashboardStore } from '@/stores/dashboard-store'
import { apiFetch } from '@/lib/api'

/**
 * Hook for dashboard data management.
 * Uses shared session from SessionProvider context (no duplicate API calls).
 *
 * ✅ FIXED: Removed useRealTimePrices - prices are fetched once on page load via server-side props.
 * No realtime updates needed for prices (they update once per day).
 */
export function useDashboardData() {
  const router = useRouter()
  // Session is shared via SessionProvider context - no duplicate fetch
  const { data: session, status } = useSession({ required: false })
  // ✅ FIXED: Removed duplicate useRealTimeCustomerRequests call
  // Realtime requests are now handled at DashboardClient level to prevent duplicate SSE connections

  // ✅ FIXED: Guard to prevent duplicate /api/pending fetches
  const hasFetchedPendingRef = React.useRef(false)

  const setCustomerRequests = useDashboardStore(
    (state) => state.setCustomerRequests
  )
  const setPending = useDashboardStore((state) => state.setPending)
  const setData = useDashboardStore((state) => state.setData)
  const setProducts = useDashboardStore((state) => state.setProducts)
  const setDescriptions = useDashboardStore((state) => state.setDescriptions)
  const setInvoiceData = useDashboardStore((state) => state.setInvoiceData)
  const setInventoryState = useDashboardStore(
    (state) => state.setInventoryState
  )
  const setLoading = useDashboardStore((state) => state.setLoading)
  const setProductsLoading = useDashboardStore(
    (state) => state.setProductsLoading
  )
  const setRequestsLoading = useDashboardStore(
    (state) => state.setRequestsLoading
  )
  const setError = useDashboardStore((state) => state.setError)

  // ✅ FIXED: Removed realtime price updates - prices come from server-side props
  // Quotes are already set from initialQuotes prop in DashboardClient

  // ✅ FIXED: Removed customer requests update effect
  // Realtime requests are now handled at DashboardClient level to prevent duplicate SSE connections
  // DashboardClient will update the store directly from useRealTimeCustomerRequests

  // Listen for customer request submission events (trade, deposit, withdrawal)
  React.useEffect(() => {
    const refreshPending = async () => {
      try {
        const pendingRes = await apiFetch<any>(
          `/api/pending?_t=${Date.now()}&_refresh=1`
        )
        const pendingData = pendingRes?.data ?? pendingRes

        if (pendingRes?.ok && pendingData) {
          setPending({
            deposits: pendingData.deposits || [],
            withdrawals: pendingData.withdrawals || [],
            transfers: pendingData.transfers || [],
            trades: pendingData.trades || []
          })
        } else {
          router.refresh()
        }
      } catch (err) {
        console.error('Failed to refresh pending after request submission:', err)
        router.refresh()
      }
    }

    const requestEvents = [
      'trade-submitted',
      'deposit-submitted',
      'withdrawal-submitted',
      'request-approved',
      'request-rejected'
    ] as const

    if (typeof window !== 'undefined') {
      requestEvents.forEach((eventName) => {
        window.addEventListener(eventName, refreshPending)
      })
      return () => {
        requestEvents.forEach((eventName) => {
          window.removeEventListener(eventName, refreshPending)
        })
      }
    }
  }, [router, setPending])

  // Load dashboard data
  React.useEffect(() => {
    let alive = true
    if (status !== 'authenticated' || !session) {
      return () => {
        alive = false
      }
    }

    const runWhenIdle = (cb: () => void, timeout = 200) => {
      const ric: typeof requestIdleCallback | undefined =
        typeof window !== 'undefined' && (window as any).requestIdleCallback
      if (ric) {
        ric(
          () => {
            if (alive) cb()
          },
          { timeout }
        )
      } else {
        setTimeout(() => {
          if (alive) cb()
        }, timeout)
      }
    }

    const tabVisible = () =>
      typeof document === 'undefined'
        ? true
        : document.visibilityState === 'visible'

    const loadAllData = async () => {
      try {
        setError(null)
        const store = useDashboardStore.getState()

        // ✅ P1 FIX: Use server-provided data first, only fetch if truly missing
        // Load dashboard overview if needed
        const data = store.data
        if (!data) {
          // Check if we have initial data from server
          if (store.hasInitialData) {
            // Data should already be set by initialize(), skip fetch
            setLoading(false)
          } else {
            // Only fetch if truly missing (fallback)
            setLoading(true)
            const dashboardRes = await apiFetch<any>('/api/dashboard')
            if (alive && dashboardRes) {
              setData(dashboardRes)
            }
            setLoading(false)
          }
        }

        // ✅ P1 FIX: Use server-provided products first
        // Load products if needed
        const products = store.products
        if (!products.length) {
          // Check if we have initial products from server
          if (store.hasInitialProducts) {
            // Products should already be set by initialize(), skip fetch
            setProductsLoading(false)
          } else {
            // Only fetch if truly missing (fallback)
            setProductsLoading(true)
            const productsRes = await apiFetch<any>('/api/products?active=true')
            if (alive && productsRes?.items) {
              setProducts(productsRes.items || [])
            }
            setProductsLoading(false)
          }
        }

        // ✅ P1 FIX: Only fetch data not provided by server
        // Load additional data in background
        runWhenIdle(async () => {
          if (!alive || !tabVisible()) return
          try {
            const currentStore = useDashboardStore.getState()

            // ✅ Only fetch data that wasn't provided by server
            const fetchPromises: Promise<any>[] = []

            // Only fetch pending if not provided by server
            if (
              !currentStore.hasInitialPending &&
              !hasFetchedPendingRef.current
            ) {
              hasFetchedPendingRef.current = true
              fetchPromises.push(
                apiFetch<any>(`/api/pending?_t=${Date.now()}&_refresh=1`).then(
                  (res) => ({
                  type: 'pending',
                  res
                  })
                )
              )
            }

            // ✅ PERFORMANCE: Only fetch requests if not provided by server
            if (!currentStore.hasInitialCustomerRequests) {
              fetchPromises.push(
                apiFetch<any>('/api/customer/requests').then((res) => ({
                  type: 'requests',
                  res
                }))
              )
            }

            // ✅ PERFORMANCE: Only fetch descriptions if not provided by server
            if (!currentStore.hasInitialDescriptions) {
              fetchPromises.push(
                apiFetch<any>('/api/descriptions').then((res) => ({
                  type: 'descriptions',
                  res
                }))
              )
            }

            // Only fetch balance if not provided by server
            if (!currentStore.hasInitialInvoice) {
              fetchPromises.push(
                apiFetch<any>('/api/dashboard/balance').then((res) => ({
                  type: 'balance',
                  res
                }))
              )
            }

            // Only fetch inventory if not provided by server
            if (!currentStore.hasInitialInventory) {
              fetchPromises.push(
                apiFetch<any>('/api/dashboard/inventory').then((res) => ({
                  type: 'inventory',
                  res
                }))
              )
            }

            const results = await Promise.allSettled(fetchPromises)

            if (!alive) return

            // Process results
            for (const result of results) {
              if (result.status === 'fulfilled') {
                const { type, res } = result.value

                if (type === 'pending' && res?.ok) {
                  const pendingData = res?.data ?? res
                  setPending({
                    deposits: pendingData.deposits || [],
                    withdrawals: pendingData.withdrawals || [],
                    transfers: pendingData.transfers || [],
                    trades: pendingData.trades || []
                  })
                } else if (type === 'requests' && res?.ok) {
                  setCustomerRequests(res.requests || [])
                } else if (type === 'descriptions' && res?.ok) {
                  setDescriptions(res.items || [])
                } else if (type === 'balance' && res && !res.error) {
                  const balance = res
                  const cashRial = (balance.cash || 0) * 10
                  setInvoiceData({
                    cashBalance: balance.cash || 0,
                    totalAssets: (balance.totalValue || 0) - cashRial,
                    totalValue: balance.totalValue ?? 0,
                    assetBreakdown: Object.entries(
                      balance.assetSummary || {}
                    ).map(([symbol, asset]: [string, any]) => ({
                      symbol,
                      name: asset.name,
                      weight: asset.weight || 0,
                      unit: asset.unit,
                      value: asset.value || 0,
                      price:
                        asset.weight && asset.weight > 0
                          ? (asset.value || 0) / asset.weight
                          : 0
                    })),
                    lastUpdated: balance.lastUpdated || new Date().toISOString()
                  })
                } else if (type === 'inventory' && res?.ok) {
                  setInventoryState({
                    items: res.items || [],
                    summary: res.summary || null
                  })
                }
              }
            }
          } catch (err) {
            console.error('Dashboard deferred load error:', err)
          } finally {
            if (alive) {
              setRequestsLoading(false)
            }
          }
        }, 200)
      } catch (e: any) {
        if (alive) {
          console.error('Dashboard load error:', e)
          setError(e.message || 'خطا در بارگذاری داده‌ها')
        }
      }
    }

    loadAllData()
    return () => {
      alive = false
    }
  }, [
    status,
    session,
    setData,
    setProducts,
    setPending,
    setCustomerRequests,
    setDescriptions,
    setInvoiceData,
    setInventoryState,
    setLoading,
    setProductsLoading,
    setRequestsLoading,
    setError
  ])

  // Prefetch trade page
  React.useEffect(() => {
    router.prefetch('/trade')
    // Avoid redundant network prefetches; Next.js route prefetch is enough.
  }, [router])
}
