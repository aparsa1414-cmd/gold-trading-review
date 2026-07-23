import prisma from '@/lib/prisma'

const MAX_FAILED_ATTEMPTS = Number(process.env.AUTH_MAX_FAILED_ATTEMPTS ?? 5)
const LOCK_MINUTES = Number(process.env.AUTH_LOCK_MINUTES ?? 15)

export async function isUserLocked(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { lockedUntil: true }
  })
  return !!(user?.lockedUntil && user.lockedUntil > new Date())
}

export async function registerFailedAttemptByPhone(phone: string) {
  const user = await prisma.user.findFirst({ where: { phone } })
  if (!user) return
  const attempts = (user.failedLoginAttempts ?? 0) + 1
  const data: any = { failedLoginAttempts: attempts }
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    data.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
    data.failedLoginAttempts = 0
  }
  await prisma.user.update({ where: { id: user.id }, data })
}

export async function resetFailedAttempts(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { failedLoginAttempts: 0, lockedUntil: null }
  })
}

export async function registerFailedAttemptByUserId(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { failedLoginAttempts: true }
  })
  if (!user) return
  const attempts = (user.failedLoginAttempts ?? 0) + 1
  const data: any = { failedLoginAttempts: attempts }
  if (attempts >= MAX_FAILED_ATTEMPTS) {
    data.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
    data.failedLoginAttempts = 0
  }
  await prisma.user.update({ where: { id: userId }, data })
}
