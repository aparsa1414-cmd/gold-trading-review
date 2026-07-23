/**
 * Integration Tests for Customer Flows
 *
 * Tests critical customer journeys end-to-end using a real test database.
 * These tests verify that the main customer flows work correctly.
 */

import prisma from '@/lib/prisma'
import { cleanTestDB, assertTestDatabase } from '../helpers/test-db'
import {
  createTestUser,
  createTestProduct,
  createTestTrade,
  createTestDeposit,
  createTestWithdrawal,
  createTestTransfer,
  createTestScenario
} from '../helpers/factories'
import { POST as createTrade } from '@/app/api/trade/route'
import {
  POST as createDeposit,
  GET as getDeposits
} from '@/app/api/deposits/route'
import {
  POST as createWithdrawal,
  GET as getWithdrawals
} from '@/app/api/withdrawals/route'
import { POST as createTransfer } from '@/app/api/transfers/route'
import {
  GET as getResolutions,
  POST as ackResolutions
} from '@/app/api/customer/resolutions/route'
import { GET as getDashboard } from '@/app/api/dashboard/route'
import {
  approveTradeAtomically,
  approveDepositAtomically,
  approveWithdrawalAtomically
} from '@/lib/finance'
import { auth } from '@/auth'

// Unmock Prisma for this test file - we need real database
jest.unmock('@/lib/prisma')

// Mock auth for these tests
jest.mock('@/auth', () => ({
  auth: jest.fn()
}))

// Mock external services that should not be called in tests
jest.mock('@/lib/sms-service', () => ({
  sendSMS: jest.fn().mockResolvedValue(true),
  sendOTP: jest.fn().mockResolvedValue(true)
}))

jest.mock('@/lib/notify', () => ({
  notifyUser: jest.fn().mockResolvedValue(true)
}))

// Mock rate limiter to allow all requests in tests
jest.mock('@/lib/rate-limit', () => ({
  rateLimiter: {
    check: jest.fn().mockReturnValue(false) // Not rate limited
  },
  RATE_LIMITS: {
    TRADE: { maxRequests: 100, windowMs: 60000 }
  }
}))

const mockAuth = auth as jest.MockedFunction<typeof auth>

