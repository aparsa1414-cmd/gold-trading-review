'use client'
import * as React from 'react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogClose
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { MoneyInput } from './money-input'
import { validateQuickEditInput, buildQuickEditPayload, previewFormulaPrices } from './pricing-helpers'
import type { PriceSetV2Item, ProductItem } from './pricing-helpers'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: ProductItem | null
  activePriceSet: PriceSetV2Item | null
  onSaved: () => void
}

type SourceOption = 'MANUAL' | 'LIVE_API'
type MethodOption = 'direct' | 'formula'

export function AdvancedPriceSetDialog({
  open,
  onOpenChange,
  product,
  activePriceSet,
  onSaved
}: Props) {
  const { toast } = useToast()
  const [saving, setSaving] = React.useState(false)
  const [errors, setErrors] = React.useState<string[]>([])

  /* ── Source & Method ── */
  const [source, setSource] = React.useState<SourceOption>('MANUAL')
  const [method, setMethod] = React.useState<MethodOption>('direct')

  /* ── Prices ── */
  const [sell, setSell] = React.useState('')
  const [buy, setBuy] = React.useState('')
  const [base, setBase] = React.useState('')

  /* ── Live API fields ── */
  const [liveProvider, setLiveProvider] = React.useState('')
  const [providerSymbol, setProviderSymbol] = React.useState('')
  const [fallbackToManual, setFallbackToManual] = React.useState(true)
  const [staleSeconds, setStaleSeconds] = React.useState('300')

  /* ── Formula fields ── */
  const [sellFormula, setSellFormula] = React.useState('BASE + LABOR + COMMISSION + TAX - DISCOUNT')
  const [buyFormula, setBuyFormula] = React.useState('BASE')
  const [sellSpread, setSellSpread] = React.useState('')
  const [buySpread, setBuySpread] = React.useState('')
  const [labor, setLabor] = React.useState('')
  const [commission, setCommission] = React.useState('')
  const [tax, setTax] = React.useState('')
  const [discount, setDiscount] = React.useState('')
  const [marginPct, setMarginPct] = React.useState('')
  const [qty, setQty] = React.useState('1')

  /* ── Status & Scheduling ── */
  const [status, setStatus] = React.useState('PUBLISHED')
  const [active, setActive] = React.useState(true)
  const [startsAt, setStartsAt] = React.useState('')
  const [endsAt, setEndsAt] = React.useState('')

  /* ── Collapsible state ── */
  const [showLiveSettings, setShowLiveSettings] = React.useState(false)
  const [showFormula, setShowFormula] = React.useState(false)
  const [showScheduling, setShowScheduling] = React.useState(false)

  React.useEffect(() => {
    if (open && product) {
      setErrors([])
      if (activePriceSet) {
        const ps = activePriceSet
        const isFormula = ps.mode === 'FORMULA'
        const isApi = ps.pricingSource === 'LIVE_API' || ps.pricingSource === 'LIVE_API_FORMULA'
        setSource(isApi ? 'LIVE_API' : 'MANUAL')
        setMethod(isFormula ? 'formula' : 'direct')
        setSell(String(ps.sellToCustomerPrice))
        setBuy(String(ps.buyFromCustomerPrice))
        setBase(String(ps.basePrice))
        setLiveProvider(ps.liveProvider || '')
        setProviderSymbol(ps.providerSymbol || '')
        setFallbackToManual(ps.fallbackToManual ?? true)
        setStaleSeconds(String(ps.maxAllowedStaleSeconds ?? '300'))
        setSellFormula(ps.sellFormula || 'BASE + LABOR + COMMISSION + TAX - DISCOUNT')
        setBuyFormula(ps.buyFormula || 'BASE')
        setSellSpread(String(ps.sellSpread ?? ''))
        setBuySpread(String(ps.buySpread ?? ''))
        const rates = (ps.rates as Record<string, number>) || {}
        setLabor(String(rates.LABOR ?? ''))
        setCommission(String(rates.COMMISSION ?? ''))
        setTax(String(rates.TAX ?? ''))
        setDiscount(String(rates.DISCOUNT ?? ''))
        setMarginPct(String(rates.MARGIN_PCT ?? ''))
        setQty(String(rates.QTY ?? '1'))
        setStatus(ps.status || 'PUBLISHED')
        setActive(ps.active ?? true)
        setStartsAt(ps.startsAt || '')
        setEndsAt(ps.endsAt || '')
      } else {
        setSource('MANUAL')
        setMethod('direct')
        setSell('')
        setBuy('')
        setBase('')
        setLiveProvider('')
        setProviderSymbol('')
        setFallbackToManual(true)
        setStaleSeconds('300')
        setSellFormula('BASE + LABOR + COMMISSION + TAX - DISCOUNT')
        setBuyFormula('BASE')
        setSellSpread('')
        setBuySpread('')
        setLabor('')
        setCommission('')
        setTax('')
        setDiscount('')
        setMarginPct('')
        setQty('1')
        setStatus('PUBLISHED')
        setActive(true)
        setStartsAt('')
        setEndsAt('')
      }
    }
  }, [open, product, activePriceSet])

  const strip = (v: string) => v.replace(/,/g, '')
  const sellNum = Number(strip(sell)) || 0
  const buyNum = Number(strip(buy)) || 0
  const baseNum = Number(strip(base)) || 0
  const spread = sellNum && buyNum ? sellNum - buyNum : null

  /* derive backend fields */
  const isFormula = method === 'formula'
  const effectivePricingSource: string = isFormula
    ? (source === 'LIVE_API' ? 'LIVE_API_FORMULA' : 'MANUAL')
    : (source === 'LIVE_API' ? 'LIVE_API' : 'MANUAL')
  const effectiveMode: string = isFormula ? 'FORMULA' : (source === 'LIVE_API' ? 'SPOT' : 'FIXED')
  const showApi = source === 'LIVE_API'

  /* formula preview */
  const laborNum = Number(strip(labor)) || 0
  const commissionNum = Number(strip(commission)) || 0
  const taxNum = Number(strip(tax)) || 0
  const discountNum = Number(strip(discount)) || 0
  const marginPctNum = Number(strip(marginPct)) || 0
  const qtyNum = Number(strip(qty)) || 1
  const sellSpreadNum = Number(strip(sellSpread)) || 0
  const buySpreadNum = Number(strip(buySpread)) || 0

  const formulaPreview = React.useMemo(() => {
    if (!isFormula || baseNum <= 0) return null
    return previewFormulaPrices({
      basePrice: baseNum,
      rates: {
        LABOR: laborNum, COMMISSION: commissionNum, TAX: taxNum,
        DISCOUNT: discountNum, MARGIN_PCT: marginPctNum, QTY: qtyNum
      },
      sellFormula,
      buyFormula,
      sellSpread: sellSpreadNum,
      buySpread: buySpreadNum
    })
  }, [isFormula, baseNum, laborNum, commissionNum, taxNum, discountNum, marginPctNum, qtyNum, sellFormula, buyFormula, sellSpreadNum, buySpreadNum])

  async function handleSave() {
    if (!product) return

    let payloadSell: number
    let payloadBuy: number
    let payloadBase: number

    if (isFormula) {
      if (!formulaPreview || formulaPreview.sellResult === null || formulaPreview.buyResult === null) {
        setErrors(['ابتدا فرمول و مقادیر را کامل کنید'])
        return
      }
      payloadSell = formulaPreview.sellResult
      payloadBuy = formulaPreview.buyResult
      payloadBase = baseNum
    } else {
      payloadSell = sellNum
      payloadBuy = buyNum
      payloadBase = baseNum
    }

    const payload = buildQuickEditPayload({
      productId: product.id,
      sellToCustomerPrice: payloadSell,
      buyFromCustomerPrice: payloadBuy,
      basePrice: payloadBase,
      pricingSource: effectivePricingSource,
      liveProvider: liveProvider || null,
      providerSymbol: providerSymbol || null,
      fallbackToManual,
      status,
      active,
      mode: effectiveMode,
      rates: isFormula ? {
        LABOR: laborNum, COMMISSION: commissionNum, TAX: taxNum,
        DISCOUNT: discountNum, MARGIN_PCT: marginPctNum, QTY: qtyNum
      } : undefined,
      sellFormula: isFormula ? sellFormula : null,
      buyFormula: isFormula ? buyFormula : null,
      sellSpread: isFormula ? sellSpreadNum : null,
      buySpread: isFormula ? buySpreadNum : null
    })

    payload.maxAllowedStaleSeconds = showApi ? Number(staleSeconds) : undefined
    payload.startsAt = startsAt || undefined
    payload.endsAt = endsAt || undefined

    const validationErrors = validateQuickEditInput({
      sellToCustomerPrice: payloadSell,
      buyFromCustomerPrice: payloadBuy,
      basePrice: payloadBase,
      pricingSource: effectivePricingSource,
      liveProvider: liveProvider || null,
      providerSymbol: providerSymbol || null,
      mode: effectiveMode,
      sellFormula: isFormula ? sellFormula : null,
      buyFormula: isFormula ? buyFormula : null
    })
    if (validationErrors.length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors([])
    setSaving(true)

    try {
      let res: Response
      if (activePriceSet) {
        res = await fetch(`/api/admin/pricing/v2/${activePriceSet.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
      } else {
        res = await fetch('/api/admin/pricing/v2', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        })
      }

      const json = await res.json()
      if (res.ok && json.ok) {
        toast({ title: 'موفق', description: 'قیمت با موفقیت ذخیره شد.' })
        onSaved()
        onOpenChange(false)
      } else {
        if (res.status === 403) {
          toast({ title: 'خطا', description: 'شما اجازه تغییر قیمت را ندارید.', variant: 'destructive' as any })
        } else {
          setErrors([json.error || json.details || 'خطا در ذخیره‌سازی'])
          toast({ title: 'خطا', description: json.error || 'خطا در ذخیره‌سازی', variant: 'destructive' as any })
        }
      }
    } catch {
      setErrors(['خطا در ارتباط با سرور'])
      toast({ title: 'خطا', description: 'خطا در ارتباط با سرور', variant: 'destructive' as any })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogTitle className="text-lg font-bold">
          تنظیمات پیشرفته قیمت
        </DialogTitle>

        {product && (
          <div className="mb-2 text-sm text-muted-foreground">
            {product.name} ({product.symbol})
          </div>
        )}

        <div className="space-y-5">
          {errors.length > 0 && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {errors.map((e, i) => <div key={i}>{e}</div>)}
            </div>
          )}

          {/* === Live Preview === */}
          {isFormula && formulaPreview ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-700/50 dark:bg-blue-900/20">
              <div className="mb-1 text-xs font-medium text-blue-700 dark:text-blue-400">پیش‌نمایش قیمت‌ها</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="text-blue-800 dark:text-blue-300">
                  قیمت نهایی فروش:{' '}
                  {formulaPreview.sellResult !== null
                    ? <span className="font-bold">{formulaPreview.sellResult.toLocaleString('en-US')}</span>
                    : <span className="text-red-500">{formulaPreview.sellError}</span>}
                </div>
                <div className="text-blue-800 dark:text-blue-300">
                  قیمت نهایی خرید:{' '}
                  {formulaPreview.buyResult !== null
                    ? <span className="font-bold">{formulaPreview.buyResult.toLocaleString('en-US')}</span>
                    : <span className="text-red-500">{formulaPreview.buyError}</span>}
                </div>
                {formulaPreview.sellResult !== null && formulaPreview.buyResult !== null && (
                  <>
                    <div className="text-blue-800 dark:text-blue-300">
                      اختلاف: <span className="font-bold">{(formulaPreview.sellResult - formulaPreview.buyResult).toLocaleString('en-US')}</span>
                    </div>
                    <div className="text-blue-800 dark:text-blue-300">
                      پایه: <span className="font-bold">{baseNum.toLocaleString('en-US')}</span>
                    </div>
                  </>
                )}
              </div>
              <div className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                پیش‌نمایش محلی است؛ ذخیره نهایی در سرور اعتبارسنجی می‌شود.
              </div>
            </div>
          ) : !isFormula && sellNum > 0 && buyNum > 0 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-700/50 dark:bg-blue-900/20">
              <div className="mb-1 text-xs font-medium text-blue-700 dark:text-blue-400">پیش‌نمایش قیمت‌ها</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="text-blue-800 dark:text-blue-300">
                  قیمت نهایی فروش: <span className="font-bold">{sellNum.toLocaleString('en-US')}</span>
                </div>
                <div className="text-blue-800 dark:text-blue-300">
                  قیمت نهایی خرید: <span className="font-bold">{buyNum.toLocaleString('en-US')}</span>
                </div>
                {spread !== null && (
                  <div className="text-blue-800 dark:text-blue-300">
                    اختلاف: <span className="font-bold">{spread.toLocaleString('en-US')}</span>
                  </div>
                )}
                <div className="text-blue-800 dark:text-blue-300">
                  پایه: <span className="font-bold">{baseNum.toLocaleString('en-US')}</span>
                </div>
              </div>
            </div>
          )}

          {/* === Section 1: Pricing Method === */}
          <div>
            <h4 className="mb-2 text-sm font-semibold text-foreground">روش قیمت‌گذاری</h4>
            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">منبع قیمت پایه</label>
                <Select value={source} onValueChange={(v: SourceOption) => setSource(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MANUAL">دستی</SelectItem>
                    <SelectItem value="LIVE_API">API زنده</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">روش محاسبه</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMethod('direct')}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      method === 'direct'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-input bg-background text-muted-foreground hover:bg-accent'
                    }`}
                  >
                    ورود مستقیم
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod('formula')}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      method === 'formula'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-input bg-background text-muted-foreground hover:bg-accent'
                    }`}
                  >
                    محاسبه با فرمول
                  </button>
                </div>
              </div>
              <div className="text-xs text-muted-foreground">
                {isFormula
                  ? `pricingSource: ${effectivePricingSource} | mode: ${effectiveMode}`
                  : `pricingSource: ${effectivePricingSource} | mode: ${effectiveMode}`}
              </div>
            </div>
          </div>

          {/* === Section 2: Prices === */}
          <div>
            <h4 className="mb-2 text-sm font-semibold text-foreground">قیمت‌ها</h4>
            <div className="space-y-3">
              {isFormula ? (
                <>
                  <MoneyInput label="قیمت پایه (تومان)" value={base} onChange={setBase} placeholder="مثال: ۳٬۰۰۰٬۰۰۰" />
                  <div className="rounded-lg bg-slate-50 p-2 text-xs text-muted-foreground dark:bg-slate-800/50">
                    قیمت فروش و خرید از روی فرمول محاسبه می‌شود.
                  </div>
                </>
              ) : (
                <>
                  <MoneyInput label="قیمت فروش به مشتری (تومان)" value={sell} onChange={setSell} placeholder="مثال: ۳٬۱۰۰٬۰۰۰" />
                  <MoneyInput label="قیمت خرید از مشتری (تومان)" value={buy} onChange={setBuy} placeholder="مثال: ۲٬۹۰۰٬۰۰۰" />
                  <MoneyInput label="قیمت پایه (تومان)" value={base} onChange={setBase} placeholder="مثال: ۳٬۰۰۰٬۰۰۰" />
                </>
              )}
            </div>
          </div>

          {/* === Section 3: Live API Settings === */}
          {showApi && (
            <Collapsible open={showLiveSettings} onOpenChange={setShowLiveSettings}>
              <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-50 p-2 text-sm font-medium dark:bg-slate-800/50">
                تنظیمات API زنده
                {showLiveSettings ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3 space-y-3">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">ارائه‌دهنده</label>
                  <input
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={liveProvider}
                    onChange={(e) => setLiveProvider(e.target.value)}
                    placeholder="مثال: local-gold-api"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">نماد</label>
                  <input
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    value={providerSymbol}
                    onChange={(e) => setProviderSymbol(e.target.value)}
                    placeholder="مثال: XAUUSD"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">بیشترین تأخیر مجاز (ثانیه)</label>
                  <input
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    type="number" value={staleSeconds} onChange={(e) => setStaleSeconds(e.target.value)}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <label className="text-sm font-medium text-foreground">در صورت خطا به قیمت دستی برگردد</label>
                    <p className="text-xs text-muted-foreground">اگر API زنده در دسترس نباشد، از قیمت‌های دستی استفاده می‌شود.</p>
                  </div>
                  <Switch checked={fallbackToManual} onCheckedChange={setFallbackToManual} />
                </div>
                <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
                  اتصال واقعی API قیمت در این مرحله فعال نیست. این بخش فقط تنظیمات را ذخیره می‌کند.
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* === Section 4: Formula & Components === */}
          {isFormula && (
            <Collapsible open={showFormula} onOpenChange={setShowFormula}>
              <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-50 p-2 text-sm font-medium dark:bg-slate-800/50">
                فرمول و اجزا
                {showFormula ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <MoneyInput label="اجرت (LABOR)" value={labor} onChange={setLabor} placeholder="۰" />
                  <MoneyInput label="کارمزد (COMMISSION)" value={commission} onChange={setCommission} placeholder="۰" />
                  <MoneyInput label="مالیات (TAX)" value={tax} onChange={setTax} placeholder="۰" />
                  <MoneyInput label="تخفیف (DISCOUNT)" value={discount} onChange={setDiscount} placeholder="۰" />
                  <MoneyInput label="درصد سود (MARGIN_PCT)" value={marginPct} onChange={setMarginPct} placeholder="۰" />
                  <MoneyInput label="مقدار (QTY)" value={qty} onChange={setQty} placeholder="۱" />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">فرمول فروش به مشتری</label>
                  <input
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    value={sellFormula}
                    onChange={(e) => setSellFormula(e.target.value)}
                    placeholder="BASE + LABOR + COMMISSION + TAX - DISCOUNT"
                    dir="ltr"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    قیمت پایه + اجرت + کارمزد + مالیات - تخفیف
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">فرمول خرید از مشتری</label>
                  <input
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    value={buyFormula}
                    onChange={(e) => setBuyFormula(e.target.value)}
                    placeholder="BASE"
                    dir="ltr"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">قیمت پایه</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <MoneyInput label="حاشیه فروش" value={sellSpread} onChange={setSellSpread} placeholder="۰" />
                  <MoneyInput label="حاشیه خرید" value={buySpread} onChange={setBuySpread} placeholder="۰" />
                </div>

                <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
                  حاشیه فروش و حاشیه خرید جدا از متن فرمول اعمال می‌شوند. متغیرهای SELL_SPREAD و BUY_SPREAD در فرمول پشتیبانی نمی‌شوند.
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* === Section 5: Status & Scheduling === */}
          <Collapsible open={showScheduling} onOpenChange={setShowScheduling}>
            <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg bg-slate-50 p-2 text-sm font-medium dark:bg-slate-800/50">
              وضعیت و زمان‌بندی
              {showScheduling ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 space-y-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">وضعیت</label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PUBLISHED">منتشر شده</SelectItem>
                    <SelectItem value="DRAFT">پیش‌نویس</SelectItem>
                    <SelectItem value="SCHEDULED">زمان‌بندی شده</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <label className="text-sm font-medium text-foreground">فعال</label>
                  <p className="text-xs text-muted-foreground">این نسخه قیمت برای معاملات استفاده شود.</p>
                </div>
                <Switch checked={active} onCheckedChange={setActive} />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">شروع از</label>
                <input
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">پایان تا</label>
                <input
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)}
                />
              </div>
              <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
                زمان‌بندی فقط بازه اعتبار این نسخه قیمت را مشخص می‌کند. پس از پایان بازه، این نسخه دیگر برای قیمت‌دهی استفاده نمی‌شود و قیمت به نسخه معتبر بعدی یا قیمت قدیمی بازمی‌گردد.
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="outline">انصراف</Button>
          </DialogClose>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
