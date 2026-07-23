'use client'
import * as React from 'react'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import { Button } from '@/components/ui/button'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { usePriceFeed } from '@/hooks/usePriceFeed'
import { useNotify } from '@/hooks/useNotify'
import { apiFetch, apiPostJson } from '@/lib/api'

// Simple cache for products to avoid duplicate fetching
let productsCacheFull: Array<{
  id: string
  name: string
  symbol: string
  unit: string
}> | null = null
let productsCacheFullTime = 0
const PRODUCTS_CACHE_FULL_TTL = 60000 // 1 minute

function useProducts() {
  const [items, setItems] = React.useState<
    Array<{ id: string; name: string; symbol: string; unit: string }>
  >([])
  React.useEffect(() => {
    const load = async () => {
      const now = Date.now()
      if (
        productsCacheFull &&
        now - productsCacheFullTime < PRODUCTS_CACHE_FULL_TTL
      ) {
        setItems(productsCacheFull)
        return
      }

      const j = await apiFetch<any>('/api/products?active=true', {
        cache: 'force-cache',
        next: { revalidate: 60 }
      })
      if (j.ok) {
        const mapped = j.items.map((x: any) => ({
          id: x.id,
          name: x.name,
          symbol: x.symbol,
          unit: x.unit
        }))
        productsCacheFull = mapped
        productsCacheFullTime = now
        setItems(mapped)
      }
    }
    load()
  }, [])
  return items
}

