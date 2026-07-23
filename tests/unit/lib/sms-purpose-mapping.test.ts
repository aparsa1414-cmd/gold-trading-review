import type { SmsTemplateKey } from '@/lib/sms-providers'

jest.mock('@/lib/sms-service', () => ({
  enqueueVerify: jest.fn(),
}))

jest.mock('@/lib/settings', () => ({
  getSettings: jest.fn(),
}))

import { enqueueVerify } from '@/lib/sms-service'
import { sendVerifySms } from '@/lib/sms'

const mockEnqueueVerify = jest.mocked(enqueueVerify)

describe('sendVerifySms purpose forwarding', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('passes purpose otp.passwordReset to enqueueVerify', async () => {
    await sendVerifySms({
      to: 'PHONE_PLACEHOLDER',
      code: '123456',
      purpose: 'otp.passwordReset',
    })
    expect(mockEnqueueVerify).toHaveBeenCalledWith(
      'PHONE_PLACEHOLDER',
      '123456',
      expect.objectContaining({ purpose: 'otp.passwordReset' })
    )
  })

  it('passes purpose otp.withdrawal to enqueueVerify', async () => {
    await sendVerifySms({
      to: 'PHONE_PLACEHOLDER',
      code: '123456',
      purpose: 'otp.withdrawal',
    })
    expect(mockEnqueueVerify).toHaveBeenCalledWith(
      'PHONE_PLACEHOLDER',
      '123456',
      expect.objectContaining({ purpose: 'otp.withdrawal' })
    )
  })

  it('passes purpose otp.transfer to enqueueVerify', async () => {
    await sendVerifySms({
      to: 'PHONE_PLACEHOLDER',
      code: '123456',
      purpose: 'otp.transfer',
    })
    expect(mockEnqueueVerify).toHaveBeenCalledWith(
      'PHONE_PLACEHOLDER',
      '123456',
      expect.objectContaining({ purpose: 'otp.transfer' })
    )
  })

  it('passes purpose otp.login to enqueueVerify', async () => {
    await sendVerifySms({
      to: 'PHONE_PLACEHOLDER',
      code: '123456',
      purpose: 'otp.login',
    })
    expect(mockEnqueueVerify).toHaveBeenCalledWith(
      'PHONE_PLACEHOLDER',
      '123456',
      expect.objectContaining({ purpose: 'otp.login' })
    )
  })

  it('works without purpose (backward compat, defaults to otp.login)', async () => {
    await sendVerifySms({ to: 'PHONE_PLACEHOLDER', code: '123456' })
    expect(mockEnqueueVerify).toHaveBeenCalledWith(
      'PHONE_PLACEHOLDER',
      '123456',
      expect.not.objectContaining({ purpose: expect.any(String) })
    )
  })

  it('preserves templateId and paramName when passing purpose', async () => {
    await sendVerifySms({
      to: 'PHONE_PLACEHOLDER',
      code: '123456',
      templateId: 1,
      paramName: 'Code',
      purpose: 'otp.passwordReset',
    })
    expect(mockEnqueueVerify).toHaveBeenCalledWith(
      'PHONE_PLACEHOLDER',
      '123456',
      expect.objectContaining({
        templateId: 1,
        paramName: 'Code',
        purpose: 'otp.passwordReset',
      })
    )
  })

  it('passes undefined purpose when only templateId and paramName provided', async () => {
    await sendVerifySms({
      to: 'PHONE_PLACEHOLDER',
      code: '123456',
      templateId: 1,
      paramName: 'Code',
    })
    expect(mockEnqueueVerify).toHaveBeenCalledWith(
      'PHONE_PLACEHOLDER',
      '123456',
      expect.objectContaining({ templateId: 1, paramName: 'Code' })
    )
    const callOpts = mockEnqueueVerify.mock.calls[0][2]
    expect(callOpts.purpose).toBeUndefined()
  })
})

describe('no real SMS or API calls', () => {
  it('does not call real fetch', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch')
    await sendVerifySms({
      to: 'PHONE_PLACEHOLDER',
      code: '123456',
      purpose: 'otp.passwordReset',
    })
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})

