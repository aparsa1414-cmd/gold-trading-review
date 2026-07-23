import prisma from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function require2FA(userId: string): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true, twoFactorSecret: true }
    })

    if (!user) return false

    // If 2FA is not enabled, require it
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return false
    }

    return true
  } catch (error) {
    console.error('Error checking 2FA status:', error)
    return false
  }
}

export async function enforce2FAForAdmin(
  userId: string,
  req: any
): Promise<NextResponse | null> {
  const has2FA = await require2FA(userId)

  if (!has2FA) {
    return NextResponse.json(
      {
        ok: false,
        error: '2FA_REQUIRED',
        message: 'Two-factor authentication is required for admin access'
      },
      { status: 403 }
    )
  }

  return null
}

// Helper to check if user needs 2FA setup
export async function needs2FASetup(userId: string): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { twoFactorEnabled: true }
    })

    return !user?.twoFactorEnabled
  } catch (error) {
    return true // Assume needs setup if error
  }
}
