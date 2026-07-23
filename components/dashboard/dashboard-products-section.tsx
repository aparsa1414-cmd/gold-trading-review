'use client'

import * as React from 'react'
import { OptimizedProductCards } from '@/components/dashboard/optimized-product-cards'
import { useDashboardStore } from '@/stores/dashboard-store'

export const DashboardProductsSection = React.memo(
  function DashboardProductsSection() {
    const products = useDashboardStore((state) => state.products)
    const quotes = useDashboardStore((state) => state.quotes)
    const productsLoading = useDashboardStore((state) => state.productsLoading)
    const quotesLoading = useDashboardStore((state) => state.quotesLoading)
    const isProductsLoading = productsLoading || quotesLoading

    const [settings, setSettings] = React.useState<{
      enableCashPurchaseMode?: boolean
    }>()

    React.useEffect(() => {
      fetch('/api/settings')
        .then((res) => res.json())
        .then((data) => setSettings(data))
        .catch((error) => {
          console.error('[DashboardProducts] Failed to fetch settings:', error)
          setSettings({ enableCashPurchaseMode: false })
        })
    }, [])

    return (
      <OptimizedProductCards
        products={products}
        quotes={quotes}
        loading={isProductsLoading}
        settings={settings}
      />
    )
  }
)
