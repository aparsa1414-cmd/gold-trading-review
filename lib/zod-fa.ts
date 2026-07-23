import { z } from 'zod'

export function initZodFa() {
  z.setErrorMap((issue, ctx) => {
    const map: Record<string, string> = {
      invalid_type: 'نوع داده نامعتبر است',
      too_small: 'طول/مقدار کمتر از حد مجاز است',
      too_big: 'طول/مقدار بیشتر از حد مجاز است',
      invalid_string: 'رشته نامعتبر',
      invalid_date: 'تاریخ نامعتبر',
      custom: 'مقدار نامعتبر'
    }
    const message = map[issue.code] || ctx.defaultError
    return { message }
  })
}
