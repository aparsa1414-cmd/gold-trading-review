import {
  getEffectiveTradePrice,
  isPricingFormulaSafe,
  evaluateFormula,
  getPriceQuote
} from '@/lib/pricing'
import prisma from '@/lib/prisma'

jest.mock('@/lib/prisma', () => {
  const prismaMock = {
    product: { findUnique: jest.fn(), findMany: jest.fn() },
    priceConfig: { findFirst: jest.fn() },
    productPriceSet: { findFirst: jest.fn() }
  }
  return {
    __esModule: true,
    default: prismaMock,
    prisma: prismaMock
  }
})

const mockPrisma = prisma as jest.Mocked<typeof prisma>

const BASE_PRICE = 2500000

function makeConfig(overrides: Record<string, any> = {}) {
  return {
    id: 'cfg-1',
    productId: 'prod-1',
    side: 'BUY' as const,
    mode: 'FORMULA',
    formula: '',
    rates: { BASE: BASE_PRICE },
    buySpread: 0,
    sellSpread: 0,
    buySpreadType: 'FIXED',
    sellSpreadType: 'FIXED',
    active: true,
    available: true,
    status: 'PUBLISHED',
    ...overrides
  }
}

// ---------------
// 1. Formula Validation
// ---------------
describe('Formula Validation', () => {
  it('rejects malformed syntax (unclosed paren) at evaluation', () => {
    expect(isPricingFormulaSafe('BASE + (')).toBe(true)
    expect(() => evaluateFormula('BASE + (', { BASE: 100 })).toThrow('unexpected_token')
  })

  it('rejects unknown uppercase variable', () => {
    expect(isPricingFormulaSafe('BASE + HACK')).toBe(false)
  })

  it('rejects lowercase letters', () => {
    expect(isPricingFormulaSafe('base + labor')).toBe(false)
  })

  it('rejects dot access', () => {
    expect(isPricingFormulaSafe('BASE.toString()')).toBe(false)
  })

  it('rejects formula with percent sign', () => {
    expect(isPricingFormulaSafe('BASE % 10')).toBe(false)
  })

  it('accepts valid formula', () => {
    expect(isPricingFormulaSafe('BASE + LABOR')).toBe(true)
  })

  it('accepts formula with parentheses and operators', () => {
    expect(isPricingFormulaSafe('(BASE + LABOR) * 1.05 - DISCOUNT')).toBe(true)
  })

  it('rejects formula longer than 500 chars at evaluation', () => {
    const longFormula = 'BASE + '.repeat(84) + 'BASE'
    expect(longFormula.length).toBeGreaterThan(500)
    expect(isPricingFormulaSafe(longFormula)).toBe(true)
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({ formula: longFormula }),
      quantity: 1
    })
    expect(consoleSpy).toHaveBeenCalledWith(
      '[PricingFormulaError]',
      expect.objectContaining({ error: 'formula_too_long' })
    )
    expect(result.price).toBe(BASE_PRICE)
    consoleSpy.mockRestore()
  })
})

// ---------------
// 2. Silent Failure Regression
// ---------------
describe('Silent Failure Regression', () => {
  let consoleSpy: jest.SpyInstance

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'error').mockImplementation()
  })

  afterEach(() => {
    consoleSpy.mockRestore()
  })

  it('logs error and returns fallback price on division by zero', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({ formula: 'BASE / 0' }),
      quantity: 1
    })
    expect(consoleSpy).toHaveBeenCalledWith(
      '[PricingFormulaError]',
      expect.objectContaining({
        formula: 'BASE / 0',
        error: 'division_by_zero'
      })
    )
    expect(result.price).toBe(BASE_PRICE)
  })

  it('logs error and returns fallback price on unknown variable', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({ formula: 'BASE + XYZ' }),
      quantity: 1
    })
    expect(consoleSpy).toHaveBeenCalledWith(
      '[PricingFormulaError]',
      expect.objectContaining({ error: 'unsafe_formula' })
    )
    expect(result.price).toBe(BASE_PRICE)
  })

  it('logs error and returns fallback on mismatched parentheses', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({ formula: '(BASE + LABOR' }),
      quantity: 1
    })
    expect(consoleSpy).toHaveBeenCalledWith(
      '[PricingFormulaError]',
      expect.objectContaining({ error: 'mismatched_parens' })
    )
    expect(result.price).toBe(BASE_PRICE)
  })

  it('does not crash on any formula error — always returns a valid price', () => {
    const badFormulas = [
      'BASE / 0',
      'BASE + UNKNOWN',
      '(BASE + LABOR',
      'BASE + * LABOR',
      'BASE + LABOR + COMMISSION + TAX + DISCOUNT + MARGIN_PCT + MARGIN_ADD + QTY + EXTRA',
    ]
    for (const formula of badFormulas) {
      const result = getEffectiveTradePrice({
        side: 'BUY',
        basePrice: BASE_PRICE,
        buyConfig: makeConfig({ formula }),
        quantity: 1
      })
      expect(typeof result.price).toBe('number')
      expect(Number.isFinite(result.price)).toBe(true)
      expect(result.price).toBeGreaterThan(0)
    }
    expect(consoleSpy).toHaveBeenCalled()
  })
})

