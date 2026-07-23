import prisma from '@/lib/prisma'
import { Prisma } from '@prisma/client'

/**
 * Helper function to create or update a ResolutionNotification record.
 *
 * This function is idempotent - calling it multiple times for the same
 * (entityType, entityId) will update the existing record instead of creating a new one.
 *
 * @param params - Parameters for the notification
 * @param params.userId - ID of the user who owns the request
 * @param params.entityType - Type of entity ('TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER')
 * @param params.entityId - ID of the entity (trade, deposit, withdrawal, or transfer)
 * @param params.status - Final status after admin action ('EXECUTED' | 'REJECTED' | 'CONFIRMED' | 'APPROVED' | 'COMPLETED')
 * @param params.payload - Optional JSON payload with display-ready details
 * @param params.tx - Optional Prisma transaction client (if called inside a transaction)
 * @returns The created or updated ResolutionNotification record
 */
export async function upsertResolutionNotification({
  userId,
  entityType,
  entityId,
  status,
  payload,
  tx
}: {
  userId: string
  entityType: 'TRADE' | 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER'
  entityId: string
  status: string
  payload?: Prisma.InputJsonValue | null
  tx?: Omit<
    Prisma.TransactionClient,
    '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
  >
}) {
  // Use transaction client if provided, otherwise use regular prisma client
  const client = tx ?? prisma

  // Normalize payload: Prisma requires Prisma.JsonNull instead of raw null for nullable JSON fields
  const dbPayload:
    | Prisma.NullableJsonNullValueInput
    | Prisma.InputJsonValue
    | undefined = payload === null ? Prisma.JsonNull : payload

  // Upsert using the unique constraint on (entityType, entityId)
  // This ensures idempotency - if called multiple times, it updates the existing record
  const notification = await client.resolutionNotification.upsert({
    where: {
      entityType_entityId: {
        entityType,
        entityId
      }
    },
    create: {
      userId,
      entityType,
      entityId,
      status,
      payload: dbPayload,
      // seenAt stays null on creation - customer hasn't seen it yet
      seenAt: null
    },
    update: {
      // Update status and payload if notification already exists
      status,
      payload: dbPayload
      // Important: Don't update seenAt here - if customer already saw it, keep the seenAt timestamp
      // Only reset seenAt if we want to mark it as unread again (not doing that here)
    }
  })

  return notification
}
