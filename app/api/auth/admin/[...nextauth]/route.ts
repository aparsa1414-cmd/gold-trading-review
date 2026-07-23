// ✅ FIXED: Separate NextAuth route for admin with different cookie name
// This prevents session conflicts between admin and customer
import { adminHandlers } from '@/auth-admin'

export const GET = adminHandlers.GET
export const POST = adminHandlers.POST
