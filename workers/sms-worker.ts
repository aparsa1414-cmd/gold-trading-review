import { smsWorker, smsQueueEvents } from '../lib/sms-service'

if (process.env.QUEUE_ENABLED === 'true') {
  smsQueueEvents.on('completed', ({ jobId }: { jobId: string }) => {
    console.log('[SMS] job completed', jobId)
  })

  smsQueueEvents.on(
    'failed',
    ({ jobId, failedReason }: { jobId: string; failedReason: string }) => {
      console.error('[SMS] job failed', jobId, failedReason)
    }
  )

  console.log('[SMS] worker started')
} else {
  console.log('[SMS] worker disabled (QUEUE_ENABLED!=true)')
}
