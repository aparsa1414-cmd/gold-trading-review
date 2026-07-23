import prisma from '@/lib/prisma'
import UAParser from 'ua-parser-js'
import type { NextRequest } from 'next/server'

/**
 * ✅ HARDENED: Audit logging with required actor
 *
 * Rule: Every audit log MUST have an actor (actorUserId OR actorAdminId).
 * This ensures accountability and traceability for all actions.
 */
type LogParams = {
  action: string
  entity: string
  // ✅ REQUIRED: At least one actor must be provided
  actorUserId?: string | null
  actorAdminId?: string | null
  // ✅ OPTIONAL: entityId is nullable when entity doesn't exist yet (e.g., during creation)
  entityId?: string | null
  meta?: Record<string, unknown> | null
  req?: NextRequest | Request
}

/**
 * ✅ HARDENED: Validate that actor is present
 */
function validateActor(params: LogParams): void {
  if (!params.actorUserId && !params.actorAdminId) {
    throw new Error(
      `Audit log requires actor: action="${params.action}", entity="${params.entity}". ` +
        `Provide either actorUserId or actorAdminId.`
    )
  }
}

export async function logActivity(params: LogParams) {
  // ✅ HARDENED: Validate actor before logging
  validateActor(params)

  const { action, actorUserId, actorAdminId, entity, entityId, meta, req } =
    params
  const ip = req
    ? ('ip' in req && (req as any).ip) ||
      (req.headers.get('x-forwarded-for') ?? '').split(',')[0] ||
      undefined
    : undefined
  const ua = req ? (req.headers.get('user-agent') ?? undefined) : undefined
  const parser = ua ? new UAParser(ua) : undefined
  const device = parser ? parser.getResult() : undefined

  // Integrity hash chaining for immutability (weak chain to deter casual tampering)
  // prevHash is last record's hash; newHash = SHA256(prevHash + payload)
  const crypto = await import('crypto')
  const last = await prisma.activity
    .findFirst({ orderBy: { createdAt: 'desc' } })
    .catch(() => null as any)
  const prevHash: string = (last as any)?.meta?.hash ?? ''
  const payload = JSON.stringify({
    action,
    actorUserId,
    actorAdminId,
    entity,
    entityId,
    ip: ip ?? null,
    ua: ua ?? null,
    device,
    meta
  })
  const newHash = crypto
    .createHash('sha256')
    .update(prevHash + payload)
    .digest('hex')

  await prisma.activity.create({
    data: {
      action,
      userId: actorUserId ?? undefined,
      details: {
        actorAdminId: actorAdminId ?? undefined,
        entity: entity ?? undefined,
        entityId: entityId ?? undefined,
        ip: ip ?? null,
        userAgent: ua ?? null,
        meta: { ...(meta ?? {}), device, hash: newHash, prevHash }
      }
    }
  })
}