// ---------------
// 3. Negative / Zero Price Guard
// ---------------
describe('Negative / Zero Price Guard', () => {
  let consoleSpy: jest.SpyInstance

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'error').mockImplementation()
  })

  afterEach(() => {
    consoleSpy.mockRestore()
  })

  it('throws invalid_price_result when formula returns negative', () => {
    expect(() =>
      getEffectiveTradePrice({
        side: 'BUY',
        basePrice: BASE_PRICE,
        buyConfig: makeConfig({ formula: 'DISCOUNT - BASE' }),
        quantity: 1
      })
    ).toThrow('invalid_price_result')
    expect(consoleSpy).toHaveBeenCalledWith(
      '[PricingInvalidPrice]',
      expect.objectContaining({ price: expect.any(Number) })
    )
  })

  it('throws invalid_price_result when formula returns zero', () => {
    expect(() =>
      getEffectiveTradePrice({
        side: 'BUY',
        basePrice: BASE_PRICE,
        buyConfig: makeConfig({ formula: 'BASE - BASE' }),
        quantity: 1
      })
    ).toThrow('invalid_price_result')
    expect(consoleSpy).toHaveBeenCalledWith(
      '[PricingInvalidPrice]',
      expect.objectContaining({ price: 0 })
    )
  })

  it('handles INFINITY/NaN gracefully via catch block', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({ formula: 'BASE / 0' }),
      quantity: 1
    })
    expect(consoleSpy).toHaveBeenCalledTimes(1)
    expect(result.price).toBe(BASE_PRICE)
  })

  it('returns fixed price of 0 without throwing (guard only applies to formula path)', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: 0,
      buyConfig: makeConfig({
        mode: 'FIXED',
        fixedPrice: 0,
        formula: ''
      }),
      quantity: 1
    })
    expect(result.price).toBe(0)
  })
})

// ---------------
// 4. MARGIN Token Protection
// ---------------
describe('MARGIN Token Protection', () => {
  it('rejects MARGIN as a disallowed token', () => {
    expect(isPricingFormulaSafe('BASE + MARGIN')).toBe(false)
  })

  it('accepts MARGIN_ADD as a valid token', () => {
    expect(isPricingFormulaSafe('BASE + MARGIN_ADD')).toBe(true)
  })

  it('evaluates MARGIN_ADD correctly in getEffectiveTradePrice', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: 1000000,
      buyConfig: makeConfig({
        formula: 'BASE + MARGIN_ADD',
        rates: { BASE: 1000000, MARGIN_PCT: 10 }
      }),
      quantity: 1
    })
    expect(result.price).toBe(1100000)
  })
})

// ---------------
// 5. BASE Fallback Logging
// ---------------
describe('BASE Fallback Logging', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('logs warning and falls back to 2500 when BASE and product.price are both missing', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation()
    const product = { id: 'prod-1', name: 'Gold', price: null }
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })

    expect(warnSpy).toHaveBeenCalledWith(
      '[Pricing] BASE fallback used',
      expect.objectContaining({ productId: 'prod-1' })
    )
    expect(quote.price).toBe(2500)
    warnSpy.mockRestore()
  })

  it('does NOT log BASE fallback when rates.BASE is present', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation()
    const product = { id: 'prod-1', name: 'Gold', price: null }
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(makeConfig({ rates: { BASE: 5000 } }) as any)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })

    expect(warnSpy).not.toHaveBeenCalled()
    expect(quote.price).toBe(5000)
    warnSpy.mockRestore()
  })
})