describe('Customer Flows Integration Tests', () => {
  let testUser: any
  let testUser2: any
  let testAdmin: any
  let testProduct: any

  beforeAll(async () => {
    assertTestDatabase()
    // Use the actual prisma instance from lib/prisma
    // Prisma is already connected, just verify with a simple query
    try {
      await prisma.$queryRaw`SELECT 1`
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      console.warn(
        `⚠️  Database connection failed: ${errorMessage}\n` +
          `   Using DATABASE_URL: ${process.env.DATABASE_URL?.substring(0, 50)}...`
      )
      throw error
    }
  })

  afterAll(async () => {
    await cleanTestDB(prisma)
    // Don't disconnect - let the main prisma instance stay connected
  })

  beforeEach(async () => {
    await cleanTestDB(prisma)

    // Create test data
    const scenario = await createTestScenario(prisma)
    testUser = scenario.user
    testProduct = scenario.product

    // Create second user for transfer tests
    testUser2 = await createTestUser(prisma)

    // Create admin user
    const adminScenario = await createTestAdmin(prisma)
    testAdmin = adminScenario.user

    // Mock auth to return test user session
    mockAuth.mockResolvedValue({
      user: { id: testUser.id, role: 'USER' },
      expires: new Date(Date.now() + 3600000).toISOString()
    } as any)
  })

  describe('Dashboard Flow', () => {
    it('should return dashboard data for authenticated customer', async () => {
      const req = new Request('http://localhost:3000/api/dashboard', {
        method: 'GET'
      })

      const response = await getDashboard(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data).toHaveProperty('cash')
      expect(data).toHaveProperty('assetSummary')
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const req = new Request('http://localhost:3000/api/dashboard', {
        method: 'GET'
      })

      const response = await getDashboard(req)
      expect(response.status).toBe(401)
    })
  })

  describe('Trade Flow', () => {
    it('should create a buy trade request', async () => {
      const req = new Request('http://localhost:3000/api/trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          side: 'BUY',
          productId: testProduct.id,
          quantity: 10
        })
      })

      const response = await createTrade(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.trade).toBeDefined()
      expect(data.trade.side).toBe('BUY')
      expect(data.trade.status).toBe('PENDING')
      expect(data.trade.userId).toBe(testUser.id)

      // Verify trade was created in database
      const trade = await prisma.trade.findUnique({
        where: { id: data.trade.id }
      })
      expect(trade).toBeDefined()
      expect(trade?.userId).toBe(testUser.id)
    })

    it('should create a sell trade request', async () => {
      const req = new Request('http://localhost:3000/api/trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          side: 'SELL',
          productId: testProduct.id,
          quantity: 5
        })
      })

      const response = await createTrade(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.trade.side).toBe('SELL')
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const req = new Request('http://localhost:3000/api/trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          side: 'BUY',
          productId: testProduct.id,
          quantity: 10
        })
      })

      const response = await createTrade(req)
      expect(response.status).toBe(401)
    })
  })

  describe('Deposit Flow', () => {
    it('should create a deposit request', async () => {
      const req = new Request('http://localhost:3000/api/deposits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: 1000000,
          description: 'Test deposit'
        })
      })

      const response = await createDeposit(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.deposit).toBeDefined()
      expect(data.deposit.amount).toBe(1000000)
      expect(data.deposit.status).toBe('PENDING')
      expect(data.deposit.userId).toBe(testUser.id)

      // Verify deposit was created in database
      const deposit = await prisma.deposit.findUnique({
        where: { id: data.deposit.id }
      })
      expect(deposit).toBeDefined()
    })

    it('should list user deposits', async () => {
      // Create a deposit first
      await createTestDeposit(prisma, testUser.id, { amount: 1000000 })

      const req = new Request('http://localhost:3000/api/deposits', {
        method: 'GET'
      })

      const response = await getDeposits(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.deposits).toBeDefined()
      expect(Array.isArray(data.deposits)).toBe(true)
    })
  })

  describe('Withdrawal Flow', () => {
    it('should create a withdrawal request', async () => {
      const req = new Request('http://localhost:3000/api/withdrawals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: 500000,
          description: 'Test withdrawal',
          accountInfo: { accountNumber: '1234567890' }
        })
      })

      const response = await createWithdrawal(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.withdrawal).toBeDefined()
      expect(data.withdrawal.amount).toBe(500000)
      expect(data.withdrawal.status).toBe('PENDING')

      // Verify withdrawal was created in database
      const withdrawal = await prisma.withdrawal.findUnique({
        where: { id: data.withdrawal.id }
      })
      expect(withdrawal).toBeDefined()
    })

    it('should list user withdrawals', async () => {
      // Create a withdrawal first
      await createTestWithdrawal(prisma, testUser.id, { amount: 500000 })

      const req = new Request('http://localhost:3000/api/withdrawals', {
        method: 'GET'
      })

      const response = await getWithdrawals(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.withdrawals).toBeDefined()
    })
  })

  describe('Transfer Flow', () => {
    it('should create a transfer request', async () => {
      const req = new Request('http://localhost:3000/api/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toUserId: testUser2.id,
          amount: 500000,
          description: 'Test transfer'
        })
      })

      const response = await createTransfer(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.transfer).toBeDefined()
      expect(data.transfer.amount).toBe(500000)
      expect(data.transfer.status).toBe('PENDING')
      expect(data.transfer.fromUserId).toBe(testUser.id)
      expect(data.transfer.toUserId).toBe(testUser2.id)
    })
  })

  describe('Resolution Notifications Flow', () => {
    it('should create resolution notification when trade is approved', async () => {
      // Create a pending trade
      const trade = await createTestTrade(prisma, testUser.id, testProduct.id, {
        side: 'BUY',
        quantity: 10,
        status: 'PENDING'
      })

      // Approve the trade (this should create a ResolutionNotification)
      const result = await approveTradeAtomically(trade.id, testAdmin.id)

      expect(result.success).toBe(true)

      // Check that ResolutionNotification was created
      const notification = await prisma.resolutionNotification.findUnique({
        where: {
          entityType_entityId: {
            entityType: 'TRADE',
            entityId: trade.id
          }
        }
      })

      expect(notification).toBeDefined()
      expect(notification?.userId).toBe(testUser.id)
      expect(notification?.status).toBe('EXECUTED')
    })

    it('should return resolution notifications for customer', async () => {
      // Create and approve a trade
      const trade = await createTestTrade(prisma, testUser.id, testProduct.id, {
        side: 'BUY',
        quantity: 10,
        status: 'PENDING'
      })
      await approveTradeAtomically(trade.id, testAdmin.id)

      // Get resolutions
      const req = new Request(
        'http://localhost:3000/api/customer/resolutions',
        {
          method: 'GET'
        }
      )

      const response = await getResolutions(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.items).toBeDefined()
      expect(Array.isArray(data.items)).toBe(true)
      expect(data.items.length).toBeGreaterThan(0)

      const tradeNotification = data.items.find(
        (n: any) => n.entityType === 'TRADE' && n.entityId === trade.id
      )
      expect(tradeNotification).toBeDefined()
    })

    it('should allow acknowledging resolution notifications', async () => {
      // Create and approve a trade
      const trade = await createTestTrade(prisma, testUser.id, testProduct.id, {
        side: 'BUY',
        quantity: 10,
        status: 'PENDING'
      })
      await approveTradeAtomically(trade.id, testAdmin.id)

      // Get the notification
      const notification = await prisma.resolutionNotification.findUnique({
        where: {
          entityType_entityId: {
            entityType: 'TRADE',
            entityId: trade.id
          }
        }
      })

      expect(notification).toBeDefined()
      expect(notification?.seenAt).toBeNull()

      // Acknowledge it
      const req = new Request(
        'http://localhost:3000/api/customer/resolutions/ack',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ids: [notification!.id]
          })
        }
      )

      const response = await ackResolutions(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)

      // Verify it's acknowledged
      const updated = await prisma.resolutionNotification.findUnique({
        where: { id: notification!.id }
      })

      expect(updated?.seenAt).not.toBeNull()
    })
  })

  describe('Deposit Approval Flow', () => {
    it('should create resolution notification when deposit is approved', async () => {
      // Create a pending deposit
      const deposit = await createTestDeposit(prisma, testUser.id, {
        amount: 1000000,
        status: 'PENDING'
      })

      // Approve the deposit
      const result = await approveDepositAtomically(deposit.id, testAdmin.id)

      expect(result.success).toBe(true)

      // Check that ResolutionNotification was created
      const notification = await prisma.resolutionNotification.findUnique({
        where: {
          entityType_entityId: {
            entityType: 'DEPOSIT',
            entityId: deposit.id
          }
        }
      })

      expect(notification).toBeDefined()
      expect(notification?.userId).toBe(testUser.id)
    })
  })

  describe('Withdrawal Approval Flow', () => {
    it('should create resolution notification when withdrawal is approved', async () => {
      // Create a pending withdrawal
      const withdrawal = await createTestWithdrawal(prisma, testUser.id, {
        amount: 500000,
        status: 'PENDING'
      })

      // Approve the withdrawal
      const result = await approveWithdrawalAtomically(
        withdrawal.id,
        testAdmin.id
      )

      expect(result.success).toBe(true)

      // Check that ResolutionNotification was created
      const notification = await prisma.resolutionNotification.findUnique({
        where: {
          entityType_entityId: {
            entityType: 'WITHDRAWAL',
            entityId: withdrawal.id
          }
        }
      })

      expect(notification).toBeDefined()
      expect(notification?.userId).toBe(testUser.id)
    })
  })
})
