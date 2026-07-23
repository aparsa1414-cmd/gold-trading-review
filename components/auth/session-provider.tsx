'use client'
import { SessionProvider } from 'next-auth/react'

// ARCHITECTURE: Session refresh interval
//
// refetchInterval=300 (5 min) was chosen intentionally after analysis:
//
// Before (refetchInterval=0):
//   sessionStatus was fetched once on mount and never updated. After the
//   server-side JWT cookie expired (maxAge=4h), the client still believed
//   itself authenticated. Any SSE connection (e.g. /api/realtime/user)
//   would then re-establish with a stale cookie, get a 401, and the
//   browser's built-in EventSource auto-reconnect would retry indefinitely.
//
// After (refetchInterval=300):
//   NextAuth calls /api/auth/session every 5 minutes. When the cookie has
//   expired, the endpoint returns an empty session, SessionProvider
//   transitions status to 'unauthenticated', and the guard in
//   useEventSource.ts:92 closes any existing EventSource. This breaks the
//   infinite-401 loop.
//
// Remaining gap:
//   Between cookie expiry and the next poll (at most 5 minutes) the
//   browser may still emit 401s if the SSE connection drops. These are
//   silent in production (console.* is stripped by next.config), bounded
//   to ≤5 minutes, and self-terminating once the poll detects expiry.
//
// Deliberately not implemented:
//   - Server auth_expired SSE events:  the connection was authenticated at
//     creation; JWT expiry does not retroactively invalidate an open TCP
//     stream. No production evidence of mid-connection expiry issues.
//   - Debounced getSession() on CONNECTING: reduces the gap from 5 min to
//     15 s, but the 401s are silent, unobserved, and terminate themselves.
//     Not worth the extra code paths for a single SSE consumer.
//   - Shared Zustand auth store for SSE coordination: there is exactly one
//     SSE consumer today. Premature abstraction.
//
// If monitoring is added later (Sentry, etc.) and 401 noise becomes an
// issue, the simplest adjustment is reducing refetchInterval further
// (e.g. to 120 s) — a one-line change. Revisit only when 3+ concurrent
// SSE endpoints exist.
export default function AuthSessionProvider({
  children
}: {
  children: React.ReactNode
}) {
  return (
    <SessionProvider refetchInterval={300} refetchOnWindowFocus={false}>
      {children}
    </SessionProvider>
  )
}
