const ALLOWED_ORIGINS: string[] = (
  process.env.ALLOWED_ORIGINS ||
  process.env.NEXTAUTH_URL ||
  'http://localhost:3000'
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

export function getCorsHeaders(request?: Request): Record<string, string> {
  const origin = request?.headers.get('origin')
  const allowedOrigin =
    origin && ALLOWED_ORIGINS.includes(origin)
      ? origin
      : ALLOWED_ORIGINS[0] || 'http://localhost:3000'
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET',
    'Access-Control-Allow-Headers': 'Cache-Control'
  }
}
