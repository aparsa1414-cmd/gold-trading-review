import { NextResponse } from 'next/server'

export function handleAdminApiError(
  error: unknown,
  logLabel?: string
): NextResponse {
  if (logLabel) {
    console.error(logLabel, error)
  }

  const code = String((error as any)?.message || '').toUpperCase()

  if (code === 'UNAUTHORIZED') {
    return NextResponse.json(
      { ok: false, error: 'unauthorized' },
      { status: 401 }
    )
  }

  if (code === 'FORBIDDEN') {
    return NextResponse.json(
      { ok: false, error: 'forbidden' },
      { status: 403 }
    )
  }

  return NextResponse.json(
    { ok: false, error: 'server_error' },
    { status: 500 }
  )
}
