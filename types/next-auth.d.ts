import { DefaultUser } from 'next-auth'

declare module 'next-auth' {
  interface User extends DefaultUser {
    userId?: string
    role?: string
    phone?: string
  }

  interface Session {
    userId?: string
    user?: {
      id?: string
      name?: string | null
      phone?: string | null
      role?: string | null
    }
  }
}

declare module '@auth/core/adapters' {
  interface AdapterUser {
    role?: string
    phone?: string
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    userId?: string
    role?: string
    phone?: string
  }
}
