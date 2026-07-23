import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { withErrorHandler, AuthenticationError } from '@/lib/error-handler'

export const runtime = 'nodejs'

export const GET = withErrorHandler(async (req: Request) => {
  const session = await auth()
  const userId = session?.user?.id
  if (!userId) throw new AuthenticationError()
  const { searchParams } = new URL(req.url)
  const statusParam = searchParams.get('status')
  const where: any = { userId }
  if (statusParam) {
    // Support comma-separated statuses e.g. ?status=PENDING,EXECUTED,REJECTED
    const statuses = statusParam.split(',').map((s) => s.trim()).filter(Boolean)
    where.status = statuses.length === 1 ? statuses[0] : { in: statuses }
  }
  const items = await prisma.trade.findMany({
    where,
    include: { product: { select: { id: true, name: true, symbol: true, unit: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200
  })
  return NextResponse.json({ ok: true, items })
})
