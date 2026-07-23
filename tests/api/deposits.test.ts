import { createMocks } from 'node-mocks-http'
import { POST, GET } from '@/app/api/deposits/route'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    deposit: {
      create: jest.fn(),
      findMany: jest.fn()
    },
    transaction: {
      create: jest.fn()
    },
    user: {
      findUnique: jest.fn(),
      update: jest.fn()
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

describe('/api/deposits', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('POST /api/deposits', () => {
    it('should create a deposit request successfully', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockDeposit = {
        id: 'deposit-123',
        userId: 'user-123',
        amount: 1000000,
        status: 'PENDING',
        method: 'BANK_TRANSFER',
        createdAt: new Date()
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.deposit.create.mockResolvedValue(mockDeposit as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 1000000,
          description: 'Test deposit'
        }
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.deposit).toBeDefined()
      expect(data.deposit.amount).toBe(1000000)
      expect(mockPrisma.deposit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-123',
            amount: 1000000,
            status: 'PENDING'
          })
        })
      )
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 1000000
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(401)
    })

    it('should return 400 for invalid amount', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: -1000 // Invalid: negative amount
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should return 400 for zero amount', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 0
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should return 400 for amount exceeding maximum', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 2000000000 // Exceeds maximum
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should include reference when provided', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockDeposit = { id: 'deposit-456', reference: 'REF123' }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.deposit.create.mockResolvedValue(mockDeposit as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          amount: 1000000,
          reference: 'REF123'
        }
      })

      await POST(req)

      expect(mockPrisma.deposit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            reference: 'REF123'
          })
        })
      )
    })
  })

  describe('GET /api/deposits', () => {
    it('should return deposits for authenticated user', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockDeposits = [
        {
          id: 'deposit-1',
          amount: 1000000,
          status: 'PENDING',
          createdAt: new Date('2024-01-01')
        },
        {
          id: 'deposit-2',
          amount: 2000000,
          status: 'CONFIRMED',
          createdAt: new Date('2024-01-02')
        }
      ]

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.deposit.findMany.mockResolvedValue(mockDeposits as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/deposits'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.deposits).toHaveLength(2)
      expect(mockPrisma.deposit.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'user-123' })
        })
      )
    })

    it('should filter deposits by status', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.deposit.findMany.mockResolvedValue([])

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/deposits?status=PENDING'
      })

      await GET(req)

      expect(mockPrisma.deposit.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: 'user-123',
            status: 'PENDING'
          })
        })
      )
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/deposits'
      })

      const response = await GET(req)

      expect(response.status).toBe(401)
    })
  })
})
