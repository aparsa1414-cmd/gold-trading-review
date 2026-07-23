'use client'
import * as React from 'react'
import { PersianNumberInput } from '@/components/form/persian-number-input'
import type { ProductQuotes, TradingProductSummary } from '@/lib/trading-data'

// ✅ P0 FIX: Accept products and quotes as props (server already provides them)
interface PriceCalculatorProps {
  products?: TradingProductSummary[]
  quotes?: Record<string, ProductQuotes>
}

export function PriceCalculator({
  products: initialProducts,
  quotes: initialQuotes
}: PriceCalculatorProps) {
  // ✅ P0 FIX: Use props directly, no API fetch needed
  const products = React.useMemo(() => {
    if (!initialProducts || initialProducts.length === 0) return []
    return initialProducts.map((p) => ({
      id: p.id,
      name: `${p.name} (${p.symbol})`
    }))
  }, [initialProducts])

  const [productId, setProductId] = React.useState('')

  // ✅ P0 FIX: Use quotes from props directly, no API fetch needed
  const { buy, sell } = React.useMemo(() => {
    if (!productId || !initialQuotes) return { buy: null, sell: null }
    const q = initialQuotes[productId]
    return {
      buy: q?.BUY?.available ? Number(q.BUY.price) : null,
      sell: q?.SELL?.available ? Number(q.SELL.price) : null
    }
  }, [productId, initialQuotes])
  const [side, setSide] = React.useState<'BUY' | 'SELL'>('BUY')
  const [qty, setQty] = React.useState<number>(0)

  // فقط از قیمت‌های سیستم استفاده می‌کنیم
  const sysBuy = buy ?? 0
  const sysSell = sell ?? 0
  const price = side === 'BUY' ? sysBuy : sysSell
  const total = (price || 0) * (qty || 0)

  return (
    <div className="w-full space-y-4 rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]">
      <h3 className="heading-gold text-lg font-semibold">محاسبه قیمت</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm dark:text-slate-300">کالا</label>
          <select
            className="h-9 w-full rounded-md border px-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            <option value="">— انتخاب کنید —</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm dark:text-slate-300">نوع</label>
          <select
            className="h-9 w-full rounded-md border px-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            value={side}
            onChange={(e) => setSide(e.target.value as any)}
          >
            <option value="BUY">خرید</option>
            <option value="SELL">فروش</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-sm dark:text-slate-300">مقدار (گرم)</label>
          <PersianNumberInput value={qty} onValueChange={(n) => setQty(n)} />
        </div>
      </div>

      {/* نمایش قیمت‌های سیستم */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border p-3 dark:border-slate-700/50 dark:bg-slate-800/30">
          <div className="text-xs text-muted-foreground">
            قیمت سیستم (تومان)
          </div>
          <div className="text-xl font-bold dark:text-amber-300">
            {price ? Number(price).toLocaleString('fa-IR') : '—'}
          </div>
        </div>
        <div className="rounded-lg border p-3 dark:border-slate-700/50 dark:bg-slate-800/30">
          <div className="text-xs text-muted-foreground">مبلغ کل (تومان)</div>
          <div className="text-xl font-bold dark:text-emerald-300">
            {isFinite(total) ? Number(total).toLocaleString('fa-IR') : '—'}
          </div>
        </div>
      </div>

      {/* نمایش قیمت‌های خرید و فروش سیستم */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-600/30 dark:bg-green-900/10">
          <div className="text-xs font-medium text-green-700 dark:text-green-400">
            قیمت خرید سیستم
          </div>
          <div className="text-lg font-bold text-green-600 dark:text-green-400">
            {sysBuy ? Number(sysBuy).toLocaleString('fa-IR') : 'نداریم'}
          </div>
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-600/30 dark:bg-red-900/10">
          <div className="text-xs font-medium text-red-700 dark:text-red-400">
            قیمت فروش سیستم
          </div>
          <div className="text-lg font-bold text-red-600 dark:text-red-400">
            {sysSell ? Number(sysSell).toLocaleString('fa-IR') : 'نداریم'}
          </div>
        </div>
      </div>
    </div>
  )
}
