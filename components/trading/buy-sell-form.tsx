'use client'
import * as React from 'react'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import { Button } from '@/components/ui/button'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { usePriceFeed } from '@/hooks/usePriceFeed'
import { useNotify } from '@/hooks/useNotify'
import { apiFetch, apiPostJson } from '@/lib/api'
import type { ProductQuotes, TradingProductSummary } from '@/lib/trading-data'
import type { PlatformSettings } from '@/lib/settings'

type QuotesMap = Record<string, ProductQuotes>

interface BuySellFormProps {
  initialProducts?: TradingProductSummary[]
  initialQuotes?: QuotesMap
  settings?: PlatformSettings
  isAuthenticated?: boolean
}

// ✅ P0 FIX: Removed duplicate API call - use initialProducts prop directly
function useProducts(initial?: TradingProductSummary[]) {
  // Simply return initial data, no API fetch needed (server already provides it)
  return React.useMemo(() => initial || [], [initial])
}

// ✅ P0 FIX: Removed duplicate API call - use quotesSource prop directly
function useProductQuotes(
  productId: string | undefined,
  quotesSource: QuotesMap
) {
  // Use quotesSource directly, no API fetch needed (server already provides it)
  return React.useMemo(() => {
    if (!productId) return { buy: null, sell: null }
    const q = quotesSource[productId]
    return {
      buy: q?.BUY?.available ? Number(q.BUY.price) : null,
      sell: q?.SELL?.available ? Number(q.SELL.price) : null
    }
  }, [productId, quotesSource])
}

// Helper function to convert unit to Persian text
function getUnitLabel(unit: string): string {
  switch (unit) {
    case 'GRAM':
      return 'گرم'
    case 'PIECE':
      return 'عدد'
    case 'UNIT':
      return 'واحد'
    case 'MESGHAL':
      return 'مثقال'
    default:
      return 'گرم'
  }
}

