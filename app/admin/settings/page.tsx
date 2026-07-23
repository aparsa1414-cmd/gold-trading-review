'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { Label } from '@/components/ui/label'
import { showAdminApiError, showAdminApiSuccess } from '@/lib/admin-notify'

export default function AdminSettingsPage() {
  const { toast } = useToast()
  const [s, setS] = React.useState<any | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [debtMode, setDebtMode] = React.useState<
    'FROZEN_SUM' | 'MARK_TO_MARKET' | null
  >(null)
  const [debtModeSaving, setDebtModeSaving] = React.useState(false)
  const goSms = () => {
    window.location.href = '/admin/settings/sms'
  }
  const load = async () => {
    try {
      const r = await fetch('/api/admin/settings', { cache: 'no-store' })
      let j: any = {}
      try {
        j = await r.json()
      } catch {
        j = { ok: false, error: 'invalid_json' }
      }

      if (r.ok && j.ok) {
        setS(j.settings || j.data)
      } else {
        console.error('Failed to load settings:', { status: r.status, body: j })
        showAdminApiError(
          'settings',
          j.error || new Error('خطا در بارگذاری تنظیمات'),
          {
            status: r.status,
            onRetry: load,
            retryLabel: 'تلاش مجدد بارگذاری'
          }
        )
      }
    } catch (error) {
      console.error('Load error:', error)
      showAdminApiError('settings', error, {
        onRetry: load,
        retryLabel: 'تلاش مجدد بارگذاری'
      })
    }
  }
  React.useEffect(() => {
    load()
  }, [])

  const loadDebtMode = async () => {
    try {
      const r = await fetch('/api/admin/settings/debt-mode', {
        cache: 'no-store'
      })
      const j = await r.json().catch(() => ({ ok: false }))
      if (j.ok && j.mode) {
        setDebtMode(j.mode)
      }
    } catch (error) {
      console.error('Load debt mode error:', error)
    }
  }

  React.useEffect(() => {
    loadDebtMode()
  }, [])

  const saveDebtMode = async () => {
    if (!debtMode) return
    setDebtModeSaving(true)
    try {
      const r = await fetch('/api/admin/settings/debt-mode', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: debtMode })
      })
      const j = await r.json().catch(() => ({ ok: false }))

      if (r.ok && j.ok) {
        showAdminApiSuccess(
          'settings.debtMode',
          'روش محاسبه بدهی با موفقیت ذخیره شد'
        )
      } else {
        showAdminApiError(
          'settings.debtMode',
          j.error || new Error('خطا در ذخیره روش محاسبه بدهی'),
          {
            status: r.status
          }
        )
      }
    } catch (error) {
      console.error('Save debt mode error:', error)
      showAdminApiError('settings.debtMode', error)
    } finally {
      setDebtModeSaving(false)
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      // Include debtCalculationMode in the main save payload so the dropdown
      // value is not silently lost when the admin clicks the main "ذخیره" button.
      const payload = debtMode ? { ...s, debtCalculationMode: debtMode } : s
      const r = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const j = await r.json().catch(() => ({ ok: false }))

      if (r.ok && j.ok) {
        setS(j.settings || j.data)
        showAdminApiSuccess('settings', 'تنظیمات با موفقیت ذخیره شد')
      } else {
        showAdminApiError(
          'settings',
          j.error || new Error('خطا در ذخیره تنظیمات'),
          {
            status: r.status
          }
        )
      }
    } catch (error) {
      console.error('Save error:', error)
      showAdminApiError('settings', error)
    } finally {
      setSaving(false)
    }
  }

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const fd = new FormData()
    fd.append('file', f)
    try {
      const r = await fetch('/api/admin/settings/logo', {
        method: 'POST',
        body: fd
      })
      const j = await r.json().catch(() => ({ ok: false }))
      if (r.ok && j.ok) {
        setS(j.settings)
        showAdminApiSuccess('settings.media', 'لوگو با موفقیت به‌روزرسانی شد')
      } else {
        showAdminApiError(
          'settings.media',
          j.error || new Error('خطا در آپلود لوگو'),
          {
            status: r.status
          }
        )
      }
    } catch (error) {
      console.error('Logo upload error:', error)
      showAdminApiError('settings.media', error)
    }
  }

  const onLoginBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const fd = new FormData()
    fd.append('file', f)
    try {
      const r = await fetch('/api/admin/settings/login-bg', {
        method: 'POST',
        body: fd
      })
      const j = await r.json().catch(() => ({ ok: false }))
      if (r.ok && j.ok) {
        setS(j.settings)
        showAdminApiSuccess(
          'settings.media',
          'تصویر پس‌زمینه ورود با موفقیت به‌روزرسانی شد'
        )
      } else {
        showAdminApiError(
          'settings.media',
          j.error || new Error('خطا در آپلود تصویر پس‌زمینه'),
          {
            status: r.status
          }
        )
      }
    } catch (error) {
      console.error('Login background upload error:', error)
      showAdminApiError('settings.media', error)
    }
  }

  const onHeaderLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const fd = new FormData()
    fd.append('file', f)
    try {
      const r = await fetch('/api/admin/settings/header-logo', {
        method: 'POST',
        body: fd
      })
      const j = await r.json().catch(() => ({ ok: false }))
      if (r.ok && j.ok) {
        setS(j.settings)
        showAdminApiSuccess(
          'settings.media',
          'لوگوی هدر با موفقیت به‌روزرسانی شد'
        )
      } else {
        showAdminApiError(
          'settings.media',
          j.error || new Error('خطا در آپلود لوگوی هدر'),
          {
            status: r.status
          }
        )
      }
    } catch (error) {
      console.error('Header logo upload error:', error)
      showAdminApiError('settings.media', error)
    }
  }

  if (!s) return <main className="py-10 text-center">در حال بارگذاری...</main>

  const dashboardSections = s.customerDashboardSections ?? {
    overview: true,
    descriptions: true,
    products: true,
    pending: true,
    invoiceCard: true,
    transactionsLink: true,
    inventory: true
  }

  const toggleDashboardSection = (key: keyof typeof dashboardSections) => {
    const current = s.customerDashboardSections ?? dashboardSections
    setS({
      ...s,
      customerDashboardSections: {
        ...current,
        [key]: !current[key]
      }
    })
  }

  return (
    <main className="space-y-8">
      <h1 className="gradient-text heading-gold text-3xl font-bold">
        تنظیمات پلتفرم
      </h1>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">برندینگ</h2>
          <div className="space-y-1">
            <label className="text-sm">نام بیرون سایت</label>
            <Input
              value={s.publicSiteName ?? s.siteNameFa ?? s.siteName ?? ''}
              onChange={(e) => setS({ ...s, publicSiteName: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              این نام در بخش کاربری و صفحات عمومی نمایش داده می‌شود
            </p>
          </div>
          <div className="space-y-1">
            <label className="text-sm">نام داخل سایت (ادمین)</label>
            <Input
              value={s.internalSiteName ?? ''}
              onChange={(e) => setS({ ...s, internalSiteName: e.target.value })}
              placeholder="در صورت خالی از نام بیرون استفاده می‌شود"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm">لوگو</label>
            <div className="flex items-center gap-3">
              {s.logoUrl && (
                <img
                  src={s.logoUrl}
                  alt="logo"
                  className="h-10 rounded-lg object-cover"
                />
              )}
              <Input type="file" accept="image/*" onChange={onLogo} />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-sm">لوگوی هدر</label>
            <div className="flex items-center gap-3">
              {s.headerLogoUrl && (
                <img
                  src={s.headerLogoUrl}
                  alt="header logo"
                  className="h-10 rounded-lg object-cover"
                />
              )}
              <Input type="file" accept="image/*" onChange={onHeaderLogo} />
            </div>
            <p className="text-xs text-muted-foreground">
              لوگوی کوچک برای نمایش در هدر پنل‌های مشتری و ادمین
            </p>
          </div>
          <div className="space-y-1">
            <label className="text-sm">تصویر پس‌زمینه صفحات ورود</label>
            <div className="flex items-center gap-3">
              {s.loginBackgroundUrl && (
                <img
                  src={s.loginBackgroundUrl}
                  alt="login background"
                  className="h-20 w-32 rounded-lg border object-cover"
                />
              )}
              <Input type="file" accept="image/*" onChange={onLoginBg} />
            </div>
            <p className="text-xs text-muted-foreground">
              تصویری زیبا و حرفه‌ای برای صفحات ورود مشتریان و ادمین انتخاب کنید
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-sm">رنگ اصلی</label>
              <Input
                type="color"
                value={s.primaryColor ?? '#0b3b91'}
                onChange={(e) => setS({ ...s, primaryColor: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm">رنگ ثانویه</label>
              <Input
                type="color"
                value={s.secondaryColor ?? '#d4af37'}
                onChange={(e) => setS({ ...s, secondaryColor: e.target.value })}
              />
            </div>
          </div>
          <div className="mt-3 space-y-1 border-t pt-2">
            <label className="text-sm">عنوان سربرگ صورتحساب / گزارش حساب</label>
            <Input
              value={s.invoiceHeaderTitle ?? ''}
              onChange={(e) =>
                setS({ ...s, invoiceHeaderTitle: e.target.value })
              }
              placeholder="مثلاً: صورتحساب مشتری - نام طلافروشی شما"
            />
            <p className="text-xs text-muted-foreground">
              این متن در بالای خروجی PDF صورتحساب مشتری (گزارش تراکنش‌ها) نمایش
              داده می‌شود.
            </p>
          </div>
        </Card>
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">تنظیمات فرم خرید/فروش</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">
                انتخاب طرح فرم خرید/فروش
              </label>
              <div className="space-y-3">
                {/* Design 1 Option */}
                <div
                  className={`cursor-pointer rounded-lg border p-3 transition-all ${
                    (s.buyFormDesign ?? 'design1') === 'design1'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 hover:border-gray-300 dark:border-slate-700'
                  }`}
                  onClick={() => setS({ ...s, buyFormDesign: 'design1' })}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        (s.buyFormDesign ?? 'design1') === 'design1'
                          ? 'border-blue-600 bg-blue-600'
                          : 'border-gray-300'
                      }`}
                    >
                      {(s.buyFormDesign ?? 'design1') === 'design1' && (
                        <div className="h-2 w-2 rounded-full bg-white"></div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">طرح اول (فعلی)</div>
                      <div className="text-xs text-muted-foreground">
                        دکمه‌های خرید و فروش در بالا + فرم جزئیات
                      </div>
                    </div>
                  </div>
                </div>

                {/* Design 2 Option */}
                <div
                  className={`cursor-pointer rounded-lg border p-3 transition-all ${
                    s.buyFormDesign === 'design2'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 hover:border-gray-300 dark:border-slate-700'
                  }`}
                  onClick={() => setS({ ...s, buyFormDesign: 'design2' })}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        s.buyFormDesign === 'design2'
                          ? 'border-blue-600 bg-blue-600'
                          : 'border-gray-300'
                      }`}
                    >
                      {s.buyFormDesign === 'design2' && (
                        <div className="h-2 w-2 rounded-full bg-white"></div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">طرح دوم</div>
                      <div className="text-xs text-muted-foreground">
                        کارت‌های تمام‌عرض خرید/فروش + نمایش قیمت و فیلدها در زیر
                      </div>
                    </div>
                  </div>
                </div>

                {/* Design 3 Option */}
                <div
                  className={`cursor-pointer rounded-lg border p-3 transition-all ${
                    s.buyFormDesign === 'design3'
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 hover:border-gray-300 dark:border-slate-700'
                  }`}
                  onClick={() => setS({ ...s, buyFormDesign: 'design3' })}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        s.buyFormDesign === 'design3'
                          ? 'border-blue-600 bg-blue-600'
                          : 'border-gray-300'
                      }`}
                    >
                      {s.buyFormDesign === 'design3' && (
                        <div className="h-2 w-2 rounded-full bg-white"></div>
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium">طرح سوم (مدرن) 🌟</div>
                      <div className="text-xs text-muted-foreground">
                        Segmented Buttons + کاروسل محصولات + محاسبه قیمت کامل
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                طرح فرم خرید و فروش را که به مشتریان نمایش داده می‌شود انتخاب
                کنید
              </p>
            </div>

            {/* Mesghal → Gram display toggle */}
            <div className="space-y-2 rounded-lg border border-dashed border-amber-200 p-3 dark:border-amber-800/50">
              <label className="text-sm font-semibold">
                نمایش و محاسبه کالاهای مثقالی به گرم
              </label>
              <p className="text-xs text-muted-foreground">
                اگر فعال باشد، برای کالاهایی که واحدشان «مثقال» است، ورودی و
                نمایش قیمت/وزن به گرم انجام می‌شود و سیستم مقدار را بر اساس
                ضریب تبدیل، به مثقال برمی‌گرداند.
              </p>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={!!s.misqalConversionEnabled}
                  onChange={(e) =>
                    setS({ ...s, misqalConversionEnabled: e.target.checked })
                  }
                />
                <span>فعال‌سازی تبدیل خودکار مثقال به گرم</span>
              </label>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">
                  ضریب تبدیل هر مثقال به گرم
                </label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  max="100"
                  value={s.misqalToGramFactor ?? 4.608}
                  disabled={!s.misqalConversionEnabled}
                  onChange={(e) =>
                    setS({
                      ...s,
                      misqalToGramFactor: Number(e.target.value) || 0
                    })
                  }
                />
                <p className="text-[11px] text-muted-foreground">
                  مقدار پیش‌فرض: 4.608 گرم. فقط روی کالاهایی که واحدشان مثقال
                  است اعمال می‌شود.
                </p>
              </div>
            </div>
          </div>
        </Card>
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">نمایش بخش‌های داشبورد مشتری</h2>
          <p className="text-xs text-muted-foreground">
            در این قسمت می‌توانید مشخص کنید کدام بخش‌های داشبورد در پنل مشتری
            نمایش داده شوند. خاموش کردن هر گزینه فقط روی UI مشتری تأثیر می‌گذارد
            و روی محاسبات مالی و لاگ‌ها اثری ندارد.
          </p>
          <div className="mt-2 space-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!dashboardSections.overview}
                onChange={() => toggleDashboardSection('overview')}
              />
              <span>خلاصه وضعیت مالی (کارت‌های بالای داشبورد)</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!dashboardSections.descriptions}
                onChange={() => toggleDashboardSection('descriptions')}
              />
              <span>متن توضیحات و راهنمای داشبورد</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!dashboardSections.products}
                onChange={() => toggleDashboardSection('products')}
              />
              <span>بخش محصولات قابل معامله</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!dashboardSections.pending}
                onChange={() => toggleDashboardSection('pending')}
              />
              <span>
                بخش درخواست‌ها و عملیات در انتظار (واریز، برداشت، حواله،
                سفارشات)
              </span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!dashboardSections.invoiceCard}
                onChange={() => toggleDashboardSection('invoiceCard')}
              />
              <span>کارت «صورتحساب حساب» روی داشبورد</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!dashboardSections.transactionsLink}
                onChange={() => toggleDashboardSection('transactionsLink')}
              />
              <span>کارت لینک «موجودی و گزارش تراکنش‌ها»</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!dashboardSections.inventory}
                onChange={() => toggleDashboardSection('inventory')}
              />
              <span>بخش «موجودی محصولات» (ریز موجودی طلا به تفکیک)</span>
            </label>
          </div>
        </Card>
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">محاسبه بدهی</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                روش محاسبه بدهی مشتریان
              </Label>
              <select
                value={debtMode ?? 'FROZEN_SUM'}
                onChange={(e) =>
                  setDebtMode(e.target.value as 'FROZEN_SUM' | 'MARK_TO_MARKET')
                }
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                disabled={debtMode === null}
              >
                <option value="FROZEN_SUM">
                  حالت بدهی نقدی (بر اساس مانده‌ی نقدی منفی)
                </option>
                <option value="MARK_TO_MARKET">
                  حالت ارزش بازار طلا (تعهد شما به مشتری بر اساس قیمت روز)
                </option>
              </select>
              <p className="text-xs text-muted-foreground">
                در حالت{' '}
                <span className="font-semibold">بدهی نقدی (FROZEN_SUM)</span>،
                بدهی فقط زمانی محاسبه می‌شود که موجودی نقدی مشتری منفی باشد و
                عدد بدهی دقیقاً برابر قدر مطلق مانده‌ی نقدی است.
              </p>
              <p className="text-xs text-muted-foreground">
                در حالت{' '}
                <span className="font-semibold">
                  ارزش بازار طلا (MARK_TO_MARKET)
                </span>
                ، عدد نمایش‌داده‌شده در داشبورد مشتری نشان می‌دهد اگر مشتری همین
                الان تمام موجودی طلای مثبت خود را به قیمت فروش روز به شما
                بفروشد، چه مبلغی دریافت می‌کند (این عدد «بدهی نقدی» نیست، بلکه
                تعهد بالقوه‌ی شما به مشتری است).
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-400">
                تغییر این تنظیم روی نحوه نمایش «بدهی / ارزش طلا» در داشبورد و
                صورتحساب تمام مشتریان تأثیر می‌گذارد؛ قبل از تغییر، تیم مالی را
                مطلع کنید.
              </p>
            </div>
            <Button
              onClick={saveDebtMode}
              disabled={debtModeSaving || debtMode === null}
              variant="default"
              size="sm"
            >
              {debtModeSaving ? 'در حال ذخیره...' : 'ذخیره روش محاسبه بدهی'}
            </Button>
          </div>
        </Card>
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">حالت خرید نقدی / اعتباری</h2>
          <div className="space-y-3">
            <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 p-3 dark:border-amber-600/50 dark:bg-amber-900/10">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={!!s.enableCashPurchaseMode}
                  onChange={(e) =>
                    setS({ ...s, enableCashPurchaseMode: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <div>
                  <span className="text-sm font-medium">
                    فعال‌سازی حالت خرید نقدی
                  </span>
                  <p className="text-xs text-muted-foreground">
                    با فعال کردن این گزینه، مشتریان هنگام خرید می‌توانند بین
                    پرداخت از موجودی نقدی یا خرید اعتباری انتخاب کنند.
                  </p>
                </div>
              </label>
            </div>
            <p className="text-xs text-amber-600 dark:text-amber-400">
              در حال حاضر این تنظیم فقط روی طرح اول (design1) اعمال می‌شود.
              برای ذخیره از دکمه «ذخیره» پایین صفحه استفاده کنید.
            </p>
          </div>
        </Card>
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">تنظیمات انقضای درخواست‌ها</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                ⏱ مدت اعتبار معاملات (دقیقه)
              </Label>
              <Input
                type="number"
                min={1}
                max={60}
                value={s?.tradeRequestExpiryMinutes ?? 5}
                onChange={(e) =>
                  setS({
                    ...s,
                    tradeRequestExpiryMinutes: Math.max(1, parseInt(e.target.value) || 5)
                  })
                }
                className="w-32"
              />
              <p className="text-xs text-muted-foreground">
                پس از این مدت، معامله منقضی می‌شود و قابل تایید نخواهد بود.
              </p>
            </div>
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={s?.showExpiredRequestsInAdmin ?? true}
                  onChange={(e) =>
                    setS({ ...s, showExpiredRequestsInAdmin: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm">نمایش معاملات منقضی در داشبورد ادمین</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={s?.showExpiredRequestsToCustomer ?? true}
                  onChange={(e) =>
                    setS({ ...s, showExpiredRequestsToCustomer: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm">نمایش معاملات منقضی به مشتری</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={s?.autoDeleteExpiredRequests ?? true}
                  onChange={(e) =>
                    setS({ ...s, autoDeleteExpiredRequests: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm">حذف خودکار معاملات منقضی</span>
              </label>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                🗑 مدت نگه‌داری قبل از حذف (ساعت)
              </Label>
              <Input
                type="number"
                min={1}
                max={720}
                value={s?.expiredRequestRetentionHours ?? 24}
                onChange={(e) =>
                  setS({
                    ...s,
                    expiredRequestRetentionHours: Math.max(1, parseInt(e.target.value) || 24)
                  })
                }
                className="w-32"
              />
              <p className="text-xs text-muted-foreground">
                معاملات منقضی پس از این مدت به‌طور خودکار حذف می‌شوند (در صورت فعال بودن حذف خودکار).
              </p>
            </div>
          </div>
        </Card>
        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">سایر</h2>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={s.maintenanceMode ?? false}
                  onChange={(e) =>
                    setS({ ...s, maintenanceMode: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm">حالت تعمیرات (Maintenance Mode)</span>
              </label>
              <p className="text-xs text-muted-foreground">
                وقتی فعال باشد، کاربران عادی نمی‌توانند از سامانه استفاده کنند
              </p>
            </div>
            <div className="space-y-2 border-t pt-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={s.reconConfig?.lockOnClose ?? false}
                  onChange={(e) =>
                    setS({
                      ...s,
                      reconConfig: {
                        ...(s.reconConfig ?? {}),
                        lockOnClose: e.target.checked
                      }
                    })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm">قفل خودکار پس از بستن دوره (Lock on Close)</span>
              </label>
              <p className="text-xs text-muted-foreground">
                اگر فعال باشد، پس از ثبت بستن روزانه/ماهانه، دوره مربوطه قفل می‌شود و
                تراکنش جدیدی برای آن دوره ثبت نمی‌شود. این تنظیم برای جلوگیری از تغییر
                صورت‌های مالی پس از بسته شدن دوره کاربرد دارد.
              </p>
            </div>
            <div className="space-y-2 border-t pt-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={s.reconConfig?.requireBackupBeforeClose ?? false}
                  onChange={(e) =>
                    setS({
                      ...s,
                      reconConfig: {
                        ...(s.reconConfig ?? {}),
                        requireBackupBeforeClose: e.target.checked
                      }
                    })
                  }
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm">الزام بک‌آپ قبل از بستن دوره (Require Backup before Close)</span>
              </label>
              <p className="text-xs text-muted-foreground">
                اگر فعال باشد، قبل از بستن دوره روزانه یا ماهانه، ادمین باید تأیید کند
                که بک‌آپ گرفته و در جای امن ذخیره شده است.
              </p>
            </div>
          </div>
        </Card>
      </div>
      <div className="flex gap-2">
        <Button onClick={save} disabled={saving} variant="default">
          {saving ? 'در حال ذخیره...' : 'ذخیره'}
        </Button>
        <Button onClick={goSms} variant="outline">
          تنظیمات پیامک
        </Button>
      </div>
    </main>
  )
}
