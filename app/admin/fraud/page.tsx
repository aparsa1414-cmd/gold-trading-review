'use client'
import * as React from 'react'

export default function AdminFraudPage() {
  const [alerts, setAlerts] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [cfg, setCfg] = React.useState<any>({
    largeWithdrawal: 50000000,
    manyTransfers: 5
  })

  const safeJson = async (res: Response) => {
    try {
      return await res.json()
    } catch {
      try {
        const txt = await res.text()
        return { ok: false, error: 'bad_json', body: txt }
      } catch {
        return { ok: false, error: 'bad_json' }
      }
    }
  }

  const load = async () => {
    try {
      const r = await fetch('/api/admin/fraud/alerts', {
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      })
      const j: any = await safeJson(r)
      if (!r.ok || !j.ok) throw new Error(j?.error ?? 'خطا در بارگذاری')
      setAlerts(j.alerts ?? [])
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'خطا')
    } finally {
      setLoading(false)
    }
  }
  React.useEffect(() => {
    load()
  }, [])
  React.useEffect(() => {
    ;(async () => {
      const r = await fetch('/api/admin/fraud', {
        headers: { Accept: 'application/json' }
      })
      const j = await safeJson(r)
      if (j.ok) setCfg((prev: any) => ({ ...prev, ...j.fraudConfig }))
    })()
  }, [])

  const saveCfg = async () => {
    const r = await fetch('/api/admin/fraud', {
      method: 'PATCH',
      body: JSON.stringify(cfg)
    })
    const j = await r.json().catch(() => ({ ok: false }))
    if (!j.ok) alert('ذخیره ناموفق')
  }

  const doAction = async (action: 'freeze' | 'force2fa', userId: string) => {
    const r = await fetch('/api/admin/fraud', {
      method: 'POST',
      body: JSON.stringify({ action, userId })
    })
    const j = await r.json().catch(() => ({ ok: false }))
    if (!j.ok) alert('عملیات ناموفق')
    await load()
  }

  if (loading)
    return <main className="py-10 text-center">در حال بارگذاری...</main>
  if (error)
    return <main className="py-10 text-center text-red-600">{error}</main>

  return (
    <main className="space-y-6">
      <h1 className="text-2xl font-bold">هشدارهای تقلب</h1>
      <div className="space-y-2 rounded-lg border p-4">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-sm">آستانه برداشت بزرگ (ریال)</label>
            <input
              className="h-9 w-full rounded-md border px-2 text-sm"
              type="number"
              step="any"
              inputMode="decimal"
              value={cfg.largeWithdrawal ?? ''}
              onChange={(e) =>
                setCfg({ ...cfg, largeWithdrawal: Number(e.target.value) })
              }
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm">آستانه تعداد انتقال در ۲۴ساعت</label>
            <input
              className="h-9 w-full rounded-md border px-2 text-sm"
              type="number"
              step="any"
              inputMode="decimal"
              value={cfg.manyTransfers ?? ''}
              onChange={(e) =>
                setCfg({ ...cfg, manyTransfers: Number(e.target.value) })
              }
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            className="rounded-md border px-3 py-2 text-sm"
            onClick={saveCfg}
          >
            ذخیره آستانه‌ها
          </button>
          <button
            className="rounded-md border px-3 py-2 text-sm"
            onClick={load}
          >
            بارگذاری هشدارها
          </button>
        </div>
      </div>
      <div className="rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th className="p-2 text-right">نوع</th>
              <th className="p-2 text-right">کاربر</th>
              <th className="p-2 text-right">جزئیات</th>
              <th className="p-2 text-right">اقدام</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((a, idx) => (
              <tr key={idx} className="border-t">
                <td className="p-2">{a.type}</td>
                <td className="p-2">{a.userId}</td>
                <td className="p-2 font-mono text-xs">
                  {a.amount
                    ? a.amount.toLocaleString('fa-IR') + ' ریال'
                    : a.count
                      ? `${a.count} تراکنش`
                      : '—'}
                </td>
                <td className="p-2 text-xs">
                  <button
                    className="mr-1 rounded-md border px-2 py-1"
                    onClick={() => doAction('freeze', a.userId)}
                  >
                    Freeze
                  </button>
                  <button
                    className="rounded-md border px-2 py-1"
                    onClick={() => doAction('force2fa', a.userId)}
                  >
                    Force 2FA
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}
