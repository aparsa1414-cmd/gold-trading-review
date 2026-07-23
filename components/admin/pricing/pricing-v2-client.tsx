'use client'
import * as React from 'react'
import { PricingSummaryCards } from './pricing-summary-cards'
import { PricingProductCard } from './pricing-product-card'
import { QuickEditPriceDialog } from './quick-edit-price-dialog'
import { AdvancedPriceSetDialog } from './advanced-price-set-dialog'
import { PriceSetHistoryDialog } from './price-set-history-dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import type { ProductItem, PriceSetV2Item, EffectivePrices, ProductWithPrice } from './pricing-helpers'

interface Props {
  role?: string
}

export function PricingV2Client({ role }: Props) {
  const { toast } = useToast()
  const [loading, setLoading] = React.useState(true)
  const [products, setProducts] = React.useState<ProductItem[]>([])
  const [priceSets, setPriceSets] = React.useState<PriceSetV2Item[]>([])
  const [effectivePrices, setEffectivePrices] = React.useState<EffectivePrices>({})
  const [refreshKey, setRefreshKey] = React.useState(0)

  // Dialogs
  const [quickEditOpen, setQuickEditOpen] = React.useState(false)
  const [advancedOpen, setAdvancedOpen] = React.useState(false)
  const [historyOpen, setHistoryOpen] = React.useState(false)
  const [selectedProductId, setSelectedProductId] = React.useState<string | null>(null)
  const [selectedPriceSetId, setSelectedPriceSetId] = React.useState<string | null>(null)

  // Filters
  const [search, setSearch] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('all')

  React.useEffect(() => {
    loadAll()
  }, [refreshKey])

  async function loadAll() {
    setLoading(true)
    try {
      const [productsRes, priceSetsRes, effectiveRes] = await Promise.all([
        fetch('/api/admin/products?active=true'),
        fetch('/api/admin/pricing/v2'),
        fetch('/api/price')
      ])

      const productsData = await productsRes.json()
      const priceSetsData = await priceSetsRes.json()
      const effectiveData = await effectiveRes.json()

      if (productsData.ok) {
        setProducts(productsData.items || [])
      } else {
        toast({ title: 'خطا', description: 'خطا در دریافت محصولات', variant: 'destructive' as any })
      }

      if (priceSetsData.ok) {
        setPriceSets(priceSetsData.items || [])
      } else {
        toast({ title: 'خطا', description: 'خطا در دریافت قیمت‌های V2', variant: 'destructive' as any })
      }

      if (effectiveData.prices) {
        setEffectivePrices(effectiveData.prices)
      }
    } catch {
      toast({ title: 'خطا', description: 'خطا در ارتباط با سرور', variant: 'destructive' as any })
    } finally {
      setLoading(false)
    }
  }

  function onSaved() {
    setRefreshKey((k) => k + 1)
  }

  // Derive product+price data
  const productWithPrices: ProductWithPrice[] = React.useMemo(() => {
    return products
      .map((product) => {
        const activePriceSet =
          priceSets.find(
            (ps) => ps.productId === product.id && ps.active
          ) || null
        const eff = effectivePrices[product.id] || {}
        return {
          product,
          activePriceSet,
          effectivePrices: { buy: eff.buy, sell: eff.sell }
        }
      })
  }, [products, priceSets, effectivePrices])

  // Summary
  const summaryData = React.useMemo(() => {
    const totalProducts = products.length
    const withV2Active = productWithPrices.filter(
      (p) => p.activePriceSet && p.activePriceSet.active
    ).length
    const liveApiActive = productWithPrices.filter(
      (p) => p.activePriceSet && p.activePriceSet.pricingSource !== 'MANUAL'
    ).length
    const needsPrice = totalProducts - withV2Active
    return { totalProducts, withV2Active, needsPrice, liveApiActive }
  }, [products, productWithPrices])

  // Filtered
  const filtered = React.useMemo(() => {
    let list = productWithPrices
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(
        (p) =>
          p.product.name.toLowerCase().includes(q) ||
          p.product.symbol.toLowerCase().includes(q)
      )
    }
    if (statusFilter === 'hasPrice') {
      list = list.filter((p) => p.activePriceSet)
    } else if (statusFilter === 'noPrice') {
      list = list.filter((p) => !p.activePriceSet)
    } else if (statusFilter === 'liveApi') {
      list = list.filter(
        (p) =>
          p.activePriceSet && p.activePriceSet.pricingSource !== 'MANUAL'
      )
    }
    return list
  }, [productWithPrices, search, statusFilter])

  // Dialog helpers
  function openQuickEdit(productId: string) {
    setSelectedProductId(productId)
    setQuickEditOpen(true)
  }

  function openAdvanced(productId: string) {
    setSelectedProductId(productId)
    setAdvancedOpen(true)
  }

  function openHistory(productId: string) {
    setSelectedProductId(productId)
    setHistoryOpen(true)
  }

  function handleActivate(id: string) {
    setSelectedPriceSetId(id)
    setRefreshKey((k) => k + 1)
  }

  function handleArchive(id: string) {
    setSelectedPriceSetId(id)
    setRefreshKey((k) => k + 1)
  }

  // Selected product & price set (for dialogs)
  const selectedProduct = React.useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  )

  const selectedPriceSet = React.useMemo(
    () =>
      priceSets.find(
        (ps) => ps.productId === selectedProductId && ps.active
      ) || null,
    [priceSets, selectedProductId]
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-sm text-muted-foreground">در حال بارگذاری...</div>
      </div>
    )
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">مدیریت قیمت‌ها (V2)</h1>
        <button
          className="text-xs text-muted-foreground underline"
          onClick={() => setRefreshKey((k) => k + 1)}
        >
          بروزرسانی
        </button>
      </div>

      <PricingSummaryCards data={summaryData} />

      {products.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground">
          محصول فعالی یافت نشد
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="جستجوی محصول..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="sm:max-w-xs"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="sm:max-w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">همه</SelectItem>
                <SelectItem value="hasPrice">دارای قیمت</SelectItem>
                <SelectItem value="noPrice">بدون قیمت</SelectItem>
                <SelectItem value="liveApi">قیمت زنده</SelectItem>
              </SelectContent>
            </Select>
            <div className="mr-auto text-xs text-muted-foreground">
              {filtered.length} محصول
            </div>
          </div>

          {/* Product Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <PricingProductCard
                key={item.product.id}
                data={item}
                role={role}
                onQuickEdit={openQuickEdit}
                onAdvanced={openAdvanced}
                onHistory={openHistory}
                onActivate={handleActivate}
                onArchive={handleArchive}
              />
            ))}
          </div>
        </>
      )}

      {/* Dialogs */}
      <QuickEditPriceDialog
        open={quickEditOpen}
        onOpenChange={setQuickEditOpen}
        product={selectedProduct}
        activePriceSet={selectedPriceSet}
        onSaved={onSaved}
      />

      <AdvancedPriceSetDialog
        open={advancedOpen}
        onOpenChange={setAdvancedOpen}
        product={selectedProduct}
        activePriceSet={selectedPriceSet}
        onSaved={onSaved}
      />

      <PriceSetHistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        productId={selectedProductId}
        onActivate={handleActivate}
        onArchive={handleArchive}
      />
    </div>
  )
}
