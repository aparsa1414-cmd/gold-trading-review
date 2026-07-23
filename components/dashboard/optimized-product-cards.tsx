'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@/components/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import { useNotify } from '@/hooks/useNotify'
import { apiFetch, apiPostJson } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatDateJalali } from '@/lib/format'

const formatPrice = (value?: number | null) =>
  value && value > 0
    ? `${Number(value).toLocaleString('fa-IR')} تومان`
    : 'ناموجود'

const getUnitLabel = (unit?: string) => {
  switch (String(unit || 'GRAM').toUpperCase()) {
    case 'PIECE':
      return 'عدد'
    case 'MESGHAL':
      return 'مثقال'
    case 'GRAM':
    default:
      return 'گرم'
  }
}

const formatTimeAgo = (date: Date | null): string => {
  if (!date) return '—'
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)

  if (diffSeconds < 60) return 'همین الان'
  if (diffMinutes < 60) return `${diffMinutes.toLocaleString('fa-IR')} دقیقه پیش`
  if (diffHours < 24) return `${diffHours.toLocaleString('fa-IR')} ساعت پیش`
  return formatDateJalali(date)
}

const getProductLastUpdate = (quote: Quote): Date | null => {
  const parseDate = (s?: string): number => {
    if (!s) return 0
    const d = new Date(s)
    return isNaN(d.getTime()) ? 0 : d.getTime()
  }
  const buyTime = parseDate(quote.BUY?.updatedAt)
  const sellTime = parseDate(quote.SELL?.updatedAt)
  const maxTime = Math.max(buyTime, sellTime)
  return maxTime > 0 ? new Date(maxTime) : null
}

interface Product {
  id: string
  name: string
  symbol: string
  unit?: string
  minOrderQty?: number | null
}

interface QuoteSide {
  available?: boolean
  price?: number
  updatedAt?: string
}

interface Quote {
  BUY?: QuoteSide
  SELL?: QuoteSide
}

interface ProductCardsProps {
  products: Product[]
  quotes: Record<string, Quote>
  loading: boolean
  settings?: {
    enableCashPurchaseMode?: boolean
  }
}

const roundQty = (n: number) => Math.floor((n + Number.EPSILON) * 1000) / 1000

