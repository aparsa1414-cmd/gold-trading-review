'use client'
import * as React from 'react'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import { Button } from '@/components/ui/button'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { Spinner } from '@/components/ui/spinner'
import { usePriceFeed } from '@/hooks/usePriceFeed'
import { useNotify } from '@/hooks/useNotify'
import { apiFetch, apiPostJson } from '@/lib/api'

// cache products
let productsCacheFull: Array<{
  id: string
  name: string
  symbol: string
  unit: string
  category?: string
}> | null = null
let productsCacheFullTime = 0
const PRODUCTS_CACHE_FULL_TTL = 60_000

function useProducts() {
  const [items, setItems] = React.useState<
    Array<{
      id: string
      name: string
      symbol: string
      unit: string
      category?: string
    }>
  >([])
  const [loading, setLoading] = React.useState(true)
  React.useEffect(() => {
    const load = async () => {
      const now = Date.now()
      if (
        productsCacheFull &&
        now - productsCacheFullTime < PRODUCTS_CACHE_FULL_TTL
      ) {
        setItems(productsCacheFull)
        setLoading(false)
        return
      }
      try {
        const j = await apiFetch<any>('/api/products?active=true', {
          cache: 'force-cache',
          next: { revalidate: 60 }
        })
        if (j.ok) {
          const mapped = j.items.map((x: any) => ({
            id: x.id,
            name: x.name,
            symbol: x.symbol,
            unit: x.unit,
            category: x.category
          }))
          productsCacheFull = mapped
          productsCacheFullTime = now
          setItems(mapped)
        }
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])
  return { items, loading }
}

function useProductQuotes(productId: string | undefined) {
  const [buy, setBuy] = React.useState<number | null>(null)
  const [sell, setSell] = React.useState<number | null>(null)
  const [loading, setLoading] = React.useState(false)
  React.useEffect(() => {
    let alive = true
    const load = async () => {
      if (!productId) {
        setBuy(null)
        setSell(null)
        return
      }
      setLoading(true)
      try {
        const j = await apiFetch<any>(`/api/pricing/${productId}`)
        if (alive && j.ok) {
          const q = j.quotes || {}
          setBuy(q.BUY?.available ? Number(q.BUY.price) : null)
          setSell(q.SELL?.available ? Number(q.SELL.price) : null)
        }
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => {
      alive = false
    }
  }, [productId])
  return { buy, sell, loading }
}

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

function roundQty(n: number) {
  return Math.floor((n + Number.EPSILON) * 1000) / 1000
}

export function BuySellFormV3({ settings, isAuthenticated = true }: { settings?: { enableCashPurchaseMode?: boolean | null }; isAuthenticated?: boolean }) {
  // ✅ FIXED: Fetch price once on mount (no polling needed - prices update once per day)
  usePriceFeed()
  const { show } = useNotify()
  const { items: products, loading: productsLoading } = useProducts()

  const cashModeEnabled = settings?.enableCashPurchaseMode ?? false
  const [settlementMode, setSettlementMode] = React.useState<'CASH' | 'CREDIT'>('CREDIT')

  const [side, setSide] = React.useState<'BUY' | 'SELL'>('BUY')
  const [productId, setProductId] = React.useState<string>('')

  const { buy, sell, loading: priceLoading } = useProductQuotes(productId)
  const currentProduct = products.find((p) => p.id === productId)
  const unitLabel = getUnitLabel(currentProduct?.unit || 'GRAM')

  // هم‌زمان‌سازی وزن و مبلغ
  const [qty, setQty] = React.useState<number>(0)
  const [amount, setAmount] = React.useState<number>(0)
  const [note, setNote] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)

  React.useEffect(() => {
    if (products.length > 0 && !productId) setProductId(products[0].id)
  }, [products, productId])

  const currentPrice = side === 'BUY' ? buy : sell
  const available = currentPrice !== null && productId !== ''

  // وقتی سمت یا قیمت عوض شد، مبلغ را دوباره با وزن فعلی محاسبه کن
  React.useEffect(() => {
    if (qty > 0) {
      const p = currentPrice ?? 0
      setAmount(p > 0 ? qty * p : 0)
    }
  }, [side, currentPrice])

  // sync helpers
  const onQtyChange = (n: number) => {
    const q = n || 0
    setQty(q)
    const p = currentPrice ?? 0
    setAmount(p > 0 ? q * p : 0)
  }
  const onAmountChange = (n: number) => {
    const a = n || 0
    setAmount(a)
    const p = currentPrice ?? 0
    setQty(p > 0 ? roundQty(a / p) : 0)
  }

  const submit = async () => {
    try {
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
      if (!productId) throw new Error('انتخاب کالا الزامی است')
      if (!qty || qty <= 0) throw new Error('مقدار نامعتبر')
      setSubmitting(true)
      const j = await apiPostJson<any>('/api/trade', {
        side,
        productId,
        quantity: qty,
        note,
        settlementMode: cashModeEnabled ? settlementMode : undefined
      })
      if (!j || !j.ok) throw new Error(j?.error || 'خطا در ثبت سفارش')
      show({
        title: 'سفارش ثبت شد',
        description: j?.queued ? 'در صف ارسال' : `شناسه: ${j.id}`,
        variant: 'success'
      })
      setQty(0)
      setAmount(0)
      setNote('')
    } catch (e: any) {
      show({ title: 'ثبت ناموفق', description: 'در ثبت درخواست مشکلی پیش آمد. لطفاً چند لحظه بعد دوباره تلاش کنید.', variant: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  // Loading state with skeleton
  if (productsLoading && !products.length) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="flex gap-3 overflow-x-auto pb-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-20 w-36 flex-shrink-0 rounded-xl bg-slate-200 dark:bg-slate-700"
            />
          ))}
        </div>
        <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-700" />
        <div className="h-48 rounded-xl bg-slate-200 dark:bg-slate-700" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Auth Warning Banner */}
      {!isAuthenticated && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-700/50 dark:bg-amber-900/20">
          <svg className="h-5 w-5 flex-shrink-0 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-300">برای ثبت سفارش باید وارد شوید</p>
            <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-400">قیمت‌ها را مشاهده کنید و سپس وارد حساب کاربری شوید</p>
          </div>
          <a href="/auth/signin?callbackUrl=/trade" className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-amber-700 hover:underline dark:text-amber-300">
            ورود
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </a>
        </div>
      )}

      {/* کارت‌های محصول - با طراحی مدرن‌تر */}
      <div className="scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100 dark:scrollbar-thumb-slate-600 dark:scrollbar-track-slate-800 -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
        {products.map((p) => {
          const selected = productId === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setProductId(p.id)}
              aria-pressed={selected}
              aria-label={`انتخاب ${p.name}`}
              className={`min-w-[130px] flex-shrink-0 rounded-xl border-2 px-4 pb-2.5 pt-3 text-right transition-all duration-200 ${
                selected
                  ? 'border-amber-500 bg-gradient-to-br from-amber-50 to-amber-100/50 shadow-lg shadow-amber-500/20 dark:border-amber-400 dark:from-amber-500/15 dark:to-amber-500/5'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-md dark:border-slate-600 dark:bg-slate-800/50 dark:hover:border-slate-500'
              }`}
            >
              <div className="text-center">
                <div
                  className={`mb-1 text-sm font-semibold ${selected ? 'text-amber-700 dark:text-amber-300' : 'text-slate-800 dark:text-slate-100'}`}
                >
                  {p.name}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {p.category || 'طلای خالص'}
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* تب‌های خرید/فروش - طراحی بهتر */}
      <div
        className="flex items-stretch gap-2 rounded-2xl bg-slate-100 p-1.5 dark:bg-slate-800/80"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={side === 'BUY'}
          aria-label="خرید طلا"
          className={`min-h-[52px] flex-1 rounded-xl px-6 py-3.5 text-base font-bold transition-all duration-200 ${
            side === 'BUY'
              ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30'
              : 'text-slate-500 hover:bg-white/50 hover:text-emerald-600 dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-emerald-400'
          }`}
          onClick={() => setSide('BUY')}
        >
          🛒 خرید
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={side === 'SELL'}
          aria-label="فروش طلا"
          className={`min-h-[52px] flex-1 rounded-xl px-6 py-3.5 text-base font-bold transition-all duration-200 ${
            side === 'SELL'
              ? 'bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-lg shadow-rose-500/30'
              : 'text-slate-500 hover:bg-white/50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-slate-700/50 dark:hover:text-rose-400'
          }`}
          onClick={() => setSide('SELL')}
        >
          💰 فروش
        </button>
      </div>

      {/* نمایش قیمت - طراحی بهتر */}
      <div
        className={`flex min-h-[52px] items-center justify-center rounded-xl px-4 py-3 text-center ${
          side === 'BUY'
            ? 'border border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10'
            : 'border border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10'
        }`}
      >
        {priceLoading ? (
          <Spinner className="h-5 w-5" />
        ) : side === 'BUY' ? (
          <div className="flex items-center gap-2">
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              قیمت خرید {currentProduct?.name || ''}:
            </span>
            <span className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
              {available
                ? Number(currentPrice!).toLocaleString('fa-IR') + ' تومان'
                : 'ناموجود'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="font-medium text-rose-600 dark:text-rose-400">
              قیمت فروش {currentProduct?.name || ''}:
            </span>
            <span className="text-lg font-bold text-rose-700 dark:text-rose-300">
              {available
                ? Number(currentPrice!).toLocaleString('fa-IR') + ' تومان'
                : 'ناموجود'}
            </span>
          </div>
        )}
      </div>

      {/* فرم - طراحی مدرن‌تر */}
      <div className="space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/50">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor="qty-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              وزن دلخواه ({unitLabel})
            </label>
            <PersianNumberInput
              id="qty-input"
              allowDecimals
              maxFractionDigits={3}
              value={qty}
              onValueChange={(n) => onQtyChange(n)}
              disabled={!available || priceLoading}
              aria-describedby="qty-help"
            />
            <p id="qty-help" className="text-xs text-muted-foreground">
              مقدار مورد نظر را وارد کنید
            </p>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="amount-input"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              مبلغ دلخواه (تومان)
            </label>
            <PersianNumberInput
              id="amount-input"
              allowDecimals={false}
              value={amount}
              onValueChange={(n) => onAmountChange(n)}
              disabled={!available || priceLoading}
              aria-describedby="amount-help"
            />
            <p id="amount-help" className="text-xs text-muted-foreground">
              یا مبلغ را وارد کنید (وزن خودکار محاسبه می‌شود)
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="note-input"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            توضیحات
          </label>
          <input
            id="note-input"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={!available || priceLoading}
            className="w-full rounded-xl border-2 border-slate-200 bg-white p-3 text-sm transition-all focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:focus:border-amber-500"
            placeholder="توضیحات اختیاری..."
            aria-describedby="note-help"
          />
          <p id="note-help" className="text-xs text-muted-foreground">
            توضیحات سفارش (اختیاری)
          </p>
        </div>

        {cashModeEnabled && side === 'BUY' && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              نحوه تسویه
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSettlementMode('CASH')}
                className={`rounded-xl border-2 p-3 text-sm font-medium transition-all ${
                  settlementMode === 'CASH'
                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm ring-2 ring-blue-500/30 dark:border-blue-400 dark:bg-blue-900/20 dark:text-blue-300'
                    : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-blue-500'
                }`}
              >
                💵 پرداخت از موجودی نقدی
              </button>
              <button
                type="button"
                onClick={() => setSettlementMode('CREDIT')}
                className={`rounded-xl border-2 p-3 text-sm font-medium transition-all ${
                  settlementMode === 'CREDIT'
                    ? 'border-amber-500 bg-amber-50 text-amber-700 shadow-sm ring-2 ring-amber-500/30 dark:border-amber-400 dark:bg-amber-900/20 dark:text-amber-300'
                    : 'border-slate-200 bg-white hover:border-amber-300 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-amber-500'
                }`}
              >
                📋 خرید اعتباری
              </button>
            </div>
          </div>
        )}

        <Button
          type="button"
          onClick={submit}
          disabled={!available || qty <= 0 || submitting || priceLoading}
          size="lg"
          className={`h-14 w-full text-base font-bold ${
            side === 'BUY'
              ? '!bg-gradient-to-br !from-emerald-500 !to-emerald-600 !shadow-emerald-500/30 hover:!from-emerald-600 hover:!to-emerald-700'
              : '!bg-gradient-to-br !from-rose-500 !to-rose-600 !shadow-rose-500/30 hover:!from-rose-600 hover:!to-rose-700'
          }`}
          aria-label={side === 'BUY' ? 'ثبت سفارش خرید' : 'ثبت سفارش فروش'}
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <Spinner className="h-5 w-5" />
              در حال ثبت سفارش...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              {side === 'BUY' ? '🛒 ثبت سفارش خرید' : '💰 ثبت سفارش فروش'}
            </span>
          )}
        </Button>
      </div>
    </div>
  )
}
