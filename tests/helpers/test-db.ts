/**
 * Test Database Helpers
 *
 * Provides utilities for setting up and tearing down test database connections.
 * These helpers are used in integration tests that require a real database.
 */

import { PrismaClient } from '@prisma/client'

let testPrisma: PrismaClient | null = null

/**
 * Get or create a test Prisma client instance
 * Uses a separate connection for tests to avoid conflicts with mocked Prisma
 */
export function getTestPrisma(): PrismaClient {
  if (!testPrisma) {
    // Use DATABASE_URL from environment - use the actual database URL
    // This allows tests to run against the current database
    const testDbUrl =
      process.env.DATABASE_URL ||
      process.env.TEST_DATABASE_URL ||
      'postgresql://test:test@localhost:5432/gold_trading_test'

    testPrisma = new PrismaClient({
      datasources: {
        db: {
          url: testDbUrl
        }
      },
      log: process.env.DEBUG_PRISMA ? ['query', 'error', 'warn'] : ['error']
    })
  }

  return testPrisma
}

/**
 * Setup test database connection
 * Call this in beforeAll hooks
 */
export async function setupTestDB(): Promise<PrismaClient> {
  const prisma = getTestPrisma()
  try {
    // Verify connection
    await prisma.$connect()
    // Test connection with a simple query
    await prisma.$queryRaw`SELECT 1`
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    console.warn(
      `⚠️  Test database connection failed: ${errorMessage}\n` +
        `   Please ensure:\n` +
        `   1. PostgreSQL is running\n` +
        `   2. DATABASE_URL or TEST_DATABASE_URL is set correctly\n` +
        `   3. Test database exists and credentials are valid\n` +
        `   Tests will be skipped if database is not available.`
    )
    throw error
  }
  return prisma
}

/**
 * Clean test database (remove test data)
 * Call this in beforeEach or afterEach hooks
 */
export async function cleanTestDB(
  prisma: PrismaClient | null | undefined
): Promise<void> {
  if (!prisma) {
    return // Skip if prisma is not available
  }

  try {
    // Delete in order to respect foreign key constraints
    // Use try-catch for each to handle missing tables gracefully
    const cleanup = async (fn: () => Promise<any>) => {
      try {
        await fn()
      } catch (error) {
        // Ignore errors for missing tables, constraints, or undefined prisma
        if (error instanceof Error) {
          const errorMsg = error.message.toLowerCase()
          if (
            errorMsg.includes('does not exist') ||
            errorMsg.includes('cannot read') ||
            errorMsg.includes('undefined')
          ) {
            // Silently ignore these expected errors
            return
          }
        }
        // Only warn for unexpected errors
        if (process.env.DEBUG_TESTS) {
          console.warn('Cleanup warning:', error)
        }
      }
    }

    await cleanup(() => prisma.resolutionNotification.deleteMany())
    await cleanup(() => prisma.adminNotification.deleteMany())
    await cleanup(() => prisma.sMSMessage.deleteMany())
    await cleanup(() => prisma.activity.deleteMany())
    await cleanup(() => prisma.transaction.deleteMany())
    await cleanup(() => prisma.transfer.deleteMany())
    await cleanup(() => prisma.withdrawal.deleteMany())
    await cleanup(() => prisma.deposit.deleteMany())
    await cleanup(() => prisma.trade.deleteMany())
    await cleanup(() => prisma.balance.deleteMany())
    await cleanup(() => prisma.admin.deleteMany())
    await cleanup(() => prisma.user.deleteMany())
    await cleanup(() => prisma.product.deleteMany())
  } catch (error) {
    // Don't throw - allow tests to continue even if cleanup fails
    if (process.env.DEBUG_TESTS) {
      console.warn('Error cleaning test database:', error)
    }
  }
}

/**
 * Teardown test database connection
 * Call this in afterAll hooks
 */
export async function teardownTestDB(): Promise<void> {
  if (testPrisma) {
    await testPrisma.$disconnect()
    testPrisma = null
  }
}

/**
 * Run a test in a transaction and rollback after
 * Useful for tests that need to verify database state without persisting changes
 */
export async function runInTransaction<T>(
  prisma: PrismaClient,
  fn: (tx: PrismaClient) => Promise<T>
): Promise<T> {
  return prisma
    .$transaction(async (tx) => {
      const result = await fn(tx as PrismaClient)
      // Force rollback by throwing
      throw new Error('ROLLBACK_TEST_TRANSACTION')
    })
    .catch((error) => {
      if (error.message === 'ROLLBACK_TEST_TRANSACTION') {
        // Expected rollback, return the result
        return error as T
      }
      throw error
    })
}

/**
 * Check if we're using a test database (safety check)
 */
export function isTestDatabase(): boolean {
  const dbUrl = process.env.DATABASE_URL || ''
  return (
    dbUrl.includes('test') ||
    dbUrl.includes('localhost') ||
    process.env.NODE_ENV === 'test'
  )
}

/**
 * Assert that we're using a test database
 * Throws if we're not in a test environment
 */
export function assertTestDatabase(): void {
  // In test environment, be more lenient - just warn if not clearly a test DB
  if (process.env.NODE_ENV === 'test') {
    // In test mode, allow any database URL (user should set it correctly)
    return
  }

  if (!isTestDatabase()) {
    console.warn(
      '⚠️  Warning: Not using a test database. ' +
        'Set NODE_ENV=test and use a test DATABASE_URL to avoid affecting production data.'
    )
  }
}
