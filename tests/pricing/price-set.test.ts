import {
  validateProductPriceSetInput,
  getActiveProductPriceSet,
  getProductPriceSetHistory,
  createProductPriceSet,
  activateProductPriceSet,
  archiveProductPriceSet,
  supersedeProductPriceSet
} from '@/lib/price-set'
import { toLegacyBuyConfig, toLegacySellConfig, toLegacyNeutralConfig } from '@/lib/price-set-adapter'
import prisma from '@/lib/prisma'

jest.mock('@/lib/prisma', () => {
  const mockPrisma = {
    product: { findUnique: jest.fn() },
    priceConfig: { findFirst: jest.fn() },
    productPriceSet: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn()
    },
    $transaction: jest.fn(async (fn: any) => fn(mockPrisma))
  }
  return {
    __esModule: true,
    default: mockPrisma,
    prisma: mockPrisma
  }
})

const mockPrisma = prisma as jest.Mocked<typeof prisma>

function makePriceSet(overrides: Record<string, any> = {}) {
  const now = new Date()
  return {
    id: 'pps-1',
    productId: 'prod-1',
    version: 1,
    sellToCustomerPrice: 3000000,
    buyFromCustomerPrice: 2900000,
    basePrice: 2950000,
    currencyUnit: 'TOMAN',
    pricingSource: 'MANUAL',
    liveProvider: null,
    providerSymbol: null,
    fallbackToManual: false,
    maxAllowedStaleSeconds: null,
    mode: 'SPOT',
    rates: { BASE: 2950000, LABOR: 50000, COMMISSION: 10000 },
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

// ============================================================
// Validation
// ============================================================
describe('validateProductPriceSetInput', () => {
  it('accepts valid manual prices where sell > buy > 0', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'MANUAL'
    })
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('rejects zero sellToCustomerPrice', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 0,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('sellToCustomerPrice must be greater than 0')
  })

  it('rejects negative buyFromCustomerPrice', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: -100,
      basePrice: 2950000
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('buyFromCustomerPrice must be greater than 0')
  })

  it('rejects sellToCustomerPrice equal to buyFromCustomerPrice', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 2900000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('sellToCustomerPrice')])
    )
  })

  it('rejects sellToCustomerPrice less than buyFromCustomerPrice', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 2800000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('sellToCustomerPrice')])
    )
  })

  it('rejects invalid mode', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      mode: 'INVALID_MODE' as any
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('Invalid mode')])
    )
  })

  it('rejects invalid status', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      status: 'INVALID_STATUS' as any
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('Invalid status')])
    )
  })

  it('rejects startsAt after endsAt', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      startsAt: '2026-06-20',
      endsAt: '2026-06-10'
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('startsAt must be before endsAt')
  })

  it('accepts valid startsAt/endsAt', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      startsAt: '2026-06-10',
      endsAt: '2026-06-20'
    })
    expect(result.valid).toBe(true)
  })

  it('rejects unsafe sellFormula', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      sellFormula: 'process.env.SECRET'
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('sellFormula')])
    )
  })

  it('rejects unsafe buyFormula', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      buyFormula: 'UNKNOWN + BASE'
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('buyFormula')])
    )
  })

  it('accepts valid formulas', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      sellFormula: 'BASE + LABOR',
      buyFormula: 'BASE - DISCOUNT'
    })
    expect(result.valid).toBe(true)
  })

  // ---------- pricingSource validation ----------

  it('accepts MANUAL pricing source without liveProvider', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'MANUAL'
    })
    expect(result.valid).toBe(true)
  })

  it('rejects LIVE_API without liveProvider and providerSymbol', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'LIVE_API'
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('liveProvider')])
    )
  })

  it('rejects LIVE_API_FORMULA without liveProvider and providerSymbol', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'LIVE_API_FORMULA'
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('liveProvider')])
    )
  })

  it('accepts LIVE_API with liveProvider and providerSymbol', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'LIVE_API',
      liveProvider: 'ertebatat',
      providerSymbol: 'GOLD_18K_IR'
    })
    expect(result.valid).toBe(true)
  })

  it('accepts LIVE_API_FORMULA with liveProvider and providerSymbol', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'LIVE_API_FORMULA',
      liveProvider: 'ertebatat',
      providerSymbol: 'GOLD_18K_IR'
    })
    expect(result.valid).toBe(true)
  })

  it('rejects invalid pricingSource string', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'INVALID_SOURCE' as any
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toEqual(
      expect.arrayContaining([expect.stringContaining('pricingSource')])
    )
  })

  it('rejects zero maxAllowedStaleSeconds', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      maxAllowedStaleSeconds: 0
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('maxAllowedStaleSeconds must be a positive integer')
  })

  it('rejects negative maxAllowedStaleSeconds', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      maxAllowedStaleSeconds: -5
    })
    expect(result.valid).toBe(false)
    expect(result.errors).toContain('maxAllowedStaleSeconds must be a positive integer')
  })

  it('accepts valid maxAllowedStaleSeconds', () => {
    const result = validateProductPriceSetInput({
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      maxAllowedStaleSeconds: 300
    })
    expect(result.valid).toBe(true)
  })
})

