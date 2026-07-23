import { NextRequest, NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { jwtSecret } from '@/lib/jwt-secret'

export async function GET(request: NextRequest) {
  try {
    const cookieName =
      process.env.NODE_ENV === 'production'
        ? '__Secure-next-auth.admin.session-token'
        : 'next-auth.admin.session-token'

    const token = request.cookies.get(cookieName)?.value

    if (!token) {
      return NextResponse.json({ user: null }, { status: 200 })
    }

    // Verify token
    const { payload } = await jwtVerify(token, jwtSecret)

    return NextResponse.json(
      {
        user: {
          id: payload.userId,
          role: payload.role,
          phone: payload.phone,
          name: payload.name,
          email: payload.email
        }
      },
      { status: 200 }
    )
  } catch (error) {
    return NextResponse.json({ user: null }, { status: 200 })
  }
}
