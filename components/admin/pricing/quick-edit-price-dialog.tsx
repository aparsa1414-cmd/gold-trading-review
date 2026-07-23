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

type CalcMode = 'direct' | 'formula'

export function QuickEditPriceDialog({
  open,
  onOpenChange,
  product,
  activePriceSet,
  onSaved
}: Props) {
  const { toast } = useToast()
  const [saving, setSaving] = React.useState(false)
  const [errors, setErrors] = React.useState<string[]>([])

  /* ── Direct mode fields ── */
  const [sell, setSell] = React.useState('')
  const [buy, setBuy] = React.useState('')

  /* ── Shared fields ── */
  const [base, setBase] = React.useState('')
  const [pricingSource, setPricingSource] = React.useState('MANUAL')
  const [liveProvider, setLiveProvider] = React.useState('')
  const [providerSymbol, setProviderSymbol] = React.useState('')
  const [makeActive, setMakeActive] = React.useState(true)

  /* ── Formula mode fields ── */
  const [calcMode, setCalcMode] = React.useState<CalcMode>('direct')
  const [labor, setLabor] = React.useState('')
  const [commission, setCommission] = React.useState('')
  const [tax, setTax] = React.useState('')
  const [discount, setDiscount] = React.useState('')
  const [marginPct, setMarginPct] = React.useState('')
  const [qty, setQty] = React.useState('1')
  const [sellFormulaText, setSellFormulaText] = React.useState('BASE + LABOR + COMMISSION + TAX - DISCOUNT')
  const [buyFormulaText, setBuyFormulaText] = React.useState('BASE')
  const [sellSpreadAmt, setSellSpreadAmt] = React.useState('')
  const [buySpreadAmt, setBuySpreadAmt] = React.useState('')

  React.useEffect(() => {
    if (open && product) {
      setErrors([])
      if (activePriceSet) {
        const mode = activePriceSet.mode || 'SPOT'
        const isFormula = mode === 'FORMULA'
        setCalcMode(isFormula ? 'formula' : 'direct')
        setSell(String(activePriceSet.sellToCustomerPrice))
        setBuy(String(activePriceSet.buyFromCustomerPrice))
        setBase(String(activePriceSet.basePrice))
        setPricingSource(activePriceSet.pricingSource || 'MANUAL')
        setLiveProvider(activePriceSet.liveProvider || '')
        setProviderSymbol(activePriceSet.providerSymbol || '')
        setMakeActive(true)

        const rates = (activePriceSet.rates as Record<string, number>) || {}
        setLabor(String(rates.LABOR ?? ''))
        setCommission(String(rates.COMMISSION ?? ''))
        setTax(String(rates.TAX ?? ''))
        setDiscount(String(rates.DISCOUNT ?? ''))
        setMarginPct(String(rates.MARGIN_PCT ?? ''))
        setQty(String(rates.QTY ?? '1'))
        setSellFormulaText(activePriceSet.sellFormula || 'BASE + LABOR + COMMISSION + TAX - DISCOUNT')
        setBuyFormulaText(activePriceSet.buyFormula || 'BASE')
        setSellSpreadAmt(String(activePriceSet.sellSpread ?? ''))
        setBuySpreadAmt(String(activePriceSet.buySpread ?? ''))
      } else {
        setCalcMode('direct')
        setSell('')
        setBuy('')
        setBase('')
        setPricingSource('MANUAL')
        setLiveProvider('')
        setProviderSymbol('')
        setMakeActive(true)
        setLabor('')
        setCommission('')
        setTax('')
        setDiscount('')
        setMarginPct('')
        setQty('1')
        setSellFormulaText('BASE + LABOR + COMMISSION + TAX - DISCOUNT')
        setBuyFormulaText('BASE')
        setSellSpreadAmt('')
        setBuySpreadAmt('')
      }
    }
  }, [open, product, activePriceSet])

  const strip = (v: string) => v.replace(/,/g, '')
  const sellNum = Number(strip(sell)) || 0
  const buyNum = Number(strip(buy)) || 0
  const baseNum = Number(strip(base)) || 0
  const spread = sellNum && buyNum ? sellNum - buyNum : null

  /* ── Formula preview ── */
  const laborNum = Number(strip(labor)) || 0
  const commissionNum = Number(strip(commission)) || 0
  const taxNum = Number(strip(tax)) || 0
  const discountNum = Number(strip(discount)) || 0
  const marginPctNum = Number(strip(marginPct)) || 0
  const qtyNum = Number(strip(qty)) || 1
  const sellSpreadNum = Number(strip(sellSpreadAmt)) || 0
  const buySpreadNum = Number(strip(buySpreadAmt)) || 0

  const formulaPreview = React.useMemo(() => {
    if (calcMode !== 'formula' || baseNum <= 0) return null
    return previewFormulaPrices({
      basePrice: baseNum,
      rates: {
        LABOR: laborNum,
        COMMISSION: commissionNum,
        TAX: taxNum,
        DISCOUNT: discountNum,
        MARGIN_PCT: marginPctNum,
        QTY: qtyNum
      },
      sellFormula: sellFormulaText,
      buyFormula: buyFormulaText,
      sellSpread: sellSpreadNum,
      buySpread: buySpreadNum
    })
  }, [calcMode, baseNum, laborNum, commissionNum, taxNum, discountNum, marginPctNum, qtyNum, sellFormulaText, buyFormulaText, sellSpreadNum, buySpreadNum])

  async function handleSave() {
    if (!product) return

    let payloadSell: number
    let payloadBuy: number
    let payloadBase: number

    if (calcMode === 'formula') {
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

    const mode = calcMode === 'formula' ? 'FORMULA' : 'FIXED'

    const payload = buildQuickEditPayload({
      productId: product.id,
      sellToCustomerPrice: payloadSell,
      buyFromCustomerPrice: payloadBuy,
      basePrice: payloadBase,
      pricingSource,
      liveProvider: liveProvider || null,
      providerSymbol: providerSymbol || null,
      status: 'PUBLISHED',
      active: makeActive,
      mode,
      rates: calcMode === 'formula' ? {
        LABOR: laborNum, COMMISSION: commissionNum, TAX: taxNum,
        DISCOUNT: discountNum, MARGIN_PCT: marginPctNum, QTY: qtyNum
      } : undefined,
      sellFormula: calcMode === 'formula' ? sellFormulaText : null,
      buyFormula: calcMode === 'formula' ? buyFormulaText : null,
      sellSpread: calcMode === 'formula' ? sellSpreadNum : null,
      buySpread: calcMode === 'formula' ? buySpreadNum : null
    })

    const validationErrors = validateQuickEditInput({
      ...payload,
      sellToCustomerPrice: payloadSell,
      buyFromCustomerPrice: payloadBuy,
      basePrice: payloadBase,
      mode,
      sellFormula: calcMode === 'formula' ? sellFormulaText : null,
      buyFormula: calcMode === 'formula' ? buyFormulaText : null
    })
    if (validationErrors.length > 0) {
      setErrors(validationErrors)
      return
    }
    setErrors([])
    setSaving(true)

    try {
      let res: Response
      if (activePriceSet && makeActive) {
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
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogTitle className="text-lg font-bold">
          ویرایش سریع قیمت
        </DialogTitle>

        {product && (
          <div className="mb-2 text-sm text-muted-foreground">
            {product.name} ({product.symbol})
          </div>
        )}

        <div className="space-y-4">
          {errors.length > 0 && (
            <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {errors.map((e, i) => (
                <div key={i}>{e}</div>
              ))}
            </div>
          )}

          {/* Pricing Source */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-foreground">منبع قیمت پایه</label>
            <Select value={pricingSource} onValueChange={setPricingSource}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MANUAL">دستی</SelectItem>
                <SelectItem value="LIVE_API">API زنده</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Calculation Method (only for Manual) */}
          {pricingSource === 'MANUAL' && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-foreground">روش محاسبه</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCalcMode('direct')}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    calcMode === 'direct'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-input bg-background text-muted-foreground hover:bg-accent'
                  }`}
                >
                  ورود مستقیم قیمت خرید و فروش
                </button>
                <button
                  type="button"
                  onClick={() => setCalcMode('formula')}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    calcMode === 'formula'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-input bg-background text-muted-foreground hover:bg-accent'
                  }`}
                >
                  محاسبه با فرمول
                </button>
              </div>
            </div>
          )}

          {/* ── Direct mode fields ── */}
          {calcMode === 'direct' && (
            <>
              <MoneyInput
                label="قیمت فروش به مشتری (تومان)"
                value={sell}
                onChange={setSell}
                placeholder="مثال: ۳٬۱۰۰٬۰۰۰"
              />
              <MoneyInput
                label="قیمت خرید از مشتری (تومان)"
                value={buy}
                onChange={setBuy}
                placeholder="مثال: ۲٬۹۰۰٬۰۰۰"
              />
              <MoneyInput
                label="قیمت پایه مرجع (تومان)"
                value={base}
                onChange={setBase}
                placeholder="مثال: ۳٬۰۰۰٬۰۰۰"
              />
              <div className="rounded-lg bg-slate-50 p-2 text-xs text-muted-foreground dark:bg-slate-800/50">
                در ورود مستقیم، قیمت نهایی خرید و فروش ملاک است. قیمت پایه فقط برای گزارش و پیش‌نمایش نگهداری می‌شود.
              </div>
            </>
          )}

          {/* ── Formula mode fields ── */}
          {calcMode === 'formula' && (
            <>
              <MoneyInput
                label="قیمت پایه (تومان)"
                value={base}
                onChange={setBase}
                placeholder="مثال: ۳٬۰۰۰٬۰۰۰"
              />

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
                  value={sellFormulaText}
                  onChange={(e) => setSellFormulaText(e.target.value)}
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
                  value={buyFormulaText}
                  onChange={(e) => setBuyFormulaText(e.target.value)}
                  placeholder="BASE"
                  dir="ltr"
                />
                <p className="mt-1 text-xs text-muted-foreground">قیمت پایه</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <MoneyInput label="حاشیه فروش" value={sellSpreadAmt} onChange={setSellSpreadAmt} placeholder="۰" />
                <MoneyInput label="حاشیه خرید" value={buySpreadAmt} onChange={setBuySpreadAmt} placeholder="۰" />
              </div>

              <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-700 dark:bg-amber-900/20 dark:text-amber-400">
                حاشیه فروش و حاشیه خرید جدا از متن فرمول اعمال می‌شوند.
              </div>

              {/* Formula Preview */}
              {formulaPreview && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-700/50 dark:bg-blue-900/20">
                  <div className="mb-1 text-xs font-medium text-blue-700 dark:text-blue-400">پیش‌نمایش قیمت‌ها</div>
                  {(formulaPreview.sellResult !== null || formulaPreview.sellError) && (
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
                  )}
                  <div className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    پیش‌نمایش محلی است؛ ذخیره نهایی در سرور اعتبارسنجی می‌شود.
                  </div>
                </div>
              )}
            </>
          )}

          {/* Spread display for direct mode */}
          {calcMode === 'direct' && spread !== null && spread >= 0 && (
            <div className="rounded-lg bg-slate-50 p-2 text-xs text-muted-foreground dark:bg-slate-800/50">
              اختلاف خرید و فروش: {spread.toLocaleString('en-US')} تومان
            </div>
          )}

          {/* Live API fields */}
          {pricingSource !== 'MANUAL' && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">ارائه‌دهنده API زنده</label>
                <input
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={liveProvider}
                  onChange={(e) => setLiveProvider(e.target.value)}
                  placeholder="مثال: local-gold-api"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-foreground">نماد API زنده</label>
                <input
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={providerSymbol}
                  onChange={(e) => setProviderSymbol(e.target.value)}
                  placeholder="مثال: XAUUSD"
                />
              </div>
            </>
          )}

          {/* Active switch */}
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <label className="text-sm font-medium text-foreground">پس از ذخیره، این قیمت فعال شود</label>
              <p className="text-xs text-muted-foreground">
                قیمت فعال برای معاملات و نمایش قیمت استفاده می‌شود.
              </p>
            </div>
            <Switch checked={makeActive} onCheckedChange={setMakeActive} />
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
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