// ============================================================
// getActiveProductPriceSet
// ============================================================
describe('getActiveProductPriceSet', () => {
  it('returns the active published set for a product', async () => {
    const mockSet = makePriceSet()
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(mockSet as any)

    const result = await getActiveProductPriceSet('prod-1')

    expect(result).not.toBeNull()
    expect(result!.id).toBe('pps-1')
    expect(result!.active).toBe(true)
    expect(result!.status).toBe('PUBLISHED')
    expect(mockPrisma.productPriceSet.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          productId: 'prod-1',
          active: true,
          status: 'PUBLISHED',
          available: true
        })
      })
    )
  })

  it('ignores DRAFT status', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)

    const result = await getActiveProductPriceSet('prod-1')

    expect(result).toBeNull()
    expect(mockPrisma.productPriceSet.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'PUBLISHED' })
      })
    )
  })

  it('ignores ARCHIVED records', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)

    await getActiveProductPriceSet('prod-1')

    const call = mockPrisma.productPriceSet.findFirst.mock.calls[0][0]
    expect(call.where.status).toBe('PUBLISHED')
  })

  it('ignores unavailable sets', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)

    await getActiveProductPriceSet('prod-1')

    const call = mockPrisma.productPriceSet.findFirst.mock.calls[0][0]
    expect(call.where.available).toBe(true)
  })

  it('returns null when no active set exists', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)

    const result = await getActiveProductPriceSet('prod-1')

    expect(result).toBeNull()
  })
})

// ============================================================
// getProductPriceSetHistory
// ============================================================
describe('getProductPriceSetHistory', () => {
  it('returns price sets ordered by version desc', async () => {
    const mockSets = [
      makePriceSet({ id: 'pps-2', version: 2 }),
      makePriceSet({ id: 'pps-1', version: 1 })
    ]
    mockPrisma.productPriceSet.findMany.mockResolvedValue(mockSets as any)

    const result = await getProductPriceSetHistory('prod-1')

    expect(result).toHaveLength(2)
    expect(result[0].version).toBe(2)
    expect(result[1].version).toBe(1)
    expect(mockPrisma.productPriceSet.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { productId: 'prod-1' },
        orderBy: { version: 'desc' }
      })
    )
  })
})

