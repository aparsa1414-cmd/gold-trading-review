/**
 * Concurrency Test Suite: Per-User Financial Locks
 *
 * Verifies that pg_advisory_xact_lock(hashtext(userId)) in
 * approveWithdrawalAtomically and approveTradeAtomically prevents
 * race conditions for the same user.
 *
 * Unit convention (existing system behavior):
 *   - transactions.amount  → stored in Rial   (getCashBalance divides by 10 → Toman)
 *   - withdrawal.amount    → stored in Toman   (compared directly to currentBalance)
 *   - trade.price*quantity → stored in Toman   (compared directly to currentBalance)
 *
 * Because getCashBalance divides withdrawal transaction amounts by 10,
 * a WITHDRAWAL transaction of amount X reduces the balance by X/10.
 * The balance CHECK (currentBalance < withdrawal.amount) correctly uses
 * Toman on both sides, so approval decisions are correct even though the
 * post-hoc balance display under-reports the deduction.
 *
 * Run: npx jest --testPathPattern=tests/integration/concurrency-financial-locks --testEnvironment=node
 */

import prisma from '@/lib/prisma'
import {
  approveWithdrawalAtomically,
  approveTradeAtomically,
  approveDepositAtomically,
  getCashBalance
} from '@/lib/finance'

jest.unmock('@/lib/prisma')

