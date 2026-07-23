import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const AckSchema = z.object({
  ids: z.array(z.string().min(1)).min(1),
}).strict()

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const session = await auth().catch(() => null)
    const userId = (session as any)?.user?.id || (session as any)?.userId
    if (!userId) {
      return NextResponse.json(
        { ok: false, error: 'unauthorized' },
        { status: 401 }
      )
    }
    const raw = await req.json().catch(() => ({}))
    const parsed = AckSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'validation_error', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { ids } = parsed.data

    const now = new Date()
    await prisma.resolutionNotification.updateMany({
      where: { id: { in: ids }, userId, seenAt: null },
      data: { seenAt: now }
    })

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('POST /api/customer/resolutions/ack failed:', e)
    return NextResponse.json(
      { ok: false, error: 'server_error' },
      { status: 500 }
    )
  }
}