// ============================================================
// createProductPriceSet
// ============================================================
describe('createProductPriceSet', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('creates a DRAFT set with version 1 when no previous sets exist', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    mockPrisma.productPriceSet.create.mockResolvedValue(makePriceSet({
      version: 1,
      status: 'DRAFT',
      active: false
    }) as any)

    const result = await createProductPriceSet({
      productId: 'prod-1',
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      status: 'DRAFT'
    }, 'admin-1')

    expect(result.version).toBe(1)
    expect(mockPrisma.productPriceSet.findFirst).toHaveBeenCalled()
    expect(mockPrisma.productPriceSet.create).toHaveBeenCalled()
  })

  it('increments version when a previous set exists', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ version: 1 }) as any
    )
    mockPrisma.productPriceSet.create.mockResolvedValue(makePriceSet({
      version: 2,
      status: 'DRAFT',
      active: false
    }) as any)

    const result = await createProductPriceSet({
      productId: 'prod-1',
      sellToCustomerPrice: 3100000,
      buyFromCustomerPrice: 3000000,
      basePrice: 3050000,
      status: 'DRAFT'
    })

    expect(result.version).toBe(2)
  })

  it('deactivates previous active sets when creating PUBLISHED active set', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(
      makePriceSet({ version: 1 }) as any
    )
    const newSet = makePriceSet({
      id: 'pps-2',
      version: 2,
      status: 'PUBLISHED',
      active: true
    })
    mockPrisma.productPriceSet.create.mockResolvedValue(newSet as any)
    mockPrisma.productPriceSet.updateMany.mockResolvedValue({ count: 1 } as any)

    const result = await createProductPriceSet({
      productId: 'prod-1',
      sellToCustomerPrice: 3100000,
      buyFromCustomerPrice: 3000000,
      basePrice: 3050000,
      status: 'PUBLISHED',
      active: true
    })

    expect(result.status).toBe('PUBLISHED')
    expect(result.active).toBe(true)
    expect(mockPrisma.$transaction).toHaveBeenCalled()
  })

  it('throws validation error for invalid input', async () => {
    await expect(
      createProductPriceSet({
        productId: 'prod-1',
        sellToCustomerPrice: 0,
        buyFromCustomerPrice: 2900000,
        basePrice: 2950000
      })
    ).rejects.toThrow('PriceSet validation failed')
  })

  it('stores live API metadata correctly', async () => {
    mockPrisma.productPriceSet.findFirst.mockResolvedValue(null)
    const liveSet = makePriceSet({
      pricingSource: 'LIVE_API_FORMULA',
      liveProvider: 'ertebatat',
      providerSymbol: 'GOLD_18K_IR',
      fallbackToManual: true,
      maxAllowedStaleSeconds: 300
    })
    mockPrisma.productPriceSet.create.mockResolvedValue(liveSet as any)

    const result = await createProductPriceSet({
      productId: 'prod-1',
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000,
      pricingSource: 'LIVE_API_FORMULA',
      liveProvider: 'ertebatat',
      providerSymbol: 'GOLD_18K_IR',
      fallbackToManual: true,
      maxAllowedStaleSeconds: 300
    }, 'admin-1')

    expect(result.pricingSource).toBe('LIVE_API_FORMULA')
    expect(result.liveProvider).toBe('ertebatat')
    expect(result.providerSymbol).toBe('GOLD_18K_IR')
    expect(result.fallbackToManual).toBe(true)
    expect(result.maxAllowedStaleSeconds).toBe(300)
  })
})

// ============================================================
// activateProductPriceSet
// ============================================================
describe('activateProductPriceSet', () => {
  it('activates a set and deactivates others', async () => {
    const targetSet = makePriceSet({
      id: 'pps-2',
      version: 2,
      active: false,
      status: 'DRAFT'
    })
    mockPrisma.productPriceSet.findUnique.mockResolvedValue(targetSet as any)
    mockPrisma.productPriceSet.updateMany.mockResolvedValue({ count: 1 } as any)
    mockPrisma.productPriceSet.update.mockResolvedValue({
      ...targetSet,
      active: true,
      status: 'PUBLISHED',
      available: true
    } as any)

    const result = await activateProductPriceSet('pps-2', 'admin-1')

    expect(mockPrisma.$transaction).toHaveBeenCalled()
    expect(mockPrisma.productPriceSet.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          productId: targetSet.productId,
          active: true,
          id: { not: 'pps-2' }
        })
      })
    )
  })

  it('throws when set not found', async () => {
    mockPrisma.productPriceSet.findUnique.mockResolvedValue(null)

    await expect(
      activateProductPriceSet('non-existent')
    ).rejects.toThrow('ProductPriceSet not found')
  })
})

// ============================================================
// archiveProductPriceSet
// ============================================================
describe('archiveProductPriceSet', () => {
  it('sets status to ARCHIVED and active to false', async () => {
    const archivedSet = makePriceSet({
      status: 'ARCHIVED',
      active: false,
      available: false
    })
    mockPrisma.productPriceSet.update.mockResolvedValue(archivedSet as any)

    const result = await archiveProductPriceSet('pps-1', 'admin-1')

    expect(result.status).toBe('ARCHIVED')
    expect(result.active).toBe(false)
    expect(result.available).toBe(false)
    expect(mockPrisma.productPriceSet.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'pps-1' },
        data: expect.objectContaining({
          status: 'ARCHIVED',
          active: false,
          available: false
        })
      })
    )
  })
})

