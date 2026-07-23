import { GET as listGet, POST as createPost } from '@/app/api/admin/pricing/v2/route'
import { GET as singleGet, PATCH as updatePatch } from '@/app/api/admin/pricing/v2/[id]/route'
import { POST as activatePost } from '@/app/api/admin/pricing/v2/[id]/activate/route'
import { POST as archivePost } from '@/app/api/admin/pricing/v2/[id]/archive/route'
import { GET as historyGet } from '@/app/api/admin/pricing/v2/product/[productId]/history/route'

jest.mock('@/lib/authz', () => ({ requireRole: jest.fn() }))
jest.mock('@/lib/admin-rate-limit', () => ({ checkAdminRateLimit: jest.fn() }))
jest.mock('@/lib/broadcasters/price-signal', () => ({
  broadcastPriceUpdate: jest.fn()
}))
jest.mock('@/lib/price-cache', () => ({ invalidatePriceCache: jest.fn() }))

jest.mock('@/lib/prisma', () => {
  const c: any = {}
  c.productPriceSet = {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn()
  }
  c.product = { findUnique: jest.fn(), findMany: jest.fn() }
  c.$transaction = jest.fn(async (fn: any) => fn(c))
  c.$disconnect = jest.fn()
  return { __esModule: true, default: c, prisma: c }
})

const mockRequireRole = jest.requireMock('@/lib/authz').requireRole
const now = new Date('2026-06-15T08:00:00Z')
const mockAdmin = { userId: 'admin-1', role: 'ADMIN', isActive: true }

function prisma() {
  return jest.requireMock('@/lib/prisma').default as any
}

function makeRecord(overrides: Record<string, any> = {}) {
  return {
    id: 'ps-1',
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
    rates: null,
    sellFormula: null,
    buyFormula: null,
    sellSpread: null,
    buySpread: null,
    sellSpreadType: 'FIXED',
    buySpreadType: 'FIXED',
    status: 'DRAFT',
    active: false,
    available: true,
    startsAt: null,
    endsAt: null,
    createdBy: 'admin-1',
    updatedBy: null,
    parentSetId: null,
    supersededAt: null,
    createdAt: now,
    updatedAt: now,
    product: { id: 'prod-1', name: 'Test Gold', symbol: 'GOLD' },
    ...overrides
  }
}

beforeEach(() => {
  jest.clearAllMocks()
  mockRequireRole.mockResolvedValue(mockAdmin)
})

async function callHandler(
  handler: Function,
  reqOpts?: RequestInit,
  params?: any
) {
  const req = new Request('http://localhost/api/admin/pricing/v2', {
    headers: { 'Content-Type': 'application/json' },
    ...reqOpts
  })
  return handler(req, params ? { params } : undefined)
}

// ---------- GET (list) ----------
describe('GET /api/admin/pricing/v2', () => {
  it('lists ProductPriceSet records', async () => {
    prisma().productPriceSet.findMany.mockResolvedValue([makeRecord()])
    const response = await listGet(new Request('http://localhost'))
    const body = await response.json()
    expect(body.ok).toBe(true)
    expect(body.items).toHaveLength(1)
    expect(body.items[0].id).toBe('ps-1')
  })

  it('applies productId filter when provided', async () => {
    prisma().productPriceSet.findMany.mockResolvedValue([makeRecord()])
    const req = new Request('http://localhost?productId=prod-1')
    await listGet(req)
    const callWhere = prisma().productPriceSet.findMany.mock.calls[0][0].where
    expect(callWhere.productId).toBe('prod-1')
  })

  it('allows FINANCE role to read', async () => {
    mockRequireRole.mockResolvedValue({ userId: 'fin-1', role: 'FINANCE', isActive: true })
    prisma().productPriceSet.findMany.mockResolvedValue([makeRecord()])
    const response = await listGet(new Request('http://localhost'))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.ok).toBe(true)
  })
})

