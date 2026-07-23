import { NextResponse } from 'next/server'
import { createReadStream } from 'fs'
import { requireRole } from '@/lib/authz'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { resolveBackupFile } from '@/lib/backup-center'
import { logActivity } from '@/lib/activity-logger'

export const runtime = 'nodejs'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params
    const admin = await requireRole(['SUPER_ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('FINANCIAL_CRITICAL', req, adminId)

    const info = await resolveBackupFile(filename)

    const readStream = createReadStream(info.safePath)
    const webStream = new ReadableStream({
      start(controller) {
        readStream.on('data', (chunk: unknown) => controller.enqueue(chunk))
        readStream.on('end', () => controller.close())
        readStream.on('error', (err) => controller.error(err))
      },
      cancel() {
        readStream.destroy()
      }
    })

    logActivity(
      {
        action: 'BACKUP_DOWNLOAD',
        entity: 'Backup',
        entityId: info.filename,
        actorAdminId: adminId,
        meta: {
          filename: info.filename,
          fileType: info.type,
          sizeBytes: info.sizeBytes
        }
      },
      req as any
    )

    return new NextResponse(webStream, {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${info.filename}"`,
        'Content-Length': String(info.sizeBytes),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
      }
    })
  } catch (error) {
    const err = error as any
    const code = err?.message
    if (code === 'invalid_filename' || code === 'backup_not_found' || code === 'backup_storage_unavailable') {
      return NextResponse.json(
        { ok: false, error: code },
        { status: err.statusCode ?? 500 }
      )
    }
    return handleAdminApiError(error, 'Backup download API error:')
  }
}
