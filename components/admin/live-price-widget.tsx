'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { usePriceFeed } from '@/hooks/usePriceFeed'

interface LivePriceWidgetProps {
  onPriceSelect?: (price: number, type: 'buy' | 'sell') => void
}

export function LivePriceWidget({ onPriceSelect }: LivePriceWidgetProps) {
  // ✅ FIXED: Fetch price once on mount (no polling needed - prices update once per day)
  // Admin can manually refresh if needed
  const { tick, loading, error } = usePriceFeed()
  const [isExpanded, setIsExpanded] = React.useState(false)

  return (
    <Card className="border-blue-200 bg-gradient-to-br from-white to-blue-50/30 p-4 shadow-md transition-all hover:shadow-lg dark:border-[#5b4a1a] dark:from-[#0e203f] dark:to-[#1a2e5a]">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-300">
          قیمت‌های زنده طلا
        </h3>
        <div className="flex items-center gap-2">
          <div
            className={`h-2 w-2 rounded-full ${tick ? 'animate-pulse bg-green-500' : 'bg-gray-400'}`}
          ></div>
          <span className="text-xs text-muted-foreground">
            {tick ? 'زنده' : loading ? 'در حال بارگذاری...' : 'قطع'}
          </span>
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded bg-red-50 p-2 text-sm text-red-600 dark:bg-red-900/30 dark:text-red-300">
          خطا: {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-center dark:border-green-700 dark:bg-slate-900">
          <div className="mb-1 text-xs font-medium text-green-700 dark:text-green-400">
            قیمت خرید
          </div>
          <div className="mb-2 text-xl font-bold text-green-600 dark:text-green-400">
            {tick && tick.buy ? tick.buy.toFixed(2) : '—'}
          </div>
          {tick && onPriceSelect && (
            <Button
              size="sm"
              variant="outline"
              className="h-6 text-xs"
              onClick={() => onPriceSelect(tick.buy, 'buy')}
            >
              استفاده در فرمول
            </Button>
          )}
        </div>
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-center dark:border-red-700 dark:bg-slate-900">
          <div className="mb-1 text-xs font-medium text-red-700 dark:text-red-400">
            قیمت فروش
          </div>
          <div className="mb-2 text-xl font-bold text-red-600 dark:text-red-400">
            {tick && tick.sell ? tick.sell.toFixed(2) : '—'}
          </div>
          {tick && onPriceSelect && (
            <Button
              size="sm"
              variant="outline"
              className="h-6 text-xs"
              onClick={() => onPriceSelect(tick.sell, 'sell')}
            >
              استفاده در فرمول
            </Button>
          )}
        </div>
      </div>

      {tick && (
        <div className="mt-3 text-center text-xs text-muted-foreground">
          <div>
            آخرین بروزرسانی: {new Date(tick.ts).toLocaleTimeString('fa-IR')}
          </div>
          <div>نماد: {tick.symbol}</div>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-xs"
        >
          {isExpanded ? 'مخفی کردن جزئیات' : 'نمایش جزئیات'}
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => window.location.reload()}
          disabled={loading}
          className="text-xs"
        >
          بروزرسانی دستی
        </Button>
      </div>

      {isExpanded && tick && (
        <div className="mt-4 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/50">
          <h4 className="mb-2 text-sm font-medium">جزئیات قیمت</h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>قیمت خرید: {tick.buy ? tick.buy.toFixed(4) : '—'}</div>
            <div>قیمت فروش: {tick.sell ? tick.sell.toFixed(4) : '—'}</div>
            <div>
              اسپرد:{' '}
              {tick.buy && tick.sell ? (tick.buy - tick.sell).toFixed(4) : '—'}
            </div>
            <div>
              میانگین:{' '}
              {tick.buy && tick.sell
                ? ((tick.buy + tick.sell) / 2).toFixed(4)
                : '—'}
            </div>
          </div>
        </div>
      )}
    </Card>
  )
}
