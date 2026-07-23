import prisma from '@/lib/prisma'
import { auth } from '@/auth'
import { getAdminSession } from './admin-session'

export async function requireAdmin() {
  // Try admin session first
  const adminSession = await getAdminSession()

  if (adminSession?.userId) {
    const userId = adminSession.userId
    const role = adminSession.user.role

    if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      const admin = await prisma.admin.findUnique({ where: { userId } })
      if (!admin || !admin.isActive) throw new Error('FORBIDDEN')
      return { userId, role, isActive: admin.isActive } as any
    }

    const admin = await prisma.admin.findUnique({ where: { userId } })
    if (!admin || !admin.isActive) {
      throw new Error('FORBIDDEN')
    }

    return admin
  }

  // Fallback to customer session (shouldn't happen for admin routes)
  const session = await auth()

  const userId = (session as any)?.userId || (session as any)?.user?.id

  if (!userId) {
    throw new Error('UNAUTHORIZED')
  }

  const role = (session as any)?.user?.role
  if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
    const admin = await prisma.admin.findUnique({ where: { userId } })
    if (!admin || !admin.isActive) throw new Error('FORBIDDEN')
    return { userId, role, isActive: admin.isActive } as any
  }

  const admin = await prisma.admin.findUnique({ where: { userId } })
  if (!admin || !admin.isActive) {
    throw new Error('FORBIDDEN')
  }

  return admin
}

export async function requireRole(
  roles: Array<'SUPER_ADMIN' | 'ADMIN' | 'FINANCE'>
) {
  try {
    // 1) Try dedicated admin session first (admin panel login)
    const adminSession = await getAdminSession()

    if (adminSession?.userId) {
      const userId = adminSession.userId
      const role = adminSession.user.role as any

      if (role && roles.includes(role)) {
        const admin = await prisma.admin.findUnique({ where: { userId } })
        if (!admin || !admin.isActive) throw new Error('FORBIDDEN')
        return { userId, role, isActive: admin.isActive } as any
      }

      const admin = await prisma.admin.findUnique({ where: { userId } })
      if (!admin) {
        throw new Error('FORBIDDEN')
      }

      if (!roles.includes(admin.role as any)) {
        throw new Error('FORBIDDEN')
      }

      return admin
    }

    // 2) Fallback to default (customer) session from NextAuth
    const session = await auth()

    // Try multiple ways to get userId
    const userId = (session as any)?.userId || (session as any)?.user?.id

    if (!userId) {
      throw new Error('UNAUTHORIZED')
    }

    const role = (session as any)?.user?.role
    if (role && roles.includes(role)) {
      const admin = await prisma.admin.findUnique({ where: { userId } })
      if (!admin || !admin.isActive) throw new Error('FORBIDDEN')
      return { userId, role, isActive: admin.isActive } as any
    }

    const admin = await prisma.admin.findUnique({ where: { userId } })
    if (!admin) {
      throw new Error('FORBIDDEN')
    }

    if (!roles.includes(admin.role as any)) {
      throw new Error('FORBIDDEN')
    }

    return admin
  } catch (error) {
    throw error
  }
}
