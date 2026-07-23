import { env } from './env'

if (!env.NEXTAUTH_SECRET) {
  throw new Error(
    '❌ NEXTAUTH_SECRET environment variable is required.\n' +
    'Please set it in your .env file or environment.'
  )
}

export const jwtSecret = new TextEncoder().encode(env.NEXTAUTH_SECRET)