export function OptimizedProductCards({
  products,
  quotes,
  loading,
  settings
}: ProductCardsProps) {
  const { show, showModal } = useNotify()

  // Mobile-only expandable list for many products
  const [productsExpanded, setProductsExpanded] = React.useState(false)
  const [open, setOpen] = React.useState(false)
  const [selectedProduct, setSelectedProduct] = React.useState<Product | null>(
    null
  )
  const [side, setSide] = React.useState<'BUY' | 'SELL'>('BUY')
  
  // ✅ NEW: Check if cash purchase mode is enabled in settings
  const cashModeEnabled = settings?.enableCashPurchaseMode ?? false

  // ✅ MODIFIED: Default to CREDIT
  const [settlementMode, setSettlementMode] = React.useState<'CASH' | 'CREDIT'>(
    'CREDIT'
  )
  const [qty, setQty] = React.useState<number>(0)
  const [amount, setAmount] = React.useState<number>(0)
  const [note, setNote] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [confirmDialogOpen, setConfirmDialogOpen] = React.useState(false)
  const [pendingSide, setPendingSide] = React.useState<'BUY' | 'SELL' | null>(
    null
  )
  const [cashSnapshot, setCashSnapshot] = React.useState<{
    cash: number
    debt: number
  } | null>(null)
  const [cashLoading, setCashLoading] = React.useState(false)

  const resetForm = React.useCallback(() => {
    setQty(0)
    setAmount(0)
    setNote('')
  }, [])

  const openDialog = (product: Product, nextSide: 'BUY' | 'SELL') => {
    setSelectedProduct(product)
    setSide(nextSide)
    setSettlementMode('CASH')
    setQty(0)
    setAmount(0)
    setNote('')
    setOpen(true)
  }

  const closeDialog = () => {
    setOpen(false)
    resetForm()
  }

  const currentQuote = selectedProduct
    ? quotes[selectedProduct.id] || {}
    : undefined
  const quoteSide = currentQuote?.[side]
  const quotedPrice = quoteSide?.available ? Number(quoteSide.price) || 0 : 0
  const effectivePrice = quotedPrice
  const totalAmount = effectivePrice > 0 && qty > 0 ? qty * effectivePrice : 0

  const currentUnit = String(selectedProduct?.unit || 'GRAM').toUpperCase()
  const qtyAllowDecimals = currentUnit !== 'PIECE'
  const qtyMaxFractionDigits = currentUnit === 'PIECE' ? 0 : 3

  React.useEffect(() => {
    if (!open) return

    let alive = true
    const loadBalance = async () => {
      try {
        setCashLoading(true)
        const res = await apiFetch<any>('/api/dashboard/balance')
        if (!alive) return
        if (res && typeof res.cash === 'number') {
          setCashSnapshot({
            cash: res.cash,
            debt: typeof res.debt === 'number' ? res.debt : 0
          })
        }
      } catch (_) {
      } finally {
        if (alive) setCashLoading(false)
      }
    }

    loadBalance()
    return () => {
      alive = false
    }
  }, [open])

  const sanitizeQty = (n: number) => {
    if (!n || n <= 0) return 0
    if (currentUnit === 'PIECE') return Math.trunc(n)
    return roundQty(n)
  }

  const handleQtyChange = (val: number) => {
    const safeQty = sanitizeQty(val || 0)
    setQty(safeQty)
    setAmount(
      effectivePrice > 0 && safeQty > 0
        ? Math.round(safeQty * effectivePrice)
        : 0
    )
  }

  const handleAmountChange = (val: number) => {
    const safeAmount = val || 0
    setAmount(safeAmount)
    const priceForCalc = effectivePrice > 0 ? effectivePrice : quotedPrice
    setQty(
      priceForCalc > 0 && safeAmount > 0
        ? sanitizeQty(safeAmount / priceForCalc)
        : 0
    )
  }

  const handleSubmitRequest = () => {
    if (!selectedProduct) return
    if (!effectivePrice || effectivePrice <= 0) {
      show({
        title: 'قیمت نامعتبر',
        description: 'قیمت خرید/فروش در دسترس نیست یا وارد نشده است',
        variant: 'error'
      })
      return
    }
    const minOrderQty =
      selectedProduct.minOrderQty === null || selectedProduct.minOrderQty === undefined
        ? 0
        : Number(selectedProduct.minOrderQty) || 0
    if (!qty || qty <= 0) {
      show({
        title: 'مقدار نامعتبر',
        description: 'لطفاً مقدار معامله را وارد کنید',
        variant: 'error'
      })
      return
    }
    if (minOrderQty > 0 && qty < minOrderQty) {
      show({
        title: 'حداقل مقدار سفارش',
        description: `حداقل مقدار سفارش برای این کالا ${minOrderQty.toLocaleString('fa-IR')} ${getUnitLabel(currentUnit)} است`,
        variant: 'error'
      })
      return
    }

    // ✅ MODIFIED: Validation only if cash mode is enabled
    if (side === 'BUY' && cashModeEnabled && settlementMode === 'CASH') {
      const total = effectivePrice * qty

      if (!cashSnapshot && !cashLoading) {
        show({
          title: 'خطا در بررسی موجودی نقدی',
          description:
            'در خواندن موجودی نقدی خطایی رخ داد. لطفاً صفحه را رفرش کرده و دوباره تلاش کنید، یا گزینه «خرید اعتباری» را انتخاب کنید.',
          variant: 'error'
        })
        return
      }

      const currentCash = cashSnapshot?.cash ?? 0

      if (currentCash <= 0) {
        if (showModal) {
          showModal({
            title: 'عدم موجودی نقدی',
            description:
              'شما در حال حاضر هیچ موجودی نقدی فعالی در حساب خود ندارید. برای استفاده از گزینه «پرداخت از موجودی نقدی»، ابتدا واریز انجام دهید یا گزینه «خرید اعتباری (بدون استفاده از موجودی نقدی)» را انتخاب کنید.',
            variant: 'error'
          })
        } else {
          show({
            title: 'عدم موجودی نقدی',
            description:
              'شما در حال حاضر هیچ موجودی نقدی فعالی در حساب خود ندارید. برای استفاده از گزینه «پرداخت از موجودی نقدی»، ابتدا واریز انجام دهید یا گزینه «خرید اعتباری (بدون استفاده از موجودی نقدی)» را انتخاب کنید.',
            variant: 'error'
          })
        }
        return
      }

      if (currentCash < total) {
        const payload = {
          title: 'موجودی نقدی کافی نیست',
          description: `مبلغ کل خرید حدود ${total.toLocaleString('fa-IR')} تومان است، اما موجودی نقدی شما فقط ${currentCash.toLocaleString('fa-IR')} تومان است.\n\nبرای این خرید، یا باید مبلغ/مقدار را کاهش دهید، یا گزینه «خرید اعتباری (بدون استفاده از موجودی نقدی)» را انتخاب کنید.`,
          variant: 'error' as const
        }

        if (showModal) {
          showModal(payload)
        } else {
          show(payload)
        }
        return
      }
    }

    setPendingSide(side)
    setConfirmDialogOpen(true)
  }

  const submitTrade = async (submitSide: 'BUY' | 'SELL') => {
    if (!selectedProduct) return

    try {
      setSubmitting(true)
      const payload: any = {
        side: submitSide,
        productId: selectedProduct.id,
        quantity: qty,
        note: note?.trim() || undefined
      }

      // ✅ MODIFIED: Only send settlementMode if cash mode is enabled
      if (submitSide === 'BUY' && cashModeEnabled) {
        payload.settlementMode = settlementMode
      }

      const res = await apiPostJson<any>('/api/trade', payload)

      if (!res || res.ok !== true) {
        throw new Error(res?.message || res?.error || 'خطا در ثبت سفارش')
      }

      if (res?.queued) {
        show({
          title: 'در انتظار اتصال',
          description:
            'سفارش شما در صف ارسال قرار گرفت و با وصل شدن اینترنت ارسال می‌شود.',
          variant: 'success'
        })
        closeDialog()
        return
      }

      const tradeId = res?.data?.id ?? res?.id

      show({
        title: 'درخواست ثبت شد',
        description: tradeId ? `شناسه سفارش: ${tradeId}` : 'در صف بررسی قرار گرفت',
        variant: 'success'
      })

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('trade-submitted', {
            detail: {
              tradeId,
              timestamp: Date.now(),
              forceRefresh: true
            }
          })
        )
      }

      closeDialog()
    } catch (err: any) {
      show({
        title: 'ثبت ناموفق',
        description: 'در ثبت درخواست مشکلی پیش آمد. لطفاً چند لحظه بعد دوباره تلاش کنید.',
        variant: 'error'
      })
    } finally {
      setSubmitting(false)
      setConfirmDialogOpen(false)
      setPendingSide(null)
    }
  }

  const getConfirmationMessage = () => {
    const productName = selectedProduct?.name || 'نامشخص'
    const quantity = qty
    const price = effectivePrice
    const total = price * quantity
    const sideText = pendingSide === 'BUY' ? 'خرید' : 'فروش'
    const unitLabel = getUnitLabel(currentUnit)
    const base = `آیا از ${sideText} ${quantity} ${unitLabel} ${productName} به مبلغ کل ${Number(total).toLocaleString('fa-IR')} تومان مطمئن هستید؟`

    // ✅ MODIFIED: Only show settlement details if cash mode is enabled
    if (pendingSide === 'BUY' && cashModeEnabled) {
      if (settlementMode === 'CASH' && cashSnapshot) {
        const currentCash = cashSnapshot.cash ?? 0
        const afterCash = currentCash - total
        return (
          base +
          `\n\nاین سفارش به‌صورت «خرید نقدی» از موجودی نقدی شما پرداخت می‌شود.\n` +
          `موجودی نقدی فعلی شما: ${currentCash.toLocaleString('fa-IR')} تومان\n` +
          `موجودی نقدی تقریبی بعد از تأیید این معامله: ${afterCash.toLocaleString('fa-IR')} تومان`
        )
      }

      if (settlementMode === 'CREDIT') {
        const storedDebt =
          typeof cashSnapshot?.debt === 'number' ? cashSnapshot.debt : 0
        const currentCash = cashSnapshot?.cash ?? 0
        const effectiveDebt =
          storedDebt > 0 ? storedDebt : currentCash < 0 ? Math.abs(currentCash) : 0
        const newDebt = effectiveDebt + total

        if (!cashSnapshot) {
          return (
            base +
            `\n\nاین سفارش به‌صورت «خرید اعتباری» ثبت می‌شود و مبلغ خرید به بدهی نقدی شما اضافه خواهد شد.\n` +
            `موجودی نقدی شما در این حالت تغییری نخواهد کرد.`
          )
        }

        return (
          base +
          `\n\nاین سفارش به‌صورت «خرید اعتباری» ثبت می‌شود و مبلغ خرید به بدهی نقدی شما اضافه خواهد شد.\n` +
          `بدهی نقدی فعلی (تقریبی): ${effectiveDebt.toLocaleString('fa-IR')} تومان\n` +
          `بدهی نقدی تقریبی بعد از تأیید این معامله: ${newDebt.toLocaleString('fa-IR')} تومان\n` +
          `موجودی نقدی شما در این حالت تغییری نخواهد کرد.`
        )
      }
    }

    return base
  }

  const renderRows = () => {
    if (loading) {
      return [1, 2, 3].map((i) => (
        <div
          key={`skeleton-${i}`}
          className="rounded-xl border border-dashed border-slate-200 px-3 py-3 dark:border-slate-700"
        >
          <div className="hidden grid-cols-[1.3fr,1fr,1fr,0.9fr] items-center gap-2 sm:grid">
            <div className="h-4 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <div className="h-10 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            <div className="h-10 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            <div className="h-4 w-20 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="grid gap-2 sm:hidden">
            <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-10 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
              <div className="h-10 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            </div>
            <div className="h-4 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          </div>
        </div>
      ))
    }

    if (!products || products.length === 0) {
      return (
        <div className="px-3 py-6 text-center text-sm text-muted-foreground">
          کالایی برای نمایش وجود ندارد
        </div>
      )
    }

    return products.map((product) => {
      const quote = quotes[product.id] || {}
      const buy = quote.BUY
      const sell = quote.SELL
      const buyAvailable = !!buy?.available && !!buy?.price
      const sellAvailable = !!sell?.available && !!sell?.price

      return (
        <div
          key={product.id}
          className="rounded-2xl border border-slate-200/80 bg-white px-3 py-3 shadow-xs transition hover:border-amber-300 hover:shadow-md dark:border-slate-700 dark:bg-[#0e203f]/60 dark:hover:border-amber-400/50"
        >
          {/* Desktop row layout */}
          <div className="hidden grid-cols-[1.3fr,1fr,1fr,0.9fr] items-center gap-2 sm:grid">
            <div className="flex flex-col gap-1 text-right">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {product.name}
              </span>
              <span className="text-[11px] text-muted-foreground">
                {product.symbol}
              </span>
            </div>

            <Button
              variant="outline"
              size="sm"
              className={cn(
                'w-full justify-between px-3 py-2 text-xs sm:text-sm rounded-xl',
                'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 hover:border-emerald-700',
                'dark:bg-emerald-600 dark:border-emerald-600 dark:text-white dark:hover:bg-emerald-700 dark:hover:border-emerald-700'
              )}
              disabled={!buyAvailable}
              onClick={() => openDialog(product, 'BUY')}
              aria-label={`خرید ${product.name}`}
            >
              <span>خرید</span>
              {buyAvailable ? (
                <span className="flex items-baseline gap-1 font-bold">
                  <span>{Number(buy?.price).toLocaleString('fa-IR')}</span>
                  <span className="text-[10px] font-semibold opacity-80">
                    تومان
                  </span>
                </span>
              ) : (
                <span className="font-semibold text-muted-foreground">
                  ناموجود
                </span>
              )}
            </Button>

            <Button
              variant="outline"
              size="sm"
              className={cn(
                'w-full justify-between px-3 py-2 text-xs sm:text-sm rounded-xl',
                'bg-rose-600 border-rose-600 text-white hover:bg-rose-700 hover:border-rose-700',
                'dark:bg-rose-600 dark:border-rose-600 dark:text-white dark:hover:bg-rose-700 dark:hover:border-rose-700'
              )}
              disabled={!sellAvailable}
              onClick={() => openDialog(product, 'SELL')}
              aria-label={`فروش ${product.name}`}
            >
              <span>فروش</span>
              {sellAvailable ? (
                <span className="flex items-baseline gap-1 font-bold">
                  <span>{Number(sell?.price).toLocaleString('fa-IR')}</span>
                  <span className="text-[10px] font-semibold opacity-80">
                    تومان
                  </span>
                </span>
              ) : (
                <span className="font-semibold text-muted-foreground">
                  ناموجود
                </span>
              )}
            </Button>

            <div className="text-left text-[11px] text-muted-foreground">
              {formatTimeAgo(getProductLastUpdate(quote))}
            </div>
          </div>

          {/* Mobile card layout */}
          <div className="grid gap-2 sm:hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 text-right">
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {product.name}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {product.symbol}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  'w-full justify-between px-3 py-2 text-xs rounded-xl',
                  'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 hover:border-emerald-700',
                  'dark:bg-emerald-600 dark:border-emerald-600 dark:text-white dark:hover:bg-emerald-700 dark:hover:border-emerald-700'
                )}
                disabled={!buyAvailable}
                onClick={() => openDialog(product, 'BUY')}
                aria-label={`خرید ${product.name}`}
              >
                <span>خرید</span>
                {buyAvailable ? (
                  <span className="flex items-baseline gap-1 font-bold">
                    <span className="truncate">
                      {Number(buy?.price).toLocaleString('fa-IR')}
                    </span>
                    <span className="text-[10px] font-semibold opacity-80">
                      تومان
                    </span>
                  </span>
                ) : (
                  <span className="font-semibold text-muted-foreground">
                    ناموجود
                  </span>
                )}
              </Button>

              <Button
                variant="outline"
                size="sm"
                className={cn(
                  'w-full justify-between px-3 py-2 text-xs rounded-xl',
                  'bg-rose-600 border-rose-600 text-white hover:bg-rose-700 hover:border-rose-700',
                  'dark:bg-rose-600 dark:border-rose-600 dark:text-white dark:hover:bg-rose-700 dark:hover:border-rose-700'
                )}
                disabled={!sellAvailable}
                onClick={() => openDialog(product, 'SELL')}
                aria-label={`فروش ${product.name}`}
              >
                <span>فروش</span>
                {sellAvailable ? (
                  <span className="flex items-baseline gap-1 font-bold">
                    <span className="truncate">
                      {Number(sell?.price).toLocaleString('fa-IR')}
                    </span>
                    <span className="text-[10px] font-semibold opacity-80">
                      تومان
                    </span>
                  </span>
                ) : (
                  <span className="font-semibold text-muted-foreground">
                    ناموجود
                  </span>
                )}
              </Button>
            </div>
            <div className="text-[11px] text-muted-foreground">
              {formatTimeAgo(getProductLastUpdate(quote))}
            </div>
          </div>
        </div>
      )
    })
  }

  return (
    <>
      <Card className="rounded-2xl border border-slate-200 bg-white px-3 py-3 shadow-sm dark:border-slate-700 dark:bg-[#0e203f]">
        <div className="mb-2 flex items-center justify-between px-1 text-sm font-semibold sm:mb-3 sm:text-base md:text-lg">
          <span>کالاها</span>
          <span className="text-xs font-normal text-muted-foreground">
            برای خرید یا فروش روی دکمه‌ها کلیک کنید
          </span>
        </div>

        <div className="space-y-2">
          {/* Desktop header */}
          <div className="hidden grid-cols-[1.3fr,1fr,1fr,0.9fr] items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600 dark:bg-[#0e203f]/35 dark:text-slate-200 sm:grid sm:text-xs">
            <span className="text-right">کالا</span>
            <span className="text-center text-emerald-600 dark:text-emerald-300">
              قیمت خرید
            </span>
            <span className="text-center text-rose-600 dark:text-rose-300">
              قیمت فروش
            </span>
            <span className="text-left sm:text-center">آخرین بروزرسانی</span>
          </div>

          {/* Mobile expandable (bottom-opening) list when products are many */}
          <div className="sm:hidden">
            <Collapsible
              open={productsExpanded}
              onOpenChange={setProductsExpanded}
            >
              <div className="relative">
                <CollapsibleContent
                  forceMount
                  className={cn(
                    'space-y-2',
                    products.length > 6 && !productsExpanded
                      ? 'max-h-[420px] overflow-hidden'
                      : productsExpanded
                        ? 'max-h-[70vh] overflow-auto pr-1'
                        : undefined
                  )}
                >
                  {renderRows()}
                </CollapsibleContent>

                {products.length > 6 && !productsExpanded && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 rounded-b-2xl bg-gradient-to-t from-white to-transparent dark:from-[#0e203f]" />
                )}
              </div>

              {products.length > 6 && (
                <CollapsibleTrigger asChild>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-2 w-full"
                  >
                    {productsExpanded ? 'نمایش کمتر' : 'نمایش همه کالاها'}
                  </Button>
                </CollapsibleTrigger>
              )}
            </Collapsible>
          </div>

          {/* Desktop list */}
          <div className="hidden space-y-2 sm:block">{renderRows()}</div>
        </div>
      </Card>

      <Dialog open={open} onOpenChange={(value) => (value ? setOpen(true) : closeDialog())}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center justify-between gap-3 text-right">
              <div>
                <div className="text-base font-bold text-slate-900 dark:text-slate-50">
                  {selectedProduct?.name || 'انتخاب کالا'}
                </div>
              </div>
              <div
                className={cn(
                  'px-3 py-1 text-xs font-semibold rounded-none',
                  side === 'BUY'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-rose-600 text-white'
                )}
              >
                {side === 'BUY' ? 'خرید' : 'فروش'}
              </div>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm dark:border-slate-700 dark:bg-[#0e203f]/55">
              <span className="text-muted-foreground">قیمت:</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatPrice(quotedPrice)}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 text-right">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  مقدار ({getUnitLabel(currentUnit)})
                </label>
                <PersianNumberInput
                  value={qty}
                  onValueChange={handleQtyChange}
                  allowDecimals={qtyAllowDecimals}
                  maxFractionDigits={qtyMaxFractionDigits}
                  className="h-11 rounded-xl border-2 border-slate-200 bg-white text-right text-sm dark:border-slate-700 dark:bg-[#0e203f] dark:text-white"
                  placeholder="مثلاً ۱.۵"
                />
              </div>

              <div className="space-y-1 text-right">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  مبلغ دلخواه (تومان)
                </label>
                <PersianNumberInput
                  value={amount}
                  onValueChange={handleAmountChange}
                  allowDecimals={false}
                  className="h-11 rounded-xl border-2 border-slate-200 bg-white text-right text-sm dark:border-slate-700 dark:bg-[#0e203f] dark:text-white"
                  placeholder="مثلاً ۳,۰۰۰,۰۰۰"
                />
              </div>
            </div>

            <div className="space-y-1 text-right">
              <label className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                توضیحات (اختیاری)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="min-h-[80px] w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-slate-700 dark:bg-[#0e203f] dark:text-white"
                placeholder="مثلاً تحویل فوری یا توضیح اضافی"
              />
            </div>

            {side === 'BUY' && cashModeEnabled && (
              <div className="space-y-2 text-right">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  نحوه تسویه
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant={settlementMode === 'CASH' ? 'default' : 'outline'}
                    className="w-full justify-center"
                    onClick={() => setSettlementMode('CASH')}
                    disabled={submitting}
                  >
                    خرید نقدی
                  </Button>
                  <Button
                    type="button"
                    variant={settlementMode === 'CREDIT' ? 'default' : 'outline'}
                    className="w-full justify-center"
                    onClick={() => setSettlementMode('CREDIT')}
                    disabled={submitting}
                  >
                    خرید اعتباری
                  </Button>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {settlementMode === 'CASH' ? 'پرداخت از موجودی نقدی' : 'ثبت بهصورت اعتباری'}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
              <span>ارزش کل با قیمت فعلی</span>
              <span className="font-bold">
                {totalAmount > 0
                  ? `${Math.round(totalAmount).toLocaleString('fa-IR')} تومان`
                  : '—'}
              </span>
            </div>
          </div>

          <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="secondary"
              size="sm"
              className="w-full sm:w-auto"
              onClick={closeDialog}
              disabled={submitting}
            >
              انصراف
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                'w-full px-4 sm:w-auto rounded-none',
                side === 'BUY'
                  ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 hover:border-emerald-700'
                  : 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700 hover:border-rose-700'
              )}
              onClick={handleSubmitRequest}
              disabled={submitting || !effectivePrice || qty <= 0}
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Spinner className="h-4 w-4" />
                  در حال ثبت...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  {side === 'BUY' ? 'ثبت سفارش خرید' : 'ثبت سفارش فروش'}
                </span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={confirmDialogOpen}
        onOpenChange={setConfirmDialogOpen}
        title="تأیید ثبت سفارش"
        description={getConfirmationMessage()}
        confirmText="تأیید و ثبت"
        cancelText="انصراف"
        onConfirm={() => {
          if (pendingSide) {
            return submitTrade(pendingSide)
          }
        }}
        loading={submitting}
      />
    </>
  )
}
