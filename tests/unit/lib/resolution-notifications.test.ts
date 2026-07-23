// @ts-nocheck
/* eslint-disable */

import { upsertResolutionNotification } from '@/lib/resolution-notifications'
import prisma from '@/lib/prisma'

/**
 * Unit tests for ResolutionNotification creation and idempotency
 *
 * These tests verify that:
 * 1. A ResolutionNotification is created on first resolve
 * 2. Calling the helper again for the same (entityType, entityId) updates the existing row
 * 3. The upsert is idempotent and safe to call multiple times
 */

describe('upsertResolutionNotification', () => {
  // Clean up test data after each test
  afterEach(async () => {
    await prisma.resolutionNotification.deleteMany({
      where: {
        entityId: { startsWith: 'test-' }
      }
    })
  })

  it('should create a new ResolutionNotification on first call', async () => {
    const userId = 'test-user-1'
    const entityType = 'TRADE' as const
    const entityId = 'test-trade-1'
    const status = 'EXECUTED'
    const payload = { message: 'Trade executed successfully' }

    const notification = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status,
      payload
    })

    expect(notification).toBeDefined()
    expect(notification.userId).toBe(userId)
    expect(notification.entityType).toBe(entityType)
    expect(notification.entityId).toBe(entityId)
    expect(notification.status).toBe(status)
    expect(notification.payload).toEqual(payload)
    expect(notification.seenAt).toBeNull() // Should be null on creation
    expect(notification.createdAt).toBeInstanceOf(Date)
  })

  it('should update existing ResolutionNotification on second call (idempotency)', async () => {
    const userId = 'test-user-2'
    const entityType = 'DEPOSIT' as const
    const entityId = 'test-deposit-1'
    const initialStatus = 'PENDING'
    const updatedStatus = 'CONFIRMED'
    const initialPayload = { message: 'Deposit pending' }
    const updatedPayload = { message: 'Deposit confirmed', amount: 100000 }

    // First call - create
    const firstNotification = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status: initialStatus,
      payload: initialPayload
    })

    const firstId = firstNotification.id
    const firstCreatedAt = firstNotification.createdAt

    // Wait a bit to ensure timestamps are different
    await new Promise((resolve) => setTimeout(resolve, 10))

    // Second call - update
    const secondNotification = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status: updatedStatus,
      payload: updatedPayload
    })

    // Should be the same record (same ID)
    expect(secondNotification.id).toBe(firstId)

    // Status should be updated
    expect(secondNotification.status).toBe(updatedStatus)

    // Payload should be updated
    expect(secondNotification.payload).toEqual(updatedPayload)

    // createdAt should remain the same (not updated)
    expect(secondNotification.createdAt.getTime()).toBe(
      firstCreatedAt.getTime()
    )

    // seenAt should remain null (not reset)
    expect(secondNotification.seenAt).toBeNull()
  })

  it('should handle multiple calls for the same entity (idempotency)', async () => {
    const userId = 'test-user-3'
    const entityType = 'WITHDRAWAL' as const
    const entityId = 'test-withdrawal-1'

    // Call multiple times with different statuses
    const call1 = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status: 'PENDING',
      payload: { step: 1 }
    })

    const call2 = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status: 'APPROVED',
      payload: { step: 2 }
    })

    const call3 = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status: 'APPROVED',
      payload: { step: 3 }
    })

    // All calls should return the same record ID
    expect(call1.id).toBe(call2.id)
    expect(call2.id).toBe(call3.id)

    // Final status should be from the last call
    expect(call3.status).toBe('APPROVED')
    expect(call3.payload).toEqual({ step: 3 })

    // Should only have one record in database
    const count = await prisma.resolutionNotification.count({
      where: { entityType, entityId }
    })
    expect(count).toBe(1)
  })

  it('should work inside a transaction', async () => {
    const userId = 'test-user-4'
    const entityType = 'TRANSFER' as const
    const entityId = 'test-transfer-1'

    await prisma.$transaction(async (tx) => {
      const notification = await upsertResolutionNotification({
        userId,
        entityType,
        entityId,
        status: 'COMPLETED',
        payload: { amount: 50000 },
        tx
      })

      expect(notification).toBeDefined()
      expect(notification.status).toBe('COMPLETED')
    })

    // After transaction, notification should exist
    const saved = await prisma.resolutionNotification.findUnique({
      where: {
        entityType_entityId: {
          entityType,
          entityId
        }
      }
    })

    expect(saved).toBeDefined()
    expect(saved?.status).toBe('COMPLETED')
  })

  it('should preserve seenAt when updating existing notification', async () => {
    const userId = 'test-user-5'
    const entityType = 'TRADE' as const
    const entityId = 'test-trade-2'

    // Create notification
    const created = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status: 'EXECUTED',
      payload: { initial: true }
    })

    // Mark as seen
    await prisma.resolutionNotification.update({
      where: { id: created.id },
      data: { seenAt: new Date() }
    })

    // Update notification
    const updated = await upsertResolutionNotification({
      userId,
      entityType,
      entityId,
      status: 'EXECUTED',
      payload: { updated: true }
    })

    // seenAt should still be set (not reset to null)
    expect(updated.seenAt).not.toBeNull()
    expect(updated.id).toBe(created.id)
  })

  it('should handle different entity types independently', async () => {
    const userId = 'test-user-6'
    const entityId = 'test-entity-1' // Same entityId but different types

    const tradeNotification = await upsertResolutionNotification({
      userId,
      entityType: 'TRADE',
      entityId,
      status: 'EXECUTED'
    })

    const depositNotification = await upsertResolutionNotification({
      userId,
      entityType: 'DEPOSIT',
      entityId,
      status: 'CONFIRMED'
    })

    // Should be different records (different entityType)
    expect(tradeNotification.id).not.toBe(depositNotification.id)
    expect(tradeNotification.entityType).toBe('TRADE')
    expect(depositNotification.entityType).toBe('DEPOSIT')
  })
})