export function BuySellForm({
  initialProducts,
  initialQuotes,
  settings,
  isAuthenticated = true
}: BuySellFormProps) {
  // ✅ FIXED: Simple hydration flag to prevent very early clicks
  const [isHydrated, setIsHydrated] = React.useState(false)
  React.useEffect(() => {
    setIsHydrated(true)
  }, [])

  // ✅ FIXED: Price feed - fetch once on mount (no polling needed)
  usePriceFeed() // Default: fetch once, no polling
  const { show, showModal } = useNotify()
  const products = useProducts(initialProducts)

  // Single design (design1) only

  // All hooks must be called before any conditional returns
  const [productId, setProductId] = React.useState<string>('')
  const [quotesByProduct, setQuotesByProduct] = React.useState<QuotesMap>(
    () => initialQuotes ?? {}
  )
  const { buy, sell } = useProductQuotes(productId, quotesByProduct)
  const [side, setSide] = React.useState<'BUY' | 'SELL'>('BUY')
  const [buyQty, setBuyQty] = React.useState<number>(0)
  const [buyAmount, setBuyAmount] = React.useState<number>(0)
  const [buyNote, setBuyNote] = React.useState('')
  const [sellQty, setSellQty] = React.useState<number>(0)
  const [sellAmount, setSellAmount] = React.useState<number>(0)
  const [sellNote, setSellNote] = React.useState('')
  
  // ✅ NEW: Check if cash purchase mode is enabled in settings
  const cashModeEnabled = settings?.enableCashPurchaseMode ?? false
  
  // ✅ MODIFIED: Default to CREDIT (always credit unless cash mode is enabled and user chooses)
  const [settlementMode, setSettlementMode] = React.useState<'CASH' | 'CREDIT'>(
    'CREDIT'
  )
  const [cashSnapshot, setCashSnapshot] = React.useState<{
    cash: number
    debt: number
    } | null>(null)
  const [cashLoading, setCashLoading] = React.useState(false)

  // State for confirmation dialog
  const [confirmDialogOpen, setConfirmDialogOpen] = React.useState(false)
  const [pendingSide, setPendingSide] = React.useState<'BUY' | 'SELL' | null>(
    null
  )
  const [submitting, setSubmitting] = React.useState(false)

  // No settings-based design selection; design1 is the only layout

  // Auto-select first available product
  React.useEffect(() => {
    if (products.length > 0 && !productId) {
      // Find first product that has quotes available for the current side
      const firstAvailable = products.find((p) => {
        const q = quotesByProduct[p.id] || {}
        return side === 'BUY' ? q.BUY?.available : q.SELL?.available
      })
      if (firstAvailable) {
        setProductId(firstAvailable.id)
      } else if (products[0]) {
        // Fallback to first product if none have quotes yet
        setProductId(products[0].id)
      }
    }
  }, [products, quotesByProduct, side, productId])

  // ✅ P0 FIX: Skip bulk quotes fetch if initialQuotes provided (server already fetched)
  React.useEffect(() => {
    // If we have initial quotes, use them and skip API call
    if (initialQuotes && Object.keys(initialQuotes).length > 0) {
      setQuotesByProduct((prev) => ({ ...prev, ...initialQuotes }))
      return // Don't fetch, we already have quotes from server
    }

    // Only fetch if quotes are missing (fallback for edge cases)
    if (!products.length) return

    let alive = true
    const loadQuotes = async () => {
      if (!products.length || !alive) return
      try {
        const j = await apiPostJson<any>('/api/pricing/bulk', {
          ids: products.map((p) => p.id)
        })
        if (alive && j.ok) {
          setQuotesByProduct((prev) => ({ ...prev, ...(j.quotes || {}) }))
        }
      } catch (error) {
      }
    }

    // Defer fetch slightly to avoid blocking initial render
    const timeoutId = setTimeout(loadQuotes, 100)

    return () => {
      alive = false
      clearTimeout(timeoutId)
    }
  }, [products, initialQuotes])

  // Load current cash/debt snapshot for validation and better UX on settlement mode
  React.useEffect(() => {
    if (!isAuthenticated) return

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
      } catch (error) {
        console.error(
          '[BuySellForm] Failed to load dashboard balance snapshot:',
          error
        )
      } finally {
        if (alive) {
          setCashLoading(false)
        }
      }
    }

    loadBalance()

    return () => {
      alive = false
    }
  }, [isAuthenticated])

  // Only design1 is rendered

  // Get current product unit
  const currentProduct = products.find((p) => p.id === productId)
  const currentUnit = currentProduct?.unit || 'GRAM'
  const isMesghalProduct = currentUnit === 'MESGHAL'
  const misqalFactor = Number(settings?.misqalToGramFactor) || 4.608
  const convertMesghalToGram =
    (settings?.misqalConversionEnabled ?? false) && isMesghalProduct
  const unitFactor = convertMesghalToGram ? misqalFactor : 1
  const unitLabel = convertMesghalToGram ? 'گرم' : getUnitLabel(currentUnit)

  // Prices per displayed unit (gram when conversion is on, otherwise product unit)
  const sysBuyPerDisplayUnit = buy != null ? Number(buy) / unitFactor : null
  const sysSellPerDisplayUnit = sell != null ? Number(sell) / unitFactor : null
  const buyAvailable = sysBuyPerDisplayUnit !== null
  const sellAvailable = sysSellPerDisplayUnit !== null

  const buyDisplayPrice = sysBuyPerDisplayUnit ?? 0
  const sellDisplayPrice = sysSellPerDisplayUnit ?? 0
  const buyPriceStr = buyAvailable
    ? Number(buyDisplayPrice).toLocaleString('fa-IR') + ' تومان'
    : 'ناموجود'
  const sellPriceStr = sellAvailable
    ? Number(sellDisplayPrice).toLocaleString('fa-IR') + ' تومان'
    : 'ناموجود'

  const activeQty = side === 'BUY' ? buyQty : sellQty
  const hasActiveAmount = !!productId && !!activeQty && activeQty > 0

  const qtyAllowDecimals = currentUnit !== 'PIECE'
  const qtyMaxFractionDigits = currentUnit === 'PIECE' ? 0 : 3

  const sanitizeQty = React.useCallback(
    (n: number) => {
      if (!n || n <= 0) return 0
      if (currentUnit === 'PIECE') return Math.trunc(n)
      return Math.floor((n + Number.EPSILON) * 1000) / 1000
    },
    [currentUnit]
  )

  const toProductUnitQty = React.useCallback(
    (displayQty: number) =>
      convertMesghalToGram && unitFactor > 0
        ? displayQty / unitFactor
        : displayQty,
    [convertMesghalToGram, unitFactor]
  )

  // Keep amount in sync when price changes
  React.useEffect(() => {
    if (buyQty > 0 && buyDisplayPrice > 0) {
      setBuyAmount(Math.round(buyQty * buyDisplayPrice))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buyDisplayPrice])

  React.useEffect(() => {
    if (sellQty > 0 && sellDisplayPrice > 0) {
      setSellAmount(Math.round(sellQty * sellDisplayPrice))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellDisplayPrice])

  // Open confirmation dialog before submitting
  const handleSubmitRequest = (side: 'BUY' | 'SELL') => {
    // ✅ UX FIX: Check authentication before showing confirmation
    if (!isAuthenticated) {
      show({
        title: 'نیاز به ورود',
        description: 'برای ثبت سفارش ابتدا وارد حساب کاربری خود شوید',
        variant: 'error'
      })
      setTimeout(() => {
        window.location.href = '/auth/signin?callbackUrl=/trade'
      }, 1500)
      return
    }

    // Validate before showing confirmation
    if (!productId) {
      show({
        title: 'کالا انتخاب نشده',
        description: 'انتخاب کالا الزامی است',
        variant: 'error'
      })
      return
    }

    const minOrderQty =
      currentProduct?.minOrderQty === null || currentProduct?.minOrderQty === undefined
        ? 0
        : Number(currentProduct.minOrderQty) || 0

    const displayQuantity = side === 'BUY' ? buyQty : sellQty
    const quantity = toProductUnitQty(displayQuantity)
    if (!quantity || quantity <= 0) {
      show({ title: 'خطا', description: 'مقدار نامعتبر است', variant: 'error' })
      return
    }

    if (minOrderQty > 0 && quantity < minOrderQty) {
      show({
        title: 'حداقل مقدار سفارش',
        description: `حداقل مقدار سفارش برای این کالا ${minOrderQty.toLocaleString('fa-IR')} ${unitLabel} است`,
        variant: 'error'
      })
      return
    }

    // ✅ MODIFIED: Validation for BUY with settlementMode = CASH (only if cash mode is enabled)
    if (side === 'BUY' && cashModeEnabled && settlementMode === 'CASH') {
      const price = buyDisplayPrice
      const totalAmount = price * displayQuantity // تومان (بر اساس واحد نمایش)

      // اگر هنوز نتوانستیم موجودی نقدی را بخوانیم، ریسک نمی‌کنیم
      if (!cashSnapshot && !cashLoading) {
        show({
          title: 'خطا در بررسی موجودی نقدی',
          description:
            'در خواندن موجودی نقدی خطایی رخ داد. لطفاً صفحه را رفرش کرده و دوباره تلاش کنید، یا موقتاً گزینه «خرید اعتباری» را انتخاب کنید.',
          variant: 'error'
        })
        return
      }

      const currentCash = cashSnapshot?.cash ?? 0

      // اگر هیچ موجودی نقدی ندارد، اصلاً اجازه ثبت درخواست نقدی نده
      if (currentCash <= 0) {
        showModal?.({
          title: 'عدم موجودی نقدی',
          description:
            'شما در حال حاضر هیچ موجودی نقدی فعالی در حساب خود ندارید. برای استفاده از گزینه «پرداخت از موجودی نقدی»، ابتدا واریز انجام دهید یا گزینه «خرید اعتباری (بدون استفاده از موجودی نقدی)» را انتخاب کنید.',
          variant: 'error'
        })
        return
      }

      // اگر موجودی نقدی کمتر از مبلغ کل خرید است، فعلاً اجازه ثبت نقدی نده
      if (currentCash < totalAmount) {
        showModal?.({
          title: 'موجودی نقدی کافی نیست',
          description: `مبلغ کل خرید حدود ${totalAmount.toLocaleString('fa-IR')} تومان است، اما موجودی نقدی شما فقط ${currentCash.toLocaleString('fa-IR')} تومان است.\n\nبرای این خرید، یا باید مبلغ/مقدار را کاهش دهید، یا گزینه «خرید اعتباری (بدون استفاده از موجودی نقدی)» را انتخاب کنید.`,
          variant: 'error'
        })
        return
      }
    }

    // Show confirmation dialog
    setPendingSide(side)
    setConfirmDialogOpen(true)
  }

  const submit = async (side: 'BUY' | 'SELL') => {
    setSubmitting(true)
    try {
      if (!productId) throw new Error('انتخاب کالا الزامی است')
      const displayQuantity = side === 'BUY' ? buyQty : sellQty
      const quantity = toProductUnitQty(displayQuantity)
      if (!quantity || quantity <= 0) throw new Error('مقدار نامعتبر')
      const note = side === 'BUY' ? buyNote : sellNote
      const payload: any = { side, productId, quantity, note }
      
      // ✅ MODIFIED: Only send settlementMode if cash mode is enabled
      if (side === 'BUY' && cashModeEnabled) {
        payload.settlementMode = settlementMode
      }
      
      const j = await apiPostJson<any>('/api/trade', payload)

      if (!j || !j.ok) {
        throw new Error(j?.error || 'خطا در ثبت سفارش')
      }

      const tradeId = j?.data?.id ?? j?.id

      // If SW queued it, status 202 returns { ok: true, queued: true }
      if (j?.queued) {
        show({
          title: 'در انتظار اتصال',
          description:
            'سفارش شما در صف ارسال قرار گرفت و با وصل شدن اینترنت ارسال می‌شود.',
          variant: 'success'
        })
        showModal?.({
          title: 'سفارش در صف ارسال شد',
          description: 'به محض اتصال اینترنت، سفارش ثبت و پردازش خواهد شد.',
          variant: 'success'
        })
      } else {
        show({
          title: 'سفارش ثبت شد',
          description: tradeId ? `شناسه: ${tradeId}` : 'سفارش ثبت شد',
          variant: 'success'
        })
        showModal?.({
          title: 'سفارش با موفقیت ثبت شد',
          description: 'سفارش شما در انتظار تایید قرار گرفت.',
          variant: 'success'
        })

        // Trigger dashboard refresh to show new trade immediately
        // Use a small delay to ensure database commit and cache invalidation
        setTimeout(() => {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('trade-submitted', {
                detail: {
                  tradeId: tradeId,
                  timestamp: Date.now(),
                  // Force refresh by adding timestamp to bypass cache
                  forceRefresh: true
                }
              })
            )
          }
        }, 500) // Increased delay to 500ms to ensure DB commit
      }
      if (side === 'BUY') {
        setBuyQty(0)
        setBuyAmount(0)
        setBuyNote('')
      } else {
        setSellQty(0)
        setSellAmount(0)
        setSellNote('')
      }
    } catch (e: any) {
      show({ title: 'ثبت ناموفق', description: 'در ثبت درخواست مشکلی پیش آمد. لطفاً چند لحظه بعد دوباره تلاش کنید.', variant: 'error' })
    } finally {
      setSubmitting(false)
      setConfirmDialogOpen(false)
      setPendingSide(null)
    }
  }

  // Generate confirmation message
  const getConfirmationMessage = () => {
    const selectedProduct = products.find((p) => p.id === productId)
    const productName = selectedProduct?.name || 'نامشخص'
    const displayQuantity = pendingSide === 'BUY' ? buyQty : sellQty
    const price = pendingSide === 'BUY' ? buyDisplayPrice : sellDisplayPrice
    const totalAmount = price * displayQuantity
    const sideText = pendingSide === 'BUY' ? 'خرید' : 'فروش'
    const base = `آیا از ${sideText} ${displayQuantity} ${unitLabel} ${productName} به مبلغ کل ${Number(totalAmount).toLocaleString('fa-IR')} تومان مطمئن هستید؟`

    // توضیحات تکمیلی مخصوص خرید (اثر روی موجودی نقدی / بدهی) - فقط اگه cash mode فعال باشه
    if (pendingSide === 'BUY' && cashModeEnabled) {
      if (settlementMode === 'CASH' && cashSnapshot) {
        const currentCash = cashSnapshot.cash ?? 0
        const afterCash = currentCash - totalAmount
        return (
          base +
          `\n\nاین سفارش به‌صورت «خرید نقدی» از موجودی نقدی شما پرداخت می‌شود.\n` +
          `موجودی نقدی فعلی شما: ${currentCash.toLocaleString('fa-IR')} تومان\n` +
          `موجودی نقدی تقریبی بعد از تأیید این معامله: ${afterCash.toLocaleString('fa-IR')} تومان`
        )
      }

      if (settlementMode === 'CREDIT') {
        // محاسبه بدهی فعلی برای نمایش
        const storedDebt =
          typeof cashSnapshot?.debt === 'number' ? cashSnapshot.debt : 0
        const currentCash = cashSnapshot?.cash ?? 0
        const effectiveDebt =
          storedDebt > 0
            ? storedDebt
            : currentCash < 0
              ? Math.abs(currentCash)
              : 0
        const newDebt = effectiveDebt + totalAmount

        // اگر اصلاً نتوانستیم وضعیت فعلی را بخوانیم، فقط توضیح کلی بدهیم بدون عدد
        if (!cashSnapshot) {
          return (
            base +
            `\n\nاین سفارش به‌صورت «خرید اعتباری» ثبت می‌شود و مبلغ خرید به بدهی نقدی شما اضافه خواهد شد.\n` +
            `پس از تأیید و ثبت نهایی، می‌توانید مبلغ بدهی به‌روزرسانی‌شده را در بخش «صورتحساب» و «موجودی و گزارش حساب» مشاهده کنید.\n` +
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

  return (
    <div className="space-y-4 rounded-lg border border-gray-200 bg-gradient-to-br from-white to-gray-50 p-4 shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:from-[#0e203f] dark:to-[#1a2e5a]">
      {/* ✅ UX: Authentication Warning Banner */}
      {!isAuthenticated && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-700/50 dark:bg-amber-900/20">
          <svg
            className="h-5 w-5 flex-shrink-0 text-amber-600 dark:text-amber-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
              برای ثبت سفارش باید وارد شوید
            </p>
            <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-400">
              قیمت‌ها را مشاهده کنید و سپس وارد حساب کاربری شوید
            </p>
          </div>
          <a
            href="/auth/signin?callbackUrl=/trade"
            className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-amber-700 hover:underline dark:text-amber-300"
          >
            ورود
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </a>
        </div>
      )}

      <div className="space-y-2">
        <div className="text-sm font-medium text-gray-600 dark:text-gray-400">
          انتخاب کالا
        </div>
        <div className="relative">
          <div className="scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 dark:scrollbar-thumb-slate-600 dark:scrollbar-track-slate-800 flex gap-2 overflow-x-auto pb-1">
            {products.map((p) => {
              const q = quotesByProduct[p.id] || {}
              const b = q.BUY?.available ? Number(q.BUY!.price) : null
              const s = q.SELL?.available ? Number(q.SELL!.price) : null
              const clickable = side === 'BUY' ? b != null : s != null
              const selected = productId === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!clickable}
                  className={`relative min-h-[90px] min-w-[140px] max-w-[160px] flex-shrink-0 rounded-xl border p-3 transition-all duration-300 ${clickable ? 'cursor-pointer bg-white hover:-translate-y-1 hover:border-amber-400 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-amber-500/50 dark:hover:bg-slate-800 dark:hover:text-slate-100' : 'cursor-not-allowed bg-gray-50 opacity-50 dark:border-slate-700/50 dark:bg-slate-900/30'} ${selected ? 'border-amber-400 border-amber-500 bg-amber-50 shadow-xl ring-2 ring-amber-500 dark:border-amber-400 dark:bg-blue-900/20 dark:ring-amber-400' : 'border-gray-200 dark:border-slate-700'}`}
                  onClick={() => {
                    if (clickable) setProductId(p.id)
                  }}
                  aria-label={`انتخاب ${p.name} برای ${side === 'BUY' ? 'خرید' : 'فروش'}`}
                  aria-pressed={selected}
                  aria-disabled={!clickable}
                >
                  {/* چراغ نئونی */}
                  <div
                    className={`absolute right-2 top-2 h-3 w-3 rounded-full transition-all duration-300 ${selected ? 'bg-amber-400 shadow-lg shadow-amber-400/60 ring-2 ring-amber-400/30 dark:bg-amber-300 dark:shadow-amber-300/60 dark:ring-amber-300/30' : 'bg-gray-400 dark:bg-slate-500'}`}
                  ></div>

                  <div className="flex flex-col items-center justify-center gap-2 text-center">
                    <div className="break-words text-sm font-medium leading-tight text-gray-900 dark:text-slate-100">
                      {p.name}
                    </div>
                    <div className="text-[11px] font-medium text-muted-foreground dark:text-slate-400">
                      {selected
                        ? side === 'BUY'
                          ? 'گزینه فعال (خرید)'
                          : 'گزینه فعال (فروش)'
                        : clickable
                          ? 'قابل معامله'
                          : 'در دسترس نیست'}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Modern Buy/Sell Switcher */}
      <div className="w-full">
        <div
          className="relative flex w-full rounded-xl border-2 border-gray-200 bg-white p-1 shadow-sm transition-all dark:border-slate-700 dark:bg-slate-800/50"
          role="tablist"
          aria-label="انتخاب نوع معامله"
        >
          {/* Active background indicator */}
          <div
            className="hidden"
            aria-hidden="true"
          />

          {/* Buy Button */}
          <button
            onClick={() => {
              if (buyAvailable) setSide('BUY')
            }}
            type="button"
            disabled={!buyAvailable}
            className={`relative z-10 flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-all duration-200 ${
              side === 'BUY'
                ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-md shadow-emerald-600/25 dark:from-emerald-500 dark:to-emerald-600'
                : buyAvailable
                  ? 'bg-transparent text-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-slate-700/40 dark:hover:text-white'
                  : 'cursor-not-allowed bg-transparent text-gray-400 opacity-50 dark:text-gray-600'
            }`}
            aria-label={`انتخاب حالت خرید${buyAvailable ? ` - قیمت: ${buyPriceStr}` : ' - ناموجود'}`}
            aria-pressed={side === 'BUY'}
            aria-selected={side === 'BUY'}
            role="tab"
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' && buyAvailable && sellAvailable) {
                e.preventDefault()
                setSide('SELL')
              }
            }}
          >
            {side === 'BUY' && (
              <svg
                className="h-4 w-4 shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-8.707l-3-3a1 1 0 00-1.414 0l-3 3a1 1 0 001.414 1.414L9 9.414V13a1 1 0 102 0V9.414l1.293 1.293a1 1 0 001.414-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            )}
            <span>خرید</span>
            {buyAvailable && (
              <span
                className={`text-xs font-medium ${side === 'BUY' ? 'text-white/90' : 'text-gray-500 dark:text-gray-400'}`}
              >
                {buyPriceStr}
              </span>
            )}
            {!buyAvailable && (
              <span className="text-xs font-medium text-gray-400 dark:text-gray-600">
                (ناموجود)
              </span>
            )}
          </button>

          {/* Sell Button */}
          <button
            onClick={() => {
              if (sellAvailable) setSide('SELL')
            }}
            type="button"
            disabled={!sellAvailable}
            className={`relative z-10 flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold transition-all duration-200 ${
              side === 'SELL'
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-md shadow-rose-600/25 dark:from-rose-500 dark:to-rose-600'
                : sellAvailable
                  ? 'bg-transparent text-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-slate-700/40 dark:hover:text-white'
                  : 'cursor-not-allowed bg-transparent text-gray-400 opacity-50 dark:text-gray-600'
            }`}
            aria-label={`انتخاب حالت فروش${sellAvailable ? ` - قیمت: ${sellPriceStr}` : ' - ناموجود'}`}
            aria-pressed={side === 'SELL'}
            aria-selected={side === 'SELL'}
            role="tab"
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' && buyAvailable && sellAvailable) {
                e.preventDefault()
                setSide('BUY')
              }
            }}
          >
            {side === 'SELL' && (
              <svg
                className="h-4 w-4 shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2.586L7.707 9.293a1 1 0 00-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 9.586V7z"
                  clipRule="evenodd"
                />
              </svg>
            )}
            <span>فروش</span>
            {sellAvailable && (
              <span
                className={`text-xs font-medium ${side === 'SELL' ? 'text-white/90' : 'text-gray-500 dark:text-gray-400'}`}
              >
                {sellPriceStr}
              </span>
            )}
            {!sellAvailable && (
              <span className="text-xs font-medium text-gray-400 dark:text-gray-600">
                (ناموجود)
              </span>
            )}
          </button>
        </div>
      </div>

      {/* انتخاب کالا فقط از کارت‌های بالا انجام می‌شود */}

      <div
        id="trade-form"
        className="space-y-4"
        role="region"
        aria-label="فرم معامله"
      >
        {side === 'BUY' && (
          <div
            className="space-y-3 rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-600/30 dark:bg-green-900/10"
            role="group"
            aria-labelledby="buy-form-title"
          >
            <div
              id="buy-form-title"
              className="text-sm font-semibold dark:text-green-400"
            >
              سفارش خرید
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="buy-amount"
                  className="text-sm font-medium dark:text-slate-300"
                >
                  مبلغ دلخواه (تومان)
                </label>
                <PersianNumberInput
                  id="buy-amount"
                  allowDecimals={false}
                  value={buyAmount}
                  onValueChange={(n) => {
                    const nextAmount = n || 0
                    setBuyAmount(nextAmount)
                    const nextQty =
                      buyDisplayPrice > 0 && nextAmount > 0
                        ? sanitizeQty(nextAmount / buyDisplayPrice)
                        : 0
                    setBuyQty(nextQty)
                  }}
                  disabled={!buyAvailable || !productId}
                  placeholder="مبلغ را وارد کنید"
                  aria-label="مبلغ دلخواه خرید"
                />
                <div className="text-xs text-muted-foreground" role="note">
                  قیمت سیستم:{' '}
                  {buyAvailable
                    ? Number(buyDisplayPrice).toLocaleString('fa-IR') +
                      ' تومان'
                    : 'نداریم'}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="buy-qty"
                  className="text-sm font-medium dark:text-slate-300"
                >
                  مقدار ({unitLabel})
                  <span className="mr-1 text-red-500" aria-label="الزامی">
                    *
                  </span>
                </label>
                <PersianNumberInput
                  id="buy-qty"
                  allowDecimals={qtyAllowDecimals}
                  maxFractionDigits={qtyMaxFractionDigits}
                  value={buyQty}
                  onValueChange={(n) => {
                    const nextQty = sanitizeQty(n)
                    setBuyQty(nextQty)
                    setBuyAmount(
                      buyDisplayPrice > 0 && nextQty > 0
                        ? Math.round(nextQty * buyDisplayPrice)
                        : 0
                    )
                  }}
                  disabled={!buyAvailable || !productId}
                  aria-required="true"
                  aria-label={`مقدار خرید به ${unitLabel}`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="buy-note"
                className="text-sm font-medium dark:text-slate-300"
              >
                توضیحات
              </label>
              <textarea
                id="buy-note"
                className="w-full rounded-md border p-2 text-sm focus-visible:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                rows={2}
                value={buyNote}
                onChange={(e) => setBuyNote(e.target.value)}
                disabled={!buyAvailable || !productId}
                aria-label="توضیحات سفارش خرید"
                placeholder="توضیحات اختیاری..."
              />
            </div>
            
            {/* ✅ MODIFIED: انتخاب نحوه تسویه برای خرید - فقط اگر cash mode فعال باشه */}
            {cashModeEnabled && (
              <div className="space-y-1">
                <label className="text-sm font-medium dark:text-slate-300">
                  نحوه تسویه
                </label>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSettlementMode('CASH')}
                    className={`rounded-full border px-3 py-1.5 transition ${
                      settlementMode === 'CASH'
                        ? 'border-green-600 bg-green-50 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                        : 'border-gray-300 bg-white text-gray-700 dark:bg-slate-900 dark:text-gray-300'
                    }`}
                  >
                    پرداخت از موجودی نقدی
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettlementMode('CREDIT')}
                    className={`rounded-full border px-3 py-1.5 transition ${
                      settlementMode === 'CREDIT'
                        ? 'border-amber-600 bg-amber-50 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                        : 'border-gray-300 bg-white text-gray-700 dark:bg-slate-900 dark:text-gray-300'
                    }`}
                  >
                    خرید اعتباری (بدون استفاده از موجودی نقدی)
                  </button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  در حالت خرید اعتباری، مبلغ خرید به‌عنوان بدهی در حساب شما ثبت
                  می‌شود و موجودی نقدی تغییری نمی‌کند.
                </p>
              </div>
            )}
            
            <div className="flex items-center justify-between text-sm">
              <div className="text-muted-foreground">مبلغ کل (تومان)</div>
              <div className="font-semibold dark:text-green-300">
                {buyAvailable
                  ? Number(buyDisplayPrice * (buyQty || 0)).toLocaleString(
                      'fa-IR'
                    )
                  : '—'}
              </div>
            </div>
          </div>
        )}

        {side === 'SELL' && (
          <div
            className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-600/30 dark:bg-red-900/10"
            role="group"
            aria-labelledby="sell-form-title"
          >
            <div
              id="sell-form-title"
              className="text-sm font-semibold dark:text-red-400"
            >
              سفارش فروش
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="sell-amount"
                  className="text-sm font-medium dark:text-slate-300"
                >
                  مبلغ دلخواه (تومان)
                </label>
                <PersianNumberInput
                  id="sell-amount"
                  allowDecimals={false}
                  value={sellAmount}
                  onValueChange={(n) => {
                    const nextAmount = n || 0
                    setSellAmount(nextAmount)
                    const nextQty =
                      sellDisplayPrice > 0 && nextAmount > 0
                        ? sanitizeQty(nextAmount / sellDisplayPrice)
                        : 0
                    setSellQty(nextQty)
                  }}
                  disabled={!sellAvailable || !productId}
                  placeholder="مبلغ را وارد کنید"
                  aria-label="مبلغ دلخواه فروش"
                />
                <div className="text-xs text-muted-foreground" role="note">
                  قیمت سیستم:{' '}
                  {sellAvailable
                    ? Number(sellDisplayPrice).toLocaleString('fa-IR') +
                      ' تومان'
                    : 'نداریم'}
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="sell-qty"
                  className="text-sm font-medium dark:text-slate-300"
                >
                  مقدار ({unitLabel})
                  <span className="mr-1 text-red-500" aria-label="الزامی">
                    *
                  </span>
                </label>
                <PersianNumberInput
                  id="sell-qty"
                  allowDecimals={qtyAllowDecimals}
                  maxFractionDigits={qtyMaxFractionDigits}
                  value={sellQty}
                  onValueChange={(n) => {
                    const nextQty = sanitizeQty(n)
                    setSellQty(nextQty)
                    setSellAmount(
                      sellDisplayPrice > 0 && nextQty > 0
                        ? Math.round(nextQty * sellDisplayPrice)
                        : 0
                    )
                  }}
                  disabled={!sellAvailable || !productId}
                  aria-required="true"
                  aria-label={`مقدار فروش به ${unitLabel}`}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label
                htmlFor="sell-note"
                className="text-sm font-medium dark:text-slate-300"
              >
                توضیحات
              </label>
              <textarea
                id="sell-note"
                className="w-full rounded-md border p-2 text-sm focus-visible:border-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                rows={2}
                value={sellNote}
                onChange={(e) => setSellNote(e.target.value)}
                disabled={!sellAvailable || !productId}
                aria-label="توضیحات سفارش فروش"
                placeholder="توضیحات اختیاری..."
              />
            </div>
            <div className="flex items-center justify-between text-sm">
              <div className="text-muted-foreground">مبلغ کل (تومان)</div>
              <div className="font-semibold dark:text-red-300">
                {sellAvailable
                  ? Number(sellDisplayPrice * (sellQty || 0)).toLocaleString(
                      'fa-IR'
                    )
                  : '—'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* نوار خلاصه چسبنده در پایین فرم (هم‌رفتار با نسخه قدیمی) */}
      <div className="sticky bottom-0 -mx-4 border-t bg-white/95 px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+4rem)] backdrop-blur supports-[backdrop-filter]:bg-white/80 dark:border-slate-700 dark:bg-slate-900/95 dark:supports-[backdrop-filter]:bg-slate-900/80 md:pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${side === 'BUY' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'}`}
            >
              {side === 'BUY' ? 'خرید' : 'فروش'}
            </div>
            <div>
              کالا:{' '}
              {productId
                ? (products.find((p) => p.id === productId)?.name ?? '—')
                : '—'}
            </div>
            <div>مقدار: {side === 'BUY' ? buyQty : sellQty}</div>
            <div>
              قیمت (تومان):{' '}
              {(side === 'BUY'
                ? buyAvailable
                  ? buyDisplayPrice
                  : 0
                : sellAvailable
                  ? sellDisplayPrice
                  : 0
              ).toLocaleString('fa-IR')}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`font-semibold ${side === 'BUY' ? 'dark:text-green-300' : 'dark:text-red-300'}`}
            >
              مبلغ کل (تومان):{' '}
              {Number(
                (side === 'BUY'
                  ? buyDisplayPrice * buyQty
                  : sellDisplayPrice * sellQty) || 0
              ).toLocaleString('fa-IR')}
            </div>
            <Button
              disabled={
                !isHydrated ||
                !productId ||
                (side === 'BUY' ? !buyAvailable : !sellAvailable)
              }
              onClick={() => handleSubmitRequest(side)}
              aria-label={`ثبت سفارش ${side === 'BUY' ? 'خرید' : 'فروش'}`}
              className="min-h-[44px] min-w-[100px]"
              title={
                !isHydrated
                  ? 'در حال بارگذاری...'
                  : !isAuthenticated
                    ? 'برای ثبت سفارش وارد شوید'
                    : undefined
              }
            >
              {!isHydrated
                ? 'در حال بارگذاری...'
                : !isAuthenticated
                  ? 'ورود و ثبت'
                  : 'ثبت'}
            </Button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        open={confirmDialogOpen}
        onOpenChange={(open) => {
          if (!submitting) {
            setConfirmDialogOpen(open)
            if (!open) setPendingSide(null)
          }
        }}
        title={`تأیید ${pendingSide === 'BUY' ? 'خرید' : 'فروش'}`}
        description={getConfirmationMessage()}
        confirmText="بله، ثبت کن"
        cancelText="خیر، انصراف"
        variant={pendingSide === 'SELL' ? 'destructive' : 'default'}
        onConfirm={() => {
          if (pendingSide) {
            submit(pendingSide)
          }
        }}
        loading={submitting}
      />
    </div>
  )
}
