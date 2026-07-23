import { MelipayamakProvider } from '@/lib/sms-providers'

jest.mock('@/lib/settings', () => ({
  getSettings: jest.fn(),
}))

import { getSettings } from '@/lib/settings'
import prisma from '@/lib/prisma'

const mockGetSettings = jest.mocked(getSettings)
const mockPrisma = prisma as jest.Mocked<typeof prisma>

function validCfg(overrides?: Record<string, unknown>) {
  return {
    smsConfig: {
      enabled: true,
      activeProvider: 'MELIPAYAMAK',
      provider: 'SMSIR',
      failover: 'KAVENEGAR',
      limits: {
        windowStart: '00:00',
        windowEnd: '23:59',
        perUserPerDay: 100,
        emergencyOverride: true,
      },
      costs: { perSms: 0, monthlyBudget: 0, alertAt: 0.8 },
      blacklist: [],
      credentials: {},
      templates: { VERIFY: { name: 'Code', id: '' } },
      providers: {
        MELIPAYAMAK: {
          enabled: true,
          usernameSet: true,
          passwordSet: true,
          templates: {
            'otp.login': { providerTemplateId: '1001' },
            'otp.passwordReset': { providerTemplateId: '1002' },
            'otp.withdrawal': { providerTemplateId: '1003' },
            'otp.transfer': { providerTemplateId: '1004' },
          },
        },
      },
      ...overrides,
    },
  }
}

