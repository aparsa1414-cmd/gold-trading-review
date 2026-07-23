import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { getBackupInventory } from '@/lib/backup-center'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)

    const inventory = await getBackupInventory()
    return NextResponse.json({
      ok: true,
      backups: inventory.backups,
      configured: inventory.configured,
      warnings: inventory.warnings
    })
  } catch (error) {
    return handleAdminApiError(error, 'Backup list API error:')
  }
}
