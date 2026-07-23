import prisma from '@/lib/prisma'
import {
  approveDepositAtomically,
  approveWithdrawalAtomically,
  approveTransferAtomically
} from '@/lib/finance'
import { POST as adjustRoute } from '@/app/api/admin/customers/[id]/adjust/route'

// Unmock Prisma for this test file - we need real database
jest.unmock('@/lib/prisma')

// Mock auth for adjustment route - will be set up in beforeEach
const mockRequireRole = jest.fn()
jest.mock('@/lib/authz', () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args)
}))

// Mock crypto module for activity logger (needed for Node.js environment)
// The dynamic import in lib/activity.ts needs crypto to be available
jest.mock('crypto', () => {
  const actualCrypto = jest.requireActual('crypto')
  return {
    ...actualCrypto,
    createHash: actualCrypto.createHash,
    randomBytes: actualCrypto.randomBytes,
    randomInt: actualCrypto.randomInt
  }
})

describe('Financial Flows Integration Tests', () => {
  let adminUser: any
  let testUserA: any
  let testUserB: any
  const testUserIds: string[] = []

  beforeAll(async () => {
    // Verify database connection
    try {
      await prisma.$queryRaw`SELECT 1`
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      console.warn(
        `⚠️  Database connection failed: ${errorMessage}\n` +
          `   Using DATABASE_URL: ${process.env.DATABASE_URL?.substring(0, 50)}...\n` +
          `   Tests will be skipped if database is not available.`
      )
      throw error
    }
  })

  beforeEach(async () => {
    // Clean up test data before each test
    await prisma.transaction.deleteMany({
      where: {
        userId: {
          in: testUserIds
        }
      }
    })
    await prisma.transfer.deleteMany({
      where: {
        OR: [
          { fromUserId: { in: testUserIds } },
          { toUserId: { in: testUserIds } }
        ]
      }
    })
    await prisma.withdrawal.deleteMany({
      where: {
        userId: { in: testUserIds }
      }
    })
    await prisma.deposit.deleteMany({
      where: {
        userId: { in: testUserIds }
      }
    })
    await prisma.user.deleteMany({
      where: {
        id: { in: testUserIds }
      }
    })

    // Clear the test user IDs array
    testUserIds.length = 0

    // Create admin user first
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

    // Set up auth mock to return the actual admin user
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
  })

  afterEach(async () => {
    // Clean up test data after each test
    await prisma.transaction.deleteMany({
      where: {
        userId: {
          in: testUserIds
        }
      }
    })
    await prisma.transfer.deleteMany({
      where: {
        OR: [
          { fromUserId: { in: testUserIds } },
          { toUserId: { in: testUserIds } }
        ]
      }
    })
    await prisma.withdrawal.deleteMany({
      where: {
        userId: { in: testUserIds }
      }
    })
    await prisma.deposit.deleteMany({
      where: {
        userId: { in: testUserIds }
      }
    })
    await prisma.user.deleteMany({
      where: {
        id: { in: testUserIds }
      }
    })
  })

  afterAll(async () => {
    // Final cleanup
    await prisma.transaction.deleteMany({
      where: {
        userId: {
          in: testUserIds
        }
      }
    })
    await prisma.transfer.deleteMany({
      where: {
        OR: [
          { fromUserId: { in: testUserIds } },
          { toUserId: { in: testUserIds } }
        ]
      }
    })
    await prisma.withdrawal.deleteMany({
      where: {
        userId: { in: testUserIds }
      }
    })
    await prisma.deposit.deleteMany({
      where: {
        userId: { in: testUserIds }
      }
    })
    await prisma.user.deleteMany({
      where: {
        id: { in: testUserIds }
      }
    })
    // Don't disconnect - let the main prisma instance stay connected
  })

  describe('Deposit: Single Approval', () => {
    it('should create exactly one DEPOSIT transaction and update deposit status', async () => {
      // Create a deposit in PENDING state
      const depositAmount = 1000000 // 1,000,000 Rial
      const deposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: depositAmount,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER',
          processedAt: null
        }
      })

      // Verify initial state
      expect(deposit.status).toBe('PENDING')
      expect(deposit.processedAt).toBeNull()

      // Count transactions before approval
      const transactionsBefore = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT'
        }
      })

      // Approve the deposit using atomic helper
      const result = await approveDepositAtomically(
        deposit.id,
        adminUser.id,
        undefined
      )

      // Verify approval result
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.deposit.status).toBe('CONFIRMED')
        expect(result.deposit.processedAt).not.toBeNull()
      }

      // Verify deposit status in database
      const updatedDeposit = await prisma.deposit.findUnique({
        where: { id: deposit.id }
      })
      expect(updatedDeposit?.status).toBe('CONFIRMED')
      expect(updatedDeposit?.processedAt).not.toBeNull()

      // Verify exactly one DEPOSIT transaction was created
      const transactionsAfter = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT'
        }
      })
      expect(transactionsAfter).toBe(transactionsBefore + 1)

      // Verify the transaction details
      const depositTransaction = await prisma.transaction.findFirst({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT',
          meta: {
            path: ['depositId'],
            equals: deposit.id
          }
        }
      })

      expect(depositTransaction).toBeDefined()
      expect(depositTransaction?.type).toBe('DEPOSIT')
      expect(Number(depositTransaction?.amount)).toBe(depositAmount)
      expect(depositTransaction?.userId).toBe(testUserA.id)
    })

    it('should not create duplicate transactions on multiple approval attempts', async () => {
      const depositAmount = 500000
      const deposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: depositAmount,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER',
          processedAt: null
        }
      })

      // First approval should succeed
      const result1 = await approveDepositAtomically(
        deposit.id,
        adminUser.id,
        undefined
      )
      expect(result1.success).toBe(true)

      // Second approval should fail (idempotency check)
      // After first approval, status is CONFIRMED, so it will return INVALID_REQUEST_STATE
      const result2 = await approveDepositAtomically(
        deposit.id,
        adminUser.id,
        undefined
      )
      expect(result2.success).toBe(false)
      // Status is no longer PENDING, so it returns INVALID_REQUEST_STATE
      expect(result2.code).toBe('INVALID_REQUEST_STATE')

      // Verify only one transaction was created
      const transactionCount = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT'
        }
      })
      expect(transactionCount).toBe(1)
    })
  })

  describe('Withdrawal: Single Approval', () => {
    it('should create exactly one WITHDRAWAL transaction and update withdrawal status', async () => {
      // Optionally seed an initial deposit to give the user some balance
      // (Not required for the test, but helps verify balance calculations)
      const initialDeposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 2000000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(initialDeposit.id, adminUser.id, undefined)

      // Create a withdrawal in PENDING state
      const withdrawalAmount = 200000 // 200,000 Rial
      const withdrawal = await prisma.withdrawal.create({
        data: {
          userId: testUserA.id,
          amount: withdrawalAmount,
          currency: 'IRR',
          status: 'PENDING',
          processedAt: null
        }
      })

      // Verify initial state
      expect(withdrawal.status).toBe('PENDING')
      expect(withdrawal.processedAt).toBeNull()

      // Count transactions before approval
      const transactionsBefore = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'WITHDRAWAL'
        }
      })

      // Approve the withdrawal using atomic helper
      const result = await approveWithdrawalAtomically(
        withdrawal.id,
        adminUser.id,
        undefined
      )

      // Verify approval result
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.withdrawal.status).toBe('APPROVED')
        expect(result.withdrawal.processedAt).not.toBeNull()
      }

      // Verify withdrawal status in database
      const updatedWithdrawal = await prisma.withdrawal.findUnique({
        where: { id: withdrawal.id }
      })
      expect(updatedWithdrawal?.status).toBe('APPROVED')
      expect(updatedWithdrawal?.processedAt).not.toBeNull()

      // Verify exactly one WITHDRAWAL transaction was created
      const transactionsAfter = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'WITHDRAWAL'
        }
      })
      expect(transactionsAfter).toBe(transactionsBefore + 1)

      // Verify the transaction details
      const withdrawalTransaction = await prisma.transaction.findFirst({
        where: {
          userId: testUserA.id,
          type: 'WITHDRAWAL',
          meta: {
            path: ['withdrawalId'],
            equals: withdrawal.id
          }
        }
      })

      expect(withdrawalTransaction).toBeDefined()
      expect(withdrawalTransaction?.type).toBe('WITHDRAWAL')
      expect(Number(withdrawalTransaction?.amount)).toBe(withdrawalAmount)
      expect(withdrawalTransaction?.userId).toBe(testUserA.id)

      // Verify NO TRADE transactions were created for this withdrawal
      const tradeTransactions = await prisma.transaction.findMany({
        where: {
          userId: testUserA.id,
          type: 'TRADE',
          meta: {
            path: ['withdrawalId'],
            equals: withdrawal.id
          }
        }
      })
      expect(tradeTransactions).toHaveLength(0)
    })
  })

  describe('Transfer: Single Approval (A → B)', () => {
    it('should create exactly two TRANSFER transactions (negative for sender, positive for receiver)', async () => {
      // Create a transfer in PENDING state
      const transferAmount = 300000 // 300,000 Rial
      const transfer = await prisma.transfer.create({
        data: {
          fromUserId: testUserA.id,
          toUserId: testUserB.id,
          amount: transferAmount,
          currency: 'IRR',
          status: 'PENDING',
          processedAt: null
        }
      })

      // Verify initial state
      expect(transfer.status).toBe('PENDING')
      expect(transfer.processedAt).toBeNull()

      // Count transactions before approval
      const transactionsBeforeA = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'TRANSFER'
        }
      })
      const transactionsBeforeB = await prisma.transaction.count({
        where: {
          userId: testUserB.id,
          type: 'TRANSFER'
        }
      })

      // Approve the transfer using atomic helper
      const result = await approveTransferAtomically(
        transfer.id,
        adminUser.id,
        undefined
      )

      // Verify approval result
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.transfer.status).toBe('COMPLETED')
        expect(result.transfer.processedAt).not.toBeNull()
      }

      // Verify transfer status in database
      const updatedTransfer = await prisma.transfer.findUnique({
        where: { id: transfer.id }
      })
      expect(updatedTransfer?.status).toBe('COMPLETED')
      expect(updatedTransfer?.processedAt).not.toBeNull()

      // Verify exactly two TRANSFER transactions were created
      const transactionsAfterA = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'TRANSFER'
        }
      })
      const transactionsAfterB = await prisma.transaction.count({
        where: {
          userId: testUserB.id,
          type: 'TRANSFER'
        }
      })
      expect(transactionsAfterA).toBe(transactionsBeforeA + 1)
      expect(transactionsAfterB).toBe(transactionsBeforeB + 1)

      // Verify sender transaction (negative amount)
      const senderTransaction = await prisma.transaction.findFirst({
        where: {
          userId: testUserA.id,
          type: 'TRANSFER',
          meta: {
            path: ['transferId'],
            equals: transfer.id
          }
        }
      })

      expect(senderTransaction).toBeDefined()
      expect(senderTransaction?.type).toBe('TRANSFER')
      expect(Number(senderTransaction?.amount)).toBeLessThan(0) // Negative
      expect(Math.abs(Number(senderTransaction?.amount))).toBe(transferAmount)
      expect(senderTransaction?.userId).toBe(testUserA.id)

      // Verify receiver transaction (positive amount)
      const receiverTransaction = await prisma.transaction.findFirst({
        where: {
          userId: testUserB.id,
          type: 'TRANSFER',
          meta: {
            path: ['transferId'],
            equals: transfer.id
          }
        }
      })

      expect(receiverTransaction).toBeDefined()
      expect(receiverTransaction?.type).toBe('TRANSFER')
      expect(Number(receiverTransaction?.amount)).toBeGreaterThan(0) // Positive
      expect(Number(receiverTransaction?.amount)).toBe(transferAmount)
      expect(receiverTransaction?.userId).toBe(testUserB.id)

      // Verify NO other transaction types were created for this transfer
      const otherTransactions = await prisma.transaction.findMany({
        where: {
          OR: [{ userId: testUserA.id }, { userId: testUserB.id }],
          type: {
            not: 'TRANSFER'
          },
          createdAt: {
            gte: transfer.createdAt
          }
        }
      })
      // Filter out any transactions not related to this transfer
      const unrelatedTransactions = otherTransactions.filter(
        (tx) => !tx.meta || (tx.meta as any)?.transferId !== transfer.id
      )
      // We might have the initial deposit transaction, so just verify no TRADE transactions
      const tradeTransactions = unrelatedTransactions.filter(
        (tx) => tx.type === 'TRADE'
      )
      expect(tradeTransactions).toHaveLength(0)
    })
  })

  describe('Adjustment: Positive and Negative via Route', () => {
    // Mock the Request object for the route handler
    const createMockRequest = (body: any): Request => {
      return {
        json: async () => body,
        headers: new Headers()
      } as any
    }

    it('should create exactly one DEPOSIT transaction for positive adjustment (no ADJUSTMENT transaction)', async () => {
      // Count transactions before adjustment
      const transactionsBefore = await prisma.transaction.count({
        where: {
          userId: testUserA.id
        }
      })

      // Call the adjust route with positive amount
      const mockRequest = createMockRequest({
        amount: 400000, // +400,000 Rial
        reason: 'Test positive adjustment'
      })

      const mockParams = Promise.resolve({ id: testUserA.id })
      const response = await adjustRoute(mockRequest, {
        params: mockParams
      } as any)

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.ok).toBe(true)

      // Verify exactly one new transaction was created
      const transactionsAfter = await prisma.transaction.count({
        where: {
          userId: testUserA.id
        }
      })
      expect(transactionsAfter).toBe(transactionsBefore + 1)

      // Verify the transaction is of type DEPOSIT (not ADJUSTMENT)
      const adjustmentTransaction = await prisma.transaction.findFirst({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT',
          createdAt: {
            gte: new Date(Date.now() - 5000) // Within last 5 seconds
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      expect(adjustmentTransaction).toBeDefined()
      expect(adjustmentTransaction?.type).toBe('DEPOSIT')
      expect(Number(adjustmentTransaction?.amount)).toBe(400000)
      expect(adjustmentTransaction?.userId).toBe(testUserA.id)

      // Verify NO transaction with type='ADJUSTMENT' was created
      const adjustmentTypeTransactions = await prisma.transaction.findMany({
        where: {
          userId: testUserA.id,
          type: 'ADJUSTMENT',
          createdAt: {
            gte: new Date(Date.now() - 5000)
          }
        }
      })
      expect(adjustmentTypeTransactions).toHaveLength(0)
    })

    it('should create exactly one WITHDRAWAL transaction for negative adjustment (no ADJUSTMENT transaction)', async () => {
      // First, give the user some balance with a deposit
      const initialDeposit = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 1000000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      await approveDepositAtomically(initialDeposit.id, adminUser.id, undefined)

      // Count transactions before adjustment
      const transactionsBefore = await prisma.transaction.count({
        where: {
          userId: testUserA.id
        }
      })

      // Call the adjust route with negative amount
      const mockRequest = createMockRequest({
        amount: -250000, // -250,000 Rial
        reason: 'Test negative adjustment'
      })

      const mockParams = Promise.resolve({ id: testUserA.id })
      const response = await adjustRoute(mockRequest, {
        params: mockParams
      } as any)

      expect(response.status).toBe(200)
      const data = await response.json()
      expect(data.ok).toBe(true)

      // Verify exactly one new transaction was created
      const transactionsAfter = await prisma.transaction.count({
        where: {
          userId: testUserA.id
        }
      })
      expect(transactionsAfter).toBe(transactionsBefore + 1)

      // Verify the transaction is of type WITHDRAWAL (not ADJUSTMENT)
      const adjustmentTransaction = await prisma.transaction.findFirst({
        where: {
          userId: testUserA.id,
          type: 'WITHDRAWAL',
          createdAt: {
            gte: new Date(Date.now() - 5000) // Within last 5 seconds
          }
        },
        orderBy: {
          createdAt: 'desc'
        }
      })

      expect(adjustmentTransaction).toBeDefined()
      expect(adjustmentTransaction?.type).toBe('WITHDRAWAL')
      expect(Number(adjustmentTransaction?.amount)).toBe(250000) // decrementCashBalance uses absolute value
      expect(adjustmentTransaction?.userId).toBe(testUserA.id)

      // Verify NO transaction with type='ADJUSTMENT' was created
      const adjustmentTypeTransactions = await prisma.transaction.findMany({
        where: {
          userId: testUserA.id,
          type: 'ADJUSTMENT',
          createdAt: {
            gte: new Date(Date.now() - 5000)
          }
        }
      })
      expect(adjustmentTypeTransactions).toHaveLength(0)
    })
  })

  describe('Bulk Behavior Sanity Check', () => {
    it('should handle multiple deposit approvals correctly (no double-booking)', async () => {
      // Create 3 deposits for the same user
      const deposit1 = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 100000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      const deposit2 = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 200000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })
      const deposit3 = await prisma.deposit.create({
        data: {
          userId: testUserA.id,
          amount: 300000,
          currency: 'IRR',
          status: 'PENDING',
          method: 'BANK_TRANSFER'
        }
      })

      // Count transactions before
      const transactionsBefore = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT'
        }
      })

      // Approve all 3 deposits in sequence
      const result1 = await approveDepositAtomically(
        deposit1.id,
        adminUser.id,
        undefined
      )
      const result2 = await approveDepositAtomically(
        deposit2.id,
        adminUser.id,
        undefined
      )
      const result3 = await approveDepositAtomically(
        deposit3.id,
        adminUser.id,
        undefined
      )

      // Verify all approvals succeeded
      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      expect(result3.success).toBe(true)

      // Verify all deposits are CONFIRMED
      const updatedDeposits = await prisma.deposit.findMany({
        where: {
          id: {
            in: [deposit1.id, deposit2.id, deposit3.id]
          }
        }
      })
      expect(updatedDeposits).toHaveLength(3)
      updatedDeposits.forEach((dep) => {
        expect(dep.status).toBe('CONFIRMED')
        expect(dep.processedAt).not.toBeNull()
      })

      // Verify exactly 3 DEPOSIT transactions were created (no more, no less)
      const transactionsAfter = await prisma.transaction.count({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT'
        }
      })
      expect(transactionsAfter).toBe(transactionsBefore + 3)

      // Verify transaction amounts
      const depositTransactions = await prisma.transaction.findMany({
        where: {
          userId: testUserA.id,
          type: 'DEPOSIT',
          createdAt: {
            gte: deposit1.createdAt
          }
        },
        orderBy: {
          createdAt: 'asc'
        }
      })

      expect(depositTransactions).toHaveLength(3)
      expect(Number(depositTransactions[0]?.amount)).toBe(100000)
      expect(Number(depositTransactions[1]?.amount)).toBe(200000)
      expect(Number(depositTransactions[2]?.amount)).toBe(300000)
    })
  })
})
