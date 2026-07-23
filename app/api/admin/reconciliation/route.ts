import { NextResponse } from 'next/server'
import { requireRole } from '@/lib/authz'
import prisma from '@/lib/prisma'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  await requireRole(['SUPER_ADMIN', 'ADMIN', 'FINANCE'])
  const logs = await prisma.reconciliationLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100
  })
  return NextResponse.json({ ok: true, logs })
}