// ---------- POST (create) ----------
describe('POST /api/admin/pricing/v2', () => {
  const validBody = {
    productId: 'prod-1',
    sellToCustomerPrice: 3100000,
    buyFromCustomerPrice: 2900000,
    basePrice: 3000000
  }

  it('creates a valid MANUAL ProductPriceSet', async () => {
    prisma().productPriceSet.findFirst.mockResolvedValue(null)
    prisma().productPriceSet.create.mockResolvedValue(
      makeRecord({ status: 'DRAFT', active: false })
    )
    const body = { ...validBody, status: 'DRAFT' }
    const response = await callHandler(createPost, {
      method: 'POST',
      body: JSON.stringify(body)
    })
    const json = await response.json()
    expect(response.status).toBe(200)
    expect(json.ok).toBe(true)
    expect(json.item.id).toBe('ps-1')
    expect(json.item.sellToCustomerPrice).toBe(3100000)
  })

  it('rejects sell <= buy price', async () => {
    const body = { ...validBody, sellToCustomerPrice: 2900000, buyFromCustomerPrice: 3000000 }
    const response = await callHandler(createPost, {
      method: 'POST',
      body: JSON.stringify(body)
    })
    const json = await response.json()
    expect(response.status).toBe(400)
    expect(json.error).toBe('validation_error')
  })

  it('rejects zero/negative prices', async () => {
    const body = { ...validBody, sellToCustomerPrice: 0 }
    const response = await callHandler(createPost, {
      method: 'POST',
      body: JSON.stringify(body)
    })
    const json = await response.json()
    expect(response.status).toBe(400)
    expect(json.error).toBe('validation_error')
  })

  it('rejects LIVE_API without liveProvider', async () => {
    const body = { ...validBody, pricingSource: 'LIVE_API' }
    const response = await callHandler(createPost, {
      method: 'POST',
      body: JSON.stringify(body)
    })
    const json = await response.json()
    expect(response.status).toBe(400)
    expect(json.error).toBe('validation_error')
  })

  it('accepts LIVE_API with liveProvider + providerSymbol', async () => {
    prisma().productPriceSet.findFirst.mockResolvedValue(null)
    prisma().productPriceSet.create.mockResolvedValue(
      makeRecord({
        pricingSource: 'LIVE_API',
        liveProvider: 'local-gold-api',
        providerSymbol: 'XAUUSD',
        status: 'DRAFT',
        active: false
      })
    )
    const body = {
      ...validBody,
      pricingSource: 'LIVE_API',
      liveProvider: 'local-gold-api',
      providerSymbol: 'XAUUSD'
    }
    const response = await callHandler(createPost, {
      method: 'POST',
      body: JSON.stringify(body)
    })
    const json = await response.json()
    expect(response.status).toBe(200)
    expect(json.ok).toBe(true)
    expect(json.item.pricingSource).toBe('LIVE_API')
  })

  it('rejects FINANCE role with 403', async () => {
    mockRequireRole.mockRejectedValue(new Error('FORBIDDEN'))
    const body = { ...validBody }
    const response = await callHandler(createPost, {
      method: 'POST',
      body: JSON.stringify(body)
    })
    expect(response.status).toBe(403)
    const json = await response.json()
    expect(json.error).toBe('forbidden')
  })

  it('allows SUPER_ADMIN role to create', async () => {
    mockRequireRole.mockResolvedValue({ userId: 'super-1', role: 'SUPER_ADMIN', isActive: true })
    prisma().productPriceSet.findFirst.mockResolvedValue(null)
    prisma().productPriceSet.create.mockResolvedValue(makeRecord({ status: 'DRAFT', active: false }))
    const body = { ...validBody, status: 'DRAFT' }
    const response = await callHandler(createPost, {
      method: 'POST',
      body: JSON.stringify(body)
    })
    expect(response.status).toBe(200)
  })
})

// ---------- GET by id ----------
describe('GET /api/admin/pricing/v2/[id]', () => {
  it('returns record by id with product metadata', async () => {
    prisma().productPriceSet.findUnique.mockResolvedValue(makeRecord())
    const response = await callHandler(singleGet, {}, { id: 'ps-1' })
    const body = await response.json()
    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.item.id).toBe('ps-1')
    expect(body.item.product.name).toBe('Test Gold')
  })

  it('returns 404 for non-existent record', async () => {
    prisma().productPriceSet.findUnique.mockResolvedValue(null)
    const response = await callHandler(singleGet, {}, { id: 'nonexistent' })
    expect(response.status).toBe(404)
  })

  it('allows FINANCE role to read', async () => {
    mockRequireRole.mockResolvedValue({ userId: 'fin-1', role: 'FINANCE', isActive: true })
    prisma().productPriceSet.findUnique.mockResolvedValue(makeRecord())
    const response = await callHandler(singleGet, {}, { id: 'ps-1' })
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.ok).toBe(true)
  })
})

