import { GET } from '@/app/api/admin/requests/[id]/account-status/route'

jest.mock('@/lib/authz', () => ({ requireRole: jest.fn() }))
jest.mock('@/lib/admin-rate-limit', () => ({ checkAdminRateLimit: jest.fn() }))
jest.mock('@/lib/prisma', () => {
  const c: any = {}
  c.deposit = { findUnique: jest.fn() }
  c.withdrawal = { findUnique: jest.fn() }
  c.transfer = { findUnique: jest.fn() }
  c.trade = { findUnique: jest.fn() }
  c.user = { findUnique: jest.fn() }
  c.product = { findMany: jest.fn() }
  c.$disconnect = jest.fn()
  return { __esModule: true, default: c, prisma: c }
})
jest.mock('@/lib/finance', () => ({
  getCashBalance: jest.fn(),
  getUserDebt: jest.fn(),
  getAllAssetBalances: jest.fn(),
  getSystemDebtCalculationMode: jest.fn()
}))
jest.mock('@/lib/dashboard-data', () => ({
  getPendingData: jest.fn()
}))

const mockRequireRole = jest.requireMock('@/lib/authz').requireRole
const mockGetCashBalance = jest.requireMock('@/lib/finance').getCashBalance
const mockGetUserDebt = jest.requireMock('@/lib/finance').getUserDebt
const mockGetAllAssetBalances = jest.requireMock('@/lib/finance').getAllAssetBalances
const mockGetSystemDebtCalculationMode = jest.requireMock('@/lib/finance').getSystemDebtCalculationMode
const mockGetPendingData = jest.requireMock('@/lib/dashboard-data').getPendingData

const mockAdmin = { userId: 'admin-1', role: 'ADMIN', isActive: true }
const mockCustomer = {
  id: 'cust-1',
  firstName: 'Ø¹Ù„ÛŒ',
  lastName: 'Ø±Ø¶Ø§ÛŒÛŒ',
  phone: 'PHONE_PLACEHOLDER',
  isActive: true,
  frozen: false,
  createdAt: '2026-01-01T00:00:00Z'
}

function prisma() {
  return jest.requireMock('@/lib/prisma').default as any
}

beforeEach(() => {
  jest.clearAllMocks()
  mockRequireRole.mockResolvedValue(mockAdmin)
  mockGetCashBalance.mockResolvedValue(5000000)
  mockGetUserDebt.mockResolvedValue(0)
  mockGetSystemDebtCalculationMode.mockResolvedValue('FROZEN_SUM')
  mockGetPendingData.mockResolvedValue({
    deposits: [],
    withdrawals: [],
    transfers: [],
    trades: []
  })
  mockGetAllAssetBalances.mockResolvedValue({ GOLD: 10.5 })
  prisma().user.findUnique.mockResolvedValue(mockCustomer)
  prisma().product.findMany.mockResolvedValue([
    { id: 'p1', name: 'Ø·Ù„Ø§ 18 Ø¹ÛŒØ§Ø±', symbol: 'GOLD' }
  ])
})

async function callHandler(
  handler: Function,
  params: { id: string }
) {
  const req = new Request(
    `http://localhost/api/admin/requests/${params.id}/account-status`
  )
  return handler(req, { params: Promise.resolve(params) })
}

function collectKeys(obj: unknown, keys: Set<string> = new Set()): Set<string> {
  if (obj === null || obj === undefined) return keys
  if (Array.isArray(obj)) {
    for (const item of obj) collectKeys(item, keys)
    return keys
  }
  if (typeof obj === 'object') {
    for (const key of Object.keys(obj as Record<string, unknown>)) {
      keys.add(key)
      collectKeys((obj as Record<string, unknown>)[key], keys)
    }
  }
  return keys
}