// ---------------
// 6. Deterministic Pricing
// ---------------
describe('Deterministic Pricing', () => {
  it('evaluates BASE + LABOR correctly', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({
        formula: 'BASE + LABOR',
        rates: { BASE: BASE_PRICE, LABOR: 50000 }
      }),
      quantity: 1
    })
    expect(result.price).toBe(BASE_PRICE + 50000)
  })

  it('respects operator precedence: BASE + (LABOR * 2)', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({
        formula: 'BASE + (LABOR * 2)',
        rates: { BASE: BASE_PRICE, LABOR: 50000 }
      }),
      quantity: 1
    })
    const expected = BASE_PRICE + (50000 * 2)
    expect(result.price).toBe(expected)
  })

  it('handles multiplication before addition: BASE + LABOR * 3', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({
        formula: 'BASE + LABOR * 3',
        rates: { BASE: BASE_PRICE, LABOR: 50000 }
      }),
      quantity: 1
    })
    const expected = BASE_PRICE + (50000 * 3)
    expect(result.price).toBe(expected)
  })

  it('evaluates floating point formula: BASE * 1.17', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: 1000000,
      buyConfig: makeConfig({
        formula: 'BASE * 1.17',
        rates: { BASE: 1000000 }
      }),
      quantity: 1
    })
    expect(result.price).toBe(1170000)
    expect(Number.isFinite(result.price)).toBe(true)
  })

  it('uses QTY variable correctly', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({
        formula: 'BASE * QTY',
        rates: { BASE: BASE_PRICE }
      }),
      quantity: 5
    })
    expect(result.price).toBe(BASE_PRICE * 5)
  })

  it('evaluates all variables combined', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: 1000000,
      buyConfig: makeConfig({
        formula: 'BASE + LABOR + COMMISSION + TAX - DISCOUNT + MARGIN_ADD',
        rates: {
          BASE: 1000000,
          LABOR: 50000,
          COMMISSION: 20000,
          TAX: 15000,
          DISCOUNT: 10000,
          MARGIN_PCT: 5
        }
      }),
      quantity: 1
    })
    const expected = 1000000 + 50000 + 20000 + 15000 - 10000 + (1000000 * 0.05)
    expect(result.price).toBe(expected)
  })
})

// ---------------
// 7. Logging Expectations (aggregate)
// ---------------
describe('Logging Expectations', () => {
  it('does NOT log when formula is valid', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation()
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation()
    getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({
        formula: 'BASE + LABOR',
        rates: { BASE: BASE_PRICE, LABOR: 50000 }
      }),
      quantity: 1
    })
    expect(errorSpy).not.toHaveBeenCalled()
    expect(warnSpy).not.toHaveBeenCalled()
    errorSpy.mockRestore()
    warnSpy.mockRestore()
  })

  it('logs formula error exactly once per bad formula', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation()
    getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: makeConfig({ formula: 'BASE / 0' }),
      quantity: 1
    })
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledWith(
      '[PricingFormulaError]',
      expect.objectContaining({ error: 'division_by_zero' })
    )
    errorSpy.mockRestore()
  })

  it('logs invalid_price error exactly once', () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation()
    expect(() =>
      getEffectiveTradePrice({
        side: 'BUY',
        basePrice: BASE_PRICE,
        buyConfig: makeConfig({ formula: 'DISCOUNT - BASE' }),
        quantity: 1
      })
    ).toThrow('invalid_price_result')
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledWith(
      '[PricingInvalidPrice]',
      expect.any(Object)
    )
    errorSpy.mockRestore()
  })
})

// ---------------
// 8. Invariants
// ---------------
describe('Invariants', () => {
  let errorSpy: jest.SpyInstance

  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation()
  })

  afterEach(() => {
    errorSpy.mockRestore()
  })

  it('never returns price <= 0 for valid positive inputs', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: 1000,
      buyConfig: makeConfig({
        formula: 'BASE + LABOR',
        rates: { BASE: 1000, LABOR: 100 }
      }),
      quantity: 1
    })
    expect(result.price).toBeGreaterThan(0)
  })

  it('never returns NaN', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: 1000,
      buyConfig: makeConfig({}),
      quantity: 1
    })
    expect(Number.isFinite(result.price)).toBe(true)
  })

  it('never returns undefined price', () => {
    const result = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: 1000,
      buyConfig: makeConfig({}),
      quantity: 1
    })
    expect(result.price).toBeDefined()
  })

  it('all valid formulas produce finite positive price', () => {
    const validCases = [
      { formula: 'BASE', rates: { BASE: 1000 } },
      { formula: 'BASE + LABOR', rates: { BASE: 1000, LABOR: 100 } },
      { formula: 'BASE - DISCOUNT', rates: { BASE: 1000, DISCOUNT: 50 } },
      { formula: '(BASE + LABOR) * 1.1', rates: { BASE: 1000, LABOR: 100 } },
    ]
    for (const c of validCases) {
      const r = getEffectiveTradePrice({
        side: 'BUY',
        basePrice: 1000,
        buyConfig: makeConfig({ formula: c.formula, rates: c.rates }),
        quantity: 1
      })
      expect(Number.isFinite(r.price)).toBe(true)
      expect(r.price).toBeGreaterThan(0)
    }
  })

  it('BUY price is always >= SELL price for same configs', () => {
    const buyCfg = makeConfig({
      side: 'BUY',
      buySpread: 100000,
      sellSpread: 0,
      formula: ''
    })
    const sellCfg = makeConfig({
      id: 'cfg-2',
      side: 'SELL',
      buySpread: 0,
      sellSpread: 50000,
      formula: ''
    })
    const buyResult = getEffectiveTradePrice({
      side: 'BUY',
      basePrice: BASE_PRICE,
      buyConfig: buyCfg,
      sellConfig: sellCfg,
      quantity: 1
    })
    const sellResult = getEffectiveTradePrice({
      side: 'SELL',
      basePrice: BASE_PRICE,
      buyConfig: buyCfg,
      sellConfig: sellCfg,
      quantity: 1
    })
    expect(buyResult.price).toBeGreaterThanOrEqual(sellResult.price)
  })
})

