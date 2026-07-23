import { createMocks } from 'node-mocks-http'
import { POST, GET } from '@/app/api/transfers/route'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    transfer: {
      create: jest.fn(),
      findMany: jest.fn()
    },
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn()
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

describe('/api/transfers', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('POST /api/transfers', () => {
    it('should create a transfer successfully', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockTransfer = {
        id: 'transfer-123',
        fromUserId: 'user-123',
        toUserId: 'user-456',
        amount: 500000,
        status: 'PENDING',
        createdAt: new Date()
      }

      const mockFromBalance = {
        financial: 1000000,
        weight: 0
      }

      const mockToUser = {
        id: 'user-456',
        phone: 'PHONE_PLACEHOLDER'
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.balance.findUnique.mockResolvedValue(mockFromBalance as any)
      mockPrisma.user.findFirst.mockResolvedValue(mockToUser as any)
      mockPrisma.transfer.create.mockResolvedValue(mockTransfer as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          toPhone: 'PHONE_PLACEHOLDER',
          amount: 500000,
          description: 'Test transfer'
        }
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.transfer).toBeDefined()
      expect(data.transfer.amount).toBe(500000)
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'POST',
        body: {
          toPhone: 'PHONE_PLACEHOLDER',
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
          toPhone: 'PHONE_PLACEHOLDER',
          amount: 500000
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should return 404 for non-existent recipient', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockBalance = {
        financial: 1000000,
        weight: 0
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.balance.findUnique.mockResolvedValue(mockBalance as any)
      mockPrisma.user.findFirst.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'POST',
        body: {
          toPhone: 'PHONE_PLACEHOLDER',
          amount: 500000
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(404)
    })

    it('should prevent self-transfer', async () => {
      const mockSession = { user: { id: 'user-123', phone: 'PHONE_PLACEHOLDER' } }
      const mockBalance = {
        financial: 1000000,
        weight: 0
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.balance.findUnique.mockResolvedValue(mockBalance as any)
      mockPrisma.user.findFirst.mockResolvedValue({
        id: 'user-123',
        phone: 'PHONE_PLACEHOLDER'
      } as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          toPhone: 'PHONE_PLACEHOLDER',
          amount: 500000
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })
  })

  describe('GET /api/transfers', () => {
    it('should return transfers for authenticated user', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockTransfers = [
        {
          id: 'transfer-1',
          amount: 500000,
          status: 'PENDING',
          fromUserId: 'user-123',
          toUserId: 'user-456',
          createdAt: new Date('2024-01-01')
        }
      ]

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.transfer.findMany.mockResolvedValue(mockTransfers as any)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transfers'
      })

      const response = await GET(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.transfers).toBeDefined()
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'GET',
        url: 'http://localhost:3000/api/transfers'
      })

      const response = await GET(req)

      expect(response.status).toBe(401)
    })
  })
})