// ---------- PATCH (supersede) ----------
describe('PATCH /api/admin/pricing/v2/[id]', () => {
  it('supersedes via supersedeProductPriceSet', async () => {
    const existing = makeRecord({ version: 1, active: true, status: 'PUBLISHED' })
    const newVer = makeRecord({
      id: 'ps-2',
      version: 2,
      sellToCustomerPrice: 3150000,
      active: true,
      status: 'PUBLISHED'
    })

    prisma().productPriceSet.findUnique.mockResolvedValue(existing)
    prisma().productPriceSet.findFirst.mockResolvedValue(existing)
    prisma().productPriceSet.create.mockResolvedValue(newVer)
    prisma().productPriceSet.update.mockResolvedValue({ ...existing, parentSetId: 'ps-2' })

    const response = await callHandler(
      updatePatch,
      { method: 'PATCH', body: JSON.stringify({ sellToCustomerPrice: 3150000 }) },
      { id: 'ps-1' }
    )
    const body = await response.json()
    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.item.id).toBe('ps-2')
    expect(body.item.sellToCustomerPrice).toBe(3150000)
  })

  it('rejects FINANCE role with 403', async () => {
    mockRequireRole.mockRejectedValue(new Error('FORBIDDEN'))
    const response = await callHandler(
      updatePatch,
      { method: 'PATCH', body: JSON.stringify({ sellToCustomerPrice: 3150000 }) },
      { id: 'ps-1' }
    )
    expect(response.status).toBe(403)
    const json = await response.json()
    expect(json.error).toBe('forbidden')
  })
})

// ---------- POST activate ----------
describe('POST /api/admin/pricing/v2/[id]/activate', () => {
  it('activates target + deactivates previous', async () => {
    const target = makeRecord({ productId: 'prod-1', active: false, status: 'DRAFT' })
    const activated = { ...target, active: true, status: 'PUBLISHED', available: true }

    prisma().productPriceSet.findUnique.mockResolvedValue(target)
    prisma().productPriceSet.update.mockResolvedValue(activated)
    prisma().productPriceSet.updateMany.mockResolvedValue({ count: 1 })

    const response = await callHandler(activatePost, { method: 'POST' }, { id: 'ps-1' })
    const body = await response.json()
    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.item.active).toBe(true)
    expect(body.item.status).toBe('PUBLISHED')
  })

  it('rejects FINANCE role with 403', async () => {
    mockRequireRole.mockRejectedValue(new Error('FORBIDDEN'))
    const response = await callHandler(activatePost, { method: 'POST' }, { id: 'ps-1' })
    expect(response.status).toBe(403)
    const json = await response.json()
    expect(json.error).toBe('forbidden')
  })
})

// ---------- POST archive ----------
describe('POST /api/admin/pricing/v2/[id]/archive', () => {
  it('soft archives (ARCHIVED, active=false, available=false)', async () => {
    const archived = makeRecord({ status: 'ARCHIVED', active: false, available: false })
    prisma().productPriceSet.update.mockResolvedValue(archived)

    const response = await callHandler(archivePost, { method: 'POST' }, { id: 'ps-1' })
    const body = await response.json()
    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.item.status).toBe('ARCHIVED')
    expect(body.item.active).toBe(false)
    expect(body.item.available).toBe(false)
  })

  it('rejects FINANCE role with 403', async () => {
    mockRequireRole.mockRejectedValue(new Error('FORBIDDEN'))
    const response = await callHandler(archivePost, { method: 'POST' }, { id: 'ps-1' })
    expect(response.status).toBe(403)
    const json = await response.json()
    expect(json.error).toBe('forbidden')
  })
})

// ---------- GET history ----------
describe('GET /api/admin/pricing/v2/product/[productId]/history', () => {
  it('returns history ordered by version desc', async () => {
    prisma().productPriceSet.findMany.mockResolvedValue([
      makeRecord({ id: 'ps-2', version: 2 }),
      makeRecord({ id: 'ps-1', version: 1 })
    ])

    const response = await callHandler(historyGet, {}, { productId: 'prod-1' })
    const body = await response.json()
    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.items).toHaveLength(2)
    expect(body.items[0].version).toBe(2)
    expect(body.items[1].version).toBe(1)
  })

  it('allows FINANCE role to read history', async () => {
    mockRequireRole.mockResolvedValue({ userId: 'fin-1', role: 'FINANCE', isActive: true })
    prisma().productPriceSet.findMany.mockResolvedValue([
      makeRecord({ version: 2 }),
      makeRecord({ version: 1 })
    ])
    const response = await callHandler(historyGet, {}, { productId: 'prod-1' })
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body.ok).toBe(true)
  })
})

// ---------- Authorization ----------
describe('authorization failures', () => {
  it('rejects non-admin with 403', async () => {
    mockRequireRole.mockRejectedValue(new Error('FORBIDDEN'))
    const response = await listGet(new Request('http://localhost'))
    expect(response.status).toBe(403)
    const body = await response.json()
    expect(body.error).toBe('forbidden')
  })
})
