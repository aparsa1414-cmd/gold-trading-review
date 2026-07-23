import type { Redis } from 'ioredis'

export type SendResult = {
  provider: string
  messageId?: string
  cost?: number
  elapsedMs?: number
}

// ── Provider-agnostic template key ──────────────────────────────
export type SmsTemplateKey =
  | 'otp.login'
  | 'otp.adminLogin'
  | 'otp.passwordReset'
  | 'otp.withdrawal'
  | 'otp.transfer'

// ── Result for the generic interface ────────────────────────────
export type SmsSendResult = {
  provider: string
  success: boolean
  messageId?: string
  error?: string
  elapsedMs?: number
}

// ── Provider-agnostic interface (future: all providers) ─────────
export interface GenericSmsProvider {
  readonly key: string
  sendTemplate(input: {
    to: string
    templateKey: SmsTemplateKey
    variables: string[]
    providerTemplateId?: string | null
  }): Promise<SmsSendResult>
}

// ── Legacy provider interface (kept for backward compat) ────────
export interface SmsProvider {
  name: string
  sendVerify(
    to: string,
    code: string,
    templateId?: number,
    paramName?: string
  ): Promise<SendResult>
  sendText?(to: string, text: string): Promise<SendResult>
}

export type ProviderConfigs = {
  SMSIR?: {
    apiKey?: string
    verifyTemplateId?: number
    verifyParamName?: string
    senderId?: string
  }
  KAVENEGAR?: {
    apiKey?: string
    verifyTemplate?: string
    verifyParamName?: string
  }
  GHASEDAK?: { apiKey?: string; lineNumber?: string; verifyTemplate?: string }
  NOSMS?: { username?: string; password?: string; sender?: string }
}

export class SmsIrProvider implements SmsProvider {
  name = 'SMSIR'
  private config?: ProviderConfigs['SMSIR']
  constructor(config?: ProviderConfigs['SMSIR']) {
    this.config = config
  }
  async sendVerify(
    to: string,
    code: string,
    templateId?: number,
    paramName?: string
  ): Promise<SendResult> {
    const apiKey = this.config?.apiKey ?? process.env.SMSIR_API_KEY
    const tpl =
      templateId ??
      this.config?.verifyTemplateId ??
      (process.env.SMSIR_VERIFY_TEMPLATE_ID
        ? Number(process.env.SMSIR_VERIFY_TEMPLATE_ID)
        : undefined)
    const name =
      paramName ??
      this.config?.verifyParamName ??
      process.env.SMSIR_VERIFY_PARAM_NAME ??
      'Code'
    if (!apiKey || !tpl) throw new Error('SMSIR missing config')
    const start = Date.now()
    const res = await fetch('https://api.sms.ir/v1/send/verify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-api-key': apiKey
      },
      body: JSON.stringify({
        mobile: to,
        templateId: tpl,
        parameters: [{ name, value: code }]
      })
    })
    const elapsedMs = Date.now() - start
    const data = (await res.json().catch(() => ({}))) as any
    if (!res.ok || data?.status !== 1)
      throw new Error(`SMSIR error: ${data?.message ?? res.status}`)
    return {
      provider: this.name,
      messageId: String(data?.data?.messageId ?? ''),
      cost: Number(data?.data?.cost ?? 0),
      elapsedMs
    }
  }

  async sendText(to: string, text: string): Promise<SendResult> {
    // Fallback implementation: log in dev, no-op in prod unless extended with real endpoint
    const start = Date.now()
    if (process.env.NODE_ENV !== 'production') {
      console.log('[SMSIR][TEXT][DEV]', { to, text })
      return { provider: this.name, elapsedMs: Date.now() - start }
    }
    // TODO: Implement sms.ir text API here when credentials and endpoint are provided
    return { provider: this.name, elapsedMs: Date.now() - start }
  }
}

export class KavenegarProvider implements SmsProvider {
  name = 'KAVENEGAR'
  private config?: ProviderConfigs['KAVENEGAR']
  constructor(config?: ProviderConfigs['KAVENEGAR']) {
    this.config = config
  }
  async sendVerify(
    to: string,
    code: string,
    templateId?: number,
    paramName?: string
  ): Promise<SendResult> {
    const apiKey = this.config?.apiKey ?? process.env.KAVENEGAR_API_KEY
    const template =
      this.config?.verifyTemplate ?? process.env.KAVENEGAR_VERIFY_TEMPLATE
    const tokenParam =
      paramName ??
      this.config?.verifyParamName ??
      process.env.KAVENEGAR_VERIFY_PARAM_NAME ??
      'token'
    if (!apiKey || !template) throw new Error('Kavenegar missing config')
    const url = `https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json?receptor=${encodeURIComponent(to)}&template=${encodeURIComponent(template)}&${encodeURIComponent(tokenParam)}=${encodeURIComponent(code)}`
    const start = Date.now()
    const res = await fetch(url)
    const elapsedMs = Date.now() - start
    if (!res.ok) throw new Error(`Kavenegar error: ${res.status}`)
    const data = (await res.json().catch(() => ({}))) as any
    if (data?.return?.status !== 200)
      throw new Error(`Kavenegar error: ${data?.return?.message}`)
    return {
      provider: this.name,
      messageId: String(data?.entries?.[0]?.messageid ?? ''),
      elapsedMs
    }
  }
}

