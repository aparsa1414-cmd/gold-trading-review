/**
 * Test Data Factories
 *
 * Provides factory functions for creating test data.
 * These factories create realistic test data for integration tests.
 */

import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

/**
 * Create a test user
 */
export async function createTestUser(
  prisma: PrismaClient,
  overrides?: {
    phone?: string
    email?: string
    password?: string
    firstName?: string
    lastName?: string
    isActive?: boolean
  }
) {
  const timestamp = Date.now()
  const phone = overrides?.phone || `0912${timestamp.toString().slice(-7)}`
  const email = overrides?.email || `test-${timestamp}@example.com`
  const password = overrides?.password || 'Test@1234'
  const hashedPassword = await bcrypt.hash(password, 10)

  return prisma.user.create({
    data: {
      phone,
      email,
      hashedPassword,
      firstName: overrides?.firstName || 'Test',
      lastName: overrides?.lastName || 'User',
      isActive: overrides?.isActive !== undefined ? overrides.isActive : true,
      kycStatus: 'APPROVED'
    }
  })
}

/**
 * Create a test admin user
 */
export async function createTestAdmin(
  prisma: PrismaClient,
  overrides?: {
    phone?: string
    email?: string
    password?: string
    firstName?: string
    lastName?: string
    role?: 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR'
  }
) {
  const timestamp = Date.now()
  const phone = overrides?.phone || `0913${timestamp.toString().slice(-7)}`
  const email = overrides?.email || `admin-${timestamp}@example.com`
  const password = overrides?.password || 'CHANGE_ME_ADMIN_PASSWORD'
  const hashedPassword = await bcrypt.hash(password, 10)

  const user = await prisma.user.create({
    data: {
      phone,
      email,
      hashedPassword,
      firstName: overrides?.firstName || 'Admin',
      lastName: overrides?.lastName || 'User',
      isActive: true,
      kycStatus: 'APPROVED'
    }
  })

  const admin = await prisma.admin.create({
    data: {
      userId: user.id,
      role: overrides?.role || 'ADMIN',
      isActive: true
    }
  })

  return { user, admin, password }
}

/**
 * Create a test product
 */
export async function createTestProduct(
  prisma: PrismaClient,
  overrides?: {
    name?: string
    symbol?: string
    price?: number
    isActive?: boolean
  }
) {
  const timestamp = Date.now()
  return prisma.product.create({
    data: {
      name: overrides?.name || `Test Product ${timestamp}`,
      symbol: overrides?.symbol || `TEST${timestamp.toString().slice(-6)}`,
      price: overrides?.price || 1000000,
      isActive: overrides?.isActive !== undefined ? overrides.isActive : true,
      category: 'Ø¹Ù…ÙˆÙ…ÛŒ',
      unit: 'GRAM',
      minOrderQty: 0.1
    }
  })
}

/**
 * Create a test trade
 */
export async function createTestTrade(
  prisma: PrismaClient,
  userId: string,
  productId: string,
  overrides?: {
    side?: 'BUY' | 'SELL'
    quantity?: number
    price?: number
    status?: 'PENDING' | 'EXECUTED' | 'CANCELLED' | 'FAILED'
    note?: string
  }
) {
  return prisma.trade.create({
    data: {
      userId,
      productId,
      side: overrides?.side || 'BUY',
      quantity: overrides?.quantity || 10,
      price: overrides?.price || 1000000,
      status: overrides?.status || 'PENDING',
      note: overrides?.note
    }
  })
}

/**
 * Create a test deposit
 */
export async function createTestDeposit(
  prisma: PrismaClient,
  userId: string,
  overrides?: {
    amount?: number
    status?: 'PENDING' | 'CONFIRMED' | 'REJECTED'
    method?: string
    reference?: string
    description?: string
  }
) {
  return prisma.deposit.create({
    data: {
      userId,
      amount: overrides?.amount || 1000000,
      status: overrides?.status || 'PENDING',
      method: overrides?.method || 'BANK_TRANSFER',
      reference: overrides?.reference,
      description: overrides?.description || 'Test deposit',
      currency: 'IRR'
    }
  })
}

/**
 * Create a test withdrawal
 */
export async function createTestWithdrawal(
  prisma: PrismaClient,
  userId: string,
  overrides?: {
    amount?: number
    status?: 'PENDING' | 'CONFIRMED' | 'REJECTED'
    method?: string
    accountInfo?: any
    description?: string
  }
) {
  return prisma.withdrawal.create({
    data: {
      userId,
      amount: overrides?.amount || 500000,
      status: overrides?.status || 'PENDING',
      method: overrides?.method || 'BANK_TRANSFER',
      accountInfo: overrides?.accountInfo || { accountNumber: '1234567890' },
      description: overrides?.description || 'Test withdrawal',
      currency: 'IRR'
    }
  })
}

/**
 * Create a test transfer
 */
export async function createTestTransfer(
  prisma: PrismaClient,
  fromUserId: string,
  toUserId: string,
  overrides?: {
    amount?: number
    status?: 'PENDING' | 'CONFIRMED' | 'REJECTED'
    description?: string
  }
) {
  return prisma.transfer.create({
    data: {
      fromUserId,
      toUserId,
      amount: overrides?.amount || 500000,
      status: overrides?.status || 'PENDING',
      description: overrides?.description || 'Test transfer',
      currency: 'IRR'
    }
  })
}

/**
 * Create a test transaction
 */
export async function createTestTransaction(
  prisma: PrismaClient,
  userId: string,
  overrides?: {
    type?: 'DEPOSIT' | 'WITHDRAWAL' | 'TRADE' | 'REFUND'
    amount?: number
    status?: 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
    description?: string
  }
) {
  return prisma.transaction.create({
    data: {
      userId,
      type: overrides?.type || 'DEPOSIT',
      amount: overrides?.amount || 1000000,
      status: overrides?.status || 'PENDING',
      description: overrides?.description || 'Test transaction'
    }
  })
}

/**
 * Create complete test scenario: user, product, and initial balance
 */
export async function createTestScenario(prisma: PrismaClient) {
  const user = await createTestUser(prisma)
  const product = await createTestProduct(prisma)

  return { user, product }
}

/**
 * Create complete admin scenario: admin user and product
 */
export async function createTestAdminScenario(prisma: PrismaClient) {
  const { user, admin, password } = await createTestAdmin(prisma)
  const product = await createTestProduct(prisma)

  return { user, admin, product, password }
}

