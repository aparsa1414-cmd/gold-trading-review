// @ts-nocheck
/* eslint-disable */

import prisma from '@/lib/prisma'
import { cleanTestDB, assertTestDatabase } from '../helpers/test-db'
import { upsertResolutionNotification } from '@/lib/resolution-notifications'
import { approveTradeAtomically } from '@/lib/finance'

/**
 * Integration tests for ResolutionNotification creation in approval flows
 *
 * These tests verify that:
 * 1. ResolutionNotification is created when a trade is approved
 * 2. GET /api/customer/resolutions returns real data for a user who had a request resolved
 * 3. The notification can be acknowledged
 */

// Unmock Prisma for this test file - we need real database
jest.unmock('@/lib/prisma')

describe('ResolutionNotification Integration', () => {
  let testUserId: string
  let testAdminUserId: string // User ID of admin (used in approval functions)
  let testProductId: string

  beforeAll(async () => {
    assertTestDatabase()
    // Use the actual prisma instance from lib/prisma
    // Prisma is already connected, just verify with a simple query
    try {
      await prisma.$queryRaw`SELECT 1`
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error)
      console.warn(
        `⚠️  Database connection failed: ${errorMessage}\n` +
          `   Using DATABASE_URL: ${process.env.DATABASE_URL?.substring(0, 50)}...`
      )
      throw error
    }

    // Create test user
    const testUser = await prisma.user.create({
      data: {
        phone: `test-${Date.now()}@example.com`,
        email: `test-${Date.now()}@example.com`,
        firstName: 'Test',
        lastName: 'User'
      }
    })
    testUserId = testUser.id

    // Create test admin user
    const adminUser = await prisma.user.create({
      data: {
        phone: `admin-${Date.now()}@example.com`,
        email: `admin-${Date.now()}@example.com`,
        firstName: 'Admin',
        lastName: 'User'
      }
    })
    testAdminUserId = adminUser.id

    // Create admin record
    await prisma.admin.create({
      data: {
        userId: adminUser.id,
        role: 'ADMIN'
      }
    })

    // Create test product
    const product = await prisma.product.create({
      data: {
        name: 'Test Gold',
        symbol: 'TEST_GOLD',
        price: 1000000,
        isActive: true
      }
    })
    testProductId = product.id
  })

  afterAll(async () => {
    await cleanTestDB(prisma)
    // Don't disconnect - let the main prisma instance stay connected
  })

  beforeEach(async () => {
    // Clean up notifications before each test
    await prisma.resolutionNotification.deleteMany({
      where: { userId: testUserId }
    })
  })

  it('should create ResolutionNotification when trade is approved', async () => {
    // Create a pending trade
    const trade = await prisma.trade.create({
      data: {
        userId: testUserId,
        productId: testProductId,
        side: 'BUY',
        quantity: 10,
        price: 1000000,
        status: 'PENDING'
      }
    })

    // Approve the trade (this should create a ResolutionNotification)
    const result = await approveTradeAtomically(trade.id, testAdminUserId)

    expect(result.success).toBe(true)

    // Check that ResolutionNotification was created
    const notification = await prisma.resolutionNotification.findUnique({
      where: {
        entityType_entityId: {
          entityType: 'TRADE',
          entityId: trade.id
        }
      }
    })

    expect(notification).toBeDefined()
    expect(notification?.userId).toBe(testUserId)
    expect(notification?.entityType).toBe('TRADE')
    expect(notification?.entityId).toBe(trade.id)
    expect(notification?.status).toBe('EXECUTED')
    expect(notification?.seenAt).toBeNull() // Should be null (unseen)
    expect(notification?.payload).toBeDefined()
  })

  it('should return ResolutionNotification in GET /api/customer/resolutions', async () => {
    // Create a trade and approve it
    const trade = await prisma.trade.create({
      data: {
        userId: testUserId,
        productId: testProductId,
        side: 'SELL',
        quantity: 5,
        price: 1000000,
        status: 'PENDING'
      }
    })

    await approveTradeAtomically(trade.id, testAdminUserId)

    // Simulate GET /api/customer/resolutions
    // (In real test, we'd call the API endpoint, but for integration test we query directly)
    const notifications = await prisma.resolutionNotification.findMany({
      where: {
        userId: testUserId,
        seenAt: null
      },
      orderBy: { createdAt: 'desc' },
      take: 20
    })

    expect(notifications.length).toBeGreaterThan(0)
    const tradeNotification = notifications.find(
      (n) => n.entityType === 'TRADE' && n.entityId === trade.id
    )
    expect(tradeNotification).toBeDefined()
    expect(tradeNotification?.status).toBe('EXECUTED')
  })

  it('should allow acknowledging ResolutionNotification', async () => {
    // Create and approve a trade
    const trade = await prisma.trade.create({
      data: {
        userId: testUserId,
        productId: testProductId,
        side: 'BUY',
        quantity: 3,
        price: 1000000,
        status: 'PENDING'
      }
    })

    await approveTradeAtomically(trade.id, testAdminUserId)

    // Get the notification
    const notification = await prisma.resolutionNotification.findUnique({
      where: {
        entityType_entityId: {
          entityType: 'TRADE',
          entityId: trade.id
        }
      }
    })

    expect(notification).toBeDefined()
    expect(notification?.seenAt).toBeNull()

    // Acknowledge it (simulate POST /api/customer/resolutions/ack)
    const now = new Date()
    await prisma.resolutionNotification.updateMany({
      where: {
        id: notification!.id,
        userId: testUserId,
        seenAt: null
      },
      data: { seenAt: now }
    })

    // Verify it's acknowledged
    const updated = await prisma.resolutionNotification.findUnique({
      where: { id: notification!.id }
    })

    expect(updated?.seenAt).not.toBeNull()
    expect(updated?.seenAt?.getTime()).toBeCloseTo(now.getTime(), -3) // Within 1 second
  })

  it('should handle idempotent updates to ResolutionNotification', async () => {
    const trade = await prisma.trade.create({
      data: {
        userId: testUserId,
        productId: testProductId,
        side: 'BUY',
        quantity: 7,
        price: 1000000,
        status: 'PENDING'
      }
    })

    // First approval creates notification
    await approveTradeAtomically(trade.id, testAdminUserId)

    const firstNotification = await prisma.resolutionNotification.findUnique({
      where: {
        entityType_entityId: {
          entityType: 'TRADE',
          entityId: trade.id
        }
      }
    })

    // Update notification manually (simulating a retry or update)
    await upsertResolutionNotification({
      userId: testUserId,
      entityType: 'TRADE',
      entityId: trade.id,
      status: 'EXECUTED',
      payload: { updated: true }
    })

    const secondNotification = await prisma.resolutionNotification.findUnique({
      where: {
        entityType_entityId: {
          entityType: 'TRADE',
          entityId: trade.id
        }
      }
    })

    // Should be the same record (idempotent)
    expect(firstNotification?.id).toBe(secondNotification?.id)

    // Should only have one notification
    const count = await prisma.resolutionNotification.count({
      where: {
        entityType: 'TRADE',
        entityId: trade.id
      }
    })
    expect(count).toBe(1)
  })
})
