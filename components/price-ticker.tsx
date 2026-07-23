'use client'
import * as React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { usePriceFeed } from '@/hooks/usePriceFeed'

export function PriceTicker() {
  // ✅ FIXED: Fetch price once on mount (no polling needed - prices update once per day)
  const { tick, loading, error } = usePriceFeed()

  return (
    <Card className="max-w-md border-blue-200 bg-gradient-to-br from-white to-blue-50/30 shadow-md transition-all hover:shadow-lg dark:border-[#5b4a1a] dark:from-[#0e203f] dark:to-[#1a2e5a]">
      <CardHeader>
        <CardTitle className="font-bold text-blue-800 dark:text-amber-400">
          قیمت لحظه‌ای طلا
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <p className="text-red-600">خطا: {error}</p>}
        <div className="grid grid-cols-2 gap-4 text-center">
          <div>
            <div className="text-xs text-muted-foreground">فروش</div>
            <div className="text-xl font-bold text-red-600 dark:text-red-400">
              {tick ? tick.sell.toFixed(2) : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">خرید</div>
            <div className="text-xl font-bold text-green-600 dark:text-green-400">
              {tick ? tick.buy.toFixed(2) : '—'}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>نماد: {tick?.symbol ?? 'XAUUSD'}</span>
          <span>
            بروزرسانی:{' '}
            {tick ? new Date(tick.ts).toLocaleTimeString('fa-IR') : '—'}
          </span>
        </div>
        <div className="flex justify-end">
          <Button
            disabled={loading}
            onClick={() => location.reload()}
            variant="outline"
            className="dark:text-slate-200"
          >
            بروزرسانی دستی
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
