import { MelipayamakProvider, type GenericSmsProvider, type SmsSendResult } from '@/lib/sms-providers'

function mockFetch(response: Partial<Response> & { jsonData?: unknown }) {
  return jest.fn().mockResolvedValue({
    ok: response.ok ?? true,
    status: response.status ?? 200,
    json: jest.fn().mockResolvedValue(response.jsonData),
    ...response,
  })
}

const baseUrl = 'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber'

const validInput = {
  to: 'PHONE_PLACEHOLDER',
  templateKey: 'otp.login' as const,
  variables: ['123456'],
  providerTemplateId: '12345',
}

function successResponse(value?: string) {
  return { RetStatus: 1, Value: value ?? '12345-abc' }
}

function failureResponse(retStatus: number, strStatus?: string) {
  return { RetStatus: retStatus, StrRetStatus: strStatus ?? 'error' }
}

describe('MelipayamakProvider', () => {
  let provider: GenericSmsProvider

  beforeEach(() => {
    process.env.MELIPAYAMAK_USERNAME = 'test-user'
    process.env.MELIPAYAMAK_PASSWORD = 'test-pass'
  })

  afterEach(() => {
    delete process.env.MELIPAYAMAK_USERNAME
    delete process.env.MELIPAYAMAK_PASSWORD
    jest.restoreAllMocks()
  })

  describe('construction', () => {
    it('implements GenericSmsProvider interface', () => {
      const p = new MelipayamakProvider()
      expect(p).toBeDefined()
      expect(typeof p.sendTemplate).toBe('function')
      expect(p.key).toBe('MELIPAYAMAK')
    })

    it('is instantiable without arguments', () => {
      const p = new MelipayamakProvider()
      expect(p.key).toBe('MELIPAYAMAK')
    })

    it('accepts custom fetch function', () => {
      const fetchFn = jest.fn()
      const p = new MelipayamakProvider({ fetchFn })
      expect(p.key).toBe('MELIPAYAMAK')
    })

    it('accepts custom baseUrl override', () => {
      const p = new MelipayamakProvider({ baseUrl: 'https://custom.example.com/api' })
      expect(p.key).toBe('MELIPAYAMAK')
    })
  })

  describe('request format', () => {
    it('builds text from variables joined by semicolon', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.withdrawal',
        variables: ['123456', '5000000'],
        providerTemplateId: '999',
      })

      const body = JSON.parse((fetchFn.mock.calls[0][1] as RequestInit).body as string)
      expect(body.text).toBe('123456;5000000')
    })

    it('sends to BaseServiceNumber endpoint', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      await p.sendTemplate(validInput)

      expect(fetchFn.mock.calls[0][0]).toBe(baseUrl)
    })

    it('includes username, password, to, bodyId, text in request body', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      await p.sendTemplate(validInput)

      const body = JSON.parse((fetchFn.mock.calls[0][1] as RequestInit).body as string)
      expect(body.username).toBe('test-user')
      expect(body.password).toBe('test-pass')
      expect(body.to).toBe('PHONE_PLACEHOLDER')
      expect(body.bodyId).toBe('12345')
      expect(body.text).toBe('123456')
    })

    it('uses POST method with JSON content-type', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      await p.sendTemplate(validInput)

      expect(fetchFn.mock.calls[0][1].method).toBe('POST')
      expect(fetchFn.mock.calls[0][1].headers['Content-Type']).toBe('application/json')
    })
  })

  describe('response parsing', () => {
    it('parses RetStatus 1 as success', async () => {
      const fetchFn = mockFetch({ jsonData: { RetStatus: 1, Value: 'track-456' } })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(true)
      expect(result.provider).toBe('MELIPAYAMAK')
    })

    it('returns Value as messageId on success', async () => {
      const fetchFn = mockFetch({ jsonData: { RetStatus: 1, Value: 'track-789' } })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(true)
      expect(result.messageId).toBe('track-789')
    })

    it('returns undefined messageId when Value is missing on success', async () => {
      const fetchFn = mockFetch({ jsonData: { RetStatus: 1 } })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(true)
      expect(result.messageId).toBeUndefined()
    })

    it('parses RetStatus !== 1 as failure', async () => {
      const fetchFn = mockFetch({ jsonData: failureResponse(0, 'service unavailable') })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
    })

    it('returns StrRetStatus message on failure', async () => {
      const fetchFn = mockFetch({ jsonData: failureResponse(0, 'invalid credentials') })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toContain('invalid credentials')
    })

    it('handles error codes when StrRetStatus is missing', async () => {
      const fetchFn = mockFetch({ jsonData: { RetStatus: 99 } })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toContain('99')
    })

    it('handles invalid JSON response', async () => {
      const fetchFn = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: jest.fn().mockRejectedValue(new Error('invalid json')),
      })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toBe('invalid response')
    })

    it('handles non-object JSON response', async () => {
      const fetchFn = mockFetch({ jsonData: 'plain string' })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toBe('invalid response')
    })

    it('handles network failure safely', async () => {
      const fetchFn = jest.fn().mockRejectedValue(new TypeError('fetch failed'))
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toBe('network error')
    })

    it('handles generic request failure safely', async () => {
      const fetchFn = jest.fn().mockRejectedValue(new Error('something broke'))
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toBe('request failed')
    })
  })

  describe('input validation', () => {
    it('rejects empty bodyId (null)', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, providerTemplateId: null })

      expect(result.success).toBe(false)
      expect(result.error).toBe('empty bodyId')
    })

    it('rejects empty bodyId (empty string)', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, providerTemplateId: '' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('empty bodyId')
    })

    it('rejects empty phone', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, to: '' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('empty phone number')
    })

    it('rejects whitespace-only phone', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, to: '   ' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('empty phone number')
    })

    it('rejects comma-separated phones', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, to: 'PHONE_PLACEHOLDER,PHONE_PLACEHOLDER' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('multiple phone numbers not allowed')
    })

    it('rejects semicolon-separated phones', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, to: 'PHONE_PLACEHOLDER;PHONE_PLACEHOLDER' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('multiple phone numbers not allowed')
    })

    it('rejects Arabic comma-separated phones', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, to: 'PHONE_PLACEHOLDERØŒPHONE_PLACEHOLDER' })

      expect(result.success).toBe(false)
      expect(result.error).toBe('multiple phone numbers not allowed')
    })

    it('rejects non-array variables', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, variables: 'not-array' as any })

      expect(result.success).toBe(false)
      expect(result.error).toBe('invalid variables')
    })

    it('rejects non-string variable', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate({ ...validInput, variables: [123456 as any] })

      expect(result.success).toBe(false)
      expect(result.error).toBe('non-string variable')
    })
  })

  describe('credential handling', () => {
    it('rejects when MELIPAYAMAK_USERNAME is missing', async () => {
      delete process.env.MELIPAYAMAK_USERNAME
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toBe('provider not configured')
    })

    it('rejects when MELIPAYAMAK_PASSWORD is missing', async () => {
      delete process.env.MELIPAYAMAK_PASSWORD
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).toBe('provider not configured')
    })

    it('never exposes credentials in returned error message', async () => {
      delete process.env.MELIPAYAMAK_USERNAME
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).not.toContain('test-user')
      expect(result.error).not.toContain('test-pass')
    })

    it('never exposes credentials in failure response body', async () => {
      const fetchFn = mockFetch({ jsonData: failureResponse(5, 'auth failed') })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).not.toContain('test-user')
      expect(result.error).not.toContain('test-pass')
    })

    it('does not expose raw request body in thrown errors', async () => {
      const fetchFn = jest.fn().mockRejectedValue(new Error('network'))
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result = await p.sendTemplate(validInput)

      expect(result.success).toBe(false)
      expect(result.error).not.toContain('test-user')
      expect(result.error).not.toContain('test-pass')
    })
  })

  describe('no real network calls', () => {
    it('does not make real HTTP requests', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      jest.spyOn(globalThis, 'fetch')
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      await p.sendTemplate(validInput)

      expect(globalThis.fetch).not.toHaveBeenCalled()
    })
  })

  describe('backward compatibility', () => {
    it('returns SmsSendResult shape', async () => {
      const fetchFn = mockFetch({ jsonData: successResponse() })
      const p = new MelipayamakProvider({ fetchFn, baseUrl })

      const result: SmsSendResult = await p.sendTemplate(validInput)

      expect(result).toHaveProperty('provider', 'MELIPAYAMAK')
      expect(result).toHaveProperty('success')
      expect(result).toHaveProperty('elapsedMs')
    })
  })
})