// ---------------
// evaluateFormula direct (low-level guard)
// ---------------
describe('evaluateFormula edge cases', () => {
  it('throws on division by zero', () => {
    expect(() => evaluateFormula('BASE / 0', { BASE: 100 })).toThrow('division_by_zero')
  })

  it('throws on unknown variable (not in ALLOWED_FORMULA_TOKENS)', () => {
    expect(() => evaluateFormula('BASE + UNKNOWN', { BASE: 100 })).toThrow('unsafe_formula')
  })

  it('throws on mismatched parentheses', () => {
    expect(() => evaluateFormula('(BASE + LABOR', { BASE: 100, LABOR: 50 })).toThrow('mismatched_parens')
  })

  it('throws on non-finite result', () => {
    expect(() => evaluateFormula('BASE / 0', { BASE: 100 })).toThrow()
  })

  it('throws on unsafe (unrecognized) formula', () => {
    expect(() => evaluateFormula('process.env.X', { BASE: 0 })).toThrow('unsafe_formula')
  })

  it('returns correct result for chained operations', () => {
    expect(evaluateFormula('BASE + LABOR - DISCOUNT', {
      BASE: 1000, LABOR: 100, DISCOUNT: 50
    })).toBe(1050)
  })

  it('evaluates nested parentheses correctly', () => {
    expect(evaluateFormula('(BASE + LABOR) * (1 + MARGIN_PCT / 100)', {
      BASE: 1000, LABOR: 100, MARGIN_PCT: 10
    })).toBe(1210)
  })

  it('handles unary negation', () => {
    expect(evaluateFormula('BASE + -DISCOUNT', {
      BASE: 1000, DISCOUNT: 200
    })).toBe(800)
  })

  it('handles unary plus', () => {
    expect(evaluateFormula('+BASE + LABOR', {
      BASE: 1000, LABOR: 50
    })).toBe(1050)
  })
})

// ---------------
// 9. V2 ProductPriceSet Read Compatibility
// ---------------
function makePriceSet(overrides: Record<string, any> = {}) {
  const now = new Date()
  return {
    id: 'pps-1',
    productId: 'prod-1',
    version: 1,
    sellToCustomerPrice: 3100000,
    buyFromCustomerPrice: 2900000,
    basePrice: 3000000,
    currencyUnit: 'TOMAN',
    pricingSource: 'MANUAL',
    liveProvider: null,
    providerSymbol: null,
    fallbackToManual: false,
    maxAllowedStaleSeconds: null,
    mode: 'SPOT',
    rates: { BASE: 3000000, LABOR: 50000, COMMISSION: 10000 },
    sellFormula: null,
    buyFormula: null,
    sellSpread: null,
    buySpread: null,
    sellSpreadType: 'FIXED',
    buySpreadType: 'FIXED',
    status: 'PUBLISHED',
    active: true,
    available: true,
    startsAt: null,
    endsAt: null,
    createdBy: 'admin-1',
    updatedBy: null,
    parentSetId: null,
    supersededAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides
  }
}

