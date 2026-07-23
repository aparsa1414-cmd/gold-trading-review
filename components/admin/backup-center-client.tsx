'use client'

import * as React from 'react'
import {
  AlertTriangle,
  Archive,
  Clock3,
  Database,
  HardDrive,
  Download,
  RefreshCw,
  ShieldAlert
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'

type BackupWarning = {
  code: string
  message: string
}

type BackupMetadata = {
  filename: string
  type: 'database' | 'uploads'
  createdAt: string
  sizeBytes: number
  sizeHuman: string
  encrypted: boolean
  storage: 'local'
}

type BackupManifestEncryption = {
  enabled: boolean
  algorithm: string
  recipientConfigured: boolean
  databaseEncrypted: boolean
  uploadsEncrypted: boolean
}

type BackupStatus = {
  latestBackupAt: string | null
  latestDatabaseBackupAt: string | null
  latestOlderThan24h: boolean
  totalCount: number
  totalSizeBytes: number
  totalSizeHuman: string
  encrypted: boolean
  encryption?: BackupManifestEncryption
  offsiteCopy: false
  automaticBackupConfigured: 'configured' | 'unknown'
  backupAutomation?: {
    configured: boolean
    lastRunAt: string | null
    lastRunOk: boolean | null
    source: 'manifest' | 'unknown'
  }
  storage: 'local'
  warnings: BackupWarning[]
}

type BackupListResponse = {
  ok: boolean
  backups?: BackupMetadata[]
  configured?: boolean
  warnings?: BackupWarning[]
  error?: string
}

type BackupStatusResponse = {
  ok: boolean
  status?: BackupStatus
  error?: string
}

const WARNING_TEXT: Record<string, string> = {
  LOCAL_ONLY:
    'بک‌آپ‌ها فقط روی همین سرور هستند و در صورت خرابی سرور ممکن است از دست بروند.',
  NOT_ENCRYPTED: 'بک‌آپ‌ها رمزنگاری‌شده گزارش نشده‌اند.',
  AUTOMATION_UNKNOWN:
    'وضعیت cron/اجرای خودکار از داخل برنامه قابل اثبات نیست.',
  BACKUP_STATUS_INVALID:
    'فایل وضعیت اجرای بک‌آپ معتبر نیست؛ گزارش سرور و تنظیمات cron را بررسی کنید.',
  BACKUP_DIR_MISSING: 'پوشه بک‌آپ پیدا نشد.',
  BACKUP_DIR_UNREADABLE: 'برنامه به پوشه بک‌آپ دسترسی خواندن ندارد.',
  ENCRYPTION_FAILED: 'رمزنگاری بک‌آپ در آخرین اجرا با خطا مواجه شد. وضعیت age و کلید عمومی بک‌آپ را بررسی کنید.'
}

const WARNING_TITLE: Record<string, string> = {
  NO_BACKUPS: 'بک‌آپی یافت نشد',
  NO_DATABASE_BACKUP: 'بک‌آپ دیتابیس یافت نشد',
  BACKUP_STALE: 'بک‌آپ دیتابیس قدیمی است',
  LOCAL_ONLY: 'نگهداری فقط روی سرور محلی',
  NOT_ENCRYPTED: 'بک‌آپ بدون رمزنگاری',
  BACKUP_DIR_MISSING: 'پوشه بک‌آپ موجود نیست',
  BACKUP_DIR_UNREADABLE: 'پوشه بک‌آپ قابل خواندن نیست',
  LOCAL_SIZE_LARGE: 'حجم بک‌آپ‌های محلی زیاد است',
  AUTOMATION_UNKNOWN: 'وضعیت اجرای خودکار نامشخص است',
  BACKUP_STATUS_INVALID: 'وضعیت اجرای بک‌آپ نامعتبر است',
  ENCRYPTION_FAILED: 'خطا در رمزنگاری بک‌آپ'
}

const HIGH_PRIORITY_WARNINGS = new Set([
  'NO_BACKUPS',
  'NO_DATABASE_BACKUP',
  'BACKUP_STALE',
    'BACKUP_DIR_MISSING',
    'BACKUP_DIR_UNREADABLE',
    'BACKUP_STATUS_INVALID'
])

function formatDate(value: string | null): string {
  if (!value) return 'ثبت نشده'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'نامشخص'
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date)
}

