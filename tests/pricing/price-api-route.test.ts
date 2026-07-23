import { getAllProductPrices } from '@/app/api/price/route'
import prisma from '@/lib/prisma'
import { getPriceQuote } from '@/lib/pricing'

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: {
    product: { findMany: jest.fn() },
    priceConfig: { findFirst: jest.fn() },
    productPriceSet: { findFirst: jest.fn() }
  },
  prisma: {
    product: { findMany: jest.fn() },
    priceConfig: { findFirst: jest.fn() },
    productPriceSet: { findFirst: jest.fn() }
  }
}))

jest.mock('@/lib/pricing', () => {
  const actual = jest.requireActual('@/lib/pricing')
  return {
    ...actual,
    getPriceQuote: jest.fn()
  }
})

const mockPrisma = prisma as jest.Mocked<typeof prisma>
const mockGetPriceQuote = getPriceQuote as jest.MockedFunction<
  typeof getPriceQuote
>

describe('getAllProductPrices', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns prices map with buy and sell for each product', async () => {
    mockPrisma.product.findMany.mockResolvedValue([
      { id: 'prod-1', name: 'طلا 18 عیار', symbol: 'GOLD' }
    ] as any)

    mockGetPriceQuote
      .mockResolvedValueOnce({ price: 3100000 } as any)
      .mockResolvedValueOnce({ price: 2900000 } as any)

    const result = await getAllProductPrices()

    expect(result.prices['prod-1']).toBeDefined()
    expect(result.prices['prod-1'].buy).toBe(3100000)
    expect(result.prices['prod-1'].sell).toBe(2900000)
    expect(result.prices['prod-1'].product).toEqual({
      id: 'prod-1',
      name: 'طلا 18 عیار',
      symbol: 'GOLD'
    })
    expect(mockGetPriceQuote).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'prod-1', side: 'BUY' })
    )
    expect(mockGetPriceQuote).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'prod-1', side: 'SELL' })
    )
  })

  it('handles products where BUY quote fails gracefully', async () => {
    mockPrisma.product.findMany.mockResolvedValue([
      { id: 'prod-1', name: 'Gold', symbol: 'XAU' }
    ] as any)

    mockGetPriceQuote
      .mockResolvedValueOnce(null as any)
      .mockResolvedValueOnce({ price: 2900000 } as any)

    const result = await getAllProductPrices()

    expect(result.prices['prod-1'].buy).toBeUndefined()
    expect(result.prices['prod-1'].sell).toBe(2900000)
  })

  it('handles products where SELL quote fails gracefully', async () => {
    mockPrisma.product.findMany.mockResolvedValue([
      { id: 'prod-1', name: 'Gold', symbol: 'XAU' }
    ] as any)

    mockGetPriceQuote
      .mockResolvedValueOnce({ price: 3100000 } as any)
      .mockResolvedValueOnce(null as any)

    const result = await getAllProductPrices()

    expect(result.prices['prod-1'].buy).toBe(3100000)
    expect(result.prices['prod-1'].sell).toBeUndefined()
  })

  it('handles empty product list', async () => {
    mockPrisma.product.findMany.mockResolvedValue([])

    const result = await getAllProductPrices()

    expect(result.prices).toEqual({})
  })

  it('handles multiple products', async () => {
    mockPrisma.product.findMany.mockResolvedValue([
      { id: 'prod-1', name: 'Gold', symbol: 'XAU' },
      { id: 'prod-2', name: 'Silver', symbol: 'XAG' }
    ] as any)

    mockGetPriceQuote
      .mockResolvedValueOnce({ price: 3100000 } as any)
      .mockResolvedValueOnce({ price: 2900000 } as any)
      .mockResolvedValueOnce({ price: 50000 } as any)
      .mockResolvedValueOnce({ price: 48000 } as any)

    const result = await getAllProductPrices()

    expect(Object.keys(result.prices)).toHaveLength(2)
    expect(result.prices['prod-1'].buy).toBe(3100000)
    expect(result.prices['prod-1'].sell).toBe(2900000)
    expect(result.prices['prod-2'].buy).toBe(50000)
    expect(result.prices['prod-2'].sell).toBe(48000)
  })

  it('preserves product metadata in output', async () => {
    const mockProducts = [
      { id: 'p1', name: 'طلا', symbol: 'GOLD' },
      { id: 'p2', name: 'نقره', symbol: 'SILVER' }
    ]
    mockPrisma.product.findMany.mockResolvedValue(mockProducts as any)
    mockGetPriceQuote.mockResolvedValue({ price: 1000 } as any)

    const result = await getAllProductPrices()

    expect(result.prices['p1'].product).toEqual(mockProducts[0])
    expect(result.prices['p2'].product).toEqual(mockProducts[1])
  })
})
