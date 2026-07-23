import { z } from 'zod'

/**
 * Phone number validation (Iranian format)
 */
const phoneRegex = /^09\d{9}$/

export const PhoneSchema = z
  .string()
  .min(11, 'شماره تلفن باید 11 رقم باشد')
  .max(11, 'شماره تلفن باید 11 رقم باشد')
  .regex(phoneRegex, 'شماره تلفن باید با فرمت 09xxxxxxxxx باشد')

/**
 * Password validation
 */
export const PasswordSchema = z
  .string()
  .min(6, 'رمز عبور باید حداقل 6 کاراکتر باشد')
  .max(100, 'رمز عبور نمی‌تواند بیشتر از 100 کاراکتر باشد')

/**
 * Email validation
 */
export const EmailSchema = z.string().email('ایمیل نامعتبر است').optional()

/**
 * User Registration Schema
 */
export const RegisterUserSchema = z.object({
  phone: PhoneSchema,
  password: PasswordSchema,
  firstName: z
    .string()
    .min(2, 'نام باید حداقل 2 کاراکتر باشد')
    .max(50)
    .optional(),
  lastName: z
    .string()
    .min(2, 'نام خانوادگی باید حداقل 2 کاراکتر باشد')
    .max(50)
    .optional(),
  email: EmailSchema
})

export type RegisterUserInput = z.infer<typeof RegisterUserSchema>

/**
 * User Login Schema
 */
export const LoginUserSchema = z.object({
  phone: PhoneSchema,
  password: z.string().min(1, 'رمز عبور الزامی است')
})

export type LoginUserInput = z.infer<typeof LoginUserSchema>

/**
 * Update User Schema
 */
export const UpdateUserSchema = z.object({
  firstName: z.string().min(2).max(50).optional(),
  lastName: z.string().min(2).max(50).optional(),
  email: EmailSchema
})

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>
