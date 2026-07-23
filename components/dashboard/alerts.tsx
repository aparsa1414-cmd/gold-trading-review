'use client'
import * as React from 'react'
import { useToast } from '@/hooks/use-toast'
import { parseNumber } from '@/lib/persian'
import { usePriceFeed } from '@/hooks/usePriceFeed'

type AlertConfig = {
  threshold: number
  direction: 'above' | 'below'
  active: boolean
}

const STORAGE_KEY = 'price-alert'

export function Alerts() {
  const { toast } = useToast()
  const [threshold, setThreshold] = React.useState<string>('')
  const [msg, setMsg] = React.useState<string>('')
  const [config, setConfig] = React.useState<AlertConfig | null>(null)

  // ✅ FIXED: Use simple price feed - fetch once on mount (no EventSource, no polling)
  const { tick } = usePriceFeed() // Default: fetch once, no polling
  const price = tick?.buy || null

  // Load saved alert
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const saved = JSON.parse(raw) as AlertConfig
        if (saved && typeof saved.threshold === 'number') {
          setConfig(saved)
          setThreshold(saved.threshold.toLocaleString('fa-IR'))
        }
      }
    } catch {}
  }, [])

  // Trigger alert when crossing threshold
  React.useEffect(() => {
    if (!config?.active || price == null) return
    const hit =
      config.direction === 'above'
        ? price >= config.threshold
        : price <= config.threshold
    if (hit) {
      toast({
        title: 'هشدار قیمت',
        description: `قیمت خرید به ${price.toLocaleString('fa-IR')} رسید (${config.direction === 'above' ? '≥' : '≤'} ${config.threshold.toLocaleString('fa-IR')})`
      })
      const next = { ...config, active: false }
      setConfig(next)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {}
    }
  }, [price, config, toast])

  const onSave = () => {
    const thr = parseNumber(threshold, false)
    if (!Number.isFinite(thr) || thr <= 0) {
      setMsg('لطفاً حد قیمت معتبر وارد کنید')
      setTimeout(() => setMsg(''), 2000)
      return
    }
    const direction: 'above' | 'below' =
      price != null && thr <= price ? 'below' : 'above'
    const next: AlertConfig = { threshold: thr, direction, active: true }
    setConfig(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {}
    setMsg('هشدار قیمتی فعال شد')
    setTimeout(() => setMsg(''), 2000)
  }

  const onClear = () => {
    setConfig(null)
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {}
    setMsg('هشدار غیرفعال شد')
    setTimeout(() => setMsg(''), 2000)
  }

  return (
    <div className="space-y-3">
      <h2 className="heading-gold text-lg font-semibold">هشدارهای قیمت</h2>
      <div className="rounded-lg border p-4 dark:border-slate-700 dark:bg-[#0e203f]">
        <div className="text-sm text-muted-foreground">
          قیمت لحظه‌ای: {price ? price.toLocaleString('fa-IR') : '—'}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <input
            className="w-full rounded-md border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            placeholder="حد قیمت (ریال)"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
          />
          <button
            className="rounded-lg border-2 border-amber-600/40 px-3 py-2 text-sm text-amber-400/90 shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-600/10 hover:shadow-md"
            onClick={onSave}
          >
            ذخیره
          </button>
          {config && (
            <button
              className="rounded-lg border px-3 py-2 text-sm transition hover:shadow-sm dark:border-slate-700"
              onClick={onClear}
            >
              حذف
            </button>
          )}
        </div>
        {config && (
          <div className="mt-2 text-xs text-muted-foreground">
            وضعیت: {config.active ? 'فعال' : 'غیرفعال'} — شرط: خرید{' '}
            {config.direction === 'above' ? '≥' : '≤'}{' '}
            {config.threshold.toLocaleString('fa-IR')}
          </div>
        )}
        {msg && <div className="mt-2 text-xs text-emerald-500">{msg}</div>}
      </div>
    </div>
  )
}