function mergeWarnings(...groups: BackupWarning[][]): BackupWarning[] {
  const warnings = new Map<string, BackupWarning>()
  for (const group of groups) {
    for (const item of group) {
      if (item?.code && !warnings.has(item.code)) warnings.set(item.code, item)
    }
  }
  return Array.from(warnings.values())
}

function SummaryCard({
  title,
  value,
  detail,
  icon: Icon
}: {
  title: string
  value: string
  detail?: string
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 break-words text-lg font-bold text-slate-800 dark:text-white">
            {value}
          </p>
          {detail && (
            <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          )}
        </div>
        <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          <Icon className="size-5" />
        </div>
      </div>
    </Card>
  )
}

export function BackupCenterClient({ role }: { role?: string }) {
  const { toast } = useToast()
  const [backups, setBackups] = React.useState<BackupMetadata[]>([])
  const [status, setStatus] = React.useState<BackupStatus | null>(null)
  const [warnings, setWarnings] = React.useState<BackupWarning[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [downloading, setDownloading] = React.useState<string | null>(null)

  async function handleDownload(filename: string) {
    setDownloading(filename)
    try {
      const res = await fetch(`/api/admin/backups/${encodeURIComponent(filename)}/download`)
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: '' }))
        if (res.status === 403) {
          toast({ title: 'خطا', description: 'فقط مدیرکل امکان دانلود بک‌آپ را دارد.', variant: 'destructive' as any })
        } else {
          toast({ title: 'خطا', description: body.error || 'خطا در دانلود', variant: 'destructive' as any })
        }
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast({ title: 'موفق', description: 'فایل بک‌آپ با موفقیت دانلود شد. این فایل شامل اطلاعات حساس مالی و مشتریان است. آن را فقط در محل امن نگهداری کنید.' })
    } catch {
      toast({ title: 'خطا', description: 'خطا در ارتباط با سرور', variant: 'destructive' as any })
    } finally {
      setDownloading(null)
    }
  }

  const loadData = React.useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const [statusResponse, listResponse] = await Promise.all([
        fetch('/api/admin/backups/status', { cache: 'no-store' }),
        fetch('/api/admin/backups', { cache: 'no-store' })
      ])

      const [statusBody, listBody] = (await Promise.all([
        statusResponse.json().catch(() => ({ ok: false })),
        listResponse.json().catch(() => ({ ok: false }))
      ])) as [BackupStatusResponse, BackupListResponse]

      if (
        statusResponse.status === 401 ||
        statusResponse.status === 403 ||
        listResponse.status === 401 ||
        listResponse.status === 403
      ) {
        setBackups([])
        setStatus(null)
        setWarnings([])
        setError('شما دسترسی لازم برای مشاهده بک‌آپ‌ها را ندارید.')
        return
      }

      if (
        !statusResponse.ok ||
        !listResponse.ok ||
        !statusBody.ok ||
        !statusBody.status ||
        !listBody.ok
      ) {
        throw new Error('backup_center_load_failed')
      }

      const safeBackups = Array.isArray(listBody.backups) ? listBody.backups : []
      const listWarnings = Array.isArray(listBody.warnings)
        ? listBody.warnings
        : []
      const statusWarnings = Array.isArray(statusBody.status.warnings)
        ? statusBody.status.warnings
        : []

      setBackups(safeBackups)
      setStatus(statusBody.status)
      setWarnings(mergeWarnings(statusWarnings, listWarnings))
    } catch {
      setBackups([])
      setStatus(null)
      setWarnings([])
      setError('بارگذاری وضعیت بک‌آپ‌ها انجام نشد. دوباره تلاش کنید.')
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadData()
  }, [loadData])

  const securityStatus = status
    ? status.encrypted
      ? 'رمزنگاری‌شده'
      : status.encryption?.recipientConfigured
        ? 'نیازمند بررسی'
        : 'محلی و رمزنگاری‌نشده'
    : 'نامشخص'

  return (
    <main className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="gradient-text heading-gold text-3xl font-bold">
            مدیریت بک‌آپ
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            این بخش فقط برای مشاهده وضعیت و فهرست بک‌آپ‌های مجاز است و هیچ عملیات بازیابی یا تغییری انجام نمی‌دهد.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadData()}
          disabled={loading}
        >
          <RefreshCw className={loading ? 'size-4 animate-spin' : 'size-4'} />
          تلاش مجدد
        </Button>
      </div>

      {error && (
        <Card
          className="border-red-200 bg-red-50 p-4 dark:border-red-800/60 dark:bg-red-950/20"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-red-600 dark:text-red-400" />
            <div className="space-y-3">
              <p className="text-sm font-medium text-red-800 dark:text-red-300">
                {error}
              </p>
              <Button variant="outline" size="sm" onClick={() => void loadData()}>
                تلاش مجدد
              </Button>
            </div>
          </div>
        </Card>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-busy="true">
          {Array.from({ length: 5 }).map((_, index) => (
            <Card key={index} className="h-28 animate-pulse bg-muted/50 p-4" />
          ))}
        </div>
      ) : status ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard
            title="آخرین بک‌آپ"
            value={formatDate(status.latestBackupAt)}
            icon={Clock3}
          />
          <SummaryCard
            title="آخرین بک‌آپ دیتابیس"
            value={formatDate(status.latestDatabaseBackupAt)}
            detail={status.latestOlderThan24h ? 'قدیمی‌تر از ۲۴ ساعت' : undefined}
            icon={Database}
          />
          <SummaryCard
            title="تعداد بک‌آپ‌ها"
            value={status.totalCount.toLocaleString('fa-IR')}
            icon={Archive}
          />
          <SummaryCard
            title="حجم کل بک‌آپ‌های مجاز"
            value={status.totalSizeHuman}
            icon={HardDrive}
          />
          <SummaryCard
            title="وضعیت امنیتی"
            value={securityStatus}
            detail={status.encrypted ? 'بک‌آپ‌های رمزنگاری‌شده با age' : 'رمزنگاری و نگهداری خارج از سرور تأیید نشده است'}
            icon={ShieldAlert}
          />
        </div>
      ) : null}

      {!loading && status && (
        <Card className="p-4">
          <h2 className="text-base font-semibold">وضعیت اجرای خودکار</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-sm text-muted-foreground">اجرای خودکار</p>
              <p className="mt-1 font-semibold">
                {status.automaticBackupConfigured === 'configured'
                  ? 'تأیید شده'
                  : 'نامشخص'}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">آخرین اجرای اسکریپت بک‌آپ</p>
              <p className="mt-1 font-semibold">
                {formatDate(status.backupAutomation?.lastRunAt ?? null)}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">نتیجه آخرین اجرا</p>
              <p className="mt-1 font-semibold">
                {status.backupAutomation?.lastRunOk === true
                  ? 'موفق'
                  : status.backupAutomation?.lastRunOk === false
                    ? 'ناموفق'
                    : 'نامشخص'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {!loading && status?.encryption && (
        <Card className="p-4">
          <h2 className="text-base font-semibold">وضعیت رمزنگاری بک‌آپ</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-sm text-muted-foreground">الگوریتم رمزنگاری</p>
              <p className="mt-1 font-semibold">{status.encryption.algorithm || 'نامشخص'}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">بک‌آپ دیتابیس</p>
              <p className="mt-1 font-semibold">
                {status.encryption.databaseEncrypted
                  ? 'رمزنگاری‌شده'
                  : 'رمزنگاری نشده'}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">بک‌آپ فایل‌های آپلودی</p>
              <p className="mt-1 font-semibold">
                {status.encryption.uploadsEncrypted
                  ? 'رمزنگاری‌شده'
                  : 'رمزنگاری نشده'}
              </p>
            </div>
          </div>
        </Card>
      )}

      {!loading && role === 'SUPER_ADMIN' && (
        <Card className="border-amber-200 bg-amber-50 p-4 dark:border-amber-800/60 dark:bg-amber-950/20">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <p className="text-sm text-amber-800 dark:text-amber-300">
              فایل‌های بک‌آپ شامل اطلاعات حساس مالی و مشتریان هستند. پس از دانلود، آن‌ها را فقط در محل امن نگهداری کنید.
            </p>
          </div>
        </Card>
      )}

      {!loading && !error && warnings.length > 0 && (
        <section className="space-y-3" aria-labelledby="backup-warnings-title">
          <h2 id="backup-warnings-title" className="text-lg font-semibold">
            هشدارهای بک‌آپ
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {warnings.map((item) => {
              const highPriority = HIGH_PRIORITY_WARNINGS.has(item.code)
              return (
                <div
                  key={item.code}
                  className={
                    highPriority
                      ? 'rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-800/60 dark:bg-red-950/20 dark:text-red-300'
                      : 'rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/20 dark:text-amber-200'
                  }
                  role="status"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">
                        {WARNING_TITLE[item.code] || 'هشدار بک‌آپ'}
                      </p>
                      <p className="mt-1 text-sm">
                        {WARNING_TEXT[item.code] || item.message}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {!loading && !error && (
        <Card className="overflow-hidden p-0">
          <div className="border-b p-4 dark:border-slate-700">
            <h2 className="font-semibold">فهرست بک‌آپ‌های مجاز</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              فقط فایل‌های فشرده دیتابیس و فایل‌های آپلودی تأییدشده نمایش داده می‌شوند.
            </p>
          </div>
          {backups.length === 0 ? (
            <div className="py-12 text-center">
              <Archive className="mx-auto size-10 text-muted-foreground/60" />
              <p className="mt-3 text-sm text-muted-foreground">
                هیچ بک‌آپ مجازی برای نمایش وجود ندارد.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-muted/70 text-muted-foreground dark:bg-slate-800/60">
                  <tr>
                    <th className="p-3 text-right">نام فایل</th>
                    <th className="p-3 text-right">نوع</th>
                    <th className="p-3 text-right">تاریخ</th>
                    <th className="p-3 text-right">حجم</th>
                    <th className="p-3 text-right">رمزنگاری</th>
                    <th className="p-3 text-right">محل نگهداری</th>
                    {role === 'SUPER_ADMIN' && <th className="p-3 text-right">عملیات</th>}
                  </tr>
                </thead>
                <tbody>
                  {backups.map((backup) => (
                    <tr
                      key={backup.filename}
                      className="border-t dark:border-slate-700"
                    >
                      <td className="p-3 font-mono text-xs" dir="ltr">
                        {backup.filename}
                      </td>
                      <td className="p-3">
                        {backup.type === 'database' ? 'دیتابیس' : 'فایل‌های آپلودی'}
                      </td>
                      <td className="p-3">{formatDate(backup.createdAt)}</td>
                      <td className="p-3">{backup.sizeHuman}</td>
                      <td className={`p-3 ${backup.encrypted ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                        {backup.encrypted ? 'رمزنگاری‌شده' : 'رمزنگاری نشده'}
                      </td>
                      <td className="p-3">
                        {backup.storage === 'local' ? 'محلی' : 'نامشخص'}
                      </td>
                      {role === 'SUPER_ADMIN' && (
                        <td className="p-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleDownload(backup.filename)}
                            disabled={downloading === backup.filename}
                          >
                            <Download className="ml-1 size-4" />
                            {downloading === backup.filename ? 'در حال دانلود...' : 'دانلود'}
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </main>
  )
}
