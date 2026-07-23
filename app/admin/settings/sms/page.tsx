'use client'
import * as React from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MELIPAYAMAK_PATTERNS, PATTERN_REGISTRY_BY_KEY } from '@/lib/sms-pattern-registry'

function defaultCfg(): any {
  return {
    enabled: true,
    activeProvider: 'MELIPAYAMAK',
    emergencyOtpBypassWhenDisabled: false,
    disabledReason: '',
    providers: {
      MELIPAYAMAK: {
        enabled: false,
        usernameSet: false,
        passwordSet: false,
        templates: {},
      },
      SMSIR: { enabled: true, apiKeySet: false, templates: {} },
      KAVENEGAR: { enabled: true, apiKeySet: false, templates: {} },
      GHASEDAK: { enabled: true, apiKeySet: false, templates: {} },
    },
    provider: 'SMSIR',
    failover: 'KAVENEGAR',
    sender: '',
    templates: { VERIFY: { name: 'Code', id: '' } },
    limits: { windowStart: '08:00', windowEnd: '22:00', perUserPerDay: 10, emergencyOverride: true },
    credentials: {},
    costs: { perSms: 0, monthlyBudget: 0, alertAt: 0.8 },
    blacklist: [],
  }
}

export default function AdminSmsSettingsPage() {
  const [cfg, setCfg] = React.useState<any>(defaultCfg())
  const [saving, setSaving] = React.useState(false)
  const [msg, setMsg] = React.useState<string | null>(null)
  const [diagnostic, setDiagnostic] = React.useState<any | null>(null)
  const [activeTab, setActiveTab] = React.useState<'melipayamak' | 'providers'>('melipayamak')

  const load = async () => {
    const r = await fetch('/api/admin/settings/sms', { cache: 'no-store' })
    const j = await r.json().catch(() => ({ ok: false }))
    if (j.ok) {
      const merged = { ...defaultCfg(), ...j.smsConfig }
      setCfg(merged)
    }
  }

  React.useEffect(() => { load() }, [])

  const save = async () => {
    setSaving(true)
    const payload = { ...cfg }

    // Clean disabledReason when not in bypass mode
    if (!payload.emergencyOtpBypassWhenDisabled) {
      delete payload.disabledReason
    }

    const r = await fetch('/api/admin/settings/sms', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const j = await r.json().catch(() => ({ ok: false }))
    setSaving(false)
    if (j.ok) {
      setMsg('ذخیره شد')
      if (j.smsConfig) setCfg({ ...defaultCfg(), ...j.smsConfig })
    } else {
      setMsg(j.details || 'ذخیره ناموفق')
    }
    setTimeout(() => setMsg(null), 3000)
  }

  const loadStats = async () => {
    const r = await fetch('/api/admin/settings/sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'stats' }),
    })
    const j = await r.json().catch(() => ({ ok: false }))
    if (j.ok) setDiagnostic({ ...(diagnostic ?? {}), stats: j })
  }

  const loadBalances = async () => {
    const r = await fetch('/api/admin/settings/sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'balances' }),
    })
    const j = await r.json().catch(() => ({ ok: false }))
    if (j.ok) setDiagnostic({ ...(diagnostic ?? {}), balances: j.results })
  }

  const update = (path: string, value: any) => {
    setCfg((prev: any) => {
      const parts = path.split('.')
      const copy = JSON.parse(JSON.stringify(prev))
      let cur = copy
      for (let i = 0; i < parts.length - 1; i++) {
        if (!cur[parts[i]]) cur[parts[i]] = {}
        cur = cur[parts[i]]
      }
      cur[parts[parts.length - 1]] = value
      return copy
    })
  }

  const meliTemplate = (key: string): string => cfg.providers?.MELIPAYAMAK?.templates?.[key]?.providerTemplateId ?? ''
  const setMeliTemplate = (key: string, val: string) => {
    update(`providers.MELIPAYAMAK.templates.${key}.providerTemplateId`, val || null)
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setMsg('متن کپی شد')
    setTimeout(() => setMsg(null), 1500)
  }

  const bypassActive = cfg.emergencyOtpBypassWhenDisabled === true

  return (
    <main className="space-y-6">
      <h1 className="gradient-text text-3xl font-bold">تنظیمات پیامک</h1>
      {msg && (
        <div
          className={`text-sm font-medium ${msg === 'ذخیره شد' || msg === 'متن کپی شد' ? 'text-green-600' : 'text-red-600'}`}
        >
          {msg}
        </div>
      )}

      {/* ── Emergency bypass warning ── */}
      {bypassActive && (
        <Card className="border-red-500 bg-red-50 p-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-xl">⚠️</span>
            <div>
              <h3 className="font-bold text-red-700">حالت اضطراری فعال است</h3>
              <p className="mt-1 text-sm text-red-600">
                پیامک غیرفعال است. تمام عملیات‌های نیازمند کد تایید بدون OTP انجام می‌شوند.
              </p>
              {cfg.disabledReason && (
                <p className="mt-1 text-sm text-red-600">
                  دلیل: {cfg.disabledReason}
                </p>
              )}
              {cfg.disabledAt && (
                <p className="mt-1 text-xs text-red-500">
                  فعال‌سازی: {new Date(cfg.disabledAt).toLocaleString('fa-IR')}
                </p>
              )}
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ── Column 1: Master settings + MeliPayamak ── */}
        <div className="space-y-4">
          {/* Master toggle */}
          <Card className="space-y-3 p-4">
            <h2 className="font-semibold">وضعیت کلی پیامک</h2>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={cfg.enabled !== false}
                  onChange={(e) => update('enabled', e.target.checked)}
                />
                فعال
              </label>
            </div>
            <div className="space-y-1">
              <Label className="text-sm">ارائه‌دهنده فعال</Label>
              <select
                className="h-9 w-full rounded-md border px-2 text-sm"
                value={cfg.activeProvider || 'SMSIR'}
                onChange={(e) => update('activeProvider', e.target.value)}
              >
                <option value="MELIPAYAMAK">MeliPayamak</option>
                <option value="SMSIR">SmsIr</option>
                <option value="KAVENEGAR">Kavenegar</option>
                <option value="GHASEDAK">Ghasedak</option>
              </select>
            </div>
          </Card>

          {/* Tab switcher */}
          <div className="flex gap-2">
            <button
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === 'melipayamak'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
              onClick={() => setActiveTab('melipayamak')}
            >
              MeliPayamak
            </button>
            <button
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                activeTab === 'providers'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
              onClick={() => setActiveTab('providers')}
            >
              ارائه‌دهندگان قدیمی
            </button>
          </div>

          {/* MeliPayamak tab */}
          {activeTab === 'melipayamak' && (
            <Card className="space-y-3 p-4">
              <h2 className="font-semibold">MeliPayamak</h2>
              <p className="text-xs text-muted-foreground">
                نام کاربری و رمز عبور فقط از طریق متغیرهای محیطی قابل تنظیم هستند
              </p>
              <div className="flex flex-wrap gap-3">
                <div className="rounded-md border px-3 py-1.5 text-sm">
                  وضعیت نام کاربری:{' '}
                  <span className={cfg.providers?.MELIPAYAMAK?.usernameSet ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>
                    {cfg.providers?.MELIPAYAMAK?.usernameSet ? 'تنظیم شده' : 'تنظیم نشده'}
                  </span>
                </div>
                <div className="rounded-md border px-3 py-1.5 text-sm">
                  وضعیت رمز عبور:{' '}
                  <span className={cfg.providers?.MELIPAYAMAK?.passwordSet ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>
                    {cfg.providers?.MELIPAYAMAK?.passwordSet ? 'تنظیم شده' : 'تنظیم نشده'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                متغیرهای محیطی: <code>MELIPAYAMAK_USERNAME</code> و <code>MELIPAYAMAK_PASSWORD</code>
              </p>

              <div className="mt-2 space-y-4">
                <h3 className="text-sm font-medium">الگوهای پیامکی (ثبت در پنل ملی‌پیامک)</h3>
                <p className="text-xs text-muted-foreground">
                  برای هر الگو، متن پیشنهادی را در پنل ملی‌پیامک ثبت کنید. پس از تایید، bodyId دریافتی را در فیلد مربوطه وارد کنید.
                </p>
                {MELIPAYAMAK_PATTERNS.map((entry) => {
                  const entryKey = entry.key
                  return (
                    <div key={entryKey} className="rounded-md border p-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <Label className="text-sm font-medium">{entry.title}</Label>
                          <p className="text-xs text-muted-foreground mt-0.5">{entry.description}</p>
                        </div>
                        <span className="rounded bg-muted px-2 py-0.5 text-xs font-mono" dir="ltr">
                          {entryKey}
                        </span>
                      </div>
                      <div className="mt-2">
                        <Label className="text-xs">متن پیشنهادی الگو</Label>
                        <div className="mt-1 flex gap-2">
                          <textarea
                            className="flex-1 h-20 resize-none rounded-md border bg-muted p-2 text-xs font-mono"
                            value={entry.recommendedText}
                            readOnly
                          />
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs"
                            onClick={() => copyToClipboard(entry.recommendedText)}
                          >
                            کپی متن الگو
                          </Button>
                          <span className="text-xs text-muted-foreground">
                            متغیرها: {entry.variables.map((v) => `%0 = ${v}`).join('، ')}
                          </span>
                        </div>
                      </div>
                      <div className="mt-3">
                        <Label className="text-xs">شناسه الگو / bodyId (دریافتی از پنل ملی‌پیامک)</Label>
                        <Input
                          className="mt-1 h-8 text-xs"
                          placeholder="bodyId (عددی)"
                          value={meliTemplate(entryKey)}
                          onChange={(e) => setMeliTemplate(entryKey, e.target.value)}
                        />
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        این متن را در پنل ملی‌پیامک ثبت کنید. پس از تایید، شناسه bodyId دریافتی را در فیلد بالا وارد کنید.
                      </p>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}

          {/* Legacy providers tab */}
          {activeTab === 'providers' && (
            <Card className="space-y-2 p-4">
              <h2 className="font-semibold">ارائه‌دهندگان قدیمی</h2>
              <p className="text-xs text-muted-foreground">
                این بخش برای سازگاری با عقب حفظ شده است. ارائه‌دهنده جدید MeliPayamak است.
              </p>
              <div className="space-y-1">
                <Label className="text-sm">اصلی</Label>
                <select
                  className="h-9 w-full rounded-md border px-2 text-sm"
                  value={cfg.provider}
                  onChange={(e) => update('provider', e.target.value)}
                >
                  <option value="SMSIR">SmsIr</option>
                  <option value="KAVENEGAR">Kavenegar</option>
                  <option value="GHASEDAK">Ghasedak</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-sm">پشتیبان</Label>
                <select
                  className="h-9 w-full rounded-md border px-2 text-sm"
                  value={cfg.failover}
                  onChange={(e) => update('failover', e.target.value)}
                >
                  <option value="KAVENEGAR">Kavenegar</option>
                  <option value="GHASEDAK">Ghasedak</option>
                  <option value="SMSIR">SmsIr</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Sender ID</Label>
                <Input
                  value={cfg.sender ?? ''}
                  onChange={(e) => update('sender', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">کلیدها (Credentials)</Label>
                <details className="rounded-md border p-2">
                  <summary className="cursor-pointer text-sm">باز/بسته</summary>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <input
                      placeholder="SMSIR_API_KEY"
                      className="h-9 w-full rounded-md border px-2 text-sm"
                      value={cfg.credentials?.SMSIR?.apiKey ?? ''}
                      onChange={(e) => {
                        const v = e.target.value
                        setCfg((p: any) => ({
                          ...p,
                          credentials: {
                            ...(p.credentials ?? {}),
                            SMSIR: { ...(p.credentials?.SMSIR ?? {}), apiKey: v },
                          },
                        }))
                      }}
                    />
                    <input
                      placeholder="KAVENEGAR_API_KEY"
                      className="h-9 w-full rounded-md border px-2 text-sm"
                      value={cfg.credentials?.KAVENEGAR?.apiKey ?? ''}
                      onChange={(e) => {
                        const v = e.target.value
                        setCfg((p: any) => ({
                          ...p,
                          credentials: {
                            ...(p.credentials ?? {}),
                            KAVENEGAR: { ...(p.credentials?.KAVENEGAR ?? {}), apiKey: v },
                          },
                        }))
                      }}
                    />
                    <input
                      placeholder="KAVENEGAR_VERIFY_TEMPLATE"
                      className="h-9 w-full rounded-md border px-2 text-sm"
                      value={cfg.credentials?.KAVENEGAR?.verifyTemplate ?? ''}
                      onChange={(e) => {
                        const v = e.target.value
                        setCfg((p: any) => ({
                          ...p,
                          credentials: {
                            ...(p.credentials ?? {}),
                            KAVENEGAR: { ...(p.credentials?.KAVENEGAR ?? {}), verifyTemplate: v },
                          },
                        }))
                      }}
                    />
                    <input
                      placeholder="GHASEDAK_API_KEY"
                      className="h-9 w-full rounded-md border px-2 text-sm"
                      value={cfg.credentials?.GHASEDAK?.apiKey ?? ''}
                      onChange={(e) => {
                        const v = e.target.value
                        setCfg((p: any) => ({
                          ...p,
                          credentials: {
                            ...(p.credentials ?? {}),
                            GHASEDAK: { ...(p.credentials?.GHASEDAK ?? {}), apiKey: v },
                          },
                        }))
                      }}
                    />
                    <input
                      placeholder="GHASEDAK_LINE_NUMBER"
                      className="h-9 w-full rounded-md border px-2 text-sm"
                      value={cfg.credentials?.GHASEDAK?.lineNumber ?? ''}
                      onChange={(e) => {
                        const v = e.target.value
                        setCfg((p: any) => ({
                          ...p,
                          credentials: {
                            ...(p.credentials ?? {}),
                            GHASEDAK: { ...(p.credentials?.GHASEDAK ?? {}), lineNumber: v },
                          },
                        }))
                      }}
                    />
                  </div>
                </details>
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Template Verify (ID)</Label>
                <Input
                  value={cfg.templates?.VERIFY?.id ?? ''}
                  onChange={(e) => {
                    const v = e.target.value
                    setCfg((p: any) => ({
                      ...p,
                      templates: {
                        ...(p.templates ?? {}),
                        VERIFY: { ...(p.templates?.VERIFY ?? {}), id: v },
                      },
                    }))
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">Template Param Name</Label>
                <Input
                  value={cfg.templates?.VERIFY?.name ?? 'Code'}
                  onChange={(e) => {
                    const v = e.target.value
                    setCfg((p: any) => ({
                      ...p,
                      templates: {
                        ...(p.templates ?? {}),
                        VERIFY: { ...(p.templates?.VERIFY ?? {}), name: v },
                      },
                    }))
                  }}
                />
              </div>
            </Card>
          )}
        </div>

        {/* ── Column 2: Limits + bypass toggle + actions ── */}
        <div className="space-y-4">
          {/* Emergency bypass */}
          <Card className="space-y-3 p-4">
            <h2 className="font-semibold">حالت اضطراری</h2>
            <p className="text-xs text-muted-foreground">
              فقط برای مواقع ضروری (مثلاً قطعی ارائه‌دهنده پیامک). فعال‌سازی نیاز به تأیید مدیر ارشد دارد.
            </p>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={cfg.emergencyOtpBypassWhenDisabled === true}
                  onChange={(e) => {
                    update('emergencyOtpBypassWhenDisabled', e.target.checked)
                    if (e.target.checked) update('enabled', false)
                  }}
                />
                bypass اضطراری OTP
              </label>
            </div>
            {cfg.emergencyOtpBypassWhenDisabled && (
              <div className="space-y-1">
                <Label className="text-sm">دلیل غیرفعال‌سازی (الزامی)</Label>
                <Input
                  value={cfg.disabledReason ?? ''}
                  onChange={(e) => update('disabledReason', e.target.value)}
                  placeholder="مثلاً: قطعی سامانه پیامک"
                />
              </div>
            )}
          </Card>

          {/* Limits */}
          <Card className="space-y-2 p-4">
            <h2 className="font-semibold">محدودیت‌ها</h2>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-sm">شروع ارسال</Label>
                <Input
                  type="time"
                  value={cfg.limits?.windowStart ?? '08:00'}
                  onChange={(e) => update('limits.windowStart', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">پایان ارسال</Label>
                <Input
                  type="time"
                  value={cfg.limits?.windowEnd ?? '22:00'}
                  onChange={(e) => update('limits.windowEnd', e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">حداکثر روزانه هر کاربر</Label>
                <Input
                  type="number"
                  value={cfg.limits?.perUserPerDay ?? 10}
                  onChange={(e) => update('limits.perUserPerDay', Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-sm">اورژانسی</Label>
                <select
                  className="h-9 w-full rounded-md border px-2 text-sm"
                  value={cfg.limits?.emergencyOverride ? '1' : '0'}
                  onChange={(e) => update('limits.emergencyOverride', e.target.value === '1')}
                >
                  <option value="1">بله</option>
                  <option value="0">خیر</option>
                </select>
              </div>
            </div>
          </Card>

          {/* Blacklist + costs */}
          <Card className="space-y-2 p-4">
            <h2 className="font-semibold">متفرقه</h2>
            <div className="space-y-1">
              <Label className="text-sm">بلک‌لیست شماره‌ها (Comma-separated)</Label>
              <Input
                value={(cfg.blacklist ?? []).join(',')}
                onChange={(e) =>
                  update(
                    'blacklist',
                    e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean)
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label className="text-sm">هزینه‌ها</Label>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  type="number"
                  placeholder="Cost per SMS"
                  value={cfg.costs?.perSms ?? 0}
                  onChange={(e) => update('costs.perSms', Number(e.target.value))}
                />
                <Input
                  type="number"
                  placeholder="Monthly budget"
                  value={cfg.costs?.monthlyBudget ?? 0}
                  onChange={(e) => update('costs.monthlyBudget', Number(e.target.value))}
                />
                <Input
                  type="number"
                  step="0.01"
                  placeholder="Alert at ratio"
                  value={cfg.costs?.alertAt ?? 0.8}
                  onChange={(e) => update('costs.alertAt', Number(e.target.value))}
                />
              </div>
            </div>
          </Card>

          {/* Actions */}
          <Card className="space-y-2 p-4">
            <h2 className="font-semibold">عملیات</h2>
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={saving} variant="default" size="sm">
                {saving ? 'در حال ذخیره...' : 'ذخیره'}
              </Button>
              <Button onClick={loadStats} variant="outline" size="sm">
                آمار ماه جاری
              </Button>
              <Button onClick={loadBalances} variant="outline" size="sm">
                اعتبار/پینگ
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Diagnostic */}
      {diagnostic && (
        <Card className="p-4 text-sm">
          <h3 className="mb-2 font-semibold">عیب‌یابی</h3>
          {diagnostic.stats && (
            <div className="mb-2">
              <div>تعداد ماه: {diagnostic.stats.totalCount}</div>
              <div>هزینه ماه: {diagnostic.stats.totalCost}</div>
            </div>
          )}
          {diagnostic.balances && (
            <pre className="whitespace-pre-wrap break-words">
              {JSON.stringify(diagnostic.balances, null, 2)}
            </pre>
          )}
        </Card>
      )}
    </main>
  )
}