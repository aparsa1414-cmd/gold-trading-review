import { createMocks } from 'node-mocks-http'
import { POST } from '@/app/api/trade/route'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { getPriceQuote } from '@/lib/pricing'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    product: {
      findUnique: jest.fn()
    },
    trade: {
      create: jest.fn()
    }
  }
}))

jest.mock('@/auth', () => ({
  auth: jest.fn()
}))

jest.mock('@/lib/pricing', () => ({
  getPriceQuote: jest.fn()
}))

jest.mock('@/lib/rate-limit', () => ({
  rateLimiter: {
    check: jest.fn(() => false)
  }
}))

jest.mock('@/lib/logger', () => ({
  logInfo: jest.fn(),
  logError: jest.fn()
}))

const mockPrisma = prisma as jest.Mocked<typeof prisma>
const mockAuth = auth as jest.MockedFunction<typeof auth>
const mockGetPriceQuote = getPriceQuote as jest.MockedFunction<
  typeof getPriceQuote
>

describe('/api/trade', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('POST /api/trade', () => {
    it('should create a buy trade successfully', async () => {
      const mockSession = {
        user: { id: 'user-123' }
      }

      const mockProduct = {
        id: 'product-123',
        name: 'طلا 18 عیار',
        symbol: 'GOLD18',
        isActive: true
      }

      const mockTrade = {
        id: 'trade-123',
        userId: 'user-123',
        productId: 'product-123',
        side: 'BUY',
        quantity: 10,
        price: 2500000,
        status: 'PENDING',
        createdAt: new Date()
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)
      mockGetPriceQuote.mockResolvedValue({ price: 2500000 })
      mockPrisma.trade.create.mockResolvedValue(mockTrade as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'product-123',
          quantity: 10
        }
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.ok).toBe(true)
      expect(data.trade).toBeDefined()
      expect(data.trade.side).toBe('BUY')
      expect(mockPrisma.trade.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-123',
            productId: 'product-123',
            side: 'BUY',
            quantity: 10,
            status: 'PENDING'
          })
        })
      )
    })

    it('should create a sell trade successfully', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockProduct = {
        id: 'product-123',
        name: 'طلا 18 عیار',
        isActive: true
      }
      const mockTrade = {
        id: 'trade-456',
        side: 'SELL',
        quantity: 5,
        price: 2400000,
        status: 'PENDING'
      }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)
      mockGetPriceQuote.mockResolvedValue({ price: 2400000 })
      mockPrisma.trade.create.mockResolvedValue(mockTrade as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'SELL',
          productId: 'product-123',
          quantity: 5
        }
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.trade.side).toBe('SELL')
    })

    it('should use client price when provided', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockProduct = { id: 'product-123', isActive: true }
      const mockTrade = { id: 'trade-789', price: 2600000 }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)
      mockPrisma.trade.create.mockResolvedValue(mockTrade as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'product-123',
          quantity: 10,
          clientPrice: 2600000
        }
      })

      await POST(req)

      expect(mockPrisma.trade.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            price: 2600000
          })
        })
      )
    })

    it('should include note when provided', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockProduct = { id: 'product-123', isActive: true }
      const mockTrade = { id: 'trade-999', note: 'Test note' }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)
      mockGetPriceQuote.mockResolvedValue({ price: 2500000 })
      mockPrisma.trade.create.mockResolvedValue(mockTrade as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'product-123',
          quantity: 10,
          note: 'Test note'
        }
      })

      await POST(req)

      expect(mockPrisma.trade.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            note: 'Test note'
          })
        })
      )
    })

    it('should return 401 for unauthenticated user', async () => {
      mockAuth.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'product-123',
          quantity: 10
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(401)
    })

    it('should return 404 for non-existent product', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.product.findUnique.mockResolvedValue(null)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'non-existent',
          quantity: 10
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(404)
    })

    it('should return 400 for invalid request body', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          // Missing required fields
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should return 400 for invalid quantity', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'product-123',
          quantity: -10 // Invalid: negative quantity
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should return 400 for invalid side', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'INVALID',
          productId: 'product-123',
          quantity: 10
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(400)
    })

    it('should handle price quote errors', async () => {
      const mockSession = { user: { id: 'user-123' } }
      const mockProduct = { id: 'product-123', isActive: true }

      mockAuth.mockResolvedValue(mockSession as any)
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)
      mockGetPriceQuote.mockRejectedValue(new Error('Price unavailable'))

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'product-123',
          quantity: 10
        }
      })

      const response = await POST(req)

      expect(response.status).toBe(500)
    })

    it('should return 429 when rate limited', async () => {
      const mockSession = { user: { id: 'user-123' } }
      mockAuth.mockResolvedValue(mockSession as any)

      // Mock rate limiter to return true (rate limited)
      const rateLimiter = require('@/lib/rate-limit').rateLimiter
      rateLimiter.check.mockReturnValue(true)

      const { req } = createMocks({
        method: 'POST',
        body: {
          side: 'BUY',
          productId: 'product-123',
          quantity: 10
        }
      })

      const response = await POST(req)
      const data = await response.json()

      expect(response.status).toBe(429)
      expect(data.error).toBe('rate_limited')
    })
  })
})
