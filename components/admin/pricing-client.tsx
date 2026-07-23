'use client'
import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { LivePriceWidget } from '@/components/admin/live-price-widget'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import { useToast } from '@/hooks/use-toast'
import type {
  SerializableProduct,
  SerializablePriceConfig
} from '@/lib/serializers'

interface PricingClientProps {
  initialPricingItems: (SerializablePriceConfig & {
    product?: SerializableProduct | null
  })[]
  initialProducts: SerializableProduct[]
  initialProductPrices: Record<
    string,
    { buy?: number; sell?: number; buyConfig?: any; sellConfig?: any }
  >
}

export function PricingClient({
  initialPricingItems,
  initialProducts,
  initialProductPrices
}: PricingClientProps) {
  const searchParams = useSearchParams()
  const [items, setItems] = React.useState<any[]>(initialPricingItems)
  const [loading, setLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [createLoading, setCreateLoading] = React.useState(false)
  const [saveLoading, setSaveLoading] = React.useState(false)
  const [bulkLoading, setBulkLoading] = React.useState<
    null | 'PUBLISH' | 'DRAFT' | 'ARCHIVE'
  >(null)
  const [form, setForm] = React.useState<any>({
    productId: '',
    side: 'BUY',
    buySpread: 0,
    sellSpread: 0,
    buySpreadType: 'FIXED',
    sellSpreadType: 'FIXED',
    formula: 'BASE + LABOR + COMMISSION + TAX - DISCOUNT',
    active: true,
    available: true,
    mode: 'FORMULA',
    fixedPrice: 0,
    rates: {
      BASE: 2500,
      MARGIN_PCT: 0,
      LABOR: 0,
      COMMISSION: 0,
      TAX: 0,
      DISCOUNT: 0
    },
    status: 'PUBLISHED',
    changeReason: '',
    startsAt: '',
    endsAt: '',
    previewQuantity: 1
  })
  const [products, setProducts] = React.useState<any[]>(initialProducts)
  const [showAdvanced, setShowAdvanced] = React.useState(false)
  const [showEditAdvanced, setShowEditAdvanced] = React.useState(false)
  const [productPrices, setProductPrices] =
    React.useState<
      Record<
        string,
        { buy?: number; sell?: number; buyConfig?: any; sellConfig?: any }
      >
    >(initialProductPrices)
  const [showCreateForm, setShowCreateForm] = React.useState(false)
  const [selectedItems, setSelectedItems] = React.useState<string[]>([])
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL')
  const [editingItem, setEditingItem] = React.useState<string | null>(null)
  const [editForm, setEditForm] = React.useState<any>({})
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null)
  const [deleteTargetDetails, setDeleteTargetDetails] = React.useState<{
    productName: string
    sideLabel: string
    price: string
    status: string
  } | null>(null)
  const [deleteLoading, setDeleteLoading] = React.useState(false)
  const [quickPublishLoading, setQuickPublishLoading] = React.useState<
    string | null
  >(null)
  // Publish confirmation dialog state
  const [publishConfirmOpen, setPublishConfirmOpen] = React.useState(false)
  const [publishConfirmAction, setPublishConfirmAction] = React.useState<{
    type: 'single' | 'bulk'
    configId?: string
    count?: number
    onConfirm: () => void
  } | null>(null)
  const [bulkConfirmOpen, setBulkConfirmOpen] = React.useState(false)
  const [bulkConfirmAction, setBulkConfirmAction] = React.useState<{
    action: 'PUBLISH' | 'DRAFT' | 'ARCHIVE'
    count: number
  } | null>(null)
  const [createPreview, setCreatePreview] = React.useState<{
    loading: boolean
    error: string | null
    result: { price?: number; total?: number } | null
  }>({ loading: false, error: null, result: null })
  const [editPreview, setEditPreview] = React.useState<{
    loading: boolean
    error: string | null
    result: { price?: number; total?: number } | null
  }>({ loading: false, error: null, result: null })
  const [currentPublishedPrice, setCurrentPublishedPrice] = React.useState<
    number | null
  >(null)
  const { toast } = useToast()

  React.useEffect(() => {
    const pid = searchParams.get('productId') || ''
    if (pid) {
      setForm((prev: any) => ({ ...prev, productId: pid }))
    }

    const side = searchParams.get('side')
    if (side === 'BUY' || side === 'SELL') {
      setForm((prev: any) => ({ ...prev, side }))
    }

    if (searchParams.get('openCreate') === '1') {
      setShowCreateForm(true)
    }
  }, [searchParams])

  React.useEffect(() => {
    if (showCreateForm) {
      setShowAdvanced(false)
    }
  }, [showCreateForm])

  React.useEffect(() => {
    if (editingItem) {
      setShowEditAdvanced(false)
    }
  }, [editingItem])

  const productById = React.useMemo(() => {
    const map: Record<string, any> = {}
    for (const p of products) map[p.id] = p
    return map
  }, [products])

  const toFaSide = (side?: string) =>
    side === 'BUY' ? 'قیمت فروش' : side === 'SELL' ? 'قیمت خرید' : '—'
  const toFaMode = (mode?: string) =>
    mode === 'FORMULA'
      ? 'فرمولی'
      : mode === 'FIXED'
        ? 'قیمت ثابت'
        : mode === 'SPOT'
          ? 'لحظه‌ای'
          : '—'
  const toFaUnit = (unit?: string) => {
    switch (unit) {
      case 'GRAM':
        return 'گرم'
      case 'PIECE':
        return 'عدد'
      case 'MESGHAL':
        return 'مثقال'
      default:
        return 'گرم'
    }
  }

  const pricingStats = React.useMemo(() => {
    const totalProducts = products.length
    let withBoth = 0
    let missingAny = 0

    for (const p of products) {
      const pr = productPrices[p.id] || {}
      const hasBuy = typeof pr.buy === 'number'
      const hasSell = typeof pr.sell === 'number'
      if (hasBuy && hasSell) withBoth++
      else missingAny++
    }

    return { totalProducts, withBoth, missingAny }
  }, [products, productPrices])

  const allItemIds = React.useMemo(
    () => (items || []).map((it) => it?.id).filter(Boolean) as string[],
    [items]
  )

  const toggleSelectAll = () => {
    setSelectedItems((prev) =>
      prev.length === allItemIds.length ? [] : allItemIds
    )
  }

  const toggleSelectOne = (id: string) => {
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const doBulkUpdate = async (action: 'PUBLISH' | 'DRAFT' | 'ARCHIVE') => {
    if (!selectedItems.length) {
      toast({
        title: 'انتخاب نشده',
        description: 'حداقل یک آیتم را انتخاب کنید.'
      })
      return
    }

    setBulkLoading(action)

    try {
      const response = await fetch('/api/admin/pricing/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedItems, action })
      })

      const result = await response.json().catch(() => ({ ok: false }))
      if (result.ok) {
        const count = result.updated ?? selectedItems.length
        const actionLabel =
          action === 'PUBLISH'
            ? 'منتشر شدند'
            : action === 'DRAFT'
              ? 'به پیش‌نویس تبدیل شدند'
              : 'آرشیو شدند'
        toast({
          title: 'موفق',
          description: `${count} آیتم ${actionLabel}`
        })
        setSelectedItems([])
        load()
        return
      }

      const isAuthError =
        result.error === 'unauthorized' ||
        result.error === 'forbidden' ||
        response.status === 401 ||
        response.status === 403

      toast({
        title: 'خطا',
        description: isAuthError
          ? 'دسترسی کافی برای این عملیات ندارید.'
          : result.error || 'خطا در عملیات گروهی',
        variant: 'destructive' as any
      })
    } finally {
      setBulkLoading(null)
    }
  }

  const requestBulkUpdate = (action: 'PUBLISH' | 'DRAFT' | 'ARCHIVE') => {
    if (!selectedItems.length) {
      toast({
        title: 'انتخاب نشده',
        description: 'حداقل یک آیتم را انتخاب کنید.'
      })
      return
    }
    setBulkConfirmAction({ action, count: selectedItems.length })
    setBulkConfirmOpen(true)
  }

  const load = React.useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const pricingUrl =
        statusFilter && statusFilter !== 'ALL'
          ? `/api/admin/pricing?status=${statusFilter}`
          : '/api/admin/pricing'

      // Always fetch the effective list for product cards (do not couple to status filter)
      const effectivePricingUrl = '/api/admin/pricing?status=PUBLISHED&active=true'

      const [prcResponse, effectivePrcResponse, prodsResponse] =
        await Promise.allSettled([
          fetch(pricingUrl, { cache: 'no-store' }),
          fetch(effectivePricingUrl, { cache: 'no-store' }),
          // ✅ FIXED: فقط محصولات فعال را بگیر (همان ۳ کالای فعال)
          fetch('/api/products?active=true', { cache: 'no-store' })
        ])

      const prc =
        prcResponse.status === 'fulfilled'
          ? await prcResponse.value
              .json()
              .catch(() => ({ ok: false, items: [] }))
          : { ok: false, items: [] }

      const effectivePrc =
        effectivePrcResponse.status === 'fulfilled'
          ? await effectivePrcResponse.value
              .json()
              .catch(() => ({ ok: false, items: [] }))
          : { ok: false, items: [] }

      const prods =
        prodsResponse.status === 'fulfilled'
          ? await prodsResponse.value
              .json()
              .catch(() => ({ ok: false, items: [] }))
          : { ok: false, items: [] }

      if (prc.ok) {
        setItems(prc.items || [])
        setSelectedItems([])
      } else {
        setItems([])
      }

      if (prods.ok) {
        setProducts(prods.items || [])

        const pickDisplayPrice = (cfg: any, product: any): number | undefined => {
          if (cfg) {
            if (cfg.mode === 'FIXED' && cfg.fixedPrice != null) {
              const fp = Number(cfg.fixedPrice)
              if (Number.isFinite(fp)) return fp
            }
            const base = (cfg as any)?.rates?.BASE
            const n = Number(base)
            if (Number.isFinite(n) && n > 0) return n
          }

          const p = Number(product?.price)
          if (Number.isFinite(p) && p > 0) return p

          return undefined
        }

        const prices: Record<
          string,
          { buy?: number; sell?: number; buyConfig?: any; sellConfig?: any }
        > = {}

        // Build a map of the *latest* config per product+side from the full items list.
        // This is what the admin cards use for status badges and quick-publish buttons.
        // We deliberately use prc.items (all statuses) rather than effectivePrc.items
        // (published-only) so that DRAFT records surface correctly.
        const allItems: any[] = prc.ok && Array.isArray(prc.items) ? prc.items : []

        // For the effective (published) price display we still use the published-only list.
        const publishedItems: any[] =
          effectivePrc?.ok && Array.isArray(effectivePrc.items)
            ? effectivePrc.items
            : []

        // Latest config per product+side (for status badge / quick-publish)
        const latestConfigMap = new Map<string, any>()
        for (const item of allItems) {
          const key = item.productId + '_' + item.side
          const existing = latestConfigMap.get(key)
          // Keep the most recently updated entry
          if (!existing || new Date(item.updatedAt) > new Date(existing.updatedAt)) {
            latestConfigMap.set(key, item)
          }
        }

        // Published config per product+side (for effective price display)
        const publishedConfigMap = new Map<string, any>(
          publishedItems.map((item: any) => [item.productId + '_' + item.side, item])
        )

        for (const product of prods.items || []) {
          const latestBuyConfig = latestConfigMap.get(product.id + '_BUY')
          const latestSellConfig = latestConfigMap.get(product.id + '_SELL')
          const publishedBuyConfig = publishedConfigMap.get(product.id + '_BUY')
          const publishedSellConfig = publishedConfigMap.get(product.id + '_SELL')

          prices[product.id] = {
            // buyConfig / sellConfig used for status badge and quick-publish = latest
            buyConfig: latestBuyConfig,
            sellConfig: latestSellConfig,
            // displayed price comes from the effective published config
            buy: pickDisplayPrice(publishedBuyConfig ?? latestBuyConfig, product),
            sell: pickDisplayPrice(publishedSellConfig ?? latestSellConfig, product)
          }
        }

        setProductPrices(prices)
      }
    } catch (error) {
      console.error('Error loading data:', error)
      setLoadError('خطا در بارگذاری اطلاعات. لطفاً دوباره تلاش کنید.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  // بارگذاری اولیه و همچنین هنگام تغییر فیلتر وضعیت
  React.useEffect(() => {
    load()
  }, [statusFilter, load])

  const create = async () => {
    if (!form.productId) {
      toast({
        title: 'خطا',
        description: 'لطفاً محصول را انتخاب کنید.',
        variant: 'destructive' as any
      })
      return
    }
    if (form.mode === 'FIXED') {
      if (!Number.isFinite(Number(form.fixedPrice))) {
        toast({
          title: 'خطا',
          description: 'قیمت ثابت نامعتبر است.',
          variant: 'destructive' as any
        })
        return
      }
    } else {
      if (
        !Number.isFinite(Number(form?.rates?.BASE)) ||
        Number(form?.rates?.BASE) <= 0
      ) {
        toast({
          title: 'خطا',
          description: 'قیمت پایه (BASE) باید مقدار عددی مثبت باشد.',
          variant: 'destructive' as any
        })
        return
      }
    }
    if (form.mode === 'FORMULA' && form.formula) {
      if (!/^[A-Z_0-9+\-*/().\s]+$/.test(form.formula)) {
        toast({
          title: 'خطا',
          description:
            'فرمول فقط می‌تواند شامل متغیرها (BASE, LABOR, ...) و عملگرهای ریاضی باشد',
          variant: 'destructive' as any
        })
        return
      }
    }
    setCreateLoading(true)
    try {
      const r = await fetch('/api/admin/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      const j = await r.json().catch(() => {
        return { ok: false, error: 'Invalid response' }
      })

      if (j.ok) {
        await load()
        setShowCreateForm(false)
        const createdProductName = form.productId && productById[form.productId]
          ? productById[form.productId].name
          : ''
        setForm({
          productId: '',
          side: 'BUY',
          buySpread: 0,
          sellSpread: 0,
          buySpreadType: 'FIXED',
          sellSpreadType: 'FIXED',
          formula: 'BASE + LABOR + COMMISSION + TAX - DISCOUNT',
          active: true,
          available: true,
          mode: 'FORMULA',
          fixedPrice: 0,
          rates: {
            BASE: 2500,
            MARGIN_PCT: 0,
            LABOR: 0,
            COMMISSION: 0,
            TAX: 0,
            DISCOUNT: 0
          },
          status: 'PUBLISHED',
          changeReason: '',
          startsAt: '',
          endsAt: '',
          previewQuantity: 1
        })
        toast({ title: 'موفق', description: `قیمت‌گذاری "${createdProductName}" با موفقیت ایجاد شد.` })
      } else {
        const isAuthError =
          j.error === 'unauthorized' ||
          j.error === 'forbidden' ||
          r.status === 401 ||
          r.status === 403

        toast({
          title: 'خطا در ایجاد',
          description: isAuthError
            ? 'دسترسی کافی برای ایجاد/ویرایش قیمت‌گذاری ندارید.'
            : j.details
              ? JSON.stringify(j.details)
              : j.error || 'نامشخص',
          variant: 'destructive' as any
        })
      }
    } finally {
      setCreateLoading(false)
    }
  }

  const computePreview = async (): Promise<number> => {
    const productId = form.productId
    if (!productId) return 0

    setCreatePreview({ loading: true, error: null, result: null })

    try {
      const res = await fetch('/api/admin/pricing/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          side: form.side,
          quantity: Number(form.previewQuantity || 1),
          overrideConfig: {
            mode: form.mode,
            formula: form.formula,
            fixedPrice: form.fixedPrice,
            rates: form.rates,
            buySpread: form.buySpread,
            sellSpread: form.sellSpread,
            buySpreadType: form.buySpreadType,
            sellSpreadType: form.sellSpreadType
          }
        })
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        const errMsg =
          json?.message || json?.error || 'خطا در محاسبه قیمت'
        setCreatePreview({ loading: false, error: errMsg, result: null })
        return NaN
      }
      const price = typeof json?.price === 'number' ? json.price : 0
      setCreatePreview({ loading: false, error: null, result: json })
      return price
    } catch {
      setCreatePreview({
        loading: false,
        error: 'خطا در ارتباط با سرور',
        result: null
      })
      return NaN
    }
  }

  const computeEditPreview = async (): Promise<number> => {
    const productId = editForm.productId
    if (!productId) return 0

    setEditPreview({ loading: true, error: null, result: null })

    try {
      const res = await fetch('/api/admin/pricing/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          side: editForm.side,
          quantity: Number(editForm.previewQuantity || 1),
          overrideConfig: {
            mode: editForm.mode,
            formula: editForm.formula,
            fixedPrice: editForm.fixedPrice,
            rates: editForm.rates,
            buySpread: editForm.buySpread,
            sellSpread: editForm.sellSpread,
            buySpreadType: editForm.buySpreadType,
            sellSpreadType: editForm.sellSpreadType
          }
        })
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        const errMsg =
          json?.message || json?.error || 'خطا در محاسبه قیمت'
        setEditPreview({ loading: false, error: errMsg, result: null })
        return NaN
      }
      const price = typeof json?.price === 'number' ? json.price : 0
      setEditPreview({ loading: false, error: null, result: json })
      return price
    } catch {
      setEditPreview({
        loading: false,
        error: 'خطا در ارتباط با سرور',
        result: null
      })
      return NaN
    }
  }



  const handlePriceSelect = (price: number, type: 'buy' | 'sell') => {
    const previousBase = form?.rates?.BASE
    setForm((prev: any) => ({
      ...prev,
      rates: {
        ...prev.rates,
        BASE: Math.round(price)
      }
    }))
    toast({
      title: 'کپی شد',
      description: `قیمت ${type === 'buy' ? 'خرید' : 'فروش'} به عنوان BASE تنظیم شد.`,
      action: {
        label: 'بازگردانی',
        onClick: () =>
          setForm((prev: any) => ({
            ...prev,
            rates: { ...prev.rates, BASE: previousBase }
          }))
      } as any
    })
  }

  const handleEditPricing = (productId: string, side: 'BUY' | 'SELL') => {
    const config = items.find(
      (item) => item.productId === productId && item.side === side
    )
    if (config) {
      startEdit(config)
    } else {
      setForm((prev: any) => ({
        ...prev,
        productId,
        side
      }))
      setShowCreateForm(true)
    }
  }

  const startEdit = (item: any) => {
    setEditingItem(item.id)
    setEditPreview({ loading: false, error: null, result: null })
    // Capture current published price for before/after comparison
    const prodPrices = item.productId ? productPrices[item.productId] : undefined
    const currentPrice = item.side === 'BUY'
      ? prodPrices?.buy ?? null
      : item.side === 'SELL'
        ? prodPrices?.sell ?? null
        : null
    setCurrentPublishedPrice(currentPrice)
    setEditForm({
      buySpread: item.buySpread ?? 0,
      sellSpread: item.sellSpread ?? 0,
      buySpreadType: item.buySpreadType ?? 'FIXED',
      sellSpreadType: item.sellSpreadType ?? 'FIXED',
      formula: item.formula ?? '',
      active: item.active ?? false,
      available: item.available ?? false,
      mode: item.mode ?? 'FORMULA',
      fixedPrice: item.fixedPrice ?? 0,
      status: item.status ?? 'DRAFT',
      changeReason: item.changeReason ?? '',
      startsAt: item.startsAt ?? '',
      endsAt: item.endsAt ?? '',
      previewQuantity: 1,
      rates: {
        BASE: item?.rates?.BASE ?? 0,
        MARGIN_PCT: item?.rates?.MARGIN_PCT ?? 0,
        LABOR: item?.rates?.LABOR ?? 0,
        COMMISSION: item?.rates?.COMMISSION ?? 0,
        TAX: item?.rates?.TAX ?? 0,
        DISCOUNT: item?.rates?.DISCOUNT ?? 0
      }
    })
  }

  const cancelEdit = () => {
    setEditingItem(null)
    setEditForm({})
    setEditPreview({ loading: false, error: null, result: null })
    setCurrentPublishedPrice(null)
  }

  const saveEdit = async () => {
    if (!editingItem) return

    if (editForm.mode === 'FORMULA' && editForm.formula) {
      if (!/^[A-Z_0-9+\-*/().\s]+$/.test(editForm.formula)) {
        toast({
          title: 'خطا',
          description:
            'فرمول فقط می‌تواند شامل متغیرها (BASE, LABOR, ...) و عملگرهای ریاضی باشد',
          variant: 'destructive' as any
        })
        return
      }
    }

    setSaveLoading(true)

    const body = {
      id: editingItem,
      productId: editForm.productId,
      side: editForm.side,
      buySpread: Number(editForm.buySpread ?? 0),
      sellSpread: Number(editForm.sellSpread ?? 0),
      buySpreadType: editForm.buySpreadType ?? 'FIXED',
      sellSpreadType: editForm.sellSpreadType ?? 'FIXED',
      active: !!editForm.active,
      available: !!editForm.available,
      mode: editForm.mode ?? null,
      fixedPrice:
        editForm.fixedPrice != null ? Number(editForm.fixedPrice) : null,
      formula: editForm.formula,
      rates: {
        BASE: Number(editForm?.rates?.BASE ?? 0),
        MARGIN_PCT: Number(editForm?.rates?.MARGIN_PCT ?? 0),
        LABOR: Number(editForm?.rates?.LABOR ?? 0),
        COMMISSION: Number(editForm?.rates?.COMMISSION ?? 0),
        TAX: Number(editForm?.rates?.TAX ?? 0),
        DISCOUNT: Number(editForm?.rates?.DISCOUNT ?? 0)
      },
      status: editForm.status,
      changeReason: editForm.changeReason,
      startsAt: editForm.startsAt,
      endsAt: editForm.endsAt
    }

    try {
      const response = await fetch('/api/admin/pricing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const result = await response.json().catch(() => ({ ok: false }))
      if (result.ok) {
        const editProductName = editForm.productId && productById[editForm.productId]
          ? productById[editForm.productId].name
          : ''
        toast({
          title: 'موفق',
          description: `قیمت‌گذاری "${editProductName}" با موفقیت بروزرسانی شد.`
        })
        setEditingItem(null)
        setEditForm({})
        load()
      } else {
        const isAuthError =
          result.error === 'unauthorized' ||
          result.error === 'forbidden' ||
          response.status === 401 ||
          response.status === 403
        toast({
          title: 'خطا',
          description: isAuthError
            ? 'دسترسی کافی برای ذخیره تغییرات ندارید.'
            : result.error || 'خطا در بروزرسانی',
          variant: 'destructive' as any
        })
      }
    } finally {
      setSaveLoading(false)
    }
  }

  const requestDelete = (id: string) => {
    const item = items.find((it) => it.id === id)
    if (item) {
      const prod = productById[item.productId]
      const price = item.mode === 'FIXED' && item.fixedPrice != null
        ? Number(item.fixedPrice).toLocaleString('fa-IR')
        : item.rates?.BASE != null
          ? Number(item.rates.BASE).toLocaleString('fa-IR') + ' (BASE)'
          : '—'
      setDeleteTargetDetails({
        productName: prod ? `${prod.name} (${prod.symbol})` : 'محصول نامشخص',
        sideLabel: toFaSide(item.side),
        price,
        status: toFaStatus(item.status)
      })
    }
    setDeleteTargetId(id)
    setDeleteDialogOpen(true)
  }

  const deleteItem = async () => {
    if (!deleteTargetId) return
    setDeleteLoading(true)
    try {
      const response = await fetch('/api/admin/pricing', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deleteTargetId })
      })

      const result = await response.json().catch(() => ({ ok: false }))
      if (result.ok) {
        const deletedName = deleteTargetDetails?.productName ?? 'آیتم'
        toast({ title: 'موفق', description: `${deletedName} با موفقیت حذف شد.` })
        setDeleteDialogOpen(false)
        setDeleteTargetId(null)
        setDeleteTargetDetails(null)
        load()
      } else {
        toast({
          title: 'خطا',
          description: result.error || 'خطا در حذف',
          variant: 'destructive' as any
        })
      }
    } finally {
      setDeleteLoading(false)
    }
  }

  const getStatusEmoji = (status?: string) => {
    switch (status) {
      case 'PUBLISHED':
        return '🟢'
      case 'DRAFT':
        return '🟡'
      case 'ARCHIVED':
        return '🔴'
      case 'SCHEDULED':
        return '🔵'
      default:
        return '⚪'
    }
  }

  const toFaStatus = (status?: string) => {
    switch (status) {
      case 'DRAFT':
        return 'پیش‌نویس'
      case 'PUBLISHED':
        return 'منتشرشده'
      case 'SCHEDULED':
        return 'زمان‌بندی‌شده'
      case 'ARCHIVED':
        return 'آرشیو'
      default:
        return 'نامشخص'
    }
  }

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300'
      case 'PUBLISHED':
        return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300'
      case 'SCHEDULED':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300'
      case 'ARCHIVED':
        return 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-300'
    }
  }

  const doQuickPublish = async (configId: string) => {
    setQuickPublishLoading(configId)
    try {
      const response = await fetch('/api/admin/pricing/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [configId], action: 'PUBLISH' })
      })
      const result = await response.json().catch(() => ({ ok: false }))
      if (result.ok) {
        toast({
          title: 'منتشر شد',
          description: 'قیمت‌گذاری با موفقیت منتشر و فعال شد.'
        })
        await load()
      } else {
        toast({
          title: 'خطا',
          description: result.error || 'خطا در انتشار',
          variant: 'destructive' as any
        })
      }
    } finally {
      setQuickPublishLoading(null)
    }
  }

  const requestQuickPublish = (configId: string) => {
    setPublishConfirmAction({
      type: 'single',
      configId,
      onConfirm: () => doQuickPublish(configId)
    })
    setPublishConfirmOpen(true)
  }

  const ProductCard = ({ product }: { product: any }) => {
    const prices = productPrices[product.id] || {}
    const hasBuyPrice = prices.buy !== undefined
    const hasSellPrice = prices.sell !== undefined
    const buyConfig = prices.buyConfig
    const sellConfig = prices.sellConfig

    const renderPriceStatus = (config: any) => {
      if (!config?.status) return null
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusColor(config.status)}`}
        >
          {getStatusEmoji(config.status)} {toFaStatus(config.status)}
        </span>
      )
    }

    return (
      <Card className="border-2 bg-gradient-to-br from-white to-blue-50/30 p-6 transition-all duration-300 hover:border-blue-300 hover:shadow-xl dark:from-gray-800 dark:to-blue-900/20 dark:hover:border-blue-600">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-gray-800 dark:text-gray-200">
                {product.name || 'محصول'}
              </h3>
              <p className="font-mono text-sm text-muted-foreground">
                {product.symbol || 'N/A'}
              </p>
            </div>
            <div className="text-right">
              <div className="mb-1 text-xs text-muted-foreground">
                دسته‌بندی
              </div>
              <div className="font-semibold text-blue-600 dark:text-blue-400">
                {product.category || 'عمومی'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-green-600 dark:text-green-400">
                    <span className="h-2 w-2 rounded-full bg-green-500"></span>
                    قیمت فروش
                  </span>
                  {renderPriceStatus(buyConfig)}
                </div>
                <div className="flex items-center gap-1">
                  {buyConfig?.status === 'DRAFT' && buyConfig?.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => requestQuickPublish(buyConfig.id)}
                      disabled={quickPublishLoading === buyConfig.id}
                      className="h-7 border-green-400 px-2 text-xs font-medium text-green-700 hover:bg-green-50 dark:border-green-700 dark:text-green-300"
                    >
                      {quickPublishLoading === buyConfig.id
                        ? '...'
                        : '🚀 انتشار'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEditPricing(product.id, 'BUY')}
                    className="h-7 border-green-300 px-3 text-xs font-medium text-green-700 hover:bg-green-50 dark:border-green-700 dark:text-green-300 dark:hover:bg-green-900/20"
                  >
                    {hasBuyPrice ? '✏️ ویرایش' : '➕ تعریف'}
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-3 dark:border-green-800 dark:from-green-900/20 dark:to-emerald-900/20">
                {hasBuyPrice ? (
                  <div className="text-lg font-bold text-green-700 dark:text-green-300">
                    {typeof prices.buy === 'number'
                      ? Number(prices.buy).toLocaleString('fa-IR')
                      : '0'}{' '}
                    تومان
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <span>❌</span>
                    تعریف نشده
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400">
                    <span className="h-2 w-2 rounded-full bg-red-500"></span>
                    قیمت خرید
                  </span>
                  {renderPriceStatus(sellConfig)}
                </div>
                <div className="flex items-center gap-1">
                  {sellConfig?.status === 'DRAFT' && sellConfig?.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => requestQuickPublish(sellConfig.id)}
                      disabled={quickPublishLoading === sellConfig.id}
                      className="h-7 border-red-400 px-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-300"
                    >
                      {quickPublishLoading === sellConfig.id
                        ? '...'
                        : '🚀 انتشار'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleEditPricing(product.id, 'SELL')}
                    className="h-7 border-red-300 px-3 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/20"
                  >
                    {hasSellPrice ? '✏️ ویرایش' : '➕ تعریف'}
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border border-red-200 bg-gradient-to-r from-red-50 to-pink-50 p-3 dark:border-red-800 dark:from-red-900/20 dark:to-pink-900/20">
                {hasSellPrice ? (
                  <div className="text-lg font-bold text-red-700 dark:text-red-300">
                    {typeof prices.sell === 'number'
                      ? Number(prices.sell).toLocaleString('fa-IR')
                      : '0'}{' '}
                    تومان
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <span>❌</span>
                    تعریف نشده
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm dark:bg-gray-800/50">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-blue-600 dark:text-blue-400">📦</span>
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  حداقل سفارش:
                </span>
                <span className="text-gray-600 dark:text-gray-400">
                  {Number(product.minOrderQty || 0).toLocaleString('fa-IR')}{' '}
                  {toFaUnit(product.unit)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-purple-600 dark:text-purple-400">⚖️</span>
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  واحد:
                </span>
                <span className="text-gray-600 dark:text-gray-400">
                  {toFaUnit(product.unit)}
                </span>
              </div>
            </div>
            <div
              className={`flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${product.isActive ? 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-300'}`}
            >
              <span>{product.isActive ? '✅' : '❌'}</span>
              {product.isActive ? 'فعال' : 'غیرفعال'}
            </div>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8">
      <div className="rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-6 dark:border-[#5b4a1a] dark:from-[#0e203f] dark:to-[#10244a]">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <h1 className="gradient-text heading-gold text-3xl font-bold">
              مدیریت قیمت‌گذاری
            </h1>
            <p className="text-muted-foreground">
              تنظیم و مدیریت قیمت‌های محصولات طلا
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="فیلتر وضعیت" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">همه</SelectItem>
                <SelectItem value="DRAFT">پیش‌نویس</SelectItem>
                <SelectItem value="PUBLISHED">منتشرشده</SelectItem>
                <SelectItem value="SCHEDULED">زمان‌بندی‌شده</SelectItem>
                <SelectItem value="ARCHIVED">آرشیو</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={() => setShowCreateForm(true)}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg hover:from-blue-700 hover:to-indigo-700"
            >
              <span className="mr-2">+</span>
              ایجاد قیمت‌گذاری جدید
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-xs text-muted-foreground">
            تعداد محصولات فعال
          </span>
          <span className="text-2xl font-bold">
            {pricingStats.totalProducts.toLocaleString('fa-IR')}
          </span>
        </Card>
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-xs text-muted-foreground">
            محصولات با قیمت خرید و فروش
          </span>
          <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {pricingStats.withBoth.toLocaleString('fa-IR')}
          </span>
        </Card>
        <Card className="flex flex-col gap-1 p-4">
          <span className="text-xs text-muted-foreground">
            محصولات ناقص (بدون یکی از قیمت‌ها)
          </span>
          <span className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {pricingStats.missingAny.toLocaleString('fa-IR')}
          </span>
        </Card>
      </div>

      <LivePriceWidget onPriceSelect={handlePriceSelect} />

      {loadError && (
        <Card className="border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="text-sm text-red-700 dark:text-red-300">
              {loadError}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={load}
              className="border-red-300 text-red-700 hover:bg-red-100 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/20"
            >
              🔄 تلاش مجدد
            </Button>
          </div>
        </Card>
      )}

      {loading ? (
        <Card className="bg-white p-12 text-center dark:bg-slate-900">
          <div className="flex flex-col items-center gap-4">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
            <div className="text-lg font-semibold">در حال بارگذاری...</div>
            <div className="text-sm text-muted-foreground">لطفاً صبر کنید</div>
          </div>
        </Card>
      ) : products.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <Card className="bg-gradient-to-br from-gray-50 to-gray-100 p-12 text-center dark:from-gray-900/50 dark:to-gray-800/50">
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700">
              <span className="text-2xl">📦</span>
            </div>
            <div className="text-lg font-semibold text-gray-600 dark:text-gray-400">
              هیچ محصولی یافت نشد
            </div>
            <div className="max-w-md text-sm text-muted-foreground">
              ابتدا محصولات را در بخش محصولات ایجاد کنید یا مشکل احراز هویت را
              حل کنید
            </div>
            <div className="mt-4">
              <Button onClick={load} variant="outline" className="shadow-md">
                🔄 تلاش مجدد
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Dialog open={showCreateForm} onOpenChange={setShowCreateForm}>
        <DialogContent className="max-h-[95vh] w-full max-w-4xl overflow-y-auto">
          <DialogTitle className="sr-only">ایجاد قیمت‌گذاری جدید</DialogTitle>
          <div className="p-6">
              <div className="mb-6 flex items-center justify-between">
                <h3 className="text-xl font-bold">ایجاد قیمت‌گذاری جدید</h3>
                <Button
                  variant="outline"
                  onClick={() => setShowCreateForm(false)}
                  disabled={createLoading}
                >
                  ✕ بستن
                </Button>
              </div>

              <Card className="mb-6 border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1">
                    <p className="font-medium">انتشار فوری</p>
                    <p className="text-sm text-muted-foreground">
                      {form.status === 'PUBLISHED'
                        ? 'قیمت بلافاصله در معاملات و API قیمت فعال می‌شود.'
                        : 'قیمت به‌صورت پیش‌نویس ذخیره می‌شود و تا زمان انتشار در معاملات استفاده نمی‌شود.'}
                    </p>
                  </div>
                  <Switch
                    checked={form.status === 'PUBLISHED'}
                    onCheckedChange={(checked) =>
                      setForm({
                        ...form,
                        status: checked ? 'PUBLISHED' : 'DRAFT'
                      })
                    }
                    disabled={createLoading}
                  />
                </div>
              </Card>

              {/* Warning banner for DRAFT status */}
              {form.status === 'DRAFT' && (
                <Card className="mb-6 border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-800 dark:bg-yellow-900/20">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">⚠️</span>
                    <div className="flex-1">
                      <h4 className="mb-1 font-semibold text-yellow-800 dark:text-yellow-300">
                        این قیمت در حالت پیش‌نویس است
                      </h4>
                      <p className="text-sm text-yellow-700 dark:text-yellow-400">
                        تا زمانی که وضعیت را به «منتشر شده» تغییر ندهید، این
                        قیمت در معاملات استفاده نمی‌شود.
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Success badge for PUBLISHED status */}
              {form.status === 'PUBLISHED' && (
                <Card className="mb-6 border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-900/20">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">✅</span>
                    <span className="text-sm font-medium text-green-800 dark:text-green-300">
                      منتشر شده - این قیمت در معاملات استفاده می‌شود
                    </span>
                  </div>
                </Card>
              )}

              <Card className="space-y-4 p-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-sm">محصول</Label>
                    <Select
                      value={form.productId}
                      onValueChange={(v) => setForm({ ...form, productId: v })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="— انتخاب کنید —" />
                      </SelectTrigger>
                      <SelectContent>
                        {products
                          .filter((p) => p.id && p.id.trim() !== '')
                          .map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} ({p.symbol})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-sm">نوع قیمت / جهت معامله</Label>
                    <Select
                      value={form.side}
                      onValueChange={(v) => setForm({ ...form, side: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BUY">قیمت فروش</SelectItem>
                        <SelectItem value="SELL">قیمت خرید</SelectItem>
                      </SelectContent>
                    </Select>
                    {form.side === 'BUY' && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        قیمتی که مشتری هنگام خرید از فروشگاه پرداخت می‌کند.
                      </p>
                    )}
                    {form.side === 'SELL' && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        قیمتی که فروشگاه هنگام خرید از مشتری پرداخت می‌کند.
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-sm">حالت</Label>
                    <Select
                      value={form.mode}
                      onValueChange={(v) => setForm({ ...form, mode: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FORMULA">فرمولی</SelectItem>
                        <SelectItem value="FIXED">قیمت ثابت</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {form.mode === 'FIXED' ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-1">
                      <Label className="text-sm">قیمت ثابت</Label>
                      <PersianNumberInput
                        allowDecimals
                        value={form.fixedPrice}
                        onValueChange={(n) =>
                          setForm({ ...form, fixedPrice: n })
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {!showAdvanced && (
                      <Card className="border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-800 dark:bg-blue-900/20">
                        <div className="space-y-3">
                          <div className="space-y-1">
                            <Label className="text-sm font-medium">
                              قیمت پایه (BASE)
                            </Label>
                            <PersianNumberInput
                              allowDecimals
                              value={form.rates.BASE ?? 0}
                              onValueChange={(n) =>
                                setForm({
                                  ...form,
                                  rates: { ...form.rates, BASE: n }
                                })
                              }
                              placeholder="2500"
                            />
                          </div>
                          <div className="text-xs text-muted-foreground">
                            برای تنظیمات کامل (اجرت/مالیات/فرمول/وضعیت)، «تنظیمات پیشرفته» را باز کنید.
                          </div>
                        </div>
                      </Card>
                    )}

                    {showAdvanced && (
                      <>
                    {/* تنظیمات نرخ‌ها */}
                    <div className="rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:border-blue-800 dark:from-blue-900/20 dark:to-indigo-900/20">
                      <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-blue-700 dark:text-blue-300">
                        <span>⚙️</span>
                        تنظیمات نرخ‌ها
                      </h4>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">
                            قیمت پایه (BASE)
                          </Label>
                          <PersianNumberInput
                            allowDecimals
                            value={form.rates.BASE ?? 0}
                            onValueChange={(n) =>
                              setForm({
                                ...form,
                                rates: { ...form.rates, BASE: n }
                              })
                            }
                            placeholder="2500"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">
                            درصد حاشیه (MARGIN_PCT)
                          </Label>
                          <PersianNumberInput
                            allowDecimals
                            value={form.rates.MARGIN_PCT ?? 0}
                            onValueChange={(n) =>
                              setForm({
                                ...form,
                                rates: { ...form.rates, MARGIN_PCT: n }
                              })
                            }
                            placeholder="5"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">
                            اجرت (LABOR)
                          </Label>
                          <PersianNumberInput
                            allowDecimals
                            value={form.rates.LABOR ?? 0}
                            onValueChange={(n) =>
                              setForm({
                                ...form,
                                rates: { ...form.rates, LABOR: n }
                              })
                            }
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">
                            کارمزد (COMMISSION)
                          </Label>
                          <PersianNumberInput
                            allowDecimals
                            value={form.rates.COMMISSION ?? 0}
                            onValueChange={(n) =>
                              setForm({
                                ...form,
                                rates: { ...form.rates, COMMISSION: n }
                              })
                            }
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">
                            مالیات (TAX)
                          </Label>
                          <PersianNumberInput
                            allowDecimals
                            value={form.rates.TAX ?? 0}
                            onValueChange={(n) =>
                              setForm({
                                ...form,
                                rates: { ...form.rates, TAX: n }
                              })
                            }
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">
                            تخفیف (DISCOUNT)
                          </Label>
                          <PersianNumberInput
                            allowDecimals
                            value={form.rates.DISCOUNT ?? 0}
                            onValueChange={(n) =>
                              setForm({
                                ...form,
                                rates: { ...form.rates, DISCOUNT: n }
                              })
                            }
                            placeholder="0"
                          />
                        </div>
                      </div>
                    </div>

                    {/* تنظیمات حاشیه‌ها */}
                    <div className="rounded-lg border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-4 dark:border-green-800 dark:from-green-900/20 dark:to-emerald-900/20">
                      <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-green-700 dark:text-green-300">
                        <span>📊</span>
                        تنظیمات حاشیه‌ها
                      </h4>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">
                            حاشیه خرید
                          </Label>
                          <div className="flex gap-2">
                            <PersianNumberInput
                              allowDecimals
                              value={form.buySpread ?? 0}
                              onValueChange={(n) =>
                                setForm({ ...form, buySpread: n })
                              }
                              placeholder="0"
                              className="flex-1"
                            />
                            <Select
                              value={form.buySpreadType}
                              onValueChange={(v) =>
                                setForm({ ...form, buySpreadType: v })
                              }
                            >
                              <SelectTrigger className="w-24">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="FIXED">تومان</SelectItem>
                                <SelectItem value="PERCENT">درصد</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">
                            حاشیه فروش
                          </Label>
                          <div className="flex gap-2">
                            <PersianNumberInput
                              allowDecimals
                              value={form.sellSpread ?? 0}
                              onValueChange={(n) =>
                                setForm({ ...form, sellSpread: n })
                              }
                              placeholder="0"
                              className="flex-1"
                            />
                            <Select
                              value={form.sellSpreadType}
                              onValueChange={(v) =>
                                setForm({ ...form, sellSpreadType: v })
                              }
                            >
                              <SelectTrigger className="w-24">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="FIXED">تومان</SelectItem>
                                <SelectItem value="PERCENT">درصد</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          شروع (اختیاری)
                        </Label>
                        <Input
                          type="datetime-local"
                          value={form.startsAt || ''}
                          onChange={(e) =>
                            setForm({ ...form, startsAt: e.target.value })
                          }
                        />
                        <p className="text-xs text-muted-foreground">
                          اگر خالی باشد، از همین حالا قابل استفاده می‌شود.
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          پایان (اختیاری)
                        </Label>
                        <Input
                          type="datetime-local"
                          value={form.endsAt || ''}
                          onChange={(e) =>
                            setForm({ ...form, endsAt: e.target.value })
                          }
                        />
                        <p className="text-xs text-muted-foreground">
                          اگر خالی باشد، تاریخ پایان ندارد.
                        </p>
                      </div>
                    </div>
                    </div>

                    {/* فرمول */}
                    <div className="rounded-lg border border-purple-200 bg-gradient-to-r from-purple-50 to-pink-50 p-4 dark:border-purple-800 dark:from-purple-900/20 dark:to-pink-900/20">
                      <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-purple-700 dark:text-purple-300">
                        <span>🧮</span>
                        فرمول محاسبه
                      </h4>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          فرمول سفارشی
                        </Label>
                        <Input
                          value={form.formula}
                          onChange={(e) =>
                            setForm({ ...form, formula: e.target.value })
                          }
                          placeholder="BASE + LABOR + COMMISSION + TAX - DISCOUNT"
                        />
                        <div className="text-xs text-muted-foreground">
                          متغیرهای موجود: BASE, LABOR, COMMISSION, TAX,
                          DISCOUNT, MARGIN_PCT, QTY
                        </div>
                      </div>
                    </div>

                    {/* تنظیمات پیشرفته */}
                    <div className="rounded-lg border border-gray-200 bg-gradient-to-r from-gray-50 to-slate-50 p-4 dark:border-gray-800 dark:from-gray-900/20 dark:to-slate-900/20">
                      <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-700 dark:text-gray-300">
                        <span>⚙️</span>
                        تنظیمات پیشرفته
                      </h4>
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">وضعیت</Label>
                          <Select
                            value={form.status}
                            onValueChange={(v) =>
                              setForm({ ...form, status: v })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="DRAFT">پیش‌نویس</SelectItem>
                              <SelectItem value="PUBLISHED">
                                منتشرشده
                              </SelectItem>
                              <SelectItem value="SCHEDULED">
                                زمان‌بندی‌شده
                              </SelectItem>
                              <SelectItem value="ARCHIVED">آرشیو</SelectItem>
                            </SelectContent>
                          </Select>
                          {form.status === 'DRAFT' && (
                            <p className="mt-1 text-xs text-yellow-600 dark:text-yellow-400">
                              پیش‌نویس - در قیمت‌گذاری معاملات استفاده نمی‌شود
                            </p>
                          )}
                          {form.status === 'PUBLISHED' && (
                            <p className="mt-1 text-xs text-green-600 dark:text-green-400">
                              منتشر شده - در قیمت‌گذاری معاملات استفاده می‌شود
                            </p>
                          )}
                          {form.status === 'SCHEDULED' && (
                            <p className="mt-1 text-xs text-blue-600 dark:text-blue-400">
                              زمان‌بندی‌شده - در تاریخ مشخص شده فعال می‌شود
                            </p>
                          )}
                          {form.status === 'ARCHIVED' && (
                            <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
                              آرشیو - غیرفعال و ذخیره شده
                            </p>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">
                            دلیل تغییر
                          </Label>
                          <Input
                            value={form.changeReason}
                            onChange={(e) =>
                              setForm({ ...form, changeReason: e.target.value })
                            }
                            placeholder="توضیح تغییرات..."
                          />
                        </div>
                      </div>
                      <div className="mt-4 flex items-center gap-4">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={form.active}
                            onChange={(e) =>
                              setForm({ ...form, active: e.target.checked })
                            }
                          />
                          <span className="text-sm">فعال</span>
                        </label>
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={form.available}
                            onChange={(e) =>
                              setForm({ ...form, available: e.target.checked })
                            }
                          />
                          <span className="text-sm">در دسترس</span>
                        </label>
                      </div>
                    </div>
                      </>
                  )}
                  </div>
                )}

                {/* Price Preview Section */}
                {form.productId && form.side && (
                  <Card className="border border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50 p-4 dark:border-purple-800 dark:from-purple-900/20 dark:to-indigo-900/20">
                    <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-purple-700 dark:text-purple-300">
                      <span>🔍</span>
                      پیش‌نمایش با تنظیمات فعلی
                    </h4>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          مقدار نمونه برای پیش‌نمایش
                        </Label>
                        <div className="flex gap-2">
                          <PersianNumberInput
                            allowDecimals
                            value={form.previewQuantity ?? 1}
                            onValueChange={(n) =>
                              setForm((prev: any) => ({
                                ...prev,
                                previewQuantity: n || 1
                              }))
                            }
                            placeholder="1"
                            className="flex-1"
                          />
                          <span className="self-center text-sm text-muted-foreground">
                            {productById[form.productId]?.unit === 'GRAM'
                              ? 'گرم'
                              : productById[form.productId]?.unit === 'MESGHAL'
                                ? 'مثقال'
                                : productById[form.productId]?.unit === 'PIECE'
                                  ? 'عدد'
                                  : 'واحد'}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          این پیش‌نمایش از منطق واقعی قیمت‌گذاری استفاده می‌کند
                          (همان منطقی که در معاملات استفاده می‌شود)
                        </p>
                      </div>
                      <Button
                        type="button"
                        onClick={async () => {
                          if (!form.productId || !form.side) {
                            toast({
                              title: 'خطا',
                              description:
                                'لطفاً محصول و جهت معامله را انتخاب کنید.',
                              variant: 'destructive' as any
                            })
                            return
                          }

                          await computePreview()
                        }}
                        disabled={
                          !form.productId ||
                          !form.side ||
                          createPreview.loading
                        }
                        className="w-full"
                      >
                        {createPreview.loading
                          ? 'در حال محاسبه...'
                          : 'محاسبه پیش‌نمایش قیمت'}
                      </Button>

                      {createPreview.result && (
                        <div className="mt-4 rounded-lg border border-purple-200 bg-white p-4 dark:border-purple-800 dark:bg-gray-800">
                          <div className="space-y-2 text-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-muted-foreground">
                                قیمت واحد برای این تنظیم:
                              </span>
                              <strong className="text-lg text-purple-700 dark:text-purple-300">
                                {Number(
                                  createPreview.result.price || 0
                                ).toLocaleString('fa-IR')}{' '}
                                تومان
                              </strong>
                            </div>
                            <div className="flex items-center justify-between border-t pt-2">
                              <span className="text-muted-foreground">
                                قیمت کل برای{' '}
                                {Number(
                                  form.previewQuantity || 1
                                ).toLocaleString('fa-IR')}{' '}
                                واحد:
                              </span>
                              <strong className="text-lg text-purple-700 dark:text-purple-300">
                                {Number(
                                  createPreview.result.total || 0
                                ).toLocaleString('fa-IR')}{' '}
                                تومان
                              </strong>
                            </div>
                          </div>
                        </div>
                      )}

                      {createPreview.error && (
                        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                          <p className="text-sm text-red-700 dark:text-red-300">
                            امکان محاسبه پیش‌نمایش قیمت وجود ندارد:{' '}
                            {createPreview.error}
                          </p>
                        </div>
                      )}
                    </div>
                  </Card>
                )}

                <div className="flex items-center justify-between">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                  >
                    {showAdvanced
                      ? 'مخفی کردن تنظیمات پیشرفته'
                      : 'نمایش تنظیمات پیشرفته'}
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setShowCreateForm(false)}
                      disabled={createLoading}
                    >
                      انصراف
                    </Button>
                    <Button onClick={create} disabled={createLoading}>
                      {createLoading ? 'در حال ایجاد...' : 'ایجاد'}
                    </Button>
                  </div>
                </div>
              </Card>
          </div>
        </DialogContent>
      </Dialog>

      {items.length > 0 && (
        <Card className="overflow-hidden p-0 dark:border-slate-700 dark:bg-[#0e203f]">
          <div className="border-b bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:from-blue-900/20 dark:to-indigo-900/20">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">
                تنظیمات قیمت‌گذاری موجود
              </h3>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {items.length} آیتم
                </Badge>
                {selectedItems.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {selectedItems.length} انتخاب‌شده
                  </Badge>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => requestBulkUpdate('PUBLISH')}
                  className="text-xs"
                  disabled={bulkLoading !== null || selectedItems.length === 0}
                  title={selectedItems.length === 0 ? 'ابتدا یک یا چند آیتم را انتخاب کنید' : undefined}
                >
                  {bulkLoading === 'PUBLISH' ? 'در حال انتشار...' : 'انتشار'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => requestBulkUpdate('DRAFT')}
                  className="text-xs"
                  disabled={bulkLoading !== null || selectedItems.length === 0}
                  title={selectedItems.length === 0 ? 'ابتدا یک یا چند آیتم را انتخاب کنید' : undefined}
                >
                  {bulkLoading === 'DRAFT' ? 'در حال تغییر...' : 'پیش‌نویس'}
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => requestBulkUpdate('ARCHIVE')}
                  className="text-xs"
                  disabled={bulkLoading !== null || selectedItems.length === 0}
                  title={selectedItems.length === 0 ? 'ابتدا یک یا چند آیتم را انتخاب کنید' : undefined}
                >
                  {bulkLoading === 'ARCHIVE' ? 'در حال آرشیو...' : 'آرشیو'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedItems([])}
                  className="text-xs"
                  disabled={bulkLoading !== null || selectedItems.length === 0}
                  title={selectedItems.length === 0 ? 'ابتدا یک یا چند آیتم را انتخاب کنید' : undefined}
                >
                  پاک کردن
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCreateForm(true)}
                  className="text-xs"
                >
                  + افزودن جدید
                </Button>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-slate-800/60 dark:to-slate-700/60 dark:text-slate-200">
                <tr>
                  <th className="p-3 text-right font-semibold">
                    <input
                      type="checkbox"
                      aria-label="انتخاب همه"
                      checked={
                        !!allItemIds.length &&
                        selectedItems.length === allItemIds.length
                      }
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="p-3 text-right font-semibold">محصول</th>
                  <th className="p-3 text-right font-semibold text-gray-700 dark:text-gray-300">
                    سمت
                  </th>
                  <th className="p-3 text-right font-semibold text-gray-700 dark:text-gray-300">
                    وضعیت
                  </th>
                  <th className="p-3 text-right font-semibold text-gray-700 dark:text-gray-300">
                    قیمت
                  </th>
                  <th className="p-3 text-right font-semibold text-gray-700 dark:text-gray-300">
                    عملیات
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr
                    key={it.id}
                    className="border-t transition-all duration-200 hover:bg-gradient-to-r hover:from-blue-50/50 hover:to-indigo-50/50 dark:border-slate-700 dark:hover:from-blue-900/10 dark:hover:to-indigo-900/10"
                  >
                    <td className="p-3">
                      <input
                        type="checkbox"
                        aria-label="انتخاب آیتم"
                        checked={selectedItems.includes(it.id)}
                        onChange={() => toggleSelectOne(it.id)}
                      />
                    </td>
                    <td className="p-3 font-medium text-gray-900 dark:text-gray-100">
                      {productById[it.productId]
                        ? `${productById[it.productId].name} (${productById[it.productId].symbol})`
                        : '—'}
                    </td>
                    <td className="p-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${it.side === 'BUY' ? 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-300'}`}
                      >
                        {it.side === 'BUY' ? 'قیمت فروش' : 'قیمت خرید'}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusColor(it.status)}`}
                        >
                          {getStatusEmoji(it.status)} {toFaStatus(it.status)}
                        </span>
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
                          {toFaMode(it.mode)}
                        </span>
                        {!it.active && (
                          <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700 dark:bg-red-900/20 dark:text-red-300">
                            غیرفعال
                          </span>
                        )}
                        {!it.available && (
                          <span className="rounded bg-orange-100 px-1.5 py-0.5 text-xs text-orange-700 dark:bg-orange-900/20 dark:text-orange-300">
                            غیرقابل‌دسترس
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 font-mono text-sm">
                      {it.mode === 'FIXED' && it.fixedPrice != null
                        ? `${Number(it.fixedPrice).toLocaleString('fa-IR')} ت`
                        : it.rates?.BASE != null
                          ? `${Number(it.rates.BASE).toLocaleString('fa-IR')} ت`
                          : '—'}
                      {it.mode !== 'FIXED' && it.formula && (
                        <div className="mt-0.5 max-w-[180px] truncate text-xs text-gray-400" title={it.formula}>
                          {it.formula}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex gap-1">
                        {it.status === 'DRAFT' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => requestQuickPublish(it.id)}
                            disabled={quickPublishLoading === it.id}
                            className="h-7 border-green-300 px-2 text-xs text-green-700 hover:bg-green-50 dark:border-green-700 dark:text-green-300"
                          >
                            {quickPublishLoading === it.id
                              ? '...'
                              : '🚀 انتشار'}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => startEdit(it)}
                          className="h-7 border-blue-300 px-2 text-xs text-blue-700 hover:bg-blue-50 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-900/20"
                        >
                          ✏️ ویرایش
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => requestDelete(it.id)}
                          className="h-7 bg-red-600 px-2 text-xs text-white hover:bg-red-700"
                        >
                          🗑️ حذف
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={!!editingItem}
        onOpenChange={(open) => {
          if (!open) cancelEdit()
        }}
      >
        <DialogContent className="max-h-[95vh] w-full max-w-4xl overflow-y-auto">
          <DialogTitle className="sr-only">ویرایش قیمت‌گذاری</DialogTitle>
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b pb-4">
              <h3 className="text-xl font-bold">✏️ ویرایش قیمت‌گذاری</h3>
              <Button variant="outline" size="sm" onClick={cancelEdit}>
                ✕ بستن
              </Button>
            </div>

            {/* Status Banners */}
            {editForm.status === 'DRAFT' && (
              <Card className="border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-800 dark:bg-yellow-900/20">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">⚠️</span>
                  <div className="flex-1">
                    <h4 className="mb-1 font-semibold text-yellow-800 dark:text-yellow-300">
                      این قیمت در حالت پیش‌نویس است
                    </h4>
                    <p className="text-sm text-yellow-700 dark:text-yellow-400">
                      تا زمانی که وضعیت را به «منتشر شده» تغییر ندهید، این قیمت در معاملات استفاده نمی‌شود.
                    </p>
                  </div>
                </div>
              </Card>
            )}

            {editForm.status === 'PUBLISHED' && (
              <Card className="border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-900/20">
                <div className="flex items-center gap-2">
                  <span className="text-lg">✅</span>
                  <span className="text-sm font-medium text-green-800 dark:text-green-300">
                    منتشر شده - این قیمت در معاملات استفاده می‌شود
                  </span>
                </div>
              </Card>
            )}

            {/* Main Form */}
            <Card className="space-y-6 p-5">
              {/* Basic Settings */}
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">محصول</Label>
                  <Select
                    value={editForm.productId ?? ''}
                    onValueChange={(value) => setEditForm({ ...editForm, productId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="انتخاب محصول" />
                    </SelectTrigger>
                    <SelectContent>
                      {products
                        .filter((p) => p.id && p.id.trim() !== '')
                        .map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name} ({p.symbol})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium">نوع قیمت</Label>
                    <Select
                      value={editForm.side ?? ''}
                      onValueChange={(value) => setEditForm({ ...editForm, side: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="BUY">قیمت فروش</SelectItem>
                        <SelectItem value="SELL">قیمت خرید</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium">حالت</Label>
                  <Select
                    value={editForm.mode ?? 'FORMULA'}
                    onValueChange={(value) => setEditForm({ ...editForm, mode: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FORMULA">فرمولی</SelectItem>
                      <SelectItem value="FIXED">قیمت ثابت</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Fixed Price or BASE */}
              {editForm.mode === 'FIXED' ? (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-800 dark:bg-blue-900/20">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">قیمت ثابت (تومان)</Label>
                    <PersianNumberInput
                      allowDecimals
                      value={editForm.fixedPrice ?? 0}
                      onValueChange={(n) => setEditForm({ ...editForm, fixedPrice: n })}
                      placeholder="مثلاً 2500000"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-800 dark:bg-blue-900/20">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">قیمت پایه (BASE) - تومان</Label>
                    <PersianNumberInput
                      allowDecimals
                      value={editForm.rates?.BASE ?? 0}
                      onValueChange={(n) =>
                        setEditForm({ ...editForm, rates: { ...editForm.rates, BASE: n } })
                      }
                      placeholder="مثلاً 2500000"
                    />
                    <p className="text-xs text-muted-foreground">
                      برای تنظیمات کامل (اجرت/مالیات/فرمول)، «تنظیمات پیشرفته» را باز کنید.
                    </p>
                  </div>
                </div>
              )}

              {/* Toggle Advanced */}
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowEditAdvanced(!showEditAdvanced)}
                >
                  {showEditAdvanced ? '🔼 مخفی کردن تنظیمات پیشرفته' : '🔽 نمایش تنظیمات پیشرفته'}
                </Button>
              </div>

              {/* Advanced Settings */}
              {showEditAdvanced && (
                <div className="space-y-6">
                  {/* Rate Settings */}
                  {editForm.mode !== 'FIXED' && (
                    <div className="rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:border-blue-800 dark:from-blue-900/20 dark:to-indigo-900/20">
                      <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-blue-700 dark:text-blue-300">
                        <span>⚙️</span>
                        تنظیمات نرخ‌ها
                      </h4>
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">قیمت پایه (BASE)</Label>
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.rates?.BASE ?? 0}
                            onValueChange={(n) =>
                              setEditForm({ ...editForm, rates: { ...editForm.rates, BASE: n } })
                            }
                            placeholder="2500"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">درصد حاشیه (MARGIN_PCT)</Label>
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.rates?.MARGIN_PCT ?? 0}
                            onValueChange={(n) =>
                              setEditForm({ ...editForm, rates: { ...editForm.rates, MARGIN_PCT: n } })
                            }
                            placeholder="5"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">اجرت (LABOR)</Label>
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.rates?.LABOR ?? 0}
                            onValueChange={(n) =>
                              setEditForm({ ...editForm, rates: { ...editForm.rates, LABOR: n } })
                            }
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">کارمزد (COMMISSION)</Label>
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.rates?.COMMISSION ?? 0}
                            onValueChange={(n) =>
                              setEditForm({ ...editForm, rates: { ...editForm.rates, COMMISSION: n } })
                            }
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">مالیات (TAX)</Label>
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.rates?.TAX ?? 0}
                            onValueChange={(n) =>
                              setEditForm({ ...editForm, rates: { ...editForm.rates, TAX: n } })
                            }
                            placeholder="0"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-sm font-medium">تخفیف (DISCOUNT)</Label>
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.rates?.DISCOUNT ?? 0}
                            onValueChange={(n) =>
                              setEditForm({ ...editForm, rates: { ...editForm.rates, DISCOUNT: n } })
                            }
                            placeholder="0"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Spread Settings */}
                  <div className="rounded-lg border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-4 dark:border-green-800 dark:from-green-900/20 dark:to-emerald-900/20">
                    <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-green-700 dark:text-green-300">
                      <span>📊</span>
                      تنظیمات حاشیه‌ها
                    </h4>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">حاشیه خرید</Label>
                        <div className="flex gap-2">
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.buySpread ?? 0}
                            onValueChange={(n) => setEditForm({ ...editForm, buySpread: n })}
                            placeholder="0"
                            className="flex-1"
                          />
                          <Select
                            value={editForm.buySpreadType ?? 'FIXED'}
                            onValueChange={(v) => setEditForm({ ...editForm, buySpreadType: v })}
                          >
                            <SelectTrigger className="w-24">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="FIXED">تومان</SelectItem>
                              <SelectItem value="PERCENT">درصد</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">حاشیه فروش</Label>
                        <div className="flex gap-2">
                          <PersianNumberInput
                            allowDecimals
                            value={editForm.sellSpread ?? 0}
                            onValueChange={(n) => setEditForm({ ...editForm, sellSpread: n })}
                            placeholder="0"
                            className="flex-1"
                          />
                          <Select
                            value={editForm.sellSpreadType ?? 'FIXED'}
                            onValueChange={(v) => setEditForm({ ...editForm, sellSpreadType: v })}
                          >
                            <SelectTrigger className="w-24">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="FIXED">تومان</SelectItem>
                              <SelectItem value="PERCENT">درصد</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Formula */}
                  {editForm.mode !== 'FIXED' && (
                    <div className="rounded-lg border border-purple-200 bg-gradient-to-r from-purple-50 to-pink-50 p-4 dark:border-purple-800 dark:from-purple-900/20 dark:to-pink-900/20">
                      <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-purple-700 dark:text-purple-300">
                        <span>🧮</span>
                        فرمول محاسبه
                      </h4>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">فرمول سفارشی</Label>
                        <Input
                          value={editForm.formula ?? ''}
                          onChange={(e) => setEditForm({ ...editForm, formula: e.target.value })}
                          placeholder="BASE + LABOR + COMMISSION + TAX - DISCOUNT"
                        />
                        <p className="text-xs text-muted-foreground">
                          متغیرهای موجود: BASE, LABOR, COMMISSION, TAX, DISCOUNT, MARGIN_PCT, QTY
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Status & Advanced */}
                  <div className="rounded-lg border border-gray-200 bg-gradient-to-r from-gray-50 to-slate-50 p-4 dark:border-gray-700 dark:from-gray-900/20 dark:to-slate-900/20">
                    <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-700 dark:text-gray-300">
                      <span>⚙️</span>
                      تنظیمات پیشرفته
                    </h4>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">وضعیت</Label>
                        <Select
                          value={editForm.status ?? 'DRAFT'}
                          onValueChange={(v) => setEditForm({ ...editForm, status: v })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="DRAFT">پیش‌نویس</SelectItem>
                            <SelectItem value="PUBLISHED">منتشرشده</SelectItem>
                            <SelectItem value="SCHEDULED">زمان‌بندی‌شده</SelectItem>
                            <SelectItem value="ARCHIVED">آرشیو</SelectItem>
                          </SelectContent>
                        </Select>
                        {editForm.status === 'DRAFT' && (
                          <p className="text-xs text-yellow-600 dark:text-yellow-400">
                            پیش‌نویس - در قیمت‌گذاری معاملات استفاده نمی‌شود
                          </p>
                        )}
                        {editForm.status === 'PUBLISHED' && (
                          <p className="text-xs text-green-600 dark:text-green-400">
                            منتشر شده - در قیمت‌گذاری معاملات استفاده می‌شود
                          </p>
                        )}
                        {editForm.status === 'SCHEDULED' && (
                          <p className="text-xs text-blue-600 dark:text-blue-400">
                            زمان‌بندی‌شده - در تاریخ مشخص شده فعال می‌شود
                          </p>
                        )}
                        {editForm.status === 'ARCHIVED' && (
                          <p className="text-xs text-gray-600 dark:text-gray-400">
                            آرشیو - غیرفعال و ذخیره شده
                          </p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">دلیل تغییر</Label>
                        <Input
                          value={editForm.changeReason ?? ''}
                          onChange={(e) => setEditForm({ ...editForm, changeReason: e.target.value })}
                          placeholder="توضیح تغییرات..."
                        />
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          شروع (اختیاری)
                        </Label>
                        <Input
                          type="datetime-local"
                          value={editForm.startsAt ?? ''}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              startsAt: e.target.value
                            })
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-sm font-medium">
                          پایان (اختیاری)
                        </Label>
                        <Input
                          type="datetime-local"
                          value={editForm.endsAt ?? ''}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              endsAt: e.target.value
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-6">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300"
                          checked={editForm.active ?? false}
                          onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })}
                        />
                        <span className="text-sm">فعال</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300"
                          checked={editForm.available ?? false}
                          onChange={(e) => setEditForm({ ...editForm, available: e.target.checked })}
                        />
                        <span className="text-sm">در دسترس</span>
                      </label>
                    </div>
                  </div>

                  {/* Price Preview */}
                  {editForm.productId && editForm.side && (
                    <div className="rounded-lg border border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50 p-4 dark:border-purple-800 dark:from-purple-900/20 dark:to-indigo-900/20">
                      <h4 className="mb-4 flex items-center gap-2 text-lg font-semibold text-purple-700 dark:text-purple-300">
                        <span>🔍</span>
                        پیش‌نمایش با تنظیمات فعلی
                      </h4>
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">مقدار نمونه برای پیش‌نمایش</Label>
                          <div className="flex gap-2">
                            <PersianNumberInput
                              allowDecimals
                              value={editForm.previewQuantity ?? 1}
                              onValueChange={(n) =>
                                setEditForm((prev: any) => ({
                                  ...prev,
                                  previewQuantity: n || 1
                                }))
                              }
                              placeholder="1"
                              className="flex-1"
                            />
                            <span className="self-center text-sm text-muted-foreground">
                              {productById[editForm.productId]?.unit === 'GRAM'
                                ? 'گرم'
                                : productById[editForm.productId]?.unit === 'MESGHAL'
                                  ? 'مثقال'
                                  : productById[editForm.productId]?.unit === 'PIECE'
                                    ? 'عدد'
                                    : 'واحد'}
                            </span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          onClick={async () => {
                            if (!editForm.productId || !editForm.side) {
                              toast({
                                title: 'خطا',
                                description: 'لطفاً محصول و جهت معامله را انتخاب کنید.',
                                variant: 'destructive' as any
                              })
                              return
                            }
                            await computeEditPreview()
                          }}
                          disabled={
                            !editForm.productId ||
                            !editForm.side ||
                            editPreview.loading
                          }
                          className="w-full"
                        >
                          {editPreview.loading ? 'در حال محاسبه...' : '📊 محاسبه پیش‌نمایش قیمت'}
                        </Button>
                        {editPreview.result && (
                          <div className="rounded-lg border border-purple-200 bg-white p-4 dark:border-purple-800 dark:bg-gray-800">
                            <div className="space-y-2 text-sm">
                              <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">قیمت جدید (واحد):</span>
                                <strong className="text-lg text-purple-700 dark:text-purple-300">
                                  {Number(editPreview.result.price || 0).toLocaleString('fa-IR')} تومان
                                </strong>
                              </div>
                              {currentPublishedPrice != null && (
                                <>
                                  <div className="flex items-center justify-between">
                                    <span className="text-muted-foreground">قیمت فعلی (واحد):</span>
                                    <strong className="text-lg text-gray-500">
                                      {Number(currentPublishedPrice).toLocaleString('fa-IR')} تومان
                                    </strong>
                                  </div>
                                  {(() => {
                                    const diff = (editPreview.result.price ?? 0) - currentPublishedPrice
                                    const pct = currentPublishedPrice !== 0
                                      ? (diff / currentPublishedPrice) * 100
                                      : 0
                                    const isOverTen = Math.abs(pct) > 10
                                    const colorClass = diff >= 0
                                      ? isOverTen ? 'text-red-600' : 'text-green-600'
                                      : isOverTen ? 'text-red-600' : 'text-green-600'
                                    return (
                                      <div className={`flex items-center justify-between border-t pt-2 font-semibold ${colorClass}`}>
                                        <span className="text-muted-foreground">تغییر:</span>
                                        <span>
                                          {diff >= 0 ? '+' : ''}{diff.toLocaleString('fa-IR')} تومان
                                          {' '}({pct >= 0 ? '+' : ''}{pct.toFixed(2)}%)
                                        </span>
                                      </div>
                                    )
                                  })()}
                                  {(() => {
                                    const pct = currentPublishedPrice !== 0
                                      ? ((editPreview.result.price ?? 0) - currentPublishedPrice) / currentPublishedPrice * 100
                                      : 0
                                    if (Math.abs(pct) > 10) {
                                      return (
                                        <div className="mt-2 rounded border border-red-200 bg-red-50 p-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
                                          ⚠️ تغییر بیش از ۱۰٪ — لطفاً قبل از ذخیره بررسی کنید
                                        </div>
                                      )
                                    }
                                    return null
                                  })()}
                                </>
                              )}
                            </div>
                          </div>
                        )}
                        {editPreview.error && (
                          <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
                            <p className="text-sm text-red-700 dark:text-red-300">
                              خطا: {editPreview.error}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>

            {/* Footer Actions */}
            <div className="flex items-center justify-end gap-3 border-t pt-4">
              <Button variant="outline" onClick={cancelEdit}>
                انصراف
              </Button>
              <Button
                onClick={saveEdit}
                disabled={saveLoading}
                className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
              >
                {saveLoading ? 'در حال ذخیره...' : '💾 ذخیره تغییرات'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="text-right">حذف قیمت‌گذاری</DialogTitle>
          {deleteTargetDetails && (
            <div className="space-y-3 py-4">
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm dark:border-red-800 dark:bg-red-900/20">
                <p className="font-semibold text-red-700 dark:text-red-300">
                  ⚠️ این عملیات قابل بازگشت نیست
                </p>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">محصول:</span>
                  <span className="font-medium">{deleteTargetDetails.productName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">نوع:</span>
                  <span className="font-medium">{deleteTargetDetails.sideLabel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">قیمت:</span>
                  <span className="font-medium" dir="ltr">{deleteTargetDetails.price} تومان</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">وضعیت:</span>
                  <span className="font-medium">{deleteTargetDetails.status}</span>
                </div>
              </div>
            </div>
          )}
          <div className="flex flex-row-reverse gap-2">
            <Button
              variant="destructive"
              onClick={deleteItem}
              disabled={deleteLoading}
            >
              {deleteLoading ? 'در حال حذف...' : 'حذف'}
            </Button>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleteLoading}
            >
              انصراف
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Publish confirmation dialog */}
      <Dialog open={publishConfirmOpen} onOpenChange={setPublishConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="text-right">انتشار قیمت</DialogTitle>
          <div className="space-y-3 py-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-800 dark:bg-amber-900/20">
              <p className="font-semibold text-amber-700 dark:text-amber-300">
                ⚠️ این قیمت بلافاصله در معاملات زنده اعمال می‌شود
              </p>
              <p className="mt-1 text-amber-600 dark:text-amber-400">
                پس از انتشار، مشتریان می‌توانند با این قیمت معامله کنند.
              </p>
            </div>
          </div>
          <div className="flex flex-row-reverse gap-2">
            <Button
              variant="default"
              onClick={() => {
                if (publishConfirmAction) publishConfirmAction.onConfirm()
                setPublishConfirmOpen(false)
              }}
            >
              تایید و انتشار
            </Button>
            <Button
              variant="outline"
              onClick={() => setPublishConfirmOpen(false)}
            >
              انصراف
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk action confirmation dialog */}
      <Dialog open={bulkConfirmOpen} onOpenChange={setBulkConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogTitle className="text-right">عملیات گروهی</DialogTitle>
          {bulkConfirmAction && (
            <div className="space-y-3 py-4">
              {bulkConfirmAction.action === 'PUBLISH' && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-800 dark:bg-amber-900/20">
                  <p className="font-semibold text-amber-700 dark:text-amber-300">
                    ⚠️ انتشار {bulkConfirmAction.count} آیتم
                  </p>
                  <p className="mt-1 text-amber-600 dark:text-amber-400">
                    این قیمت‌ها بلافاصله در معاملات زنده اعمال می‌شوند.
                  </p>
                </div>
              )}
              {bulkConfirmAction.action === 'ARCHIVE' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm dark:border-red-800 dark:bg-red-900/20">
                  <p className="font-semibold text-red-700 dark:text-red-300">
                    ⚠️ آرشیو {bulkConfirmAction.count} آیتم
                  </p>
                  <p className="mt-1 text-red-600 dark:text-red-400">
                    این قیمت‌ها دیگر در معاملات استفاده نخواهند شد.
                  </p>
                </div>
              )}
              {bulkConfirmAction.action === 'DRAFT' && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm dark:border-blue-800 dark:bg-blue-900/20">
                  <p className="font-semibold text-blue-700 dark:text-blue-300">
                    تبدیل {bulkConfirmAction.count} آیتم به پیش‌نویس
                  </p>
                  <p className="mt-1 text-blue-600 dark:text-blue-400">
                    این قیمت‌ها تا زمان انتشار در معاملات استفاده نمی‌شوند.
                  </p>
                </div>
              )}
              <p className="text-sm text-muted-foreground">
                آیا از انجام این عملیات مطمئن هستید؟
              </p>
            </div>
          )}
          <div className="flex flex-row-reverse gap-2">
            <Button
              variant={bulkConfirmAction?.action === 'ARCHIVE' ? 'destructive' : 'default'}
              onClick={() => {
                if (bulkConfirmAction) doBulkUpdate(bulkConfirmAction.action)
                setBulkConfirmOpen(false)
              }}
            >
              تایید
            </Button>
            <Button
              variant="outline"
              onClick={() => setBulkConfirmOpen(false)}
            >
              انصراف
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  )
}
