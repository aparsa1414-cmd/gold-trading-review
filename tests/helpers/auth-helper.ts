/**
 * Auth Helper for Tests
 *
 * Provides utilities for mocking authentication in integration tests.
 */

import { Session } from 'next-auth'

/**
 * Create a mock session for a user
 */
export function createMockSession(
  userId: string,
  role: string = 'USER'
): Session {
  return {
    user: {
      id: userId,
      role
    },
    expires: new Date(Date.now() + 3600000).toISOString()
  } as Session
}

/**
 * Create a mock session for an admin user
 */
export function createMockAdminSession(
  userId: string,
  role: 'ADMIN' | 'SUPER_ADMIN' = 'ADMIN'
): Session {
  return {
    user: {
      id: userId,
      role
    },
    expires: new Date(Date.now() + 3600000).toISOString()
  } as Session
}

/**
 * Mock the auth() function to return a specific session
 * Use this in tests that need authentication
 */
export function mockAuth(session: Session | null) {
  // This will be used with jest.mock in test files
  return session
}
