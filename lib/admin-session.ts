import { cookies } from 'next/headers'
import { jwtVerify } from 'jose'
import { jwtSecret } from '@/lib/jwt-secret'

export async function getAdminSession() {
  try {
    const cookieStore = await cookies()
    const cookieName =
      process.env.NODE_ENV === 'production'
        ? '__Secure-next-auth.admin.session-token'
        : 'next-auth.admin.session-token'

    const token = cookieStore.get(cookieName)?.value

    if (!token) {
      return null
    }

    // Verify token
    const { payload } = await jwtVerify(token, jwtSecret)

    return {
      user: {
        id: payload.userId as string,
        role: payload.role as string,
        phone: payload.phone as string,
        name: payload.name as string,
        email: payload.email as string | null
      },
      userId: payload.userId as string
    }
  } catch (error) {
    return null
  }
}