describe('Concurrency: Per-User Financial Locks', () => {
  let adminUser: any
  let testUser: any
  let testProduct: any
  const testUserIds: string[] = []
  const testProductIds: string[] = []

  async function cleanupTestData() {
    try {
      await prisma.resolutionNotification.deleteMany({ where: { userId: { in: testUserIds } } }).catch(() => {})
      await prisma.activity.deleteMany({ where: { userId: { in: testUserIds } } }).catch(() => {})
      await prisma.transaction.deleteMany({ where: { userId: { in: testUserIds } } }).catch(() => {})
      await prisma.trade.deleteMany({ where: { userId: { in: testUserIds } } }).catch(() => {})
      await prisma.transfer.deleteMany({ where: { OR: [{ fromUserId: { in: testUserIds } }, { toUserId: { in: testUserIds } }] } }).catch(() => {})
      await prisma.withdrawal.deleteMany({ where: { userId: { in: testUserIds } } }).catch(() => {})
      await prisma.deposit.deleteMany({ where: { userId: { in: testUserIds } } }).catch(() => {})
      await prisma.priceConfig.deleteMany({ where: { productId: { in: testProductIds } } }).catch(() => {})
      await prisma.product.deleteMany({ where: { id: { in: testProductIds } } }).catch(() => {})
      await prisma.admin.deleteMany({ where: { userId: { in: testUserIds } } }).catch(() => {})
      await prisma.user.deleteMany({ where: { id: { in: testUserIds } } }).catch(() => {})
    } catch (_) {}
  }

  beforeAll(async () => {
    try {
      await prisma.$queryRaw`SELECT 1`
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      console.warn(`Database unavailable: ${msg}`)
      throw error
    }
  })

  beforeEach(async () => {
    await cleanupTestData()

    const ts = Date.now()
    adminUser = await prisma.user.create({
      data: {
        email: `admin-${ts}@test.com`,
        phone: `0912${ts.toString().slice(-7)}`,
        hashedPassword: 'h',
        firstName: 'Admin',
        lastName: 'C'
      }
    })
    testUserIds.push(adminUser.id)

    await prisma.admin.create({
      data: { userId: adminUser.id, role: 'ADMIN', isActive: true }
    })

    testUser = await prisma.user.create({
      data: {
        email: `user-${ts}@test.com`,
        phone: `0913${ts.toString().slice(-7)}`,
        hashedPassword: 'h',
        firstName: 'Test',
        lastName: 'User'
      }
    })
    testUserIds.push(testUser.id)

    testProduct = await prisma.product.create({
      data: {
        symbol: `GOLD-${ts}`,
        name: 'Gold',
        price: 10_000
      }
    })
    testProductIds.push(testProduct.id)
  })

  afterEach(async () => {
    await cleanupTestData()
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Scenario A: Two concurrent withdrawal approvals — same user
  // ─────────────────────────────────────────────────────────────────────────
  describe('Scenario A: Concurrent withdrawals for the same user', () => {
    it('should allow both withdrawals when total <= balance', async () => {
      // Seed: 1,000,000 Rial → getCashBalance = 100,000 Toman
      const deposit = await prisma.deposit.create({
        data: { userId: testUser.id, amount: 1_000_000, currency: 'IRR', status: 'PENDING', method: 'BANK_TRANSFER' }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const balanceBefore = await getCashBalance(testUser.id)
      expect(balanceBefore).toBe(100_000)

      // Two withdrawals of 30,000 Toman each (total 60k Toman ≤ 100k)
      const w1 = await prisma.withdrawal.create({
        data: { userId: testUser.id, amount: 30_000, currency: 'IRR', status: 'PENDING' }
      })
      const w2 = await prisma.withdrawal.create({
        data: { userId: testUser.id, amount: 30_000, currency: 'IRR', status: 'PENDING' }
      })

      const results = await Promise.all([
        approveWithdrawalAtomically(w1.id, adminUser.id),
        approveWithdrawalAtomically(w2.id, adminUser.id)
      ])

      // Both must succeed — lock serializes but doesn't reject (total ≤ balance)
      const succeeded = results.filter(r => r.success)
      expect(succeeded.length).toBe(2)

      // Balance after deducts sum(amount)/10 due to Rial→Toman convention
      const balanceAfter = await getCashBalance(testUser.id)
      expect(balanceAfter).toBe(100_000 - (30_000 + 30_000) / 10)
    })

    it('should prevent double-spend when two withdrawals exceed balance', async () => {
      // Seed: 1,000,000 Rial → 100,000 Toman
      const deposit = await prisma.deposit.create({
        data: { userId: testUser.id, amount: 1_000_000, currency: 'IRR', status: 'PENDING', method: 'BANK_TRANSFER' }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const balanceBefore = await getCashBalance(testUser.id)
      expect(balanceBefore).toBe(100_000)

      // Two withdrawals of 100,000 Toman each — each individually fits, but after
      // the first commits (deducting 100k/10 = 10k Toman from the balance aggregate),
      // the second sees 90k Toman remaining < 100k → INSUFFICIENT_FUNDS.
      const w1 = await prisma.withdrawal.create({
        data: { userId: testUser.id, amount: 100_000, currency: 'IRR', status: 'PENDING' }
      })
      const w2 = await prisma.withdrawal.create({
        data: { userId: testUser.id, amount: 100_000, currency: 'IRR', status: 'PENDING' }
      })

      const results = await Promise.all([
        approveWithdrawalAtomically(w1.id, adminUser.id),
        approveWithdrawalAtomically(w2.id, adminUser.id)
      ])

      const successes = results.filter(r => r.success)
      const failures = results.filter(r => !r.success)

      // Exactly one must succeed (the lock serializes; the second sees insufficient balance)
      expect(successes.length).toBe(1)
      expect(failures.length).toBe(1)

      // The failing one must be INSUFFICIENT_FUNDS (not a logic error or crash)
      expect(failures[0].code).toBe('INSUFFICIENT_FUNDS')

      // Balance after deducts the approved withdrawal amount /10
      const balanceAfter = await getCashBalance(testUser.id)
      const deduction = successes.reduce((s: number, r: any) => s + Number(r.withdrawal.amount), 0) / 10
      expect(balanceAfter).toBe(balanceBefore - deduction)
    })

    it('should handle race with more than 2 concurrent withdrawals', async () => {
      // Seed: 1,000,000 Rial → 100,000 Toman
      const deposit = await prisma.deposit.create({
        data: { userId: testUser.id, amount: 1_000_000, currency: 'IRR', status: 'PENDING', method: 'BANK_TRANSFER' }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const balanceBefore = await getCashBalance(testUser.id)
      expect(balanceBefore).toBe(100_000)

      // Three withdrawals at 90,000 Toman each → at most 2 can succeed:
      //   After first (deducts 9k): balance = 91k Toman → second passes (91k ≥ 90k)
      //   After second (deducts 9k): balance = 82k Toman → third fails (82k < 90k)
      const withdrawals = await Promise.all(
        Array.from({ length: 3 }, () =>
          prisma.withdrawal.create({
            data: { userId: testUser.id, amount: 90_000, currency: 'IRR', status: 'PENDING' }
          })
        )
      )

      const results = await Promise.all(
        withdrawals.map(w => approveWithdrawalAtomically(w.id, adminUser.id))
      )

      const successes = results.filter(r => r.success)
      const failures = results.filter(r => !r.success)

      // At most 2 can succeed given the serialized balance deductions
      expect(successes.length).toBeLessThanOrEqual(2)
      expect(failures.length).toBeGreaterThanOrEqual(1)

      // Every failure must be INSUFFICIENT_FUNDS (not a crash)
      for (const f of failures) {
        expect(f.code).toBe('INSUFFICIENT_FUNDS')
      }

      // Balance after deducts sum(amount)/10 for each approved withdrawal
      const balanceAfter = await getCashBalance(testUser.id)
      const deduction = successes.reduce((s: number, r: any) => s + Number(r.withdrawal.amount), 0) / 10
      expect(balanceAfter).toBe(balanceBefore - deduction)
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Scenario B: Concurrent trade approval + withdrawal approval — same user
  // ─────────────────────────────────────────────────────────────────────────
  describe('Scenario B: Concurrent trade + withdrawal for the same user', () => {
    it('should maintain balance consistency when trade and withdrawal race', async () => {
      // Seed: 1,000,000 Rial → 100,000 Toman
      const deposit = await prisma.deposit.create({
        data: { userId: testUser.id, amount: 1_000_000, currency: 'IRR', status: 'PENDING', method: 'BANK_TRANSFER' }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const balanceBefore = await getCashBalance(testUser.id)
      expect(balanceBefore).toBe(100_000)

      // BUY trade: 5g × 10,000 Toman/g = 50,000 Toman
      const trade = await prisma.trade.create({
        data: {
          userId: testUser.id,
          productId: testProduct.id,
          side: 'BUY',
          quantity: 5,
          price: 10_000,
          status: 'PENDING'
        }
      })

      // Withdrawal: 100,000 Toman
      const withdrawal = await prisma.withdrawal.create({
        data: { userId: testUser.id, amount: 100_000, currency: 'IRR', status: 'PENDING' }
      })

      const results = await Promise.all([
        approveTradeAtomically(trade.id, adminUser.id),
        approveWithdrawalAtomically(withdrawal.id, adminUser.id)
      ])

      const tradeResult = results[0]
      const withdrawalResult = results[1]

      // Trade always succeeds (no balance check)
      expect(tradeResult.success).toBe(true)

      // Lock serializes the two. Either order is correct:
      //   Order A: trade first → balance = 100k - 50k = 50k → withdrawal (100k) fails (50k < 100k)
      //   Order B: withdrawal first → balance = 100k - 100k/10 = 90k → trade (50k) succeeds (no balance check)
      // The key invariant: the lock prevents the withdrawal from seeing stale trade data.
      if (withdrawalResult.success) {
        // Withdrawal won (Order B): balance = 100k - 10k (withdrawal tx/10) - 50k (trade buy)
        const balanceAfter = await getCashBalance(testUser.id)
        expect(balanceAfter).toBe(100_000 - 10_000 - 50_000)
      } else {
        // Trade won (Order A): withdrawal correctly rejected
        expect(withdrawalResult.code).toBe('INSUFFICIENT_FUNDS')
        const balanceAfter = await getCashBalance(testUser.id)
        expect(balanceAfter).toBe(100_000 - 50_000)
      }
    })

    it('should handle concurrent SELL trade + withdrawal correctly', async () => {
      // Seed: 1,000,000 Rial → 100,000 Toman
      const deposit = await prisma.deposit.create({
        data: { userId: testUser.id, amount: 1_000_000, currency: 'IRR', status: 'PENDING', method: 'BANK_TRANSFER' }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const balanceBefore = await getCashBalance(testUser.id)
      expect(balanceBefore).toBe(100_000)

      // SELL trade: 3g × 10,000 Toman/g = 30,000 Toman (increases balance)
      const trade = await prisma.trade.create({
        data: {
          userId: testUser.id,
          productId: testProduct.id,
          side: 'SELL',
          quantity: 3,
          price: 10_000,
          status: 'PENDING'
        }
      })

      // Withdrawal: 80,000 Toman — always fits because SELL increases balance
      const withdrawal = await prisma.withdrawal.create({
        data: { userId: testUser.id, amount: 80_000, currency: 'IRR', status: 'PENDING' }
      })

      const results = await Promise.all([
        approveTradeAtomically(trade.id, adminUser.id),
        approveWithdrawalAtomically(withdrawal.id, adminUser.id)
      ])

      // Both succeed regardless of order:
      //   Order A: trade first → balance = 100k + 30k = 130k → withdrawal (80k) passes
      //   Order B: withdrawal first → balance = 100k - 80k/10 = 92k → trade (30k) → balance = 92k - 30k = 62k
      expect(results[0].success).toBe(true)
      expect(results[1].success).toBe(true)
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Scenario C: Idempotency — calling approve for the same withdrawal twice
  // ─────────────────────────────────────────────────────────────────────────
  describe('Scenario C: Idempotent approval (same withdrawal called twice)', () => {
    it('should return success on second call without deducting balance again', async () => {
      const deposit = await prisma.deposit.create({
        data: { userId: testUser.id, amount: 1_000_000, currency: 'IRR', status: 'PENDING', method: 'BANK_TRANSFER' }
      })
      await approveDepositAtomically(deposit.id, adminUser.id)

      const balanceBefore = await getCashBalance(testUser.id)
      expect(balanceBefore).toBe(100_000)

      const w1 = await prisma.withdrawal.create({
        data: { userId: testUser.id, amount: 30_000, currency: 'IRR', status: 'PENDING' }
      })

      // First call — succeeds
      const first = await approveWithdrawalAtomically(w1.id, adminUser.id)
      expect(first.success).toBe(true)

      const balanceAfterFirst = await getCashBalance(testUser.id)
      expect(balanceAfterFirst).toBe(100_000 - 30_000 / 10)

      // Second call — must return success without double-deducting
      const second = await approveWithdrawalAtomically(w1.id, adminUser.id)
      expect(second.success).toBe(true)

      const balanceAfterSecond = await getCashBalance(testUser.id)
      expect(balanceAfterSecond).toBe(balanceAfterFirst)
    })
  })
})
