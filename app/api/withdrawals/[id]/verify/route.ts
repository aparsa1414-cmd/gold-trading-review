import { NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import { logActivity } from '@/lib/activity'
import { auth } from '@/auth'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { initZodFa } from '@/lib/zod-fa'
initZodFa()

const VerifyCodeSchema = z.object({
  code: z.string().min(4).max(10),
}).strict()

export const runtime = 'nodejs'

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Development bypass for testing
    let userId = 'dev-user'
    if (
      process.env.NODE_ENV === 'development' &&
      process.env.DEV_BYPASS_AUTH === 'true'
    ) {
      console.warn(
        'âš ï¸  DEVELOPMENT: Authentication bypassed for withdrawal verify!'
      )
      // Create or get dev user for testing
      const devUser = await prisma.user.upsert({
        where: { phone: 'PHONE_PLACEHOLDER' },
        update: {},
        create: {
          phone: 'PHONE_PLACEHOLDER',
          firstName: 'Test',
          lastName: 'User',
          isActive: true,
          hashedPassword: await bcrypt.hash('LOCAL_TEST_PASSWORD_PLACEHOLDER', 10)
        }
      })
      userId = devUser.id
    } else {
      const session = await auth()
      if (!session?.user?.id) {
        return NextResponse.json(
          { ok: false, error: 'unauthorized' },
          { status: 401 }
        )
      }
      userId = session.user.id
    }

    const resolvedParams = await params
    const raw = await req.json().catch(() => ({}))
    const parsed = VerifyCodeSchema.safeParse(raw)
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: 'Ú©Ø¯ Ù†Ø§Ù…Ø¹ØªØ¨Ø±', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }
    const { code } = parsed.data

    const wd = await prisma.withdrawal.findUnique({
      where: { id: resolvedParams.id },
      include: { user: true }
    })
    if (!wd || !wd.userId)
      return NextResponse.json(
        { ok: false, message: 'Ø¯Ø±Ø®ÙˆØ§Ø³Øª ÛŒØ§ÙØª Ù†Ø´Ø¯' },
        { status: 404 }
      )

    // Security check: verify the withdrawal belongs to the authenticated user
    if (wd.userId !== userId) {
      return NextResponse.json(
        { ok: false, message: 'Ø¯Ø³ØªØ±Ø³ÛŒ ØºÛŒØ±Ù…Ø¬Ø§Ø²' },
        { status: 403 }
      )
    }

    const otp = await prisma.oTPCode.findFirst({
      where: {
        userId: wd.userId,
        code,
        purpose: 'WITHDRAWAL',
        expiresAt: { gt: new Date() },
        consumedAt: null
      }
    })
    if (!otp)
      return NextResponse.json(
        { ok: false, message: 'Ú©Ø¯ Ø§Ø´ØªØ¨Ø§Ù‡ ÛŒØ§ Ù…Ù†Ù‚Ø¶ÛŒ' },
        { status: 400 }
      )

    await prisma.oTPCode.update({
      where: { id: otp.id },
      data: { consumedAt: new Date() }
    })
    await prisma.withdrawal.update({
      where: { id: wd.id },
      data: { meta: { ...(wd as any).meta, otpVerified: true } }
    })
    // âœ… FIXED: Include actor in audit log
    await logActivity({
      action: 'WITHDRAW_VERIFY',
      entity: 'Withdrawal',
      entityId: wd.id,
      actorUserId: userId,
      req
    })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Withdrawal verify error:', error)
    return NextResponse.json(
      {
        ok: false,
        message: 'Ø®Ø·Ø§ Ø¯Ø± ØªØ§ÛŒÛŒØ¯ Ø¨Ø±Ø¯Ø§Ø´Øª',
        error: process.env.NODE_ENV === 'development' ? error : undefined
      },
      { status: 500 }
    )
  }
}

