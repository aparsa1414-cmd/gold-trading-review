import type { GenericSmsProvider, SmsTemplateKey, SmsSendResult } from './sms-providers'

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export class MelipayamakProvider implements GenericSmsProvider {
  readonly key = 'MELIPAYAMAK'
  private readonly baseUrl: string
  private readonly fetchFn: FetchFn

  constructor(options?: { fetchFn?: FetchFn; baseUrl?: string }) {
    this.fetchFn = options?.fetchFn ?? globalThis.fetch.bind(globalThis)
    this.baseUrl =
      options?.baseUrl ??
      'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber'
  }

  private getCredentials(): { username: string; password: string } {
    const username = process.env.MELIPAYAMAK_USERNAME
    const password = process.env.MELIPAYAMAK_PASSWORD
    if (!username || !password) {
      throw new Error('Melipayamak credentials not configured')
    }
    return { username, password }
  }

  async sendTemplate(input: {
    to: string
    templateKey: SmsTemplateKey
    variables: string[]
    providerTemplateId?: string | null
  }): Promise<SmsSendResult> {
    const start = Date.now()

    if (typeof input.to !== 'string' || !input.to.trim()) {
      return {
        provider: this.key,
        success: false,
        error: 'empty phone number',
        elapsedMs: Date.now() - start,
      }
    }
    const trimmedTo = input.to.trim()
    if (/[,;،؛]/.test(trimmedTo)) {
      return {
        provider: this.key,
        success: false,
        error: 'multiple phone numbers not allowed',
        elapsedMs: Date.now() - start,
      }
    }

    const bodyId = input.providerTemplateId
    if (!bodyId || typeof bodyId !== 'string' || !bodyId.trim()) {
      return {
        provider: this.key,
        success: false,
        error: 'empty bodyId',
        elapsedMs: Date.now() - start,
      }
    }

    if (!Array.isArray(input.variables)) {
      return {
        provider: this.key,
        success: false,
        error: 'invalid variables',
        elapsedMs: Date.now() - start,
      }
    }
    for (const v of input.variables) {
      if (typeof v !== 'string') {
        return {
          provider: this.key,
          success: false,
          error: 'non-string variable',
          elapsedMs: Date.now() - start,
        }
      }
    }

    let username: string
    let password: string
    try {
      const creds = this.getCredentials()
      username = creds.username
      password = creds.password
    } catch {
      return {
        provider: this.key,
        success: false,
        error: 'provider not configured',
        elapsedMs: Date.now() - start,
      }
    }

    const text = input.variables.join(';')
    const requestBody = { username, password, text, to: trimmedTo, bodyId: bodyId.trim() }

    try {
      const response = await this.fetchFn(this.baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      })
      const data: any = await response.json().catch(() => null)

      if (!data || typeof data !== 'object') {
        return {
          provider: this.key,
          success: false,
          error: 'invalid response',
          elapsedMs: Date.now() - start,
        }
      }

      if (data.RetStatus === 1) {
        return {
          provider: this.key,
          success: true,
          messageId: data.Value != null ? String(data.Value) : undefined,
          elapsedMs: Date.now() - start,
        }
      }

      const errorMsg =
        typeof data.StrRetStatus === 'string' && data.StrRetStatus
          ? data.StrRetStatus
          : `provider error code ${data.RetStatus ?? 'unknown'}`
      return {
        provider: this.key,
        success: false,
        error: errorMsg,
        elapsedMs: Date.now() - start,
      }
    } catch (e) {
      const msg = e instanceof TypeError ? 'network error' : 'request failed'
      return {
        provider: this.key,
        success: false,
        error: msg,
        elapsedMs: Date.now() - start,
      }
    }
  }
}
