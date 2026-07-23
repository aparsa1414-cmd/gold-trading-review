import type { SmsTemplateKey } from './sms-providers'

export type MeliPayamakPatternEntry = {
  key: SmsTemplateKey
  title: string
  description: string
  variables: string[]
  recommendedText: string
}

export const MELIPAYAMAK_PATTERNS: MeliPayamakPatternEntry[] = [
  {
    key: 'otp.login',
    title: 'ورود کاربر',
    description: 'کد تایید ورود کاربر',
    variables: ['code'],
    recommendedText: 'کد تایید ورود شما: %0',
  },
  {
    key: 'otp.adminLogin',
    title: 'ورود مدیر',
    description: 'کد تایید ورود مدیر',
    variables: ['code'],
    recommendedText: 'کد تایید ورود مدیر: %0',
  },
  {
    key: 'otp.passwordReset',
    title: 'بازیابی رمز عبور',
    description: 'کد تایید بازیابی رمز عبور',
    variables: ['code'],
    recommendedText: 'کد بازیابی رمز عبور شما: %0',
  },
  {
    key: 'otp.withdrawal',
    title: 'تایید برداشت',
    description: 'کد تایید برداشت وجه/طلا',
    variables: ['code'],
    recommendedText: 'کد تایید برداشت شما: %0',
  },
  {
    key: 'otp.transfer',
    title: 'تایید انتقال',
    description: 'کد تایید انتقال',
    variables: ['code'],
    recommendedText: 'کد تایید انتقال شما: %0',
  },
]

export const PATTERN_REGISTRY_BY_KEY: Record<
  SmsTemplateKey,
  MeliPayamakPatternEntry
> = Object.fromEntries(
  MELIPAYAMAK_PATTERNS.map((p) => [p.key, p])
) as Record<SmsTemplateKey, MeliPayamakPatternEntry>
