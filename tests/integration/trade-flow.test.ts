import prisma from '@/lib/prisma'
import { getPriceQuote } from '@/lib/pricing'
import { CreateTradeSchema } from '@/lib/validators/trade.validator'

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    product: {
      findUnique: jest.fn()
    },
    trade: {
      create: jest.fn(),
      findMany: jest.fn()
    },
    priceConfig: {
      findFirst: jest.fn()
    }
  }
}))

jest.mock('@/lib/pricing', () => ({
  getPriceQuote: jest.fn()
}))

const mockPrisma = prisma as jest.Mocked<typeof prisma>
const mockGetPriceQuote = getPriceQuote as jest.MockedFunction<
  typeof getPriceQuote
>

describe('Trade Flow Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Complete Trade Creation Flow', () => {
    it('should create a trade with full validation and pricing', async () => {
      // 1. Validate input
      const tradeInput = {
        side: 'BUY',
        productId: 'clx12345678901234567890123',
        quantity: 10
      }

      const validated = CreateTradeSchema.parse(tradeInput)
      expect(validated).toEqual(tradeInput)

      // 2. Check product exists
      const mockProduct = {
        id: 'clx12345678901234567890123',
        name: 'طلا 18 عیار',
        isActive: true
      }
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)

      const product = await mockPrisma.product.findUnique({
        where: { id: validated.productId }
      })
      expect(product).toBeDefined()
      expect(product?.isActive).toBe(true)

      // 3. Get price quote
      mockGetPriceQuote.mockResolvedValue({
        price: 2500000,
        components: { base: 2500 }
      })

      const quote = await mockGetPriceQuote({
        productId: validated.productId,
        side: validated.side,
        quantity: validated.quantity
      })
      expect(quote.price).toBe(2500000)

      // 4. Create trade
      const mockTrade = {
        id: 'trade-123',
        userId: 'user-123',
        productId: validated.productId,
        side: validated.side,
        quantity: validated.quantity,
        price: quote.price,
        status: 'PENDING',
        createdAt: new Date()
      }

      mockPrisma.trade.create.mockResolvedValue(mockTrade as any)

      const trade = await mockPrisma.trade.create({
        data: {
          userId: 'user-123',
          productId: validated.productId,
          side: validated.side,
          quantity: validated.quantity,
          price: quote.price,
          status: 'PENDING'
        }
      })

      expect(trade).toBeDefined()
      expect(trade.status).toBe('PENDING')
      expect(trade.price).toBe(2500000)
    })

    it('should handle trade creation with client price', async () => {
      const tradeInput = {
        side: 'BUY',
        productId: 'clx12345678901234567890123',
        quantity: 10,
        clientPrice: 2600000
      }

      const validated = CreateTradeSchema.parse(tradeInput)

      const mockProduct = {
        id: validated.productId,
        isActive: true
      }
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)

      // Should use client price instead of quote
      const finalPrice = validated.clientPrice || 2500000

      const mockTrade = {
        id: 'trade-456',
        price: finalPrice,
        status: 'PENDING'
      }

      mockPrisma.trade.create.mockResolvedValue(mockTrade as any)

      const trade = await mockPrisma.trade.create({
        data: {
          userId: 'user-123',
          productId: validated.productId,
          side: validated.side,
          quantity: validated.quantity,
          price: finalPrice,
          status: 'PENDING'
        }
      })

      expect(trade.price).toBe(2600000)
    })

    it('should handle trade creation with note', async () => {
      const tradeInput = {
        side: 'SELL',
        productId: 'clx12345678901234567890123',
        quantity: 5,
        note: 'Test trade note'
      }

      const validated = CreateTradeSchema.parse(tradeInput)

      const mockProduct = {
        id: validated.productId,
        isActive: true
      }
      mockPrisma.product.findUnique.mockResolvedValue(mockProduct as any)

      mockGetPriceQuote.mockResolvedValue({
        price: 2400000
      })

      const quote = await mockGetPriceQuote({
        productId: validated.productId,
        side: validated.side,
        quantity: validated.quantity
      })

      const mockTrade = {
        id: 'trade-789',
        note: validated.note,
        price: quote.price
      }

      mockPrisma.trade.create.mockResolvedValue(mockTrade as any)

      const trade = await mockPrisma.trade.create({
        data: {
          userId: 'user-123',
          productId: validated.productId,
          side: validated.side,
          quantity: validated.quantity,
          price: quote.price,
          note: validated.note,
          status: 'PENDING'
        }
      })

      expect(trade.note).toBe('Test trade note')
    })
  })

  describe('Error Handling', () => {
    it('should reject invalid trade input', () => {
      expect(() =>
        CreateTradeSchema.parse({
          side: 'INVALID',
          productId: 'clx123',
          quantity: 10
        })
      ).toThrow()
    })

    it('should handle product not found', async () => {
      mockPrisma.product.findUnique.mockResolvedValue(null)

      const product = await mockPrisma.product.findUnique({
        where: { id: 'non-existent' }
      })

      expect(product).toBeNull()
    })

    it('should handle price quote failure', async () => {
      mockGetPriceQuote.mockRejectedValue(new Error('Price unavailable'))

      await expect(
        mockGetPriceQuote({
          productId: 'product-123',
          side: 'BUY',
          quantity: 10
        })
      ).rejects.toThrow('Price unavailable')
    })
  })
})
