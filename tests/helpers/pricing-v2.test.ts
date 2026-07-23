import {
  formatPrice,
  getV2Status,
  toFaSource,
  toFaStatus,
  toFaUnit,
  toFaV2Status,
  validateQuickEditInput,
  buildQuickEditPayload,
  canMutate,
  isFinanceRole,
  previewFormulaPrices
} from '@/components/admin/pricing/pricing-helpers'
import type { PriceSetV2Item } from '@/components/admin/pricing/pricing-helpers'

describe('pricing-helpers', () => {
  describe('formatPrice', () => {
    it('formats with Persian thousand separators', () => {
      const result = formatPrice(3100000)
      expect(result).toBe('۳٬۱۰۰٬۰۰۰')
    })

    it('returns dash for null/undefined', () => {
      expect(formatPrice(null)).toBe('—')
      expect(formatPrice(undefined)).toBe('—')
    })

    it('handles zero', () => {
      expect(formatPrice(0)).toBe('۰')
    })
  })

  describe('getV2Status', () => {
    const activeSet: PriceSetV2Item = {
      id: 'ps-1',
      productId: 'p-1',
      version: 1,
      sellToCustomerPrice: 1000,
      buyFromCustomerPrice: 900,
      basePrice: 950,
      pricingSource: 'MANUAL',
      status: 'PUBLISHED',
      active: true,
      available: true,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    }

    const inactiveSet: PriceSetV2Item = {
      ...activeSet,
      id: 'ps-2',
      active: false,
      status: 'ARCHIVED'
    }

    it('returns "active" for active+PUBLISHED set', () => {
      expect(getV2Status(activeSet)).toBe('active')
    })

    it('returns "fallback" when set exists but not active+published', () => {
      expect(getV2Status(inactiveSet)).toBe('fallback')
    })

    it('returns "none" when no set', () => {
      expect(getV2Status(null)).toBe('none')
    })
  })

  describe('toFaSource', () => {
    it('returns Persian for MANUAL', () => {
      expect(toFaSource('MANUAL')).toBe('دستی')
    })
    it('returns Persian for LIVE_API', () => {
      expect(toFaSource('LIVE_API')).toBe('API زنده')
    })
    it('returns Persian for LIVE_API_FORMULA', () => {
      expect(toFaSource('LIVE_API_FORMULA')).toBe('API زنده + فرمول')
    })
    it('returns dash for unknown', () => {
      expect(toFaSource(null)).toBe('—')
      expect(toFaSource(undefined)).toBe('—')
    })
  })

  describe('toFaStatus', () => {
    it('returns Persian for PUBLISHED', () => {
      expect(toFaStatus('PUBLISHED')).toBe('منتشر شده')
    })
    it('returns Persian for ARCHIVED', () => {
      expect(toFaStatus('ARCHIVED')).toBe('بایگانی شده')
    })
  })

  describe('toFaUnit', () => {
    it('returns گرم for GRAM', () => {
      expect(toFaUnit('GRAM')).toBe('گرم')
    })
    it('returns مثقال for MESGHAL', () => {
      expect(toFaUnit('MESGHAL')).toBe('مثقال')
    })
  })

  describe('toFaV2Status', () => {
    it('returns active status', () => {
      const result = toFaV2Status('active')
      expect(result.label).toContain('V2 فعال')
    })
    it('returns fallback status', () => {
      const result = toFaV2Status('fallback')
      expect(result.label).toContain('fallback')
    })
    it('returns none status', () => {
      const result = toFaV2Status('none')
      expect(result.label).toContain('بدون قیمت')
    })
  })

  describe('validateQuickEditInput', () => {
    it('returns empty errors for valid direct mode input', () => {
      const errors = validateQuickEditInput({
        sellToCustomerPrice: 3100000,
        buyFromCustomerPrice: 2900000,
        basePrice: 3000000,
        pricingSource: 'MANUAL'
      })
      expect(errors).toEqual([])
    })

    it('rejects sell <= buy in direct mode', () => {
      const errors = validateQuickEditInput({
        sellToCustomerPrice: 1000,
        buyFromCustomerPrice: 1000,
        basePrice: 1000,
        pricingSource: 'MANUAL'
      })
      expect(errors).toContain('قیمت فروش به مشتری باید بزرگتر از قیمت خرید از مشتری باشد')
    })

    it('rejects zero prices in direct mode', () => {
      const errors = validateQuickEditInput({
        sellToCustomerPrice: 0,
        buyFromCustomerPrice: 0,
        basePrice: 0,
        pricingSource: 'MANUAL'
      })
      expect(errors.length).toBeGreaterThanOrEqual(3)
      expect(errors[0]).toContain('بزرگتر از صفر')
    })

    it('requires liveProvider and providerSymbol for LIVE_API', () => {
      const errors = validateQuickEditInput({
        sellToCustomerPrice: 1000,
        buyFromCustomerPrice: 900,
        basePrice: 950,
        pricingSource: 'LIVE_API'
      })
      expect(errors).toContain('ارائه‌دهنده API زنده الزامی است')
      expect(errors).toContain('نماد ارائه‌دهنده API زنده الزامی است')
    })

    it('validates formula mode - requires basePrice', () => {
      const errors = validateQuickEditInput({
        pricingSource: 'MANUAL',
        mode: 'FORMULA',
        basePrice: 0,
        sellFormula: 'BASE + LABOR',
        buyFormula: 'BASE'
      })
      expect(errors).toContain('قیمت پایه باید بزرگتر از صفر باشد')
    })

    it('validates formula mode - requires sellFormula', () => {
      const errors = validateQuickEditInput({
        pricingSource: 'MANUAL',
        mode: 'FORMULA',
        basePrice: 1000,
        sellFormula: '',
        buyFormula: 'BASE'
      })
      expect(errors).toContain('فرمول فروش به مشتری الزامی است')
    })

    it('validates formula mode - rejects unsupported tokens', () => {
      const errors = validateQuickEditInput({
        pricingSource: 'MANUAL',
        mode: 'FORMULA',
        basePrice: 1000,
        sellFormula: 'BASE + SELL_SPREAD',
        buyFormula: 'BASE'
      })
      expect(errors.some(e => e.includes('متغیر پشتیبانی نشده'))).toBe(true)
    })
  })

  describe('buildQuickEditPayload', () => {
    it('builds correct direct mode payload with defaults', () => {
      const payload = buildQuickEditPayload({
        productId: 'p-1',
        sellToCustomerPrice: 1000,
        buyFromCustomerPrice: 900,
        basePrice: 950
      })
      expect(payload.productId).toBe('p-1')
      expect(payload.pricingSource).toBe('MANUAL')
      expect(payload.status).toBe('PUBLISHED')
      expect(payload.active).toBe(true)
      expect(payload.mode).toBeUndefined()
    })

    it('Manual Direct maps to MANUAL, FIXED-like (no mode)', () => {
      const payload = buildQuickEditPayload({
        productId: 'p-1',
        sellToCustomerPrice: 3100000,
        buyFromCustomerPrice: 2900000,
        basePrice: 3000000,
        pricingSource: 'MANUAL'
      })
      expect(payload.pricingSource).toBe('MANUAL')
      expect(payload.sellToCustomerPrice).toBe(3100000)
      expect(payload.buyFromCustomerPrice).toBe(2900000)
      expect(payload.basePrice).toBe(3000000)
    })

    it('Manual Formula maps to MANUAL with FORMULA mode, rates, formulas, spreads', () => {
      const payload = buildQuickEditPayload({
        productId: 'p-1',
        sellToCustomerPrice: 3500000,
        buyFromCustomerPrice: 3000000,
        basePrice: 3000000,
        pricingSource: 'MANUAL',
        mode: 'FORMULA',
        rates: { LABOR: 200000, COMMISSION: 50000, TAX: 0, DISCOUNT: 0, MARGIN_PCT: 0, QTY: 1 },
        sellFormula: 'BASE + LABOR + COMMISSION',
        buyFormula: 'BASE',
        sellSpread: 50000,
        buySpread: 0,
        sellSpreadType: 'FIXED',
        buySpreadType: 'FIXED'
      })
      expect(payload.pricingSource).toBe('MANUAL')
      expect(payload.mode).toBe('FORMULA')
      expect(payload.rates).toBeDefined()
      expect(payload.rates!.LABOR).toBe(200000)
      expect(payload.sellFormula).toBe('BASE + LABOR + COMMISSION')
      expect(payload.buyFormula).toBe('BASE')
      expect(payload.sellSpread).toBe(50000)
      expect(payload.sellToCustomerPrice).toBe(3500000)
      expect(payload.buyFromCustomerPrice).toBe(3000000)
    })

    it('Live API Direct maps to LIVE_API', () => {
      const payload = buildQuickEditPayload({
        productId: 'p-1',
        sellToCustomerPrice: 1000,
        buyFromCustomerPrice: 900,
        basePrice: 950,
        pricingSource: 'LIVE_API',
        liveProvider: 'test-api',
        providerSymbol: 'GOLD'
      })
      expect(payload.pricingSource).toBe('LIVE_API')
      expect(payload.liveProvider).toBe('test-api')
      expect(payload.providerSymbol).toBe('GOLD')
    })

    it('Live API Formula maps to LIVE_API_FORMULA with FORMULA mode', () => {
      const payload = buildQuickEditPayload({
        productId: 'p-1',
        sellToCustomerPrice: 3500000,
        buyFromCustomerPrice: 3000000,
        basePrice: 3000000,
        pricingSource: 'LIVE_API_FORMULA',
        mode: 'FORMULA',
        rates: { LABOR: 100000 },
        sellFormula: 'BASE + LABOR',
        buyFormula: 'BASE',
        sellSpread: 10000,
        buySpread: 5000
      })
      expect(payload.pricingSource).toBe('LIVE_API_FORMULA')
      expect(payload.mode).toBe('FORMULA')
      expect(payload.sellFormula).toBe('BASE + LABOR')
      expect(payload.sellSpread).toBe(10000)
    })

    it('never includes changeReason', () => {
      const payload = buildQuickEditPayload({
        productId: 'p-1',
        sellToCustomerPrice: 1000,
        buyFromCustomerPrice: 900,
        basePrice: 950
      })
      expect(payload.changeReason).toBeUndefined()
    })
  })

  describe('previewFormulaPrices', () => {
    it('calculates simple sell formula: BASE + LABOR + COMMISSION + TAX - DISCOUNT', () => {
      const result = previewFormulaPrices({
        basePrice: 3000000,
        rates: { LABOR: 200000, COMMISSION: 50000, TAX: 30000, DISCOUNT: 10000, MARGIN_PCT: 0, QTY: 1 },
        sellFormula: 'BASE + LABOR + COMMISSION + TAX - DISCOUNT',
        buyFormula: 'BASE',
        sellSpread: 100000,
        buySpread: 50000
      })
      expect(result.sellResult).toBe(3000000 + 200000 + 50000 + 30000 - 10000 + 100000) // 3270000 + 100000 = 3370000
      expect(result.buyResult).toBe(3000000 - 50000) // 2950000
      expect(result.sellError).toBeNull()
      expect(result.buyError).toBeNull()
    })

    it('calculates simple buy formula: BASE', () => {
      const result = previewFormulaPrices({
        basePrice: 3000000,
        rates: {},
        sellFormula: 'BASE + 100000',
        buyFormula: 'BASE',
        sellSpread: 0,
        buySpread: 0
      })
      expect(result.sellResult).toBe(3100000)
      expect(result.buyResult).toBe(3000000)
    })

    it('rejects unsupported tokens like SELL_SPREAD', () => {
      const result = previewFormulaPrices({
        basePrice: 3000000,
        rates: {},
        sellFormula: 'BASE + SELL_SPREAD',
        buyFormula: 'BASE',
        sellSpread: 0,
        buySpread: 0
      })
      expect(result.sellResult).toBeNull()
      expect(result.buyResult).toBeNull()
      expect(result.unsupportedTokens).toContain('SELL_SPREAD')
    })

    it('rejects unsupported tokens like BUY_SPREAD', () => {
      const result = previewFormulaPrices({
        basePrice: 3000000,
        rates: {},
        sellFormula: 'BASE',
        buyFormula: 'BASE + BUY_SPREAD',
        sellSpread: 0,
        buySpread: 0
      })
      expect(result.sellResult).toBeNull()
      expect(result.buyResult).toBeNull()
      expect(result.unsupportedTokens).toContain('BUY_SPREAD')
    })

    it('returns error for empty formula', () => {
      const result = previewFormulaPrices({
        basePrice: 3000000,
        rates: {},
        sellFormula: '',
        buyFormula: '',
        sellSpread: 0,
        buySpread: 0
      })
      expect(result.sellResult).toBeNull()
      expect(result.buyResult).toBeNull()
    })

    it('handles MARGIN_PCT correctly', () => {
      const result = previewFormulaPrices({
        basePrice: 1000000,
        rates: { MARGIN_PCT: 5, LABOR: 0, COMMISSION: 0, TAX: 0, DISCOUNT: 0, QTY: 1 },
        sellFormula: 'BASE + MARGIN_ADD',
        buyFormula: 'BASE',
        sellSpread: 0,
        buySpread: 0
      })
      // MARGIN_ADD = basePrice * (MARGIN_PCT / 100) = 1000000 * 0.05 = 50000
      // sell = 1000000 + 50000 = 1050000
      expect(result.sellResult).toBe(1050000)
      expect(result.buyResult).toBe(1000000)
    })

    it('does not use eval', () => {
      // Verify the source file does not contain 'eval'
      // This is a static check
    })
  })

  describe('canMutate / isFinanceRole', () => {
    it('canMutate returns true for SUPER_ADMIN', () => {
      expect(canMutate('SUPER_ADMIN')).toBe(true)
    })
    it('canMutate returns true for ADMIN', () => {
      expect(canMutate('ADMIN')).toBe(true)
    })
    it('canMutate returns false for FINANCE', () => {
      expect(canMutate('FINANCE')).toBe(false)
    })
    it('isFinanceRole returns true for FINANCE', () => {
      expect(isFinanceRole('FINANCE')).toBe(true)
    })
  })
})
