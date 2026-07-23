import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import { updateSettings } from '@/lib/settings'
import { handleAdminApiError } from '@/lib/admin-api-error'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
import { checkAdminRateLimit } from '@/lib/admin-rate-limit'
initZodFa()

const MaintenanceSchema = z.object({
  enabled: z.boolean(),
}).strict()

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const admin = await requireRole(['SUPER_ADMIN', 'ADMIN'])
    const adminId = (admin as any)?.userId ?? (admin as any)?.id
    await checkAdminRateLimit('ADMINISTRATIVE', req, adminId)
    const raw = await req.json().catch(() => ({}))
    const parsed = MaintenanceSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { enabled } = parsed.data
    await updateSettings({ maintenanceMode: !!enabled })
    return NextResponse.json({ ok: true })
  } catch (error) {
    return handleAdminApiError(error, 'Maintenance error:')
  }
}
