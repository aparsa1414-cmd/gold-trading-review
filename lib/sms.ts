import type { SmsTemplateKey } from './sms-providers'

type SmsParams = { to: string; message: string }

export async function sendSms({ to, message }: SmsParams) {
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[SMS][DEV] to=${to} message=${message}`)
    return
  }
  // Generic SMS hook (not used for sms.ir verify templates)
}

type VerifyParams = {
  to: string
  code: string
  templateId?: number
  paramName?: string // default: Code
  purpose?: SmsTemplateKey
}

export async function sendVerifySms({
  to,
  code,
  templateId,
  paramName,
  purpose
}: VerifyParams) {
  // Enqueue job; worker handles provider fallback and metrics
  const { enqueueVerify } = await import('./sms-service')
  await enqueueVerify(to, code, { templateId, paramName, purpose })
}
