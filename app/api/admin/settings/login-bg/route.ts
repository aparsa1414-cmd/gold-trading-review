import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { updateSettings } from '@/lib/settings'
import { createWriteStream } from 'fs'
import { randomUUID } from 'crypto'
import { join } from 'path'
import { logActivity } from '@/lib/activity'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import prisma from '@/lib/prisma'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { sanitizeFilename } from '@/lib/upload'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
  const actor = await requireRole(['SUPER_ADMIN', 'ADMIN'])
  // ✅ FIXED: Ensure we have admin.id for audit logging
  let adminId = actor.id
  if (!adminId && actor.userId) {
    const adminRecord = await prisma.admin.findUnique({
      where: { userId: actor.userId }
    })
    if (adminRecord) {
      adminId = adminRecord.id
    }
  }

  await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
  const form = await req.formData().catch(() => null)
  if (!form)
    return NextResponse.json(
      { ok: false, error: 'invalid_form' },
      { status: 400 }
    )
  const blob = form.get('file') as Blob | null
  if (!blob)
    return NextResponse.json({ ok: false, error: 'no_file' }, { status: 400 })
  const MAX_FILE_SIZE = 5 * 1024 * 1024
  if (blob.size > MAX_FILE_SIZE)
    return NextResponse.json({ ok: false, error: 'file_too_large' }, { status: 400 })
  const bytes = await blob.arrayBuffer()
  const buffer = Buffer.from(bytes)
  // Get filename from Blob if available (File extends Blob and has name property)
  const blobWithName = blob as any
  const originalFilename = blobWithName.name ?? 'file'
  const fname = `${randomUUID()}-${sanitizeFilename(originalFilename)}`
  const dest = join(process.cwd(), 'public', 'uploads', fname)
  await new Promise<void>((resolve, reject) => {
    const out = createWriteStream(dest)
    out.on('error', reject)
    out.on('finish', () => resolve())
    out.write(buffer)
    out.end()
  })
  const url = `/uploads/${fname}`
  const s = await updateSettings({ loginBackgroundUrl: url })
  // ✅ FIXED: Ensure adminId exists before logging
  await logActivity({
    action: 'settings.login_bg.update',
    actorAdminId: adminId,
    entity: 'SiteSettings',
    entityId: '1',
    meta: { url },
    req
  })
  return NextResponse.json({ ok: true, url, settings: s })
  } catch (error) {
    return handleAdminApiError(error, 'Login background upload error:')
  }
}
