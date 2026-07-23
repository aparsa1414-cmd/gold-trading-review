// ✅ FIXED: Import handlers from shared auth configuration to ensure consistency
import { handlers } from '@/auth'

// NextAuth route handlers must be dynamic and run in Node.js runtime.
// In dev, Next can sometimes attempt static generation for route handlers,
// which can trigger webpack runtime errors like "__webpack_require__.C is not a function".
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const revalidate = 0

// ✅ FIXED: Export handlers directly - this ensures the route uses the same config as auth()
export const GET = handlers.GET
export const POST = handlers.POST
