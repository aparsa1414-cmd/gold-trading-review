/**
 * Financial Balances and Debt Test Suite
 *
 * This test suite verifies the correctness of:
 * 1. Cash Balance calculation (getCashBalance)
 * 2. Asset Balance calculation (getAssetBalance)
 * 3. Debt calculation in both FROZEN_SUM and MARK_TO_MARKET modes
 *
 * Based on the Financial Balances and Debt Audit Report
 *
 * @see docs/financial-balances-and-debt-audit.md
 */

import { PrismaClient } from '@prisma/client'
import prisma from '@/lib/prisma'
import {
  getCashBalance,
  getAssetBalance,
  getAllAssetBalances,
  getUserDebt,
  setSystemDebtCalculationMode,
  getSystemDebtCalculationMode,
  approveDepositAtomically,
  approveWithdrawalAtomically,
  approveTransferAtomically,
  approveTradeAtomically
} from '@/lib/finance'

// Unmock Prisma for this test file - we need real database
jest.unmock('@/lib/prisma')

// Mock auth for adjustment route
const mockRequireRole = jest.fn()
jest.mock('@/lib/authz', () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args)
}))

// Mock crypto module for activity logger
jest.mock('crypto', () => {
  const actualCrypto = jest.requireActual('crypto')
  return {
    ...actualCrypto,
    createHash: actualCrypto.createHash,
    randomBytes: actualCrypto.randomBytes,
    randomInt: actualCrypto.randomInt
  }
})

