import { NextRequest, NextResponse } from 'next/server'

// Validation rules for transactions
export const TRANSACTION_VALIDATION = {
  MIN_AMOUNT: 1000, // حداقل 1000 تومان
  MAX_AMOUNT: 100000000, // حداکثر 100 میلیون تومان
  MIN_QUANTITY: 0.001, // حداقل 0.001 گرم
  MAX_QUANTITY: 10000, // حداکثر 10 کیلوگرم
  MIN_PRICE: 1000, // حداقل 1000 تومان
  MAX_PRICE: 100000000 // حداکثر 100 میلیون تومان
}

export interface ValidationResult {
  isValid: boolean
  errors: string[]
}

// Validate transaction amount
export function validateTransactionAmount(amount: number): ValidationResult {
  const errors: string[] = []

  if (amount <= 0) {
    errors.push('مبلغ باید مثبت باشد')
  }

  if (amount < TRANSACTION_VALIDATION.MIN_AMOUNT) {
    errors.push(
      `مبلغ باید حداقل ${TRANSACTION_VALIDATION.MIN_AMOUNT.toLocaleString('fa-IR')} تومان باشد`
    )
  }

  if (amount > TRANSACTION_VALIDATION.MAX_AMOUNT) {
    errors.push(
      `مبلغ نمی‌تواند بیش از ${TRANSACTION_VALIDATION.MAX_AMOUNT.toLocaleString('fa-IR')} تومان باشد`
    )
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// Validate trade quantity
export function validateTradeQuantity(quantity: number): ValidationResult {
  const errors: string[] = []

  if (quantity <= 0) {
    errors.push('مقدار باید مثبت باشد')
  }

  if (quantity < TRANSACTION_VALIDATION.MIN_QUANTITY) {
    errors.push(
      `مقدار باید حداقل ${TRANSACTION_VALIDATION.MIN_QUANTITY} گرم باشد`
    )
  }

  if (quantity > TRANSACTION_VALIDATION.MAX_QUANTITY) {
    errors.push(
      `مقدار نمی‌تواند بیش از ${TRANSACTION_VALIDATION.MAX_QUANTITY.toLocaleString('fa-IR')} گرم باشد`
    )
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// Validate trade price
export function validateTradePrice(price: number): ValidationResult {
  const errors: string[] = []

  if (price <= 0) {
    errors.push('قیمت باید مثبت باشد')
  }

  if (price < TRANSACTION_VALIDATION.MIN_PRICE) {
    errors.push(
      `قیمت باید حداقل ${TRANSACTION_VALIDATION.MIN_PRICE.toLocaleString('fa-IR')} تومان باشد`
    )
  }

  if (price > TRANSACTION_VALIDATION.MAX_PRICE) {
    errors.push(
      `قیمت نمی‌تواند بیش از ${TRANSACTION_VALIDATION.MAX_PRICE.toLocaleString('fa-IR')} تومان باشد`
    )
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// Validate total trade value
export function validateTradeValue(
  quantity: number,
  price: number
): ValidationResult {
  const errors: string[] = []
  const totalValue = quantity * price

  if (totalValue > TRANSACTION_VALIDATION.MAX_AMOUNT) {
    errors.push(
      `مبلغ کل معامله نمی‌تواند بیش از ${TRANSACTION_VALIDATION.MAX_AMOUNT.toLocaleString('fa-IR')} تومان باشد`
    )
  }

  if (totalValue < TRANSACTION_VALIDATION.MIN_AMOUNT) {
    errors.push(
      `مبلغ کل معامله باید حداقل ${TRANSACTION_VALIDATION.MIN_AMOUNT.toLocaleString('fa-IR')} تومان باشد`
    )
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// Check for suspicious patterns
export function detectSuspiciousTransaction(data: any): ValidationResult {
  const errors: string[] = []

  // Check for admin user creating transactions
  if (
    (data.userId && data.userId.includes('admin')) ||
    (data.userId && data.userId.includes('Admin'))
  ) {
    errors.push('کاربر ادمین نمی‌تواند درخواست معامله ایجاد کند')
  }

  // Check for round numbers (potential fake data)
  if (data.amount && data.amount % 1000000 === 0 && data.amount > 10000000) {
    errors.push('مبلغ مشکوک: عدد گرد بزرگ')
  }

  // Check for negative amounts
  if (data.amount && data.amount < 0) {
    errors.push('مبلغ نمی‌تواند منفی باشد')
  }

  // Check for zero amounts
  if (data.amount === 0 || data.quantity === 0) {
    errors.push('مبلغ و مقدار نمی‌توانند صفر باشند')
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// Middleware for transaction validation
export function withTransactionValidation(handler: Function) {
  return async (req: NextRequest, ...args: any[]) => {
    try {
      const body = await req.json()

      // Validate transaction data
      const validationErrors: string[] = []

      // Validate amount if present
      if (body.amount !== undefined) {
        const amountValidation = validateTransactionAmount(body.amount)
        if (!amountValidation.isValid) {
          validationErrors.push(...amountValidation.errors)
        }
      }

      // Validate quantity if present
      if (body.quantity !== undefined) {
        const quantityValidation = validateTradeQuantity(body.quantity)
        if (!quantityValidation.isValid) {
          validationErrors.push(...quantityValidation.errors)
        }
      }

      // Validate price if present
      if (body.price !== undefined) {
        const priceValidation = validateTradePrice(body.price)
        if (!priceValidation.isValid) {
          validationErrors.push(...priceValidation.errors)
        }
      }

      // Validate trade value if both quantity and price present
      if (body.quantity !== undefined && body.price !== undefined) {
        const valueValidation = validateTradeValue(body.quantity, body.price)
        if (!valueValidation.isValid) {
          validationErrors.push(...valueValidation.errors)
        }
      }

      // Detect suspicious patterns
      const suspiciousValidation = detectSuspiciousTransaction(body)
      if (!suspiciousValidation.isValid) {
        validationErrors.push(...suspiciousValidation.errors)
      }

      // Return validation errors if any
      if (validationErrors.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            error: 'validation_failed',
            message: 'داده‌های ورودی نامعتبر',
            details: validationErrors
          },
          { status: 400 }
        )
      }

      // Continue with handler if validation passes
      return await handler(req, ...args)
    } catch (error) {
      console.error('Transaction validation error:', error)
      return NextResponse.json(
        {
          ok: false,
          error: 'validation_error',
          message: 'خطا در اعتبارسنجی داده‌ها'
        },
        { status: 500 }
      )
    }
  }
}
