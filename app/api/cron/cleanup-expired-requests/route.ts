 /**
  * Cron endpoint for cleaning up expired trade requests
  * 
  * Security: Protected by CRON_SECRET environment variable
  * Usage: POST /api/cron/cleanup-expired-requests
  * Header: Authorization: Bearer <CRON_SECRET>
  * 
  * This endpoint:
  * 1. Notifies customers about expired trades (once per trade)
  * 2. Deletes trades that have exceeded retention period (if autoDelete is enabled)
  */
 
 import { NextRequest, NextResponse } from 'next/server'
 import { runExpiredTradesCleanup } from '@/lib/cleanup-expired-requests'
 
 export const runtime = 'nodejs'
 export const dynamic = 'force-dynamic'
 
 export async function POST(request: NextRequest) {
   try {
     // بررسی CRON_SECRET
     const authHeader = request.headers.get('authorization')
     const cronSecret = process.env.CRON_SECRET
 
     if (!cronSecret) {
       console.error('[Cron] CRON_SECRET not configured')
       return NextResponse.json(
         { ok: false, error: 'Cron secret not configured' },
         { status: 500 }
       )
     }
 
     const expectedAuth = `Bearer ${cronSecret}`
     if (authHeader !== expectedAuth) {
       console.warn('[Cron] Unauthorized cleanup attempt')
       return NextResponse.json(
         { ok: false, error: 'Unauthorized' },
         { status: 401 }
       )
     }
 
     // اجرای cleanup
     console.log('[Cron] Starting expired trades cleanup...')
     const result = await runExpiredTradesCleanup()
 
     return NextResponse.json({
       ok: true,
       result,
       message: `Notified ${result.notify.notified} trades, deleted ${result.cleanup.deleted} trades`
     })
   } catch (error) {
     console.error('[Cron] Cleanup failed:', error)
     return NextResponse.json(
       {
         ok: false,
         error: error instanceof Error ? error.message : 'Unknown error'
       },
       { status: 500 }
     )
   }
 }
