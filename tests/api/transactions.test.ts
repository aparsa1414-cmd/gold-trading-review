import { createMocks } from 'node-mocks-http'
import { GET } from '@/app/api/transactions/route'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    transaction: {
      findMany: jest.fn(),
      aggregate: jest.fn()
    },
    trade: {
      findMany: jest.fn()
    },
    user: {
      findUnique: jest.fn()
    }
  }
}))

jest.mock('@/auth', () => ({
  auth: jest.fn()
}))

const mockPrisma = prisma as jest.Mocked<typeof prisma>
const mockAuth = auth as jest.MockedFunction<typeof auth>

describe('/api/transactions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GET /api/transactions', () => {
    it('should return transactions for authenticated user', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockTransactions = [
        {
          id: 'tx-1',
          type: 'DEPOSIT',
          amount: 1000000,
          status: 'CONFIRMED',
          createdAt: new Date('2024-01-01')
        },
        {
          id: 'tx-2',
          type: 'WITHDRAWAL',
          amount: 500000,
          status: 'CONFIRMED',
          createdAt: new Date('2024-01-02')
        }
      ]

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.transaction.findMany.mockResolvedValue(mockTransactions as any)
      mockPrisma.transaction.aggregate.mockResolvedValue({
        _sum: { amount: 1500000 },
        _count: { id: 2 }
      } as any)
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-123',
        firstName: 'Test',
        lastName: 'User'
      } as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transactions'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.items).toHaveLength(2)
      expect(data.items[0].type).toBe('DEPOSIT')
      expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-123' })
        })
      )
    })

    it('should filter transactions by type', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.transaction.findMany.mockResolvedValue([])
      mockPrisma.transaction.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
        _count: { id: 0 }
      } as any)
      mockPrisma.user.findUnique.mockResolvedValue({} as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transactions?type=DEPOSIT'
      })

      await GET(req)

      expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ type: 'DEPOSIT' })
        })
      )
    })

    it('should filter transactions by date range', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.transaction.findMany.mockResolvedValue([])
      mockPrisma.transaction.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
        _count: { id: 0 }
      } as any)
      mockPrisma.user.findUnique.mockResolvedValue({} as any)

      const from = '2024-01-01T00:00:00Z'
      const to = '2024-01-31T23:59:59Z'

      const { req } = createMocks({
        method: 'GET',
        url: `http://localhost:3000/api/transactions?from=${from}&to=${to}`
      })

      await GET(req)

      expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            createdAt: expect.objectContaining({
              gte: expect.any(Date),
              lte: expect.any(Date)
            })
          })
        })
      )
    })

    it('should filter transactions by amount range', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.transaction.findMany.mockResolvedValue([])
      mockPrisma.transaction.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
        _count: { id: 0 }
      } as any)
      mockPrisma.user.findUnique.mockResolvedValue({} as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transactions?min=100000&max=5000000'
      })

      await GET(req)

      expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            amount: expect.objectContaining({
              gte: 100000,
              lte: 5000000
            })
          })
        })
      )
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transactions'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(401)
      expect(data.ok).toBe(false)
      expect(data.error).toBe('unauthorized')
    })

    it('should handle invalid query parameters gracefully', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.transaction.findMany.mockResolvedValue([])
      mockPrisma.transaction.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
        _count: { id: 0 }
      } as any)
      mockPrisma.user.findUnique.mockResolvedValue({} as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transactions?type=INVALID_TYPE'
      })

      const response = await GET(req)

      // Should handle invalid type gracefully
      expect(response.status).toBe(200)
    })

    it('should calculate opening balance correctly', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockTransactions = [
        { amount: 1000000, type: 'DEPOSIT' },
        { amount: 500000, type: 'WITHDRAWAL' }
      ]

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.transaction.findMany.mockResolvedValue(mockTransactions as any)
      mockPrisma.transaction.aggregate.mockResolvedValue({
        _sum: { amount: 500000 },
        _count: { id: 2 }
      } as any)
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-123',
        balance: { financial: 500000, weight: 0 }
      } as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transactions'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.opening).toBeDefined()
      expect(data.opening.financial).toBeDefined()
    })
  })
})
