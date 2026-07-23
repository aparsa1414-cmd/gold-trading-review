import prisma from '@/lib/prisma'

// Unmock Prisma for this test file - we need real database
jest.unmock('@/lib/prisma')

describe('Database Integration Tests', () => {
  beforeAll(async () => {
    // Use the actual prisma instance from lib/prisma
    // Prisma is already connected, just verify with a simple query
    try {
      await prisma.$queryRaw`SELECT 1`
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      console.warn(
        `âš ï¸  Database connection failed: ${errorMessage}\n` +
          `   Using DATABASE_URL: ${process.env.DATABASE_URL?.substring(0, 50)}...`
      )
      throw error
    }
  })

  afterAll(async () => {
    // Don't disconnect - let the main prisma instance stay connected
  })

  beforeEach(async () => {
    // Clean up test data
    await prisma.transaction.deleteMany()
    await prisma.trade.deleteMany()
    await prisma.balance.deleteMany()
    await prisma.customerProductBalance.deleteMany()
    await prisma.user.deleteMany()
    await prisma.product.deleteMany()
  })

  describe('User Management', () => {
    it('should create user with all required fields', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          phone: 'PHONE_PLACEHOLDER',
          hashedPassword: 'hashed_password',
          firstName: 'John',
          lastName: 'Doe',
          nationalId: '1234567890'
        }
      })

      expect(user).toMatchObject({
        email: 'test@example.com',
        phone: 'PHONE_PLACEHOLDER',
        firstName: 'John',
        lastName: 'Doe',
        nationalId: '1234567890',
        isActive: true,
        kycStatus: 'UNVERIFIED'
      })
    })

    it('should enforce unique email constraint', async () => {
      await prisma.user.create({
        data: {
          email: 'duplicate@example.com',
          phone: 'PHONE_PLACEHOLDER',
          hashedPassword: 'hashed_password'
        }
      })

      await expect(
        prisma.user.create({
          data: {
            email: 'duplicate@example.com',
            phone: 'PHONE_PLACEHOLDER',
            hashedPassword: 'hashed_password'
          }
        })
      ).rejects.toThrow()
    })

    it('should enforce unique phone constraint', async () => {
      await prisma.user.create({
        data: {
          email: 'test1@example.com',
          phone: 'PHONE_PLACEHOLDER',
          hashedPassword: 'hashed_password'
        }
      })

      await expect(
        prisma.user.create({
          data: {
            email: 'test2@example.com',
            phone: 'PHONE_PLACEHOLDER',
            hashedPassword: 'hashed_password'
          }
        })
      ).rejects.toThrow()
    })
  })

  describe('Product Management', () => {
    it('should create product with all required fields', async () => {
      const product = await prisma.product.create({
        data: {
          symbol: 'GOLD',
          name: 'Gold Coin',
          description: 'Pure gold coin',
          minOrderQty: 0.1,
          pricePrecision: 2,
          pricingMode: 'SPOT',
          productType: 'COIN',
          unit: 'GRAM',
          stockQty: 1000
        }
      })

      expect(product).toMatchObject({
        symbol: 'GOLD',
        name: 'Gold Coin',
        description: 'Pure gold coin',
        minOrderQty: 0.1,
        pricePrecision: 2,
        pricingMode: 'SPOT',
        productType: 'COIN',
        unit: 'GRAM',
        stockQty: 1000,
        isActive: true
      })
    })

    it('should enforce unique symbol constraint', async () => {
      await prisma.product.create({
        data: {
          symbol: 'GOLD',
          name: 'Gold Coin',
          minOrderQty: 0.1
        }
      })

      await expect(
        prisma.product.create({
          data: {
            symbol: 'GOLD',
            name: 'Another Gold Coin',
            minOrderQty: 0.1
          }
        })
      ).rejects.toThrow()
    })
  })

  describe('Transaction Management', () => {
    let user: any
    let product: any

    beforeEach(async () => {
      user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          phone: 'PHONE_PLACEHOLDER',
          hashedPassword: 'hashed_password'
        }
      })

      product = await prisma.product.create({
        data: {
          symbol: 'GOLD',
          name: 'Gold Coin',
          minOrderQty: 0.1
        }
      })
    })

    it('should create transaction with user relation', async () => {
      const transaction = await prisma.transaction.create({
        data: {
          userId: user.id,
          type: 'DEPOSIT',
          amount: 1000000,
          currency: 'IRR',
          balanceAfter: 1000000
        }
      })

      expect(transaction).toMatchObject({
        userId: user.id,
        type: 'DEPOSIT',
        amount: 1000000,
        currency: 'IRR',
        balanceAfter: 1000000
      })
    })

    it('should create trade with all relations', async () => {
      const trade = await prisma.trade.create({
        data: {
          userId: user.id,
          productId: product.id,
          side: 'BUY',
          quantity: 1,
          price: 1000000,
          fee: 1000
        }
      })

      expect(trade).toMatchObject({
        userId: user.id,
        productId: product.id,
        side: 'BUY',
        quantity: 1,
        price: 1000000,
        fee: 1000,
        status: 'PENDING'
      })
    })

    it('should create balance for user', async () => {
      const balance = await prisma.balance.create({
        data: {
          userId: user.id,
          type: 'CASH',
          currency: 'IRR',
          amount: 1000000
        }
      })

      expect(balance).toMatchObject({
        userId: user.id,
        type: 'CASH',
        currency: 'IRR',
        amount: 1000000,
        locked: 0
      })
    })

    it('should create customer product balance', async () => {
      const productBalance = await prisma.customerProductBalance.create({
        data: {
          userId: user.id,
          productId: product.id,
          quantity: 10
        }
      })

      expect(productBalance).toMatchObject({
        userId: user.id,
        productId: product.id,
        quantity: 10,
        locked: 0
      })
    })
  })

  describe('Complex Queries', () => {
    let user: any
    let product: any

    beforeEach(async () => {
      user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          phone: 'PHONE_PLACEHOLDER',
          hashedPassword: 'hashed_password'
        }
      })

      product = await prisma.product.create({
        data: {
          symbol: 'GOLD',
          name: 'Gold Coin',
          minOrderQty: 0.1
        }
      })

      // Create some test data
      await prisma.balance.create({
        data: {
          userId: user.id,
          type: 'CASH',
          currency: 'IRR',
          amount: 10000000
        }
      })

      await prisma.customerProductBalance.create({
        data: {
          userId: user.id,
          productId: product.id,
          quantity: 5
        }
      })

      await prisma.trade.createMany({
        data: [
          {
            userId: user.id,
            productId: product.id,
            side: 'BUY',
            quantity: 1,
            price: 1000000,
            status: 'EXECUTED'
          },
          {
            userId: user.id,
            productId: product.id,
            side: 'SELL',
            quantity: 0.5,
            price: 1050000,
            status: 'PENDING'
          }
        ]
      })
    })

    it('should get user portfolio with balances and trades', async () => {
      const portfolio = await prisma.user.findUnique({
        where: { id: user.id },
        include: {
          balances: true,
          productBalances: {
            include: {
              product: true
            }
          },
          trades: {
            include: {
              product: true
            },
            orderBy: {
              createdAt: 'desc'
            }
          }
        }
      })

      expect(portfolio).toBeDefined()
      expect(portfolio?.balances).toHaveLength(1)
      expect(portfolio?.productBalances).toHaveLength(1)
      expect(portfolio?.trades).toHaveLength(2)
    })

    it('should get active products with stock', async () => {
      const activeProducts = await prisma.product.findMany({
        where: {
          isActive: true,
          stockQty: {
            gt: 0
          }
        },
        orderBy: {
          name: 'asc'
        }
      })

      expect(activeProducts).toHaveLength(1)
      expect(activeProducts[0].stockQty).toBeGreaterThan(0)
    })

    it('should get user transaction history with pagination', async () => {
      // Create some transactions
      await prisma.transaction.createMany({
        data: [
          {
            userId: user.id,
            type: 'DEPOSIT',
            amount: 1000000,
            currency: 'IRR',
            balanceAfter: 1000000
          },
          {
            userId: user.id,
            type: 'WITHDRAWAL',
            amount: 500000,
            currency: 'IRR',
            balanceAfter: 500000
          }
        ]
      })

      const transactions = await prisma.transaction.findMany({
        where: {
          userId: user.id
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 10,
        skip: 0
      })

      expect(transactions).toHaveLength(2)
      expect(transactions[0].type).toBe('WITHDRAWAL')
      expect(transactions[1].type).toBe('DEPOSIT')
    })
  })

  describe('Database Constraints', () => {
    it('should enforce foreign key constraints', async () => {
      await expect(
        prisma.transaction.create({
          data: {
            userId: 'non-existent-user-id',
            type: 'DEPOSIT',
            amount: 1000000,
            currency: 'IRR'
          }
        })
      ).rejects.toThrow()
    })

    it('should enforce enum constraints', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          phone: 'PHONE_PLACEHOLDER',
          hashedPassword: 'hashed_password'
        }
      })

      await expect(
        prisma.transaction.create({
          data: {
            userId: user.id,
            type: 'INVALID_TYPE',
            amount: 1000000,
            currency: 'IRR'
          }
        })
      ).rejects.toThrow()
    })

    it('should enforce decimal precision', async () => {
      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          phone: 'PHONE_PLACEHOLDER',
          hashedPassword: 'hashed_password'
        }
      })

      // This should work with proper decimal precision
      const transaction = await prisma.transaction.create({
        data: {
          userId: user.id,
          type: 'DEPOSIT',
          amount: 1000000.5,
          currency: 'IRR'
        }
      })

      expect(transaction.amount).toBe(1000000.5)
    })
  })
})