describe('GET /api/admin/requests/[id]/account-status', () => {
  it('does not expose sensitive auth/customer fields in JSON response', async () => {
    prisma().deposit.findUnique.mockResolvedValue({
      id: 'dep-0', userId: 'cust-1', amount: 1000000, status: 'PENDING', createdAt: new Date()
    })
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)

    const response = await callHandler(GET, { id: 'dep-0' })
    const body = await response.json()
    const allKeys = collectKeys(body)

    const forbidden = [
      'password', 'hashedPassword',
      'otp', 'otpCode',
      'token', 'refreshToken', 'sessionToken',
      'secret',
      'metadata', 'privateMetadata'
    ]
    for (const key of forbidden) {
      expect(allKeys.has(key)).toBe(false)
    }
  })

  it('returns account status for a DEPOSIT request', async () => {
    prisma().deposit.findUnique.mockResolvedValue({
      id: 'dep-1', userId: 'cust-1', amount: 1000000, status: 'PENDING', createdAt: new Date()
    })
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)

    const response = await callHandler(GET, { id: 'dep-1' })
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.requestType).toBe('DEPOSIT')
    expect(body.customer.id).toBe('cust-1')
    expect(body.accountStatus.cashBalance).toBe(5000000)
    expect(body.accountStatus.assetBalances.GOLD).toBe(10.5)
  })

  it('returns account status for a WITHDRAWAL request', async () => {
    prisma().deposit.findUnique.mockResolvedValue(null)
    prisma().withdrawal.findUnique.mockResolvedValue({
      id: 'wd-1', userId: 'cust-1', amount: 2000000, status: 'PENDING', createdAt: new Date()
    })
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)

    const response = await callHandler(GET, { id: 'wd-1' })
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.requestType).toBe('WITHDRAWAL')
    expect(body.requestAmount).toBe(2000000)
  })

  it('returns account status for a TRANSFER request', async () => {
    prisma().deposit.findUnique.mockResolvedValue(null)
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue({
      id: 'tr-1', fromUserId: 'cust-1', toUserId: 'cust-2',
      amount: 500000, status: 'PENDING', createdAt: new Date()
    })
    prisma().trade.findUnique.mockResolvedValue(null)

    const response = await callHandler(GET, { id: 'tr-1' })
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.requestType).toBe('TRANSFER')
    expect(body.requestMeta.fromUserId).toBe('cust-1')
    expect(body.requestMeta.toUserId).toBe('cust-2')
  })

  it('returns account status for a TRADE request', async () => {
    prisma().deposit.findUnique.mockResolvedValue(null)
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue({
      id: 'td-1', userId: 'cust-1', side: 'BUY',
      quantity: 50, price: 3000000, status: 'PENDING', createdAt: new Date()
    })

    const response = await callHandler(GET, { id: 'td-1' })
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.requestType).toBe('TRADE')
    expect(body.requestMeta.side).toBe('BUY')
    expect(body.requestMeta.quantity).toBe(50)
  })

  it('returns 404 for unknown request ID', async () => {
    prisma().deposit.findUnique.mockResolvedValue(null)
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)

    const response = await callHandler(GET, { id: 'nonexistent' })
    expect(response.status).toBe(404)
    const body = await response.json()
    expect(body.error).toBe('not_found')
  })

  it('returns 401 for non-admin users', async () => {
    mockRequireRole.mockRejectedValue(new Error('UNAUTHORIZED'))

    const response = await callHandler(GET, { id: 'dep-1' })
    expect(response.status).toBe(401)
    const body = await response.json()
    expect(body.error).toBe('unauthorized')
  })

  it('includes debt notice when debt > 0', async () => {
    prisma().deposit.findUnique.mockResolvedValue({
      id: 'dep-2', userId: 'cust-1', amount: 1000000, status: 'PENDING', createdAt: new Date()
    })
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)
    mockGetUserDebt.mockResolvedValue(2000000)

    const response = await callHandler(GET, { id: 'dep-2' })
    const body = await response.json()

    expect(body.notices.length).toBeGreaterThanOrEqual(1)
    expect(body.notices.some((n: string) => n.includes('Ø¨Ø¯Ù‡ÛŒ'))).toBe(true)
  })

  it('includes cash < debt notice when applicable', async () => {
    prisma().deposit.findUnique.mockResolvedValue({
      id: 'dep-3', userId: 'cust-1', amount: 1000000, status: 'PENDING', createdAt: new Date()
    })
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)
    mockGetCashBalance.mockResolvedValue(1000000)
    mockGetUserDebt.mockResolvedValue(3000000)

    const response = await callHandler(GET, { id: 'dep-3' })
    const body = await response.json()

    expect(body.notices.some((n: string) => n.includes('Ø¨ÛŒØ´ØªØ±'))).toBe(true)
  })

  it('includes pending requests count', async () => {
    prisma().deposit.findUnique.mockResolvedValue({
      id: 'dep-4', userId: 'cust-1', amount: 1000000, status: 'PENDING', createdAt: new Date()
    })
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)
    mockGetPendingData.mockResolvedValue({
      deposits: [{ id: 'pd-1' }],
      withdrawals: [],
      transfers: [{ id: 'pt-1' }],
      trades: [{ id: 'ptd-1' }]
    })

    const response = await callHandler(GET, { id: 'dep-4' })
    const body = await response.json()

    expect(body.accountStatus.pendingRequests.deposits).toBe(1)
    expect(body.accountStatus.pendingRequests.transfers).toBe(1)
    expect(body.accountStatus.pendingRequests.trades).toBe(1)
    expect(body.notices.some((n: string) => n.includes('Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±'))).toBe(true)
  })

  it('includes asset balances from active products', async () => {
    prisma().deposit.findUnique.mockResolvedValue({
      id: 'dep-5', userId: 'cust-1', amount: 1000000, status: 'PENDING', createdAt: new Date()
    })
    prisma().withdrawal.findUnique.mockResolvedValue(null)
    prisma().transfer.findUnique.mockResolvedValue(null)
    prisma().trade.findUnique.mockResolvedValue(null)
    prisma().product.findMany.mockResolvedValue([
      { id: 'p1', name: 'Ø·Ù„Ø§ 18 Ø¹ÛŒØ§Ø±', symbol: 'GOLD' },
      { id: 'p2', name: 'Ø·Ù„Ø§ 24 Ø¹ÛŒØ§Ø±', symbol: 'GOLD24' }
    ])
    mockGetAllAssetBalances.mockResolvedValue({ GOLD: 10.5, GOLD24: 2.3 })

    const response = await callHandler(GET, { id: 'dep-5' })
    const body = await response.json()

    expect(body.accountStatus.assetBalances.GOLD).toBe(10.5)
    expect(body.accountStatus.assetBalances.GOLD24).toBe(2.3)
  })
})

