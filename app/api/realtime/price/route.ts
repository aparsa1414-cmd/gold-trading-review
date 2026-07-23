import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

/**
 * @deprecated This endpoint is deprecated.
 * Prices are no longer realtime - they update once per day from admin panel.
 * Use /api/price instead for a simple one-time fetch.
 *
 * This endpoint now returns a simple JSON response (no SSE stream).
 */
export async function GET() {
  // ✅ FIXED: Deprecated - return simple JSON instead of SSE stream
  // Redirect clients to use /api/price instead
  return NextResponse.json(
    {
      deprecated: true,
      message: 'This endpoint is deprecated. Use /api/price instead.',
      redirect: '/api/price'
    },
    { status: 410 }
  ) // 410 Gone - resource is no longer available
}