// ============================================================
// supersedeProductPriceSet
// ============================================================
describe('supersedeProductPriceSet', () => {
  it('creates new version from previous and marks previous as superseded', async () => {
    const previousSet = makePriceSet({
      id: 'pps-1',
      version: 1,
      sellToCustomerPrice: 3000000,
      buyFromCustomerPrice: 2900000,
      basePrice: 2950000
    })
    const newSet = makePriceSet({
      id: 'pps-2',
      version: 2,
      sellToCustomerPrice: 3100000,
      buyFromCustomerPrice: 3000000,
      basePrice: 3050000
    })

    mockPrisma.productPriceSet.findUnique
      .mockResolvedValueOnce(previousSet as any)
    mockPrisma.productPriceSet.findFirst
      .mockResolvedValueOnce(previousSet as any)
    mockPrisma.productPriceSet.create
      .mockResolvedValueOnce(newSet as any)
    mockPrisma.productPriceSet.update
      .mockResolvedValueOnce({ ...previousSet, supersededAt: new Date(), active: false } as any)

    const result = await supersedeProductPriceSet('pps-1', {
      sellToCustomerPrice: 3100000,
      buyFromCustomerPrice: 3000000,
      basePrice: 3050000
    }, 'admin-1')

    expect(result.id).toBe('pps-2')
    expect(result.version).toBe(2)
    expect(mockPrisma.productPriceSet.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'pps-1' },
        data: expect.objectContaining({
          supersededAt: expect.any(Date),
          active: false
        })
      })
    )
  })

  it('throws when previous set not found', async () => {
    mockPrisma.productPriceSet.findUnique.mockResolvedValue(null)

    await expect(
      supersedeProductPriceSet('non-existent', {
        sellToCustomerPrice: 3100000,
        buyFromCustomerPrice: 3000000,
        basePrice: 3050000
      })
    ).rejects.toThrow('Previous ProductPriceSet not found')
  })
})

// ============================================================
// Adapter: toLegacyBuyConfig
// ============================================================
describe('Adapter: toLegacyBuyConfig', () => {
  it('maps side to BUY and uses sellToCustomerPrice as fixedPrice', () => {
    const priceSet = makePriceSet() as any

    const config = toLegacyBuyConfig(priceSet)

    expect(config.side).toBe('BUY')
    expect(config.fixedPrice).toBe(3000000)
    expect(config.mode).toBe('SPOT')
    expect(config.available).toBe(true)
  })

  it('maps sellFormula to formula field', () => {
    const priceSet = makePriceSet({
      sellFormula: 'BASE + LABOR',
      buyFormula: 'BASE - DISCOUNT'
    }) as any

    const config = toLegacyBuyConfig(priceSet)

    expect(config.formula).toBe('BASE + LABOR')
  })

  it('maps buySpread correctly', () => {
    const priceSet = makePriceSet({
      buySpread: 50000,
      buySpreadType: 'FIXED'
    }) as any

    const config = toLegacyBuyConfig(priceSet)

    expect(config.buySpread).toBe(50000)
    expect(config.buySpreadType).toBe('FIXED')
    expect(config.sellSpread).toBeNull()
    expect(config.sellSpreadType).toBeNull()
  })
})

// ============================================================
// Adapter: toLegacySellConfig
// ============================================================
describe('Adapter: toLegacySellConfig', () => {
  it('maps side to SELL and uses buyFromCustomerPrice as fixedPrice', () => {
    const priceSet = makePriceSet() as any

    const config = toLegacySellConfig(priceSet)

    expect(config.side).toBe('SELL')
    expect(config.fixedPrice).toBe(2900000)
    expect(config.mode).toBe('SPOT')
    expect(config.available).toBe(true)
  })

  it('maps buyFormula to formula field', () => {
    const priceSet = makePriceSet({
      sellFormula: 'BASE + LABOR',
      buyFormula: 'BASE - DISCOUNT'
    }) as any

    const config = toLegacySellConfig(priceSet)

    expect(config.formula).toBe('BASE - DISCOUNT')
  })

  it('maps sellSpread correctly', () => {
    const priceSet = makePriceSet({
      sellSpread: 30000,
      sellSpreadType: 'FIXED'
    }) as any

    const config = toLegacySellConfig(priceSet)

    expect(config.sellSpread).toBe(30000)
    expect(config.sellSpreadType).toBe('FIXED')
    expect(config.buySpread).toBeNull()
    expect(config.buySpreadType).toBeNull()
  })
})

// ============================================================
// Adapter: toLegacyNeutralConfig
// ============================================================
describe('Adapter: toLegacyNeutralConfig', () => {
  it('maps side to null and uses basePrice as fixedPrice', () => {
    const priceSet = makePriceSet() as any

    const config = toLegacyNeutralConfig(priceSet)

    expect(config.side).toBeNull()
    expect(config.fixedPrice).toBe(2950000)
    expect(config.buySpread).toBeNull()
    expect(config.sellSpread).toBeNull()
  })

  it('sets formula to null', () => {
    const priceSet = makePriceSet({
      sellFormula: 'BASE + LABOR'
    }) as any

    const config = toLegacyNeutralConfig(priceSet)

    expect(config.formula).toBeNull()
  })
})
