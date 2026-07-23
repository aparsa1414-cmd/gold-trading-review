'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

interface ReconciliationClientProps {
  initialLogs: any[]
}

export function ReconciliationClient({
  initialLogs
}: ReconciliationClientProps) {
  const [period, setPeriod] = React.useState<'daily' | 'monthly'>('daily')
  const [loading, setLoading] = React.useState(false)
  const [data, setData] = React.useState<any | null>(null)
  const [logs, setLogs] = React.useState<any[]>(initialLogs)
  const [requireBackup, setRequireBackup] = React.useState(false)
  const [backupAcknowledged, setBackupAcknowledged] = React.useState(false)
  const [settingsLoaded, setSettingsLoaded] = React.useState(false)
  const [settingsLoadFailed, setSettingsLoadFailed] = React.useState(false)
  const [closeError, setCloseError] = React.useState<string | null>(null)

  // Load settings to check backup requirement
  React.useEffect(() => {
    fetch('/api/admin/settings', { cache: 'no-store' })
      .then(async (r) => {
        const j = await r.json().catch(() => ({ ok: false }))
        if (!r.ok || !j.ok) throw new Error('settings_load_failed')
        return j
      })
      .then((j) => {
        const settings = j.settings ?? j.data
        if (settings?.reconConfig?.requireBackupBeforeClose) {
          setRequireBackup(true)
        }
      })
      .catch(() => setSettingsLoadFailed(true))
      .finally(() => setSettingsLoaded(true))
  }, [])

  const run = React.useCallback(async () => {
    if (requireBackup && !backupAcknowledged) {
      setCloseError('برای بستن دوره باید تهیه و نگهداری بک‌آپ را تأیید کنید.')
      return
    }
    setCloseError(null)
    setLoading(true)
    try {
      const r = await fetch('/api/admin/reconciliation/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period, backupAcknowledged })
      })
      const j = await r.json().catch(() => ({ ok: false }))
      if (!j.ok && j.error === 'backup_required') {
        setRequireBackup(true)
        setBackupAcknowledged(false)
        setCloseError(
          j.message ||
            'بک‌آپ قبل از بستن دوره الزامی است؛ پس از تهیه بک‌آپ، تأیید را فعال کنید.'
        )
        setData(null)
        return
      }
      if (!r.ok || !j.ok) {
        setCloseError(j.message || 'بستن دوره انجام نشد. دوباره تلاش کنید.')
        setData(null)
        return
      }
      setData(j)
      // Refresh logs after closing period
      await loadLogs()
    } catch {
      setCloseError('ارتباط با سرور برقرار نشد. دوباره تلاش کنید.')
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [period, requireBackup, backupAcknowledged])

  const loadLogs = React.useCallback(async () => {
    const r = await fetch('/api/admin/reconciliation', { cache: 'no-store' })
    const j = await r.json().catch(() => ({ ok: false }))
    if (j.ok) setLogs(j.logs)
  }, [])

  return (
    <main className="space-y-8">
      <h1 className="gradient-text heading-gold text-3xl font-bold">
        تسویه و بستن دوره
      </h1>
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <Select value={period} onValueChange={(v) => setPeriod(v as any)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">روزانه</SelectItem>
              <SelectItem value="monthly">ماهانه</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={run} disabled={loading || (requireBackup && !backupAcknowledged)}>
            {loading ? 'در حال محاسبه...' : 'اجرای بستن دوره'}
          </Button>
        </div>
        {requireBackup && (
          <div className="mt-3 space-y-2 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800/50 dark:bg-red-900/20">
            <div className="flex items-center gap-2 text-sm font-medium text-red-700 dark:text-red-400">
              ⚠️ بک‌آپ قبل از بستن دوره الزامی است
            </div>
            <p className="text-xs text-red-600 dark:text-red-400">
              قبل از بستن دوره، از اطلاعات سیستم بک‌آپ بگیرید و آن را در جای امن نگهداری کنید.
              بک‌آپ محلی روی همان سرور برای بحران کامل کافی نیست.
            </p>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-red-700 dark:text-red-400">
              <input
                type="checkbox"
                checked={backupAcknowledged}
                onChange={(e) => setBackupAcknowledged(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              تأیید می‌کنم که بک‌آپ تهیه و دانلود/ذخیره شده است.
            </label>
          </div>
        )}
        {settingsLoaded && settingsLoadFailed && !requireBackup && (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
            تنظیم الزام بک‌آپ بارگذاری نشد؛ هنگام بستن دوره، کنترل نهایی توسط سرور انجام می‌شود.
          </p>
        )}
        {closeError && (
          <p className="mt-3 text-sm text-red-600 dark:text-red-400" role="alert">
            {closeError}
          </p>
        )}
        {data && (
          <Card className="mt-4 p-4">
            <div className="text-sm">
              مجموع واریزها: {data.totals.deposits.toLocaleString('fa-IR')} ریال
            </div>
            <div className="text-sm">
              مجموع برداشت‌ها: {data.totals.withdrawals.toLocaleString('fa-IR')}{' '}
              ریال
            </div>
            <div className="text-sm">
              حجم معاملات (Qty): {data.totals.tradedQty.toLocaleString('fa-IR')}
            </div>
            <div className="text-sm">
              موجودی نقد فعلی: {data.totals.cashNow.toLocaleString('fa-IR')}{' '}
              ریال
            </div>
          </Card>
        )}
      </Card>
      <Card className="overflow-hidden p-0 dark:border-slate-700 dark:bg-[#0e203f]">
        <div className="p-4 text-base font-semibold">سوابق بستن دوره</div>
        <table className="w-full text-sm">
          <thead className="bg-muted dark:bg-slate-800/60 dark:text-slate-200">
            <tr>
              <th className="p-2 text-right">نوع</th>
              <th className="p-2 text-right">شروع</th>
              <th className="p-2 text-right">پایان</th>
              <th className="p-2 text-right">واریزها</th>
              <th className="p-2 text-right">برداشت‌ها</th>
              <th className="p-2 text-right">حجم معاملات</th>
              <th className="p-2 text-right">موجودی نقد</th>
              <th className="p-2 text-right">وضعیت</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="p-4 text-center text-muted-foreground"
                >
                  هیچ سابقه‌ای یافت نشد
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr
                  key={l.id}
                  className="border-t transition-colors hover:bg-muted/30 dark:border-slate-700 dark:hover:bg-slate-800/40"
                >
                  <td className="p-2">
                    {l.period === 'daily' ? 'روزانه' : 'ماهانه'}
                  </td>
                  <td className="p-2">
                    {new Date(l.start).toLocaleDateString('fa-IR')}
                  </td>
                  <td className="p-2">
                    {new Date(l.end).toLocaleDateString('fa-IR')}
                  </td>
                  <td className="p-2">
                    {Number(l.totals?.deposits || 0).toLocaleString('fa-IR')}{' '}
                    ریال
                  </td>
                  <td className="p-2">
                    {Number(l.totals?.withdrawals || 0).toLocaleString('fa-IR')}{' '}
                    ریال
                  </td>
                  <td className="p-2">
                    {Number(l.totals?.tradedQty || 0).toLocaleString('fa-IR')}
                  </td>
                  <td className="p-2">
                    {Number(l.totals?.cashNow || 0).toLocaleString('fa-IR')}{' '}
                    ریال
                  </td>
                  <td className="p-2">
                    {l.locked ? (
                      <span className="text-red-500 dark:text-red-400">
                        قفل شده
                      </span>
                    ) : (
                      <span className="text-muted-foreground">باز</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </main>
  )
}
