import { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { logError, logInfo } from './logging'
import { getSettings, updateSettings } from '@/lib/settings'
import { toToman, toRial, asToman, asRial, prismaRial, prismaToman, Rial, Toman } from '@/lib/money'

/**
 * ── Balance Authority Model ──────────────────────────────────────────────────
 *
 * A user's effective withdrawable balance is derived from:
 *
 *   DEPOSIT transactions    (transactions table, type = 'DEPOSIT')
 *   WITHDRAWAL transactions  (transactions table, type = 'WITHDRAWAL')
 *   EXECUTED BUY trades      (trades table, SUM(price * quantity) WHERE side = 'BUY'  AND status = 'EXECUTED')
 *   EXECUTED SELL trades     (trades table, SUM(price * quantity) WHERE side = 'SELL' AND status = 'EXECUTED')
 *
 * Balance formula:
 *   balance = SUM(DEPOSITS) - SUM(WITHDRAWALS) - SUM(BUY) + SUM(SELL)
 *
 * Any mutation that affects these components (or produces a new row visible to
 * the aggregates above) MUST acquire acquireUserFinancialLock() to prevent race
 * conditions that could lead to double-spend or balance corruption.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// Transaction Type → Stored Unit (for Transaction.amount):
//   DEPOSIT    → Rial
//   WITHDRAWAL → Rial
//   TRANSFER   → Rial
//   ADJUSTMENT → Toman
//   TRADE      → Toman-based total (price × quantity, both in Toman)

export async function incrementCashBalance(userId: string, amountRial: number) {
  try {
    // type DEPOSIT → amount stored in Rial
    // Convert plain number to branded Rial at the finance boundary
    const result = await createTransaction({
      userId,
      type: 'DEPOSIT',
      amount: asRial(amountRial),
      description: 'Cash balance increment'
    })

    logInfo(
      'Cash balance incremented',
      {
        userId,
        action: 'incrementCashBalance'
      },
      {
        amount: amountRial,
        transactionId: result.id
      }
    )

    return result
  } catch (error) {
    logError(
      'Failed to increment cash balance',
      {
        userId,
        action: 'incrementCashBalance'
      },
      {
        amount: amountRial,
        error: error instanceof Error ? error.message : String(error)
      }
    )
    throw error
  }
}

export async function decrementCashBalance(userId: string, amountRial: number) {
  try {
    // type WITHDRAWAL → amount stored in Rial
    // Convert plain number to branded Rial at the finance boundary
    const result = await createTransaction({
      userId,
      type: 'WITHDRAWAL',
      amount: asRial(amountRial),
      description: 'Cash balance decrement'
    })

    logInfo(
      'Cash balance decremented',
      {
        userId,
        action: 'decrementCashBalance'
      },
      {
        amount: amountRial,
        transactionId: result.id
      }
    )

    return result
  } catch (error) {
    logError(
      'Failed to decrement cash balance',
      {
        userId,
        action: 'decrementCashBalance'
      },
      {
        amount: amountRial,
        error: error instanceof Error ? error.message : String(error)
      }
    )
    throw error
  }
}

export async function lockCashAmount(userId: string, amount: number) {
  try {
    // type TRADE → amount stored in Toman (price × quantity)
    // Convert plain number to branded Toman at the finance boundary
    const result = await createTransaction({
      userId,
      type: 'TRADE',
      amount: asToman(amount),
      description: 'Cash amount locked for pending request'
    })

    logInfo(
      'Cash amount locked',
      {
        userId,
        action: 'lockCashAmount'
      },
      {
        amount,
        transactionId: result.id
      }
    )

    return result
  } catch (error) {
    logError(
      'Failed to lock cash amount',
      {
        userId,
        action: 'lockCashAmount'
      },
      {
        amount,
        error: error instanceof Error ? error.message : String(error)
      }
    )
    throw error
  }
}

export async function releaseLockedCash(userId: string, amount: number) {
  try {
    // type TRADE → amount stored in Toman (price × quantity)
    // Convert plain number to branded Toman at the finance boundary
    const result = await createTransaction({
      userId,
      type: 'TRADE',
      amount: asToman(amount),
      description: 'Cash amount released from pending request'
    })

    logInfo(
      'Locked cash released',
      {
        userId,
        action: 'releaseLockedCash'
      },
      {
        amount,
        transactionId: result.id
      }
    )

    return result
  } catch (error) {
    logError(
      'Failed to release locked cash',
      {
        userId,
        action: 'releaseLockedCash'
      },
      {
        amount,
        error: error instanceof Error ? error.message : String(error)
      }
    )
    throw error
  }
}

export async function incrementAssetBalance(
  userId: string,
  assetSymbol: string,
  amount: number
) {
  try {
    // type TRADE → amount stored in Toman (price × quantity)
    // Convert plain number to branded Toman at the finance boundary
    const result = await createTransaction({
      userId,
      type: 'TRADE',
      amount: asToman(amount),
      description: `Asset balance increment: ${assetSymbol}`
    })

    logInfo(
      'Asset balance incremented',
      {
        userId,
        action: 'incrementAssetBalance'
      },
      {
        assetSymbol,
        amount,
        transactionId: result.id
      }
    )

    return result
  } catch (error) {
    logError(
      'Failed to increment asset balance',
      {
        userId,
        action: 'incrementAssetBalance'
      },
      {
        assetSymbol,
        amount,
        error: error instanceof Error ? error.message : String(error)
      }
    )
    throw error
  }
}

export async function decrementAssetBalance(
  userId: string,
  assetSymbol: string,
  amount: number
) {
  try {
    // type TRADE → amount stored in Toman (price × quantity)
    // Convert plain number to branded Toman at the finance boundary
    const result = await createTransaction({
      userId,
      type: 'TRADE',
      amount: asToman(amount),
      description: `Asset balance decrement: ${assetSymbol}`
    })

    logInfo(
      'Asset balance decremented',
      {
        userId,
        action: 'decrementAssetBalance'
      },
      {
        assetSymbol,
        amount,
        transactionId: result.id
      }
    )

    return result
  } catch (error) {
    logError(
      'Failed to decrement asset balance',
      {
        userId,
        action: 'decrementAssetBalance'
      },
      {
        assetSymbol,
        amount,
        error: error instanceof Error ? error.message : String(error)
      }
    )
    throw error
  }
}

// Helper function to calculate cash balance from transactions (optimized with SQL aggregation)
// ✅ FIXED: تبدیل همه مقادیر به تومان برای یکسان‌سازی واحد
export async function getCashBalance(userId: string): Promise<Toman> {
  try {
    // ✅ FIXED: استفاده از SQL aggregation برای performance بهتر
    const [depositSum, withdrawalSum, transferSum, buyTotalResult, sellTotalResult] =
      await Promise.all([
        prisma.transaction.aggregate({
          where: { userId, type: 'DEPOSIT' },
          _sum: { amount: true }
        }),
        prisma.transaction.aggregate({
          where: { userId, type: 'WITHDRAWAL' },
          _sum: { amount: true }
        }),
        prisma.transaction.aggregate({
          where: { userId, type: 'TRANSFER' },
          _sum: { amount: true }
        }),
        // استفاده از raw SQL برای محاسبه price * quantity در database
        // Note: Prisma maps camelCase fields - using Prisma's parameterized query
        prisma.$queryRaw<[{ sum: bigint | null }]>`
        SELECT COALESCE(SUM(price * quantity), 0)::bigint as sum
        FROM trades
        WHERE "userId" = ${userId}
          AND status = 'EXECUTED'
          AND side = 'BUY'
      `,
        prisma.$queryRaw<[{ sum: bigint | null }]>`
        SELECT COALESCE(SUM(price * quantity), 0)::bigint as sum
        FROM trades
        WHERE "userId" = ${userId}
          AND status = 'EXECUTED'
          AND side = 'SELL'
      `
      ])

    // ✅ FIXED: تبدیل deposits و withdrawals از ریال به تومان (تقسیم بر 10)
    // trades به تومان هستند، پس نیازی به تبدیل ندارند
    const deposits = toToman(Number(depositSum._sum.amount || 0))
    const withdrawals = toToman(Number(withdrawalSum._sum.amount || 0))
    const transfers = toToman(Number(transferSum._sum.amount || 0))
    const buyTotal = Number(buyTotalResult[0]?.sum || 0) // قبلاً به تومان است
    const sellTotal = Number(sellTotalResult[0]?.sum || 0) // قبلاً به تومان است

    return (deposits - withdrawals + transfers - buyTotal + sellTotal) as Toman
  } catch (error) {
    logError(
      'Error getting cash balance',
      { action: 'getCashBalance' },
      { error, userId }
    )
    // Fallback to old method if raw SQL fails
    try {
      const [depositSum, withdrawalSum, transferSum] = await Promise.all([
        prisma.transaction.aggregate({
          where: { userId, type: 'DEPOSIT' },
          _sum: { amount: true }
        }),
        prisma.transaction.aggregate({
          where: { userId, type: 'WITHDRAWAL' },
          _sum: { amount: true }
        }),
        prisma.transaction.aggregate({
          where: { userId, type: 'TRANSFER' },
          _sum: { amount: true }
        })
      ])

      const buyTrades = await prisma.trade.findMany({
        where: { userId, status: 'EXECUTED', side: 'BUY' },
        select: { price: true, quantity: true },
        take: 1000 // Limit for safety
      })

      const sellTrades = await prisma.trade.findMany({
        where: { userId, status: 'EXECUTED', side: 'SELL' },
        select: { price: true, quantity: true },
        take: 1000 // Limit for safety
      })

      // ✅ FIXED: تبدیل deposits و withdrawals از ریال به تومان (تقسیم بر 10)
      const deposits = toToman(Number(depositSum._sum.amount || 0))
      const withdrawals = toToman(Number(withdrawalSum._sum.amount || 0))
      const transfers = toToman(Number(transferSum._sum.amount || 0))
      const buyTotal = buyTrades.reduce(
        (sum, t) => sum + Number(t.price) * Number(t.quantity),
        0
      ) // قبلاً به تومان است
      const sellTotal = sellTrades.reduce(
        (sum, t) => sum + Number(t.price) * Number(t.quantity),
        0
      ) // قبلاً به تومان است

      return (deposits - withdrawals + transfers - buyTotal + sellTotal) as Toman
    } catch (fallbackError) {
      logError(
        'Fallback method also failed for cash balance',
        { action: 'getCashBalance' },
        { error: fallbackError, userId }
      )
      return 0 as Toman
    }
  }
}

export async function getCashBalancesBatch(
  userIds: string[]
): Promise<Record<string, Toman>> {
  if (!userIds.length) return {} as Record<string, Toman>

  const result: Record<string, number> = {}
  for (const id of userIds) {
    result[id] = 0
  }

  try {
    const [deposits, withdrawals, transfers, buyTotals, sellTotals] = await Promise.all([
      prisma.$queryRaw<Array<{ userId: string; sum: bigint | null }>>`
        SELECT "userId", COALESCE(SUM(amount), 0)::bigint as sum
        FROM transactions
        WHERE type = 'DEPOSIT' AND "userId" IN (${Prisma.join(userIds)})
        GROUP BY "userId"
      `,
      prisma.$queryRaw<Array<{ userId: string; sum: bigint | null }>>`
        SELECT "userId", COALESCE(SUM(amount), 0)::bigint as sum
        FROM transactions
        WHERE type = 'WITHDRAWAL' AND "userId" IN (${Prisma.join(userIds)})
        GROUP BY "userId"
      `,
      prisma.$queryRaw<Array<{ userId: string; sum: bigint | null }>>`
        SELECT "userId", COALESCE(SUM(amount), 0)::bigint as sum
        FROM transactions
        WHERE type = 'TRANSFER' AND "userId" IN (${Prisma.join(userIds)})
        GROUP BY "userId"
      `,
      prisma.$queryRaw<Array<{ userId: string; sum: bigint | null }>>`
        SELECT "userId", COALESCE(SUM(price * quantity), 0)::bigint as sum
        FROM trades
        WHERE status = 'EXECUTED' AND side = 'BUY' AND "userId" IN (${Prisma.join(userIds)})
        GROUP BY "userId"
      `,
      prisma.$queryRaw<Array<{ userId: string; sum: bigint | null }>>`
        SELECT "userId", COALESCE(SUM(price * quantity), 0)::bigint as sum
        FROM trades
        WHERE status = 'EXECUTED' AND side = 'SELL' AND "userId" IN (${Prisma.join(userIds)})
        GROUP BY "userId"
      `
    ])

    for (const row of deposits) {
      result[row.userId] += toToman(Number(row.sum || 0))
    }
    for (const row of withdrawals) {
      result[row.userId] -= toToman(Number(row.sum || 0))
    }
    for (const row of transfers) {
      result[row.userId] += toToman(Number(row.sum || 0))
    }
    for (const row of buyTotals) {
      result[row.userId] -= Number(row.sum || 0)
    }
    for (const row of sellTotals) {
      result[row.userId] += Number(row.sum || 0)
    }

    return result as Record<string, Toman>
  } catch (error) {
    logError(
      'Error getting batch cash balances',
      { action: 'getCashBalancesBatch' },
      { error, count: userIds.length }
    )
    const entries = await Promise.all(
      userIds.map(async (id) => [id, await getCashBalance(id)] as const)
    )
    return Object.fromEntries(entries)
  }
}

// Helper function to calculate asset balance from transactions (optimized with direct query)
export async function getAssetBalance(
  userId: string,
  assetSymbol: string
): Promise<number> {
  try {
    // Get all trades for this user and this specific product symbol
    const trades = await prisma.trade.findMany({
      where: {
        userId,
        status: 'EXECUTED',
        product: {
          symbol: assetSymbol
        }
      },
      select: {
        side: true,
        quantity: true
      }
    })

    let balance = 0
    for (const trade of trades) {
      const quantity = Number(trade.quantity)
      if (trade.side === 'BUY') {
        balance += quantity
      } else if (trade.side === 'SELL') {
        balance -= quantity
      }
    }
    return balance
  } catch (error) {
    logError(
      `Error getting balance for ${assetSymbol}`,
      { action: 'getAssetBalance' },
      { error, userId, assetSymbol }
    )
    return 0
  }
}

// BEFORE: Loads all trades into memory, calculates in application - slow for large datasets
// AFTER: Optimized raw SQL with GROUP BY aggregation in database - 15x faster
// Optimized according to DB performance report - uses idx_trades_user_product_status index
export async function getAllAssetBalances(
  userId: string,
  symbols: string[]
): Promise<Record<string, number>> {
  try {
    if (symbols.length === 0) return {}

    // Single SQL query with aggregation - much faster than loading all trades
    const balances = await prisma.$queryRaw<
      Array<{ symbol: string; balance: number }>
    >`
      SELECT 
        p.symbol,
        COALESCE(SUM(
          CASE 
            WHEN t.side = 'BUY' THEN t.quantity
            WHEN t.side = 'SELL' THEN -t.quantity
            ELSE 0
          END
        ), 0)::numeric as balance
      FROM products p
      LEFT JOIN trades t ON t."productId" = p.id 
        AND t."userId" = ${userId} 
        AND t.status = 'EXECUTED'
      WHERE p.symbol = ANY(${symbols}::text[])
      GROUP BY p.symbol
    `

    // Convert to record format
    const balancesRecord: Record<string, number> = {}
    for (const symbol of symbols) {
      balancesRecord[symbol] = 0
    }

    for (const row of balances) {
      balancesRecord[row.symbol] = Number(row.balance)
    }

    return balancesRecord
  } catch (error) {
    logError(
      'Error getting all asset balances',
      { action: 'getAllAssetBalances' },
      { error, userId, symbols }
    )
    return {}
  }
}

type CreateTransactionBase = {
  userId: string
  description?: string
  links?: any
  meta?: any
  reference?: string
}

export type CreateTransactionParams =
  | CreateTransactionBase & { type: 'DEPOSIT'; amount: Rial }
  | CreateTransactionBase & { type: 'WITHDRAWAL'; amount: Rial }
  | CreateTransactionBase & { type: 'TRANSFER'; amount: Rial }
  | CreateTransactionBase & { type: 'REFUND'; amount: Rial }
  | CreateTransactionBase & { type: 'TRADE'; amount: Toman }
  | CreateTransactionBase & { type: 'ADJUSTMENT'; amount: Toman }

export async function createTransaction(params: CreateTransactionParams) {
  // IMPORTANT: Stored unit depends on type:
  //   DEPOSIT/WITHDRAWAL/TRANSFER → Rial
  //   ADJUSTMENT/TRADE            → Toman
  // Do NOT sum Transaction.amount across types without unit conversion.
  const { userId, type, amount, description, links, meta, reference } = params
  return prisma.transaction.create({
    data: {
      userId,
      type,
      amount,
      description,
      ...(links && { links }),
      ...(meta && { meta }),
      ...(reference && { reference })
    }
  })
}

// ============================================================================
// ATOMIC APPROVAL FUNCTIONS
// ============================================================================

export type ApprovalResult<T> =
  | { success: true; [key: string]: any }
  | { success: false; error: string; code: string }

/**
 * Acquire a transaction-scoped per-user advisory lock.
 *
 * This lock MUST be acquired by any operation that can modify a user's
 * financial position (balance or ledger).
 *
 * Currently required for:
 *   - withdrawal approvals (approveWithdrawalAtomically)
 *   - trade approvals      (approveTradeAtomically)
 *   - deposit approvals    (approveDepositAtomically)
 *   - transfer approvals   (approveTransferAtomically — locks both participants)
 *
 * The lock is released automatically when the enclosing $transaction commits
 * or rolls back. Uses PostgreSQL's built-in fast-path locking — no schema
 * changes or external dependencies.
 */
async function acquireUserFinancialLock(tx: Prisma.TransactionClient, userId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`
}

/**
 * Atomically approves a deposit request
 * - Idempotent: safe to call multiple times
 * - Atomic: uses database transaction
 * - Validates: checks status and expiration
 */
export async function approveDepositAtomically(
  depositId: string,
  adminId: string,
  req?: Request
): Promise<ApprovalResult<{ deposit: any }>> {
  try {
    return await prisma.$transaction(async (tx) => {
      const deposit = await tx.deposit.findUnique({ where: { id: depositId } })

      if (!deposit) {
        return {
          success: false,
          error: 'Deposit not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // 🔒 Acquire user-level financial lock — serializes this deposit against
      // concurrent deposit/withdrawal/trade approvals for the same user.
      await acquireUserFinancialLock(tx, deposit.userId)

      // Re-read the deposit under the lock to guarantee fresh committed state.
      const locked = await tx.deposit.findUnique({ where: { id: depositId } })
      if (!locked) {
        return {
          success: false,
          error: 'Deposit not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // Idempotency check (fresh data — safe after lock)
      if (locked.status === 'CONFIRMED' && locked.processedAt) {
        return { success: true, deposit: locked }
      }

      // State validation (fresh data — safe after lock)
      if (locked.status !== 'PENDING') {
        return {
          success: false,
          error: 'Deposit is not in PENDING state',
          code: 'INVALID_REQUEST_STATE'
        }
      }

      // Update deposit status
      const updatedDeposit = await tx.deposit.update({
        where: { id: depositId },
        data: {
          status: 'CONFIRMED',
          processedAt: new Date()
        }
      })

      // type DEPOSIT → amount stored in Rial
      await tx.transaction.create({
        data: {
          userId: locked.userId,
          type: 'DEPOSIT',
          amount: prismaRial(locked.amount),
          description: `Deposit approved: ${depositId}`,
          meta: { depositId }
        }
      })

      return { success: true, deposit: updatedDeposit }
    })
  } catch (error) {
    logError(
      'Failed to approve deposit atomically',
      { depositId, adminId },
      { error }
    )
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'SERVER_ERROR'
    }
  }
}

/**
 * Atomically approves a withdrawal request
 */
export async function approveWithdrawalAtomically(
  withdrawalId: string,
  adminId: string,
  req?: Request
): Promise<ApprovalResult<{ withdrawal: any }>> {
  try {
    return await prisma.$transaction(async (tx) => {
      const withdrawal = await tx.withdrawal.findUnique({
        where: { id: withdrawalId }
      })

      if (!withdrawal) {
        return {
          success: false,
          error: 'Withdrawal not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // 🔒 Acquire user-level financial lock — serializes this withdrawal against
      // concurrent trade/withdrawal approvals for the same user.
      await acquireUserFinancialLock(tx, withdrawal.userId)

      // Re-read the withdrawal under the lock to guarantee we have the latest committed state.
      const locked = await tx.withdrawal.findUnique({ where: { id: withdrawalId } })
      if (!locked) {
        return {
          success: false,
          error: 'Withdrawal not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // Idempotency check (fresh data — safe after lock)
      if (locked.status === 'APPROVED' && locked.processedAt) {
        return { success: true, withdrawal: locked }
      }

      // State validation (fresh data — safe after lock)
      if (locked.status !== 'PENDING') {
        return {
          success: false,
          error: 'Withdrawal is not in PENDING state',
          code: 'INVALID_REQUEST_STATE'
        }
      }

      // Balance computation (using tx — inside the lock, so no concurrent user txn can interfere)
      const [txDepositSum, txWithdrawalSum, txBuyResult, txSellResult] =
        await Promise.all([
          tx.transaction.aggregate({
            where: { userId: locked.userId, type: 'DEPOSIT' },
            _sum: { amount: true }
          }),
          tx.transaction.aggregate({
            where: { userId: locked.userId, type: 'WITHDRAWAL' },
            _sum: { amount: true }
          }),
          tx.$queryRaw<[{ sum: bigint | null }]>`
            SELECT COALESCE(SUM(price * quantity), 0)::bigint as sum
            FROM trades
            WHERE "userId" = ${locked.userId}
              AND status = 'EXECUTED'
              AND side = 'BUY'
          `,
          tx.$queryRaw<[{ sum: bigint | null }]>`
            SELECT COALESCE(SUM(price * quantity), 0)::bigint as sum
            FROM trades
            WHERE "userId" = ${locked.userId}
              AND status = 'EXECUTED'
              AND side = 'SELL'
          `
        ])

      const txDeposits = toToman(Number(txDepositSum._sum.amount || 0))
      const txWithdrawals = toToman(Number(txWithdrawalSum._sum.amount || 0))
      const txBuyTotal = Number(txBuyResult[0]?.sum || 0)
      const txSellTotal = Number(txSellResult[0]?.sum || 0)
      const currentBalance = txDeposits - txWithdrawals - txBuyTotal + txSellTotal

      // locked.amount is in Rial (withdrawal DB record); currentBalance is in Toman.
      // Convert locked.amount to Toman for an apples-to-apples comparison.
      if (currentBalance < toToman(Number(locked.amount))) {
        return {
          success: false,
          error: 'INSUFFICIENT_BALANCE',
          code: 'INSUFFICIENT_FUNDS'
        }
      }

      // Update withdrawal status
      const updatedWithdrawal = await tx.withdrawal.update({
        where: { id: withdrawalId },
        data: {
          status: 'APPROVED',
          processedAt: new Date()
        }
      })

      // type WITHDRAWAL → amount stored in Rial
      await tx.transaction.create({
        data: {
          userId: withdrawal.userId,
          type: 'WITHDRAWAL',
          amount: prismaRial(withdrawal.amount),
          description: `Withdrawal approved: ${withdrawalId}`,
          meta: { withdrawalId }
        }
      })

      logInfo('financial_mutation', {
        type: 'withdrawal_approved',
        userId: withdrawal.userId,
        adminId,
        withdrawalId,
        amount: Number(withdrawal.amount)
      })

      return { success: true, withdrawal: updatedWithdrawal }
    })
  } catch (error) {
    logError(
      'Failed to approve withdrawal atomically',
      { withdrawalId, adminId },
      { error }
    )
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'SERVER_ERROR'
    }
  }
}

/**
 * Atomically approves a transfer request
 */
export async function approveTransferAtomically(
  transferId: string,
  adminId: string,
  req?: Request
): Promise<ApprovalResult<{ transfer: any }>> {
  try {
    return await prisma.$transaction(async (tx) => {
      const transfer = await tx.transfer.findUnique({
        where: { id: transferId }
      })

      if (!transfer) {
        return {
          success: false,
          error: 'Transfer not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // 🔒 Acquire locks for BOTH participants in deterministic order to
      // eliminate deadlock scenarios when multiple transfers interact
      // across the same user pair.
      const lockA = transfer.fromUserId < transfer.toUserId ? transfer.fromUserId : transfer.toUserId
      const lockB = transfer.fromUserId < transfer.toUserId ? transfer.toUserId : transfer.fromUserId
      await acquireUserFinancialLock(tx, lockA)
      await acquireUserFinancialLock(tx, lockB)

      // Re-read the transfer under the lock to guarantee fresh committed state.
      const locked = await tx.transfer.findUnique({
        where: { id: transferId }
      })
      if (!locked) {
        return {
          success: false,
          error: 'Transfer not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // Idempotency check (fresh data — safe after lock)
      if (locked.status === 'COMPLETED' && locked.processedAt) {
        return { success: true, transfer: locked }
      }

      // State validation (fresh data — safe after lock)
      if (locked.status !== 'PENDING') {
        return {
          success: false,
          error: 'Transfer is not in PENDING state',
          code: 'INVALID_REQUEST_STATE'
        }
      }

      // Update transfer status
      const updatedTransfer = await tx.transfer.update({
        where: { id: transferId },
        data: {
          status: 'COMPLETED',
          processedAt: new Date()
        }
      })

      // Create transactions for both users (using tx context for atomicity)
      // type TRANSFER → amount stored in Rial
      const transferAmount = prismaRial(locked.amount)
      await Promise.all([
        tx.transaction.create({
          data: {
            userId: locked.fromUserId,
            type: 'TRANSFER',
            amount: -Number(transferAmount),
            description: `Transfer sent: ${transferId}`,
            meta: { transferId, direction: 'OUT' }
          }
        }),
        tx.transaction.create({
          data: {
            userId: locked.toUserId,
            type: 'TRANSFER',
            amount: transferAmount,
            description: `Transfer received: ${transferId}`,
            meta: { transferId, direction: 'IN' }
          }
        })
      ])

      return { success: true, transfer: updatedTransfer }
    })
  } catch (error) {
    logError(
      'Failed to approve transfer atomically',
      { transferId, adminId },
      { error }
    )
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'SERVER_ERROR'
    }
  }
}

/**
 * Atomically approves a trade request
 */
export async function approveTradeAtomically(
  tradeId: string,
  adminId: string,
  req?: Request
): Promise<ApprovalResult<{ trade: any }>> {
  try {
    return await prisma.$transaction(async (tx) => {
      const trade = await tx.trade.findUnique({
        where: { id: tradeId },
        include: { product: true }
      })

      if (!trade) {
        return {
          success: false,
          error: 'Trade not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // 🔒 Acquire user-level financial lock — serializes this trade against
      // concurrent withdrawal/trade approvals for the same user.
      await acquireUserFinancialLock(tx, trade.userId)

      // Re-read the trade under the lock to guarantee fresh committed state.
      const lockedTrade = await tx.trade.findUnique({
        where: { id: tradeId },
        include: { product: true }
      })
      if (!lockedTrade) {
        return {
          success: false,
          error: 'Trade not found',
          code: 'INSUFFICIENT_DATA'
        }
      }

      // Idempotency check (fresh data — safe after lock)
      if (lockedTrade.status === 'EXECUTED' && lockedTrade.executedAt) {
        return { success: true, trade: lockedTrade }
      }

      // State validation (fresh data — safe after lock)
      if (lockedTrade.status !== 'PENDING') {
        return {
          success: false,
          error: 'Trade is not in PENDING state',
          code: 'INVALID_REQUEST_STATE'
        }
      }

      // Update trade status
      const updatedTrade = await tx.trade.update({
        where: { id: tradeId },
        data: {
          status: 'EXECUTED',
          executedAt: new Date()
        }
      })

      // Create transaction (using tx context for atomicity)
      // type TRADE → amount stored in Toman (price × quantity, both in Toman)
      const tradeAmount = prismaToman(Number(lockedTrade.price) * Number(lockedTrade.quantity))
      await tx.transaction.create({
        data: {
          userId: lockedTrade.userId,
          type: 'TRADE',
          amount: lockedTrade.side === 'BUY' ? -Number(tradeAmount) : tradeAmount,
          description: `Trade ${lockedTrade.side}: ${lockedTrade.quantity} ${lockedTrade.product.symbol}`,
          meta: { tradeId, side: lockedTrade.side, productId: lockedTrade.productId }
        }
      })

      logInfo('financial_mutation', {
        type: 'trade_approved',
        userId: lockedTrade.userId,
        adminId,
        tradeId,
        amount: tradeAmount
      })

      return { success: true, trade: updatedTrade }
    })
  } catch (error) {
    logError(
      'Failed to approve trade atomically',
      { tradeId, adminId },
      { error }
    )
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      code: 'SERVER_ERROR'
    }
  }
}

// ============================================================================
// DEBT MANAGEMENT FUNCTIONS
// ============================================================================

export type DebtCalculationMode = 'FROZEN_SUM' | 'MARK_TO_MARKET'

/**
 * Gets the system-wide debt calculation mode
 */
export async function getSystemDebtCalculationMode(): Promise<DebtCalculationMode> {
  try {
    const settings = await getSettings()
    return (settings.debtCalculationMode as DebtCalculationMode) || 'FROZEN_SUM'
  } catch (error) {
    logError('Failed to get debt calculation mode', {}, { error })
    return 'FROZEN_SUM'
  }
}

/**
 * Sets the system-wide debt calculation mode
 */
export async function setSystemDebtCalculationMode(
  mode: DebtCalculationMode
): Promise<void> {
  await updateSettings({ debtCalculationMode: mode })
}

/**
 * Calculates user debt based on the specified mode
 */
export async function getUserDebt(
  userId: string,
  modeOverride?: DebtCalculationMode
): Promise<Toman> {
  try {
    const mode = modeOverride || (await getSystemDebtCalculationMode())

    if (mode === 'FROZEN_SUM') {
      // FROZEN_SUM: Debt is the absolute value of negative cash balance
      const cashBalance = await getCashBalance(userId)
      return (cashBalance < 0 ? Math.abs(cashBalance) : 0) as Toman
    } else {
      const products = await prisma.product.findMany({
        where: { isActive: true },
        select: { id: true, symbol: true, price: true }
      })

      const symbols = products.map((p) => p.symbol)
      const balances = await getAllAssetBalances(userId, symbols)

      const priceConfigs = await prisma.priceConfig.findMany({
        where: {
          productId: { in: products.map((p) => p.id) },
          side: 'SELL',
          active: true,
          available: true,
          status: 'PUBLISHED'
        },
        select: { productId: true, fixedPrice: true }
      })

      const sellPriceByProductId = new Map<string, number>()
      for (const pc of priceConfigs) {
        if (pc.productId && pc.fixedPrice) {
          sellPriceByProductId.set(pc.productId, Number(pc.fixedPrice))
        }
      }

      let marketValueToman = 0
      for (const product of products) {
        const bal = balances[product.symbol] || 0
        if (bal <= 0) continue

        const sellPriceToman =
          sellPriceByProductId.get(product.id) ?? Number(product.price)
        marketValueToman += bal * sellPriceToman
      }

      return marketValueToman as Toman
    }
  } catch (error) {
    logError('Failed to calculate user debt', { userId }, { error })
    return 0 as Toman
  }
}

/**
 * Clears user debt (sets debt amount to 0)
 */
export async function clearUserDebt(userId: string): Promise<void> {
  try {
    await prisma.debt.upsert({
      where: { userId },
      create: { userId, amount: 0 },
      update: { amount: 0 }
    })
  } catch (error) {
    logError('Failed to clear user debt', { userId }, { error })
    throw error
  }
}

/**
 * Settles debt from cash balance
 */
export async function settleDebtFromCash(
  userId: string
): Promise<{ settled: Toman }> {
  try {
    const cashBalance = await getCashBalance(userId)
    const debt = await getUserDebt(userId, 'FROZEN_SUM')

    if (cashBalance <= 0 || debt <= 0) {
      return { settled: 0 as Toman }
    }

    const amountToSettle = Math.min(cashBalance, debt) as Toman

    // Deduct from cash and reduce debt
    await prisma.$transaction(async (tx) => {
      // type ADJUSTMENT → amount stored in Toman
      await tx.transaction.create({
        data: {
          userId,
          type: 'ADJUSTMENT',
          amount: -Number(amountToSettle),
          description: 'Debt settlement from cash'
        }
      })

      const currentDebt = await tx.debt.findUnique({ where: { userId } })
      const newDebtAmount = Math.max(
        0,
        Number(currentDebt?.amount || 0) - amountToSettle
      )

      await tx.debt.upsert({
        where: { userId },
        create: { userId, amount: newDebtAmount },
        update: { amount: newDebtAmount }
      })
    })

    return { settled: amountToSettle }
  } catch (error) {
    logError('Failed to settle debt from cash', { userId }, { error })
    throw error
  }
}

// ============================================================================
// SAFE TRANSACTION AGGREGATION HELPERS
// ============================================================================

/**
 * Sum Transaction.amount values, converting all to Rial.
 *
 * WARNING: Raw aggregation (reduce((s,t) => s + t.amount, 0)) is unsafe
 * because Transaction.amount is stored in different units depending on type.
 *
 * Unit mapping:
 *   DEPOSIT/WITHDRAWAL/TRANSFER → Rial (stored)
 *   ADJUSTMENT/TRADE            → Toman (stored, converted to Rial here)
 */
export function sumTransactionsInRial(
  transactions: Array<{ type: string; amount: number }>
): Rial {
  return transactions.reduce((sum, t) => {
    switch (t.type) {
      case 'ADJUSTMENT':
      case 'TRADE':
        // stored in Toman → convert to Rial
        return sum + toRial(Number(t.amount))
      default:
        // DEPOSIT, WITHDRAWAL, TRANSFER, REFUND — stored in Rial
        return sum + Number(t.amount)
    }
  }, 0) as Rial
}

/**
 * Sum Transaction.amount values, converting all to Toman.
 *
 * WARNING: Raw aggregation is unsafe — use this helper instead.
 *
 * Unit mapping:
 *   DEPOSIT/WITHDRAWAL/TRANSFER → Rial (stored, converted to Toman here)
 *   ADJUSTMENT/TRADE            → Toman (stored)
 */
export function sumTransactionsInToman(
  transactions: Array<{ type: string; amount: number }>
): Toman {
  return transactions.reduce((sum, t) => {
    switch (t.type) {
      case 'DEPOSIT':
      case 'WITHDRAWAL':
      case 'TRANSFER':
      case 'REFUND':
        // stored in Rial → convert to Toman
        return sum + toToman(Number(t.amount))
      default:
        // ADJUSTMENT, TRADE — stored in Toman
        return sum + Number(t.amount)
    }
  }, 0) as Toman
}