describe('V2 ProductPriceSet Read Compatibility', () => {
  const product = { id: 'prod-1', name: 'Gold', price: 3000000 }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  // ----- V2 manual path -----

  it('uses active published MANUAL ProductPriceSet when available', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(makePriceSet() as any)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(3100000)
  })

  it('BUY side returns sellToCustomerPrice from ProductPriceSet', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ sellToCustomerPrice: 3150000, buyFromCustomerPrice: 2950000 }) as any
    )

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(3150000)
  })

  it('SELL side returns buyFromCustomerPrice from ProductPriceSet', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ sellToCustomerPrice: 3150000, buyFromCustomerPrice: 2950000 }) as any
    )

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'SELL' })
    expect(quote.price).toBe(2950000)
  })

  it('query filters by status PUBLISHED (not DRAFT/ARCHIVED)', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    await getPriceQuote({ productId: 'prod-1', side: 'BUY' })

    const call = mockPrisma.productPriceSet.findFirst.mock.calls[0][0]
    expect(call.where.status).toBe('PUBLISHED')
  })

  it('query filters by active=true', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    await getPriceQuote({ productId: 'prod-1', side: 'BUY' })

    const call = mockPrisma.productPriceSet.findFirst.mock.calls[0][0]
    expect(call.where.active).toBe(true)
  })

  it('query filters by available=true', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    await getPriceQuote({ productId: 'prod-1', side: 'BUY' })

    const call = mockPrisma.productPriceSet.findFirst.mock.calls[0][0]
    expect(call.where.available).toBe(true)
  })

  it('filters by startsAt <= now in the ProductPriceSet query', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(makeConfig({ mode: 'FIXED', fixedPrice: 2500000 }) as any)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    await getPriceQuote({ productId: 'prod-1', side: 'BUY' })

    const call = mockPrisma.productPriceSet.findFirst.mock.calls[0][0]
    expect(call.where.AND[0].OR).toEqual(
      expect.arrayContaining([{ startsAt: null }, { startsAt: { lte: expect.any(Date) } }])
    )
  })

  it('filters by endsAt >= now in the ProductPriceSet query', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(makeConfig({ mode: 'FIXED', fixedPrice: 2500000 }) as any)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    await getPriceQuote({ productId: 'prod-1', side: 'BUY' })

    const call = mockPrisma.productPriceSet.findFirst.mock.calls[0][0]
    expect(call.where.AND[1].OR).toEqual(
      expect.arrayContaining([{ endsAt: null }, { endsAt: { gte: expect.any(Date) } }])
    )
  })

  // ----- Fallback behavior -----

  it('falls back to PriceConfig when no valid ProductPriceSet exists', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(makeConfig({ mode: 'FIXED', fixedPrice: 2800000 }) as any)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(2800000)
  })

  // ----- Live source safe behavior -----

  it('LIVE_API with fallbackToManual=true uses stored ProductPriceSet prices', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ pricingSource: 'LIVE_API', fallbackToManual: true }) as any
    )

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(3100000)
  })

  it('LIVE_API_FORMULA with fallbackToManual=true uses stored ProductPriceSet prices', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ pricingSource: 'LIVE_API_FORMULA', fallbackToManual: true }) as any
    )

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(3100000)
  })

  it('LIVE_API with fallbackToManual=false falls back to PriceConfig', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ pricingSource: 'LIVE_API', fallbackToManual: false }) as any
    )
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(makeConfig({ mode: 'FIXED', fixedPrice: 2900000 }) as any)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(2900000)
  })

  it('LIVE_API_FORMULA with fallbackToManual=false falls back to PriceConfig', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ pricingSource: 'LIVE_API_FORMULA', fallbackToManual: false }) as any
    )
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(makeConfig({ mode: 'FIXED', fixedPrice: 2900000 }) as any)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(2900000)
  })

  it('LIVE_API with fallbackToManual=false and no PriceConfig returns product.price fallback', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ pricingSource: 'LIVE_API', fallbackToManual: false }) as any
    )
    mockPrisma.priceConfig.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(3000000)
  })

  // ----- V2 uses stored prices directly (FIXED mode) -----

  it('uses stored sellToCustomerPrice for BUY regardless of buySpread', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ buySpread: 50000, sellToCustomerPrice: 3100000 }) as any
    )

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.price).toBe(3100000)
  })

  it('uses stored buyFromCustomerPrice for SELL regardless of sellSpread', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ sellSpread: 30000, buyFromCustomerPrice: 2900000 }) as any
    )

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'SELL' })
    expect(quote.price).toBe(2900000)
  })

  it('updatesAt is set from ProductPriceSet when V2 path is used', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(product as any)
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(makePriceSet() as any)

    const quote = await getPriceQuote({ productId: 'prod-1', side: 'BUY' })
    expect(quote.updatedAt).toBeDefined()
    expect(typeof quote.updatedAt).toBe('string')
  })
})