export class GhasedakProvider implements SmsProvider {
  name = 'GHASEDAK'
  private config?: ProviderConfigs['GHASEDAK']
  constructor(config?: ProviderConfigs['GHASEDAK']) {
    this.config = config
  }
  async sendVerify(
    to: string,
    code: string,
    templateId?: number,
    paramName?: string
  ): Promise<SendResult> {
    const apiKey = this.config?.apiKey ?? process.env.GHASEDAK_API_KEY
    const template =
      this.config?.verifyTemplate ?? process.env.GHASEDAK_VERIFY_TEMPLATE
    const lineNumber =
      this.config?.lineNumber ?? process.env.GHASEDAK_LINE_NUMBER
    if (!apiKey || !template || !lineNumber)
      throw new Error('Ghasedak missing config')
    const body = new URLSearchParams({
      receptor: to,
      template,
      type: '1',
      linenumber: lineNumber,
      param1: code
    })
    const start = Date.now()
    const res = await fetch(
      'https://api.ghasedak.me/v2/verification/send/simple',
      {
        method: 'POST',
        headers: {
          apikey: apiKey,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
      }
    )
    const elapsedMs = Date.now() - start
    const data = (await res.json().catch(() => ({}))) as any
    if (!res.ok || data?.result?.code !== 200)
      throw new Error(`Ghasedak error: ${data?.result?.message ?? res.status}`)
    return {
      provider: this.name,
      messageId: String(data?.items?.[0]?.messageid ?? ''),
      elapsedMs
    }
  }
}

export class NoSmsProvider implements SmsProvider {
  name = 'NOSMS'
  private config?: ProviderConfigs['NOSMS']
  private token?: string
  private tokenExpiry?: Date

  constructor(config?: ProviderConfigs['NOSMS']) {
    this.config = config
  }

  private async getToken(): Promise<string> {
    // اگر توکن موجود و معتبر است، از آن استفاده کن
    if (this.token && this.tokenExpiry && new Date() < this.tokenExpiry) {
      return this.token
    }

    // اگر توکن از متغیر محیطی موجود است، از آن استفاده کن
    const envToken = process.env.NOSMS_TOKEN
    if (envToken) {
      this.token = envToken
      // توکن محیطی را برای 24 ساعت معتبر در نظر می‌گیریم
      this.tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000)
      return this.token
    }

    // در غیر این صورت، با نام کاربری و کلمه عبور لاگین کن
    const username = this.config?.username ?? process.env.NOSMS_USERNAME
    const password = this.config?.password ?? process.env.NOSMS_PASSWORD

    if (!username || !password) {
      throw new Error('NoSMS missing username, password, or token')
    }

    const start = Date.now()
    const res = await fetch('http://panel.nosms.ir/api/soap/webservice?wsdl', {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
      body: `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Login xmlns="http://tempuri.org/">
      <username>${username}</username>
      <password>${password}</password>
    </Login>
  </soap:Body>
</soap:Envelope>`
    })

    const elapsedMs = Date.now() - start
    const responseText = await res.text()

    // Parse SOAP response to extract token
    const tokenMatch = responseText.match(/<token>(.*?)<\/token>/)
    if (!tokenMatch) {
      throw new Error(`NoSMS login failed: ${responseText}`)
    }

    this.token = tokenMatch[1]
    // توکن را برای 23 ساعت معتبر در نظر می‌گیریم
    this.tokenExpiry = new Date(Date.now() + 23 * 60 * 60 * 1000)

    return this.token
  }

  async sendVerify(
    to: string,
    code: string,
    templateId?: number,
    paramName?: string
  ): Promise<SendResult> {
    const token = await this.getToken()
    const message = `کد تایید شما: ${code}`
    const sender = this.config?.sender ?? process.env.NOSMS_SENDER

    const start = Date.now()
    const res = await fetch('http://panel.nosms.ir/api/soap/webservice?wsdl', {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
      body: `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Send xmlns="http://tempuri.org/">
      <token>${token}</token>
      <to>${to}</to>
      <message>${message}</message>
      ${sender ? `<sender>${sender}</sender>` : ''}
    </Send>
  </soap:Body>
</soap:Envelope>`
    })

    const elapsedMs = Date.now() - start
    const responseText = await res.text()

    // Parse SOAP response
    const statusMatch = responseText.match(/<status>(.*?)<\/status>/)
    const factorIdMatch = responseText.match(/<factor_id>(.*?)<\/factor_id>/)

    if (!statusMatch || statusMatch[1] !== '100') {
      throw new Error(`NoSMS send failed: ${responseText}`)
    }

    return {
      provider: this.name,
      messageId: factorIdMatch?.[1] ?? '',
      elapsedMs
    }
  }

  async sendText(to: string, text: string): Promise<SendResult> {
    const token = await this.getToken()
    const sender = this.config?.sender ?? process.env.NOSMS_SENDER

    const start = Date.now()
    const res = await fetch('http://panel.nosms.ir/api/soap/webservice?wsdl', {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
      body: `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Send xmlns="http://tempuri.org/">
      <token>${token}</token>
      <to>${to}</to>
      <message>${text}</message>
      ${sender ? `<sender>${sender}</sender>` : ''}
    </Send>
  </soap:Body>
</soap:Envelope>`
    })

    const elapsedMs = Date.now() - start
    const responseText = await res.text()

    // Parse SOAP response
    const statusMatch = responseText.match(/<status>(.*?)<\/status>/)
    const factorIdMatch = responseText.match(/<factor_id>(.*?)<\/factor_id>/)

    if (!statusMatch || statusMatch[1] !== '100') {
      throw new Error(`NoSMS send failed: ${responseText}`)
    }

    return {
      provider: this.name,
      messageId: factorIdMatch?.[1] ?? '',
      elapsedMs
    }
  }
}

export { MelipayamakProvider } from './melipayamak-provider'
