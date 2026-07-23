import { createMocks } from 'node-mocks-http'
import { POST, GET } from '@/app/api/withdrawals/route'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    withdrawal: {
      create: jest.fn(),
      findMany: jest.fn()
    },
    user: {
      findUnique: jest.fn()
    },
    balance: {
      findUnique: jest.fn()
    }
  }
}))

jest.mock('@/auth', () => ({
  auth: jest.fn()
}))

jest.mock('@/lib/logger', () => ({
  logInfo: jest.fn(),
  logError: jest.fn()
}))

const mockPrisma = prisma as jest.Mocked<typeof prisma>
const mockAuth = auth as jest.MockedFunction<typeof auth>

describe('/api/withdrawals', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('POST /api/withdrawals', () => {
    it('should create a withdrawal request successfully', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockWithdrawal = {
        id: 'withdrawal-123',
        userId: 'user-123',
        amount: 500000,
        status: 'PENDING',
        method: 'BANK_TRANSFER',
        createdAt: new Date()
      }

      const mockBalance = {
        financial: 1000000,
        weight: 0
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.balance.findUnique.mockResolvedValue(mockBalance as any)
      mockPrisma.withdrawal.create.mockResolvedValue(mockWithdrawal as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 500000,
          description: 'Test withdrawal'
        }
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.withdrawal).toBeDefined()
      expect(data.withdrawal.amount).toBe(500000)
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 500000
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(401)
    })

    it('should return 400 for insufficient balance', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockBalance = {
        financial: 100000,
        weight: 0
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.balance.findUnique.mockResolvedValue(mockBalance as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 500000 // More than balance
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should return 400 for invalid amount', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: -1000
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should validate minimum withdrawal amount', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockBalance = {
        financial: 1000000,
        weight: 0
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.balance.findUnique.mockResolvedValue(mockBalance as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 1000 // Below minimum
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })
  })

  describe('GET /api/withdrawals', () => {
    it('should return withdrawals for authenticated user', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockWithdrawals = [
        {
          id: 'withdrawal-1',
          amount: 500000,
          status: 'PENDING',
          createdAt: new Date('2024-01-01')
        }
      ]

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.withdrawal.findMany.mockResolvedValue(mockWithdrawals as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/withdrawals'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.withdrawals).toBeDefined()
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/withdrawals'
      })

      const response = await GET(req)

      expect(response.status).toBe(401)
    })
  })
})
