import {
  SmsConfigSchema,
  SmsProviderTemplateConfigSchema,
  SmsProviderConfigSchema,
  SmsGenericProviderConfigSchema,
  maskSecrets,
  validateSmsSettingsInput,
} from '@/lib/settings-guard'

describe('SmsConfigSchema', () => {
  it('accepts a valid full config', () => {
    const input = {
      enabled: true,
      activeProvider: 'MELIPAYAMAK',
      emergencyOtpBypassWhenDisabled: false,
      providers: {
        MELIPAYAMAK: {
          enabled: false,
          usernameSet: true,
          passwordSet: true,
          templates: {
            'otp.login': { providerTemplateId: '12345' },
          },
        },
      },
    }
    const result = SmsConfigSchema.parse(input)
    expect(result.enabled).toBe(true)
    expect(result.activeProvider).toBe('MELIPAYAMAK')
    expect(result.providers.MELIPAYAMAK.usernameSet).toBe(true)
    expect(result.providers.MELIPAYAMAK.templates['otp.login'].providerTemplateId).toBe('12345')
  })

  it('accepts minimal partial config with defaults', () => {
    const result = SmsConfigSchema.parse({})
    expect(result.enabled).toBe(true)
    expect(result.activeProvider).toBe('SMSIR')
    expect(result.emergencyOtpBypassWhenDisabled).toBe(false)
    expect(result.providers.MELIPAYAMAK.enabled).toBe(false)
    expect(result.providers.SMSIR.enabled).toBe(true)
  })

  it('rejects invalid activeProvider', () => {
    expect(() =>
      SmsConfigSchema.parse({ activeProvider: 'INVALID_PROVIDER' })
    ).toThrow()
  })

  it('accepts all valid activeProvider values', () => {
    for (const p of ['MELIPAYAMAK', 'SMSIR', 'KAVENEGAR', 'GHASEDAK']) {
      expect(() => SmsConfigSchema.parse({ activeProvider: p })).not.toThrow()
    }
  })

  it('accepts null disabledReason when bypass is off', () => {
    const result = SmsConfigSchema.parse({
      enabled: true,
      emergencyOtpBypassWhenDisabled: false,
      disabledReason: null,
    })
    expect(result.disabledReason).toBeNull()
  })

  it('rejects providerTemplateId longer than 64 chars', () => {
    expect(() =>
      SmsProviderTemplateConfigSchema.parse({
        providerTemplateId: 'a'.repeat(65),
      })
    ).toThrow()
  })

  it('accepts null providerTemplateId', () => {
    const result = SmsProviderTemplateConfigSchema.parse({
      providerTemplateId: null,
    })
    expect(result.providerTemplateId).toBeNull()
  })
})

describe('SmsProviderConfigSchema', () => {
  it('applies defaults for MeliPayamak config', () => {
    const result = SmsProviderConfigSchema.parse({})
    expect(result.enabled).toBe(false)
    expect(result.usernameSet).toBe(false)
    expect(result.passwordSet).toBe(false)
    expect(result.templates).toEqual({})
  })

  it('accepts valid MeliPayamak config with templates', () => {
    const result = SmsProviderConfigSchema.parse({
      enabled: true,
      usernameSet: true,
      passwordSet: true,
      templates: {
        'otp.login': { providerTemplateId: '999' },
        'otp.withdrawal': { providerTemplateId: '888' },
      },
    })
    expect(result.templates['otp.login'].providerTemplateId).toBe('999')
    expect(result.templates['otp.withdrawal'].providerTemplateId).toBe('888')
  })
})

describe('SmsGenericProviderConfigSchema', () => {
  it('applies defaults for legacy provider config', () => {
    const result = SmsGenericProviderConfigSchema.parse({})
    expect(result.enabled).toBe(true)
    expect(result.apiKeySet).toBe(false)
  })
})

describe('validateSmsSettingsInput', () => {
  it('accepts partial input via PATCH', () => {
    const result = validateSmsSettingsInput({ enabled: false })
    expect(result.enabled).toBe(false)
  })

  it('accepts empty input', () => {
    const result = validateSmsSettingsInput({})
    expect(typeof result).toBe('object')
  })
})

describe('maskSecrets', () => {
  it('masks apiKey', () => {
    const result = maskSecrets({ apiKey: 'secret-123' })
    expect(result).toEqual({ apiKey: '***' })
  })

  it('masks usernameSet as passthrough if boolean ending in Set', () => {
    // apiKeySet matches /key/i but the *Set boolean exclusion should win
    const obj = { apiKeySet: true }
    const result = maskSecrets(obj)
    expect((result as any).apiKeySet).toBe(true)
  })

  it('masks password but keeps passwordSet boolean', () => {
    const result = maskSecrets({
      password: 'my-pass',
      passwordSet: true,
    })
    expect((result as any).password).toBe('***')
    expect((result as any).passwordSet).toBe(true)
  })

  it('masks nested apiKey', () => {
    const result = maskSecrets({
      credentials: {
        SMSIR: { apiKey: 'sk-abc' },
      },
    })
    expect((result as any).credentials.SMSIR.apiKey).toBe('***')
  })

  it('masks token', () => {
    const result = maskSecrets({ token: 'abc' })
    expect(result).toEqual({ token: '***' })
  })

  it('masks secret', () => {
    const result = maskSecrets({ secret: 'xyz' })
    expect(result).toEqual({ secret: '***' })
  })

  it('masks auth', () => {
    const result = maskSecrets({ auth: 'basic' })
    expect(result).toEqual({ auth: '***' })
  })

  it('does not mask non-secret fields', () => {
    const result = maskSecrets({
      enabled: true,
      activeProvider: 'MELIPAYAMAK',
      usernameSet: true,
    })
    expect((result as any).enabled).toBe(true)
    expect((result as any).activeProvider).toBe('MELIPAYAMAK')
    expect((result as any).usernameSet).toBe(true)
  })

  it('handles empty object', () => {
    expect(maskSecrets({})).toEqual({})
  })

  it('handles null', () => {
    expect(maskSecrets(null)).toBeNull()
  })

  it('handles arrays with secrets', () => {
    const result = maskSecrets([{ apiKey: 'x' }, { apiKey: 'y' }])
    expect(result).toEqual([{ apiKey: '***' }, { apiKey: '***' }])
  })

  it('masks key-containing fields except Set booleans', () => {
    const result = maskSecrets({
      somekey: 'should-be-masked',
      apiKeySet: true,
    })
    expect((result as any).somekey).toBe('***')
    expect((result as any).apiKeySet).toBe(true)
  })

  it('preserves empty string secrets as-is', () => {
    const result = maskSecrets({ apiKey: '' })
    expect(result).toEqual({ apiKey: '' })
  })
})
