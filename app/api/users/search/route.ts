import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { requireRole } from '@/lib/authz'
import { withErrorHandler, handleError } from '@/lib/error-handler'

export const runtime = 'nodejs'

export const GET = withErrorHandler(async (req: Request) => {
  try {
    await requireRole(['SUPER_ADMIN', 'ADMIN'])
  } catch {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  try {
    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q') || ''

    if (!q || q.trim().length < 2) {
      return NextResponse.json({ ok: true, items: [] })
    }

    const items = await prisma.user.findMany({
      where: {
        isActive: true,
        OR: [
          { phone: { contains: q } },
          { email: { contains: q, mode: 'insensitive' } },
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } }
        ]
      },
      take: 20,
      select: {
        id: true,
        phone: true,
        email: true,
        firstName: true,
        lastName: true
      }
    })
    return NextResponse.json({ ok: true, items })
  } catch (error) {
    return handleError(error, req)
  }
})