describe('Financial Balances and Debt Test Suite', () => {
  let adminUser: any
  let testUserA: any
  let testUserB: any
  let testProduct: any
  const testUserIds: string[] = []
  const testProductIds: string[] = []

  // Helper to clean up all test data
  async function cleanupTestData() {
    try {
      // Delete in order respecting foreign keys
      await prisma.resolutionNotification
        .deleteMany({
          where: { userId: { in: testUserIds } }
        })
        .catch(() => {})
      await prisma.activity
        .deleteMany({
          where: { userId: { in: testUserIds } }
        })
        .catch(() => {})
      await prisma.transaction
        .deleteMany({
          where: { userId: { in: testUserIds } }
        })
        .catch(() => {})
      await prisma.trade
        .deleteMany({
          where: { userId: { in: testUserIds } }
        })
        .catch(() => {})
      await prisma.transfer
        .deleteMany({
          where: {
            OR: [
              { fromUserId: { in: testUserIds } },
              { toUserId: { in: testUserIds } }
            ]
          }
        })
        .catch(() => {})
      await prisma.withdrawal
        .deleteMany({
          where: { userId: { in: testUserIds } }
        })
        .catch(() => {})
      await prisma.deposit
        .deleteMany({
          where: { userId: { in: testUserIds } }
        })
        .catch(() => {})
      await prisma.priceConfig
        .deleteMany({
          where: { productId: { in: testProductIds } }
        })
        .catch(() => {})
      await prisma.product
        .deleteMany({
          where: { id: { in: testProductIds } }
        })
        .catch(() => {})
      await prisma.admin
        .deleteMany({
          where: { userId: { in: testUserIds } }
        })
        .catch(() => {})
      await prisma.user
        .deleteMany({
          where: { id: { in: testUserIds } }
        })
        .catch(() => {})
    } catch (error) {
      // Ignore cleanup errors
    }
  }

  beforeAll(async () => {
    // Verify database connection
    try {
      await prisma.$queryRaw`SELECT 1`
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      console.warn(
        `⚠️  Database connection failed: ${errorMessage}\n` +
          `   Tests will be skipped if database is not available.`
      )
      throw error
    }
  })

  beforeEach(async () => {
    // Clean up before each test
    await cleanupTestData()
    testUserIds.length = 0
    testProductIds.length = 0

    // Create admin user
    const timestamp = Date.now()
    adminUser = await prisma.user.create({
      data: {
        email: `test-admin-${timestamp}@example.com`,
        phone: `0912${timestamp.toString().slice(-7)}`,
        hashedPassword: 'hashed_password',
        firstName: 'Admin',
        lastName: 'User'
      }
    })
    testUserIds.push(adminUser.id)

    // Create admin record
    await prisma.admin.create({
      data: {
        userId: adminUser.id,
        role: 'ADMIN',
        isActive: true
      }
    })

    // Set up auth mock
    mockRequireRole.mockImplementation(async () => {
      return { id: adminUser.id }
    })

    // Create test user A
    testUserA = await prisma.user.create({
      data: {
        email: `test-user-a-${timestamp}@example.com`,
        phone: `0913${timestamp.toString().slice(-7)}`,
        hashedPassword: 'hashed_password',
        firstName: 'User',
        lastName: 'A'
      }
    })
    testUserIds.push(testUserA.id)

    // Create test user B
    testUserB = await prisma.user.create({
      data: {
        email: `test-user-b-${timestamp}@example.com`,
        phone: `0914${timestamp.toString().slice(-7)}`,
        hashedPassword: 'hashed_password',
        firstName: 'User',
        lastName: 'B'
      }
    })
    testUserIds.push(testUserB.id)

    // Create test product (GOLD18)
    testProduct = await prisma.product.create({
      data: {
        name: 'طلای 18 عیار',
        symbol: `GOLD18_${timestamp}`,
        price: 2500000, // 2.5M Toman per gram
        isActive: true,
        category: 'عمومی',
        unit: 'GRAM',
        minOrderQty: 0.1
      }
    })
    testProductIds.push(testProduct.id)
  })

  afterEach(async () => {
    await cleanupTestData()
  })

  afterAll(async () => {
    await cleanupTestData()
  })

  // ============================================================================
  // SECTION 1: CASH BALANCE TESTS
  // ============================================================================

  describe('1. Cash Balance', () => {
    describe('Scenario A: Pure Deposits/Withdrawals', () => {
      it('should correctly calculate balance after deposit: +1,000,000 Rial → cash = 100,000 Toman', async () => {
        // Create and approve a deposit of 1,000,000 Rial
        const depositAmountRial = 1_000_000

        const deposit = await prisma.deposit.create({
          data: {
            userId: testUserA.id,
            amount: depositAmountRial,
            currency: 'IRR',
            status: 'PENDING',
            method: 'BANK_TRANSFER'
          }
        })

        // Approve the deposit
        const result = await approveDepositAtomically(deposit.id, adminUser.id)
        expect(result.success).toBe(true)

        // Verify cash balance in Toman
        const cashBalance = await getCashBalance(testUserA.id)
        expect(cashBalance).toBe(100_000) // 1,000,000 Rial / 10 = 100,000 Toman
      })

      it('should correctly calculate balance after withdrawal: 1M deposit - 500k withdrawal → 50k Toman', async () => {
        // First deposit 1,000,000 Rial
        const deposit = await prisma.deposit.create({
          data: {
            userId: testUserA.id,
            amount: 1_000_000,
            currency: 'IRR',
            status: 'PENDING',
            method: 'BANK_TRANSFER'
          }
        })
        await approveDepositAtomically(deposit.id, adminUser.id)

        // Then withdraw 500,000 Rial
        const withdrawal = await prisma.withdrawal.create({
          data: {
            userId: testUserA.id,
            amount: 500_000,
            currency: 'IRR',
            status: 'PENDING'
          }
        })
        await approveWithdrawalAtomically(withdrawal.id, adminUser.id)

        // Verify cash balance
        const cashBalance = await getCashBalance(testUserA.id)
        expect(cashBalance).toBe(50_000) // (1M - 500k) / 10 = 50k Toman
      })
    })

    describe('Scenario B: Trades', () => {
      it('should correctly decrease cash after BUY trade approval', async () => {
        // Deposit 2,000,000 Rial first
        const deposit = await prisma.deposit.create({
          data: {
            userId: testUserA.id,
            amount: 2_000_000,
            currency: 'IRR',
            status: 'PENDING',
            method: 'BANK_TRANSFER'
          }
        })
        await approveDepositAtomically(deposit.id, adminUser.id)

        // Initial balance should be 200,000 Toman
        let cashBalance = await getCashBalance(testUserA.id)
        expect(cashBalance).toBe(200_000)

        // Create a BUY trade: 5g at 200,000 Toman/g = 1,000,000 Toman total
        const trade = await prisma.trade.create({
          data: {
            userId: testUserA.id,
            productId: testProduct.id,
            side: 'BUY',
            quantity: 5,
            price: 200_000, // Toman per gram
            status: 'PENDING'
          }
        })

        // Approve the trade
        const result = await approveTradeAtomically(trade.id, adminUser.id)
        expect(result.success).toBe(true)

        // Cash should decrease by 1,000,000 Toman (5g × 200k)
        cashBalance = await getCashBalance(testUserA.id)
        expect(cashBalance).toBe(200_000 - 1_000_000) // -800,000 Toman (negative balance allowed)
      })

      it('should correctly increase cash after SELL trade approval', async () => {
        // First give user some gold via BUY trade
        const deposit = await prisma.deposit.create({
          data: {
            userId: testUserA.id,
            amount: 10_000_000, // 1M Toman
            currency: 'IRR',
            status: 'PENDING',
            method: 'BANK_TRANSFER'
          }
        })
        await approveDepositAtomically(deposit.id, adminUser.id)

        // BUY 5g at 200k Toman/g
        const buyTrade = await prisma.trade.create({
          data: {
            userId: testUserA.id,
            productId: testProduct.id,
            side: 'BUY',
            quantity: 5,
            price: 200_000,
            status: 'PENDING'
          }
        })
        await approveTradeAtomically(buyTrade.id, adminUser.id)

        // Now SELL 2g at 220,000 Toman/g = 440,000 Toman
        const sellTrade = await prisma.trade.create({
          data: {
            userId: testUserA.id,
            productId: testProduct.id,
            side: 'SELL',
            quantity: 2,
            price: 220_000,
            status: 'PENDING'
          }
        })

        const balanceBeforeSell = await getCashBalance(testUserA.id)
        // 1M Toman - 1M Toman (BUY) = 0 Toman
        expect(balanceBeforeSell).toBe(0)

        await approveTradeAtomically(sellTrade.id, adminUser.id)

        const balanceAfterSell = await getCashBalance(testUserA.id)
        // 0 + 440,000 (SELL) = 440,000 Toman
        expect(balanceAfterSell).toBe(440_000)
      })
    })

    describe('Scenario C: Transfers (CRITICAL - Tests the BUG)', () => {
      /**
       * This test verifies that TRANSFER transactions are correctly included in getCashBalance().
       *
       * Current BUG: getCashBalance() does NOT include TRANSFER transactions.
       * - approveTransferAtomically() creates:
       *   - Sender: type='TRANSFER', amount=-300,000 (negative Rial)
       *   - Receiver: type='TRANSFER', amount=+300,000 (positive Rial)
       * - But getCashBalance() only aggregates DEPOSIT and WITHDRAWAL transactions
       *
       * Expected behavior (per audit):
       * - Sender's cash decreases by 30,000 Toman
       * - Receiver's cash increases by 30,000 Toman
       */
      it('should correctly update both sender and receiver balances after transfer approval', async () => {
        // Give user A some initial balance
        const initialDeposit = 1_000_000 // 100k Toman
        const deposit = await prisma.deposit.create({
          data: {
            userId: testUserA.id,
            amount: initialDeposit,
            currency: 'IRR',
            status: 'PENDING',
            method: 'BANK_TRANSFER'
          }
        })
        await approveDepositAtomically(deposit.id, adminUser.id)

        // Verify initial balances
        const balanceABefore = await getCashBalance(testUserA.id)
        const balanceBBefore = await getCashBalance(testUserB.id)
        expect(balanceABefore).toBe(100_000) // 100k Toman
        expect(balanceBBefore).toBe(0)

        // Create transfer: A sends 300,000 Rial (30k Toman) to B
        const transferAmountRial = 300_000
        const transfer = await prisma.transfer.create({
          data: {
            fromUserId: testUserA.id,
            toUserId: testUserB.id,
            amount: transferAmountRial,
            currency: 'IRR',
            status: 'PENDING'
          }
        })

        // Approve the transfer
        const result = await approveTransferAtomically(
          transfer.id,
          adminUser.id
        )
        expect(result.success).toBe(true)

        // Verify balances after transfer
        const balanceAAfter = await getCashBalance(testUserA.id)
        const balanceBAfter = await getCashBalance(testUserB.id)

        // ⚠️ CRITICAL: If this test FAILS, it confirms the BUG
        // Expected:
        // - User A: 100k - 30k = 70k Toman
        // - User B: 0 + 30k = 30k Toman
        //
        // Current buggy behavior:
        // - User A: 100k Toman (unchanged - BUG!)
        // - User B: 0 Toman (unchanged - BUG!)

        expect(balanceAAfter).toBe(100_000 - 30_000) // Should be 70,000 Toman
        expect(balanceBAfter).toBe(30_000) // Should be 30,000 Toman

        // Also verify symmetry: net change should be zero
        const netChange =
          balanceAAfter - balanceABefore + (balanceBAfter - balanceBBefore)
        expect(netChange).toBe(0) // Total money in system unchanged
      })

      it('should handle multiple sequential transfers correctly', async () => {
        // Give both users initial balances
        const depositA = await prisma.deposit.create({
          data: {
            userId: testUserA.id,
            amount: 2_000_000, // 200k Toman
            currency: 'IRR',
            status: 'PENDING',
            method: 'BANK_TRANSFER'
          }
        })
        await approveDepositAtomically(depositA.id, adminUser.id)

        const depositB = await prisma.deposit.create({
          data: {
            userId: testUserB.id,
            amount: 1_000_000, // 100k Toman
            currency: 'IRR',
            status: 'PENDING',
            method: 'BANK_TRANSFER'
          }
        })
        await approveDepositAtomically(depositB.id, adminUser.id)

        // Transfer 1: A → B (500k Rial = 50k Toman)
        const transfer1 = await prisma.transfer.create({
          data: {
            fromUserId: testUserA.id,
            toUserId: testUserB.id,
            amount: 500_000,
            currency: 'IRR',
            status: 'PENDING'
          }
        })
        await approveTransferAtomically(transfer1.id, adminUser.id)

        // Transfer 2: B → A (200k Rial = 20k Toman)
        const transfer2 = await prisma.transfer.create({
          data: {
            fromUserId: testUserB.id,
            toUserId: testUserA.id,
            amount: 200_000,
            currency: 'IRR',
            status: 'PENDING'
          }
        })
        await approveTransferAtomically(transfer2.id, adminUser.id)

        // Verify final balances
        const balanceA = await getCashBalance(testUserA.id)
        const balanceB = await getCashBalance(testUserB.id)

        // A: 200k - 50k + 20k = 170k Toman
        // B: 100k + 50k - 20k = 130k Toman
        expect(balanceA).toBe(170_000)
        expect(balanceB).toBe(130_000)
      })
    })
  })

  // ============================================================================
  // SECTION 2: ASSET BALANCE TESTS
  // ============================================================================

  describe('2. Asset Balance', () => {
    it('should return zero balance when user has no trades', async () => {
      const balance = await getAssetBalance(testUserA.id, testProduct.symbol)
      expect(balance).toBe(0)
    })

    it('should correctly add quantity after BUY trade approval', async () => {
      // Create and approve BUY trade for 10g
      const trade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 10,
          price: 200_000,
          status: 'PENDING'
        }
      })

      const result = await approveTradeAtomically(trade.id, adminUser.id)
      expect(result.success).toBe(true)

      // Verify asset balance
      const balance = await getAssetBalance(testUserA.id, testProduct.symbol)
      expect(balance).toBe(10)
    })

    it('should correctly subtract quantity after SELL trade approval', async () => {
      // First BUY 10g
      const buyTrade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 10,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(buyTrade.id, adminUser.id)

      // Then SELL 3g
      const sellTrade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'SELL',
          quantity: 3,
          price: 220_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(sellTrade.id, adminUser.id)

      // Balance should be 10 - 3 = 7g
      const balance = await getAssetBalance(testUserA.id, testProduct.symbol)
      expect(balance).toBe(7)
    })

    it('should only count EXECUTED trades, not PENDING or REJECTED', async () => {
      // Create an EXECUTED trade via approval
      const executedTrade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 10,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(executedTrade.id, adminUser.id)

      // Create a PENDING trade (should NOT affect balance)
      await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 5,
          price: 200_000,
          status: 'PENDING'
        }
      })

      // Create a REJECTED trade (should NOT affect balance)
      await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 8,
          price: 200_000,
          status: 'REJECTED'
        }
      })

      // Only the EXECUTED trade should count
      const balance = await getAssetBalance(testUserA.id, testProduct.symbol)
      expect(balance).toBe(10)
    })

    it('should correctly handle getAllAssetBalances for multiple products', async () => {
      // Create a second product
      const product2 = await prisma.product.create({
        data: {
          name: 'طلای 24 عیار',
          symbol: `GOLD24_${Date.now()}`,
          price: 3000000,
          isActive: true,
          category: 'عمومی',
          unit: 'GRAM',
          minOrderQty: 0.1
        }
      })
      testProductIds.push(product2.id)

      // BUY trades for both products
      const trade1 = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 5,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade1.id, adminUser.id)

      const trade2 = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: product2.id,
          side: 'BUY',
          quantity: 3,
          price: 300_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade2.id, adminUser.id)

      // Get all balances in one call
      const balances = await getAllAssetBalances(testUserA.id, [
        testProduct.symbol,
        product2.symbol
      ])

      expect(balances[testProduct.symbol]).toBe(5)
      expect(balances[product2.symbol]).toBe(3)
    })
  })

  // ============================================================================
  // SECTION 3: DEBT - FROZEN_SUM MODE
  // ============================================================================

  describe('3. Debt - FROZEN_SUM Mode', () => {
    beforeEach(async () => {
      // Set mode to FROZEN_SUM
      await setSystemDebtCalculationMode('FROZEN_SUM')
    })

    it('should return 0 debt when cash balance is positive', async () => {
      // Deposit 1M Rial (100k Toman)
      const deposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 1_000_000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const debt = await getUserDebt(testUserA.id)
      expect(debt).toBe(0)
    })

    it('should return 0 debt when cash balance is exactly zero', async () => {
      const debt = await getUserDebt(testUserA.id)
      expect(debt).toBe(0)
    })

    it('should correctly calculate debt when cash balance is negative', async () => {
      // Deposit 1M Rial (100k Toman)
      const deposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 1_000_000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      // BUY trades totaling 150k Toman (more than deposit)
      const trade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 1,
          price: 150_000, // 150k Toman
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade.id, adminUser.id)

      // Cash balance: 100k - 150k = -50k Toman
      const cashBalance = await getCashBalance(testUserA.id)
      expect(cashBalance).toBe(-50_000)

      // Debt should be 50k Toman (absolute value of negative balance)
      const debt = await getUserDebt(testUserA.id)
      expect(debt).toBe(50_000)
    })

    it('should use FROZEN_SUM formula: max(0, -cashBalance)', async () => {
      // Create various scenarios
      const scenarios = [
        { cashBalance: 100_000, expectedDebt: 0 },
        { cashBalance: 0, expectedDebt: 0 },
        { cashBalance: -50_000, expectedDebt: 50_000 },
        { cashBalance: -200_000, expectedDebt: 200_000 }
      ]

      for (const scenario of scenarios) {
        // Reset user's transactions
        await prisma.transaction.deleteMany({
          where: { userId: testUserA.id }
        })
        await prisma.trade.deleteMany({
          where: { userId: testUserA.id }
        })

        // Create the target cash balance
        if (scenario.cashBalance > 0) {
          const deposit = await prisma.deposit.create({
            data: {
              userId: testUserA.id,
              amount: scenario.cashBalance * 10, // Convert Toman to Rial
              currency: 'IRR',
              status: 'PENDING',
              method: 'BANK_TRANSFER'
            }
          })
          await approveDepositAtomically(deposit.id, adminUser.id)
        } else if (scenario.cashBalance < 0) {
          // Create negative balance via trade
          const trade = await prisma.trade.create({
            data: {
              userId: testUserA.id,
              productId: testProduct.id,
              side: 'BUY',
              quantity: 1,
              price: Math.abs(scenario.cashBalance),
              status: 'PENDING'
            }
          })
          await approveTradeAtomically(trade.id, adminUser.id)
        }

        const debt = await getUserDebt(testUserA.id)
        expect(debt).toBe(scenario.expectedDebt)
      }
    })
  })

  // ============================================================================
  // SECTION 4: DEBT - MARK_TO_MARKET MODE
  // ============================================================================

  describe('4. Debt - MARK_TO_MARKET Mode', () => {
    beforeEach(async () => {
      // Set mode to MARK_TO_MARKET
      await setSystemDebtCalculationMode('MARK_TO_MARKET')

      // Create a price config for the test product
      await prisma.priceConfig.create({
        data: {
          productId: testProduct.id,
          side: 'SELL',
          pricingMode: 'FIXED',
          fixedPrice: 250_000, // 250k Toman per gram
          available: true,
          active: true,
          status: 'PUBLISHED'
        }
      })
    })

    it('should return 0 when user has no positive asset balances', async () => {
      const debt = await getUserDebt(testUserA.id)
      expect(debt).toBe(0)
    })

    it('should calculate debt as sum of (asset balance × SELL price)', async () => {
      // Give user 10g of gold via BUY trade
      const trade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 10,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade.id, adminUser.id)

      // Verify asset balance
      const assetBalance = await getAssetBalance(
        testUserA.id,
        testProduct.symbol
      )
      expect(assetBalance).toBe(10)

      // Debt should be 10g × 250k Toman = 2,500,000 Toman
      const debt = await getUserDebt(testUserA.id)
      expect(debt).toBeCloseTo(10 * 250_000, -2) // Allow small epsilon
    })

    it('should be independent of cash balance', async () => {
      // Deposit some cash
      const deposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 5_000_000, // 500k Toman
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      // BUY 5g of gold
      const trade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 5,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade.id, adminUser.id)

      // Cash balance: 500k - 1M = -500k (negative)
      // But MARK_TO_MARKET doesn't care about cash
      // Debt should be 5g × 250k = 1,250,000 Toman
      const debt = await getUserDebt(testUserA.id)
      expect(debt).toBeCloseTo(5 * 250_000, -2)
    })

    it('should not include products with zero or negative balance', async () => {
      // BUY then SELL same amount = 0 balance
      const buyTrade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 5,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(buyTrade.id, adminUser.id)

      const sellTrade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'SELL',
          quantity: 5,
          price: 220_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(sellTrade.id, adminUser.id)

      // Asset balance = 0, so debt should be 0
      const debt = await getUserDebt(testUserA.id)
      expect(debt).toBe(0)
    })
  })

  // ============================================================================
  // SECTION 5: MODE SWITCHING
  // ============================================================================

  describe('5. Debt Mode Switching', () => {
    it('should respect system-wide debt calculation mode', async () => {
      // Give user some gold
      const trade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 10,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade.id, adminUser.id)

      // Cash balance is -2M Toman (negative)

      // Test FROZEN_SUM mode
      await setSystemDebtCalculationMode('FROZEN_SUM')
      const frozenDebt = await getUserDebt(testUserA.id)
      expect(frozenDebt).toBe(2_000_000) // abs(-2M) = 2M

      // Create price config for MARK_TO_MARKET
      await prisma.priceConfig.create({
        data: {
          productId: testProduct.id,
          side: 'SELL',
          pricingMode: 'FIXED',
          fixedPrice: 250_000,
          available: true,
          active: true,
          status: 'PUBLISHED'
        }
      })

      // Test MARK_TO_MARKET mode
      await setSystemDebtCalculationMode('MARK_TO_MARKET')
      const mtmDebt = await getUserDebt(testUserA.id)
      expect(mtmDebt).toBeCloseTo(10 * 250_000, -2) // 10g × 250k = 2.5M
    })

    it('should allow mode override in getUserDebt', async () => {
      // Give user some gold
      const trade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 5,
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade.id, adminUser.id)

      // Create price config
      await prisma.priceConfig.create({
        data: {
          productId: testProduct.id,
          side: 'SELL',
          pricingMode: 'FIXED',
          fixedPrice: 250_000,
          available: true,
          active: true,
          status: 'PUBLISHED'
        }
      })

      // System mode is FROZEN_SUM
      await setSystemDebtCalculationMode('FROZEN_SUM')

      // But we can override to MARK_TO_MARKET
      const mtmDebt = await getUserDebt(testUserA.id, 'MARK_TO_MARKET')
      expect(mtmDebt).toBeCloseTo(5 * 250_000, -2)

      // Default still uses system mode
      const frozenDebt = await getUserDebt(testUserA.id)
      expect(frozenDebt).toBe(1_000_000) // 5 × 200k = 1M
    })
  })

  // ============================================================================
  // SECTION 6: EDGE CASES AND CONSISTENCY
  // ============================================================================

  describe('6. Edge Cases and Consistency', () => {
    it('should handle user with no transactions', async () => {
      const cash = await getCashBalance(testUserA.id)
      const assets = await getAllAssetBalances(testUserA.id, [
        testProduct.symbol
      ])
      const debt = await getUserDebt(testUserA.id)

      expect(cash).toBe(0)
      expect(assets[testProduct.symbol]).toBe(0)
      expect(debt).toBe(0)
    })

    it('should handle large amounts without precision loss', async () => {
      // Deposit 1 billion Rial (100M Toman)
      const largeAmount = 1_000_000_000
      const deposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: largeAmount,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const cash = await getCashBalance(testUserA.id)
      expect(cash).toBe(100_000_000) // 100M Toman
    })

    it('should handle decimal quantities in trades', async () => {
      const trade = await prisma.trade.create({
        data: {
          userId: testUserA.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 0.5, // Half a gram
          price: 200_000,
          status: 'PENDING'
        }
      })
      await approveTradeAtomically(trade.id, adminUser.id)

      const balance = await getAssetBalance(testUserA.id, testProduct.symbol)
      expect(balance).toBe(0.5)
    })

    it('should maintain consistency: total money in system unchanged by transfers', async () => {
      // Give both users initial balances
      const depositA = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 1_000_000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(depositA.id, adminUser.id)

      const depositB = await prisma.deposit.create({
        data: {
          userId: testUserB.id,
          amount: 500_000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(depositB.id, adminUser.id)

      const totalBefore =
        (await getCashBalance(testUserA.id)) +
        (await getCashBalance(testUserB.id))
      expect(totalBefore).toBe(150_000) // 100k + 50k

      // Transfer A → B
      const transfer = await prisma.transfer.create({
        data: {
          fromUserId: testUserA.id,
          toUserId: testUserB.id,
          amount: 300_000,
          currency: 'IRR',
          status: 'PENDING'
        }
      })
      await approveTransferAtomically(transfer.id, adminUser.id)

      const totalAfter =
        (await getCashBalance(testUserA.id)) +
        (await getCashBalance(testUserB.id))
      expect(totalAfter).toBe(totalBefore) // Should be unchanged
    })
  })
})
