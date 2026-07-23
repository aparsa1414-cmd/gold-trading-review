'use client'
import * as React from 'react'
import {
  formatCurrencyToman,
  formatDateJalali,
  formatWeightGram
} from '@/lib/format'
import { useRealTimeCustomerRequests } from '@/hooks/useRealTimeCustomerRequests'

function getStatusLabel(trade: any): { label: string; color: string } {
  if (trade.status === 'EXECUTED') return { label: 'تایید شده', color: 'text-green-600 dark:text-green-400' }
  if (trade.status === 'REJECTED') return { label: 'رد شده', color: 'text-red-600 dark:text-red-400' }
  if (trade.isExpired) return { label: 'منقضی شده', color: 'text-orange-500 dark:text-orange-400' }
  return { label: 'در انتظار', color: 'text-amber-600 dark:text-amber-400' }
}

export default function PendingTradesPage() {
  const [rows, setRows] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const { lastUpdate } = useRealTimeCustomerRequests()

  const load = React.useCallback(async () => {
    setLoading(true)
    try {
      const r = await fetch(`/api/pending?_refresh=1&_t=${Date.now()}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({ ok: false }))
      if (j.ok && j.data?.trades) setRows(j.data.trades)
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  // Refresh when SSE signals an update
  React.useEffect(() => {
    if (lastUpdate) load()
  }, [lastUpdate, load])

  // بخش ۵: تشخیص انقضا سمت کلاینت با setInterval
  React.useEffect(() => {
    const id = setInterval(() => {
      setRows((prev) => {
        const now = Date.now()
        let changed = false
        const next = prev.map((t) => {
          if (t.status === 'PENDING' && !t.isExpired && t.expiresAt) {
            if (new Date(t.expiresAt).getTime() <= now) {
              changed = true
              return { ...t, isExpired: true }
            }
          }
          return t
        })
        return changed ? next : prev
      })
    }, 15000) // هر ۱۵ ثانیه
    return () => clearInterval(id)
  }, [])

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">درخواست‌های من (معاملات)</h1>
        <button
          onClick={load}
          disabled={loading}
          className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50"
        >
          {loading ? 'در حال بارگذاری...' : '🔄 بروزرسانی'}
        </button>
      </div>

      {loading && rows.length === 0 ? (
        <div className="py-10 text-center">در حال بارگذاری...</div>
      ) : rows.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          موردی یافت نشد.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              <tr>
                <th className="p-2 text-right">تاریخ</th>
                <th className="p-2 text-right">کالا</th>
                <th className="p-2 text-right">سمت</th>
                <th className="p-2 text-right">مقدار</th>
                <th className="p-2 text-right">قیمت</th>
                <th className="p-2 text-right">وضعیت</th>
                <th className="p-2 text-right">انقضا</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const { label, color } = getStatusLabel(r)
                const isDisabled = r.isExpired || r.status === 'REJECTED'
                return (
                  <tr
                    key={r.id}
                    className={`border-t ${isDisabled ? 'opacity-60' : ''}`}
                  >
                    <td className="p-2">{formatDateJalali(r.createdAt)}</td>
                    <td className="p-2">{r.product?.name ?? r.productId}</td>
                    <td className="p-2">{r.side === 'BUY' ? '🟢 خرید' : '🔴 فروش'}</td>
                    <td className="p-2">{formatWeightGram(Number(r.quantity))}</td>
                    <td className="p-2">{formatCurrencyToman(Number(r.price))}</td>
                    <td className={`p-2 font-medium ${color}`}>{label}</td>
                    <td className="p-2 text-xs text-muted-foreground">
                      {r.status === 'PENDING' && r.expiresAt
                        ? formatDateJalali(r.expiresAt)
                        : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