function useProductQuotes(productId: string | undefined) {
  const [buy, setBuy] = React.useState<number | null>(null)
  const [sell, setSell] = React.useState<number | null>(null)
  React.useEffect(() => {
    let alive = true
    const load = async () => {
      if (!productId) {
        setBuy(null)
        setSell(null)
        return
      }
      const j = await apiFetch<any>(`/api/pricing/${productId}`)
      if (alive && j.ok) {
        const q = j.quotes || {}
        setBuy(q.BUY?.available ? Number(q.BUY.price) : null)
        setSell(q.SELL?.available ? Number(q.SELL.price) : null)
      }
    }
    load()
    return () => {
      alive = false
    }
  }, [productId])
  return { buy, sell }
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

export function BuySellFormV2({ settings, isAuthenticated = true }: { settings?: { enableCashPurchaseMode?: boolean | null }; isAuthenticated?: boolean }) {
  // ✅ FIXED: Fetch price once on mount (no polling needed - prices update once per day)
  const { tick } = usePriceFeed()
  const { show, showModal } = useNotify()
  const products = useProducts()

  const cashModeEnabled = settings?.enableCashPurchaseMode ?? false
  const [settlementMode, setSettlementMode] = React.useState<'CASH' | 'CREDIT'>('CREDIT')

  const [productId, setProductId] = React.useState<string>('')
  const { buy, sell } = useProductQuotes(productId)

  const currentProduct = products.find((p) => p.id === productId)
  const currentUnit = currentProduct?.unit || 'GRAM'
  const unitLabel = getUnitLabel(currentUnit)

  const [quotesByProduct, setQuotesByProduct] = React.useState<
    Record<
      string,
      {
        BUY?: { available: boolean; price?: number }
        SELL?: { available: boolean; price?: number }
      }
    >
  >({})
  const [side, setSide] = React.useState<'BUY' | 'SELL'>('BUY')

  React.useEffect(() => {
    if (products.length > 0 && !productId) {
      const firstAvailable = products.find((p) => {
        const q = quotesByProduct[p.id] || {}
        return q.BUY?.available || q.SELL?.available
      })
      if (firstAvailable) {
        setProductId(firstAvailable.id)
      } else if (products[0]) {
        setProductId(products[0].id)
      }
    }
  }, [products, quotesByProduct, productId])

  React.useEffect(() => {
    let alive = true
    const loadQuotes = async () => {
      if (!products.length) return
      try {
        const j = await apiPostJson<any>('/api/pricing/bulk', {
          ids: products.map((p) => p.id)
        })
        if (alive && j.ok) setQuotesByProduct(j.quotes || {})
      } catch (error) {
        console.warn('Failed to load quotes:', error)
      }
    }
    const timer = setTimeout(loadQuotes, 100)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [products])

  const [qty, setQty] = React.useState<number>(0)
  const [price, setPrice] = React.useState<number | ''>('')
  const [note, setNote] = React.useState('')

  const sysBuy = buy ?? null
  const sysSell = sell ?? null
  const buyAvailable = sysBuy !== null
  const sellAvailable = sysSell !== null

  const finalPrice =
    side === 'BUY'
      ? typeof price === 'number' && price > 0
        ? price
        : (sysBuy ?? 0)
      : typeof price === 'number' && price > 0
        ? price
        : (sysSell ?? 0)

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

      const clientPrice = typeof price === 'number' ? price : undefined
      const j = await apiPostJson<any>('/api/trade', {
        side,
        productId,
        quantity: qty,
        clientPrice,
        note,
        settlementMode: cashModeEnabled ? settlementMode : undefined
      })

      if (!j || !j.ok) {
        throw new Error(j?.error || 'خطا در ثبت سفارش')
      }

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
          description: `شناسه: ${j.id}`,
          variant: 'success'
        })
        showModal?.({
          title: 'سفارش با موفقیت ثبت شد',
          description: 'سفارش شما در انتظار تایید قرار گرفت.',
          variant: 'success'
        })
      }

      setQty(0)
      setPrice('')
      setNote('')
      setSide('BUY')
    } catch (e: any) {
      show({ title: 'ثبت ناموفق', description: 'در ثبت درخواست مشکلی پیش آمد. لطفاً چند لحظه بعد دوباره تلاش کنید.', variant: 'error' })
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-gray-200 bg-gradient-to-br from-white to-gray-50 p-4 shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:from-[#0e203f] dark:to-[#1a2e5a]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="heading-gold text-lg font-semibold">معاملات</div>
      </div>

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

      {/* Products Cards */}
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
              const clickable = b != null || s != null
              const selected = productId === p.id
              return (
                <div
                  key={p.id}
                  className={`relative min-h-[100px] min-w-[140px] max-w-[160px] flex-shrink-0 rounded-lg border px-3 pb-3 pt-4 transition-all duration-300 ${clickable ? 'cursor-pointer bg-white hover:-translate-y-1 hover:border-amber-400 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-amber-500/50 dark:hover:bg-slate-800 dark:hover:text-slate-100' : 'cursor-not-allowed bg-gray-50 opacity-50 dark:border-slate-700/50 dark:bg-slate-900/30'} ${selected ? 'border-amber-400 border-amber-500 bg-amber-50 shadow-xl ring-2 ring-amber-500 dark:border-amber-400 dark:bg-blue-900/20 dark:ring-amber-400' : 'border-gray-200 dark:border-slate-700'}`}
                  onClick={() => {
                    if (clickable) setProductId(p.id)
                  }}
                  aria-disabled={!clickable}
                >
                  <div
                    className={`absolute right-2 top-2 h-3 w-3 rounded-full transition-all duration-300 ${selected ? 'bg-amber-400 shadow-lg shadow-amber-400/60 ring-2 ring-amber-400/30 dark:bg-amber-300 dark:shadow-amber-300/60 dark:ring-amber-300/30' : 'bg-gray-400 dark:bg-slate-500'}`}
                  ></div>

                  <div className="text-center">
                    <div className="mb-3 break-words text-sm font-medium leading-tight text-gray-900 hover:text-gray-900 dark:text-slate-100 dark:hover:text-slate-100">
                      {p.name}
                    </div>
                    <div className="space-y-0.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">خرید:</span>
                        <span
                          className={
                            b != null
                              ? 'font-medium text-green-600 dark:text-green-400'
                              : 'text-muted-foreground'
                          }
                        >
                          {b != null
                            ? b.toLocaleString('fa-IR') + ' تومان'
                            : 'نداریم'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">فروش:</span>
                        <span
                          className={
                            s != null
                              ? 'font-medium text-red-600 dark:text-red-400'
                              : 'text-muted-foreground'
                          }
                        >
                          {s != null
                            ? s.toLocaleString('fa-IR') + ' تومان'
                            : 'نداریم'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Sliding Switch Buttons */}
      <div
        className="relative flex h-12 w-full items-center rounded-full p-1 shadow-md transition-colors duration-500"
        style={{
          background:
            side === 'BUY'
              ? 'linear-gradient(to right, #10b981, #059669)'
              : 'linear-gradient(to right, #ef4444, #dc2626)'
        }}
      >
        {/* Sliding Background */}
        <div
          className="absolute h-[calc(100%-8px)] w-[calc(50%-4px)] rounded-full bg-white shadow-xl transition-transform duration-500"
          style={{
            top: '4px',
            left: '4px',
            transform:
              side === 'BUY' ? 'translateX(0)' : 'translateX(calc(100% + 4px))',
            transitionTimingFunction: 'cubic-bezier(0.77, 0, 0.175, 1)'
          }}
        />

        {/* Buy Button */}
        <button
          onClick={() => setSide('BUY')}
          className="relative z-10 flex h-full flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors duration-200"
          style={{
            color: side === 'BUY' ? '#10b981' : 'white'
          }}
        >
          <span>خرید</span>
        </button>

        {/* Sell Button */}
        <button
          onClick={() => setSide('SELL')}
          className="relative z-10 flex h-full flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors duration-200"
          style={{
            color: side === 'SELL' ? '#ef4444' : 'white'
          }}
        >
          <span>فروش</span>
        </button>
      </div>

      {/* Full Width Buy/Sell Option Selectors */}
      <div className="space-y-3">
        {/* Buy Option */}
        <div
          className={`cursor-pointer rounded-lg border p-4 transition-all duration-300 ${
            side === 'BUY'
              ? 'border-green-400 bg-green-50 shadow-lg ring-2 ring-green-400 dark:border-green-500 dark:bg-green-900/20'
              : 'border-gray-200 bg-white hover:border-green-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-green-700'
          } ${!buyAvailable || !productId ? 'cursor-not-allowed opacity-50' : ''}`}
          onClick={() => {
            if (buyAvailable && productId) setSide('BUY')
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-all ${
                  side === 'BUY'
                    ? 'border-green-600 bg-green-600'
                    : 'border-gray-300 dark:border-slate-600'
                }`}
              >
                {side === 'BUY' && (
                  <div className="h-2 w-2 rounded-full bg-white"></div>
                )}
              </div>
              <div>
                <div className="font-semibold text-green-700 dark:text-green-400">
                  خرید
                </div>
                <div className="text-xs text-muted-foreground">
                  از فروشگاه خرید می‌کنم
                </div>
              </div>
            </div>
            <div className="text-left">
              <div className="text-sm text-muted-foreground">
                قیمت هر {unitLabel}
              </div>
              <div className="text-lg font-bold text-green-600 dark:text-green-400">
                {buyAvailable
                  ? sysBuy!.toLocaleString('fa-IR') + ' تومان'
                  : 'موجود نیست'}
              </div>
            </div>
          </div>
        </div>

        {/* Sell Option */}
        <div
          className={`cursor-pointer rounded-lg border p-4 transition-all duration-300 ${
            side === 'SELL'
              ? 'border-red-400 bg-red-50 shadow-lg ring-2 ring-red-400 dark:border-red-500 dark:bg-red-900/20'
              : 'border-gray-200 bg-white hover:border-red-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-red-700'
          } ${!sellAvailable || !productId ? 'cursor-not-allowed opacity-50' : ''}`}
          onClick={() => {
            if (sellAvailable && productId) setSide('SELL')
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition-all ${
                  side === 'SELL'
                    ? 'border-red-600 bg-red-600'
                    : 'border-gray-300 dark:border-slate-600'
                }`}
              >
                {side === 'SELL' && (
                  <div className="h-2 w-2 rounded-full bg-white"></div>
                )}
              </div>
              <div>
                <div className="font-semibold text-red-700 dark:text-red-400">
                  فروش
                </div>
                <div className="text-xs text-muted-foreground">
                  به فروشگاه می‌فروشم
                </div>
              </div>
            </div>
            <div className="text-left">
              <div className="text-sm text-muted-foreground">
                قیمت هر {unitLabel}
              </div>
              <div className="text-lg font-bold text-red-600 dark:text-red-400">
                {sellAvailable
                  ? sysSell!.toLocaleString('fa-IR') + ' تومان'
                  : 'موجود نیست'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Form Fields - Only show when side is selected */}
      {side && (
        <div
          className={`space-y-3 rounded-lg border p-3 animate-in fade-in-50 slide-in-from-top-2 ${
            side === 'BUY'
              ? 'border-green-200 bg-green-50 dark:border-green-600/30 dark:bg-green-900/10'
              : 'border-red-200 bg-red-50 dark:border-red-600/30 dark:bg-red-900/10'
          }`}
        >
          <div
            className={`text-sm font-semibold ${side === 'BUY' ? 'dark:text-green-400' : 'dark:text-red-400'}`}
          >
            جزئیات سفارش {side === 'BUY' ? 'خرید' : 'فروش'}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">نام کالا</label>
              <input
                type="text"
                value={currentProduct?.name || ''}
                disabled
                className="w-full rounded-md border bg-gray-100 p-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">
                مقدار ({unitLabel})
              </label>
              <PersianNumberInput
                allowDecimals
                maxFractionDigits={3}
                value={qty}
                onValueChange={(n) => setQty(n)}
                disabled={!productId}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">
                قیمت دلخواه (تومان)
              </label>
              <PersianNumberInput
                allowDecimals={false}
                value={price === '' ? '' : price}
                onValueChange={(n) => setPrice(n || '')}
                disabled={!productId}
                placeholder="قیمت را وارد کنید"
              />
              <div className="text-xs text-muted-foreground">
                قیمت سیستم:{' '}
                {(side === 'BUY' ? buyAvailable : sellAvailable)
                  ? Number(side === 'BUY' ? sysBuy! : sysSell!).toLocaleString(
                      'fa-IR'
                    ) + ' تومان'
                  : 'نداریم'}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm dark:text-slate-300">
                مبلغ کل (تومان)
              </label>
              <input
                type="text"
                value={Number(finalPrice * (qty || 0)).toLocaleString('fa-IR')}
                disabled
                className="w-full rounded-md border bg-gray-100 p-2 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-sm dark:text-slate-300">توضیحات</label>
            <textarea
              className="w-full rounded-md border p-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={!productId}
            />
          </div>

          {cashModeEnabled && side === 'BUY' && (
            <div className="space-y-2">
              <label className="text-sm font-medium dark:text-slate-300">
                نحوه تسویه
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSettlementMode('CASH')}
                  className={`rounded-lg border p-3 text-sm font-medium transition-all ${
                    settlementMode === 'CASH'
                      ? 'border-blue-500 bg-blue-50 text-blue-700 ring-2 ring-blue-500 dark:border-blue-400 dark:bg-blue-900/20 dark:text-blue-300'
                      : 'border-gray-200 bg-white hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900/50'
                  }`}
                >
                  💵 پرداخت از موجودی نقدی
                </button>
                <button
                  type="button"
                  onClick={() => setSettlementMode('CREDIT')}
                  className={`rounded-lg border p-3 text-sm font-medium transition-all ${
                    settlementMode === 'CREDIT'
                      ? 'border-amber-500 bg-amber-50 text-amber-700 ring-2 ring-amber-500 dark:border-amber-400 dark:bg-amber-900/20 dark:text-amber-300'
                      : 'border-gray-200 bg-white hover:border-amber-300 dark:border-slate-700 dark:bg-slate-900/50'
                  }`}
                >
                  📋 خرید اعتباری
                </button>
              </div>
            </div>
          )}

          <Button
            className="w-full"
            disabled={!productId || !qty || qty <= 0}
            onClick={submit}
          >
            ثبت سفارش {side === 'BUY' ? 'خرید' : 'فروش'}
          </Button>
        </div>
      )}

      {/* Empty State */}
      {!side && (
        <div className="py-8 text-center text-muted-foreground">
          <div className="text-sm">
            لطفاً یک گزینه (خرید یا فروش) را انتخاب کنید
          </div>
        </div>
      )}
    </div>
  )
}