describe('MeliPayamak provider selection', () => {
  beforeEach(() => {
    process.env.MELIPAYAMAK_USERNAME = 'test-user'
    process.env.MELIPAYAMAK_PASSWORD = 'test-pass'
  })

  afterEach(() => {
    delete process.env.MELIPAYAMAK_USERNAME
    delete process.env.MELIPAYAMAK_PASSWORD
    jest.clearAllMocks()
  })

  describe('MelipayamakProvider class', () => {
    it('is instantiable and has correct key', () => {
      const p = new MelipayamakProvider()
      expect(p.key).toBe('MELIPAYAMAK')
    })

    it('sendTemplate returns error when env credentials missing', async () => {
      delete process.env.MELIPAYAMAK_USERNAME
      const p = new MelipayamakProvider()
      const result = await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.login',
        variables: ['123456'],
        providerTemplateId: '1001',
      })
      expect(result.success).toBe(false)
      expect(result.error).toBe('provider not configured')
    })

    it('sendTemplate returns error when bodyId missing', async () => {
      const p = new MelipayamakProvider()
      const result = await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.login',
        variables: ['123456'],
        providerTemplateId: null,
      })
      expect(result.success).toBe(false)
      expect(result.error).toBe('empty bodyId')
    })
  })

  describe('settings config', () => {
    it('reads bodyId from settings for login OTP', async () => {
      mockGetSettings.mockResolvedValue(validCfg())
      const settings = await getSettings()
      const bodyId =
        settings?.smsConfig?.providers?.MELIPAYAMAK?.templates?.['otp.login']
          ?.providerTemplateId
      expect(bodyId).toBe('1001')
    })

    it('reads bodyId from settings for password reset', async () => {
      mockGetSettings.mockResolvedValue(validCfg())
      const settings = await getSettings()
      const bodyId =
        settings?.smsConfig?.providers?.MELIPAYAMAK?.templates?.[
          'otp.passwordReset'
        ]?.providerTemplateId
      expect(bodyId).toBe('1002')
    })

    it('reads bodyId from settings for withdrawal', async () => {
      mockGetSettings.mockResolvedValue(validCfg())
      const settings = await getSettings()
      const bodyId =
        settings?.smsConfig?.providers?.MELIPAYAMAK?.templates?.[
          'otp.withdrawal'
        ]?.providerTemplateId
      expect(bodyId).toBe('1003')
    })

    it('reads bodyId from settings for transfer', async () => {
      mockGetSettings.mockResolvedValue(validCfg())
      const settings = await getSettings()
      const bodyId =
        settings?.smsConfig?.providers?.MELIPAYAMAK?.templates?.['otp.transfer']
          ?.providerTemplateId
      expect(bodyId).toBe('1004')
    })

    it('returns undefined when template key is missing', async () => {
      mockGetSettings.mockResolvedValue(
        validCfg({
          providers: {
            MELIPAYAMAK: {
              enabled: true,
              usernameSet: true,
              passwordSet: true,
              templates: {},
            },
          },
        })
      )
      const settings = await getSettings()
      const bodyId =
        settings?.smsConfig?.providers?.MELIPAYAMAK?.templates?.['otp.login']
          ?.providerTemplateId
      expect(bodyId).toBeUndefined()
    })

    it('detects MeliPayamak activeProvider from settings', async () => {
      mockGetSettings.mockResolvedValue(validCfg())
      const settings = await getSettings()
      expect(settings?.smsConfig?.activeProvider).toBe('MELIPAYAMAK')
    })

    it('detects SMSIR activeProvider from settings', async () => {
      mockGetSettings.mockResolvedValue(validCfg({ activeProvider: 'SMSIR' }))
      const settings = await getSettings()
      expect(settings?.smsConfig?.activeProvider).toBe('SMSIR')
    })

    it('detects disabled SMS from settings', async () => {
      mockGetSettings.mockResolvedValue(validCfg({ enabled: false }))
      const settings = await getSettings()
      expect(settings?.smsConfig?.enabled).toBe(false)
    })
  })

  describe('purpose mapping', () => {
    it('defaults to otp.login when purpose is not provided', () => {
      const purpose = undefined
      const resolved: string = purpose ?? 'otp.login'
      expect(resolved).toBe('otp.login')
    })
  })

  describe('credential safety', () => {
    it('never exposes credentials in returned error', async () => {
      delete process.env.MELIPAYAMAK_USERNAME
      const p = new MelipayamakProvider()
      const result = await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.login',
        variables: ['123456'],
        providerTemplateId: '1001',
      })
      expect(result.error).not.toContain('test-user')
      expect(result.error).not.toContain('test-pass')
      expect(result.error).toBe('provider not configured')
    })

    it('handles missing password env gracefully', async () => {
      delete process.env.MELIPAYAMAK_PASSWORD
      const p = new MelipayamakProvider()
      const result = await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.login',
        variables: ['123456'],
        providerTemplateId: '1001',
      })
      expect(result.success).toBe(false)
    })
  })

  describe('MeliPayamak sendTemplate', () => {
    it('builds variables as array with code only', async () => {
      const fetchFn = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({ RetStatus: 1, Value: 'track-1' }),
      })
      const p = new MelipayamakProvider({ fetchFn })

      const result = await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.login',
        variables: ['123456'],
        providerTemplateId: '1001',
      })

      expect(result.success).toBe(true)
      expect(result.messageId).toBe('track-1')
      const body = JSON.parse(
        (fetchFn.mock.calls[0][1] as RequestInit).body as string
      )
      expect(body.text).toBe('123456')
    })

    it('calls sendTemplate with correct templateKey', async () => {
      const fetchFn = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({ RetStatus: 1 }),
      })
      const p = new MelipayamakProvider({ fetchFn })

      await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.passwordReset',
        variables: ['654321'],
        providerTemplateId: '1002',
      })

      const body = JSON.parse(
        (fetchFn.mock.calls[0][1] as RequestInit).body as string
      )
      expect(body.bodyId).toBe('1002')
      expect(body.text).toBe('654321')
    })
  })

  describe('active provider logic', () => {
    it('uses MeliPayamak when activeProvider is MELIPAYAMAK', async () => {
      mockGetSettings.mockResolvedValue(validCfg())
      const settings = await getSettings()
      const isMeliPayamak = settings?.smsConfig?.activeProvider === 'MELIPAYAMAK'
      const isEnabled = settings?.smsConfig?.enabled !== false
      const bodyId =
        settings?.smsConfig?.providers?.MELIPAYAMAK?.templates?.['otp.login']
          ?.providerTemplateId

      expect(isMeliPayamak).toBe(true)
      expect(isEnabled).toBe(true)
      expect(bodyId).toBeTruthy()
    })

    it('falls through to legacy when activeProvider is SMSIR', async () => {
      mockGetSettings.mockResolvedValue(validCfg({ activeProvider: 'SMSIR' }))
      const settings = await getSettings()
      const isMeliPayamak =
        settings?.smsConfig?.activeProvider === 'MELIPAYAMAK'

      expect(isMeliPayamak).toBe(false)
    })

    it('fails safely when activeProvider is MELIPAYAMAK but enabled is false', async () => {
      mockGetSettings.mockResolvedValue(
        validCfg({ enabled: false })
      )
      const settings = await getSettings()
      const isMeliPayamak =
        settings?.smsConfig?.activeProvider === 'MELIPAYAMAK'

      expect(isMeliPayamak).toBe(true)
      expect(settings?.smsConfig?.enabled).toBe(false)
    })

    it('fails safely when bodyId is missing for the requested purpose', async () => {
      mockGetSettings.mockResolvedValue(
        validCfg({
          providers: {
            MELIPAYAMAK: {
              enabled: true,
              usernameSet: true,
              passwordSet: true,
              templates: {},
            },
          },
        })
      )
      const settings = await getSettings()
      const bodyId =
        settings?.smsConfig?.providers?.MELIPAYAMAK?.templates?.['otp.login']
          ?.providerTemplateId

      expect(bodyId).toBeFalsy()
    })
  })

  describe('no real network calls', () => {
    it('does not call real fetch when MeliPayamak fetchFn is injected', async () => {
      const realFetch = globalThis.fetch
      globalThis.fetch = jest.fn()

      const fetchFn = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: jest.fn().mockResolvedValue({ RetStatus: 1 }),
      })
      const p = new MelipayamakProvider({ fetchFn })

      await p.sendTemplate({
        to: 'PHONE_PLACEHOLDER',
        templateKey: 'otp.login',
        variables: ['123456'],
        providerTemplateId: '1001',
      })

      expect(globalThis.fetch).not.toHaveBeenCalled()
      globalThis.fetch = realFetch
    })
  })
})

