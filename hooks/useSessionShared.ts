'use client'
import { useSession } from 'next-auth/react'
import * as React from 'react'

/**
 * Shared session hook that ensures session is only fetched once via NextAuth's SessionProvider context.
 * All components using this hook will share the same session data from the context.
 *
 * This prevents multiple parallel calls to /api/auth/session by leveraging React Context.
 */
export function useSessionShared() {
  return useSession()
}
