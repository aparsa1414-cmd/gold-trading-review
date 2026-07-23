// مدیریت پترن‌های پیامکی سامانه هوشمند نیشابوری

export type SmsTemplate = {
  id: string
  name: string
  pattern: string
  description: string
  variables: string[]
  enabled: boolean
}

export const SMS_TEMPLATES: Record<string, SmsTemplate> = {
  // احراز هویت و ثبت‌نام
  USER_REGISTRATION: {
    id: 'USER_REGISTRATION',
    name: 'اطلاعات کاربری جدید',
    pattern: `همکار گرامی %name%
اطلاعات کاربری شما در سامانه آبشده نیشابوری به شرح زیر می باشد:
نام کاربری: %username%
رمز عبور: %password%
لینک ورود شما:
NeyshaburiGold.ir/auth/signin
سامانه هوشمند نیشابوری`,
    description: 'ارسال اطلاعات کاربری برای کاربران جدید',
    variables: ['name', 'username', 'password'],
    enabled: true
  },

  LOGIN_VERIFICATION: {
    id: 'LOGIN_VERIFICATION',
    name: 'کد تایید ورود',
    pattern: `همکار گرامی %name%
کد تایید ورود شما %code% می‌باشد.
سامانه هوشمند نیشابوری`,
    description: 'برای تایید شماره موبایل و ورود به سیستم',
    variables: ['name', 'code'],
    enabled: true
  },

  PASSWORD_RECOVERY: {
    id: 'PASSWORD_RECOVERY',
    name: 'کد بازیابی رمز عبور',
    pattern: `همکار گرامی %name%
کد بازیابی رمز عبور شما %code% می‌باشد.
سامانه هوشمند نیشابوری`,
    description: 'برای بازیابی رمز عبور فراموش شده',
    variables: ['name', 'code'],
    enabled: true
  },

  // معاملات طلا
  TRADE_BUY_REQUEST: {
    id: 'TRADE_BUY_REQUEST',
    name: 'تایید درخواست خرید',
    pattern: `همکار گرامی،
درخواست خرید %quantity% %unit% %product_name%
با مظنه %price% تومان
و مبلغ کل %total_amount% تومان
با موفقیت ثبت شد.
سامانه هوشمند نیشابوری`,
    description: 'تایید ثبت درخواست خرید',
    variables: ['quantity', 'unit', 'product_name', 'price', 'total_amount'],
    enabled: true
  },

  TRADE_SELL_REQUEST: {
    id: 'TRADE_SELL_REQUEST',
    name: 'تایید درخواست فروش',
    pattern: `همکار گرامی،
درخواست فروش %quantity% %unit% %product_name%
با مظنه %price% تومان
و مبلغ کل %total_amount% تومان
با موفقیت ثبت شد.
سامانه هوشمند نیشابوری`,
    description: 'تایید ثبت درخواست فروش',
    variables: ['quantity', 'unit', 'product_name', 'price', 'total_amount'],
    enabled: true
  },

  TRADE_BUY_EXECUTED: {
    id: 'TRADE_BUY_EXECUTED',
    name: 'اجرای معامله خرید',
    pattern: `همکار گرامی %name%
خرید %quantity% %unit% %product_name%
با مظنه %price% تومان
و مبلغ کل %total_amount% تومان
با موفقیت انجام شد.
شماره معامله: %trade_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی اجرای معامله خرید',
    variables: [
      'name',
      'quantity',
      'unit',
      'product_name',
      'price',
      'total_amount',
      'trade_id'
    ],
    enabled: true
  },

  TRADE_SELL_EXECUTED: {
    id: 'TRADE_SELL_EXECUTED',
    name: 'اجرای معامله فروش',
    pattern: `همکار گرامی %name%
فروش %quantity% %unit% %product_name%
با مظنه %price% تومان
و مبلغ کل %total_amount% تومان
با موفقیت انجام شد.
شماره معامله: %trade_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی اجرای معامله فروش',
    variables: [
      'name',
      'quantity',
      'unit',
      'product_name',
      'price',
      'total_amount',
      'trade_id'
    ],
    enabled: true
  },

  TRADE_REJECTED: {
    id: 'TRADE_REJECTED',
    name: 'رد معامله',
    pattern: `همکار گرامی %name%
درخواست %trade_type% %quantity% %unit% %product_name%
رد شد.
دلیل: %reason%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی رد معامله',
    variables: [
      'name',
      'trade_type',
      'quantity',
      'unit',
      'product_name',
      'reason'
    ],
    enabled: true
  },

  // تراکنش‌های مالی
  DEPOSIT_REQUESTED: {
    id: 'DEPOSIT_REQUESTED',
    name: 'درخواست واریز ثبت شد',
    pattern: `همکار گرامی %name%
درخواست واریز %amount% تومان
با موفقیت ثبت شد.
شماره درخواست: %request_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی ثبت درخواست واریز',
    variables: ['name', 'amount', 'request_id'],
    enabled: true
  },

  DEPOSIT_APPROVED: {
    id: 'DEPOSIT_APPROVED',
    name: 'تایید درخواست واریز',
    pattern: `همکار گرامی %name%
درخواست واریز %amount% تومان
با موفقیت تایید شد.
شماره تراکنش: %transaction_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی تایید درخواست واریز',
    variables: ['name', 'amount', 'transaction_id'],
    enabled: true
  },

  DEPOSIT_REJECTED: {
    id: 'DEPOSIT_REJECTED',
    name: 'رد درخواست واریز',
    pattern: `همکار گرامی %name%
درخواست واریز %amount% تومان
رد شد.
دلیل: %reason%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی رد درخواست واریز',
    variables: ['name', 'amount', 'reason'],
    enabled: true
  },

  WITHDRAWAL_REQUESTED: {
    id: 'WITHDRAWAL_REQUESTED',
    name: 'درخواست برداشت ثبت شد',
    pattern: `همکار گرامی %name%
درخواست برداشت %amount% تومان
با موفقیت ثبت شد.
شماره درخواست: %request_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی ثبت درخواست برداشت',
    variables: ['name', 'amount', 'request_id'],
    enabled: true
  },

  WITHDRAWAL_APPROVED: {
    id: 'WITHDRAWAL_APPROVED',
    name: 'تایید درخواست برداشت',
    pattern: `همکار گرامی %name%
درخواست برداشت %amount% تومان
با موفقیت تایید شد.
شماره تراکنش: %transaction_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی تایید درخواست برداشت',
    variables: ['name', 'amount', 'transaction_id'],
    enabled: true
  },

  WITHDRAWAL_REJECTED: {
    id: 'WITHDRAWAL_REJECTED',
    name: 'رد درخواست برداشت',
    pattern: `همکار گرامی %name%
درخواست برداشت %amount% تومان
رد شد.
دلیل: %reason%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی رد درخواست برداشت',
    variables: ['name', 'amount', 'reason'],
    enabled: true
  },

  TRANSFER_INITIATED: {
    id: 'TRANSFER_INITIATED',
    name: 'حواله ارسال شد',
    pattern: `همکار گرامی %name%
حواله %amount% تومان به %recipient%
با موفقیت ارسال شد.
شماره حواله: %transfer_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی ارسال حواله',
    variables: ['name', 'amount', 'recipient', 'transfer_id'],
    enabled: true
  },

  TRANSFER_RECEIVED: {
    id: 'TRANSFER_RECEIVED',
    name: 'حواله دریافت شد',
    pattern: `همکار گرامی %name%
حواله %amount% تومان از %sender%
دریافت شد.
شماره حواله: %transfer_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی دریافت حواله',
    variables: ['name', 'amount', 'sender', 'transfer_id'],
    enabled: true
  },

  TRANSFER_APPROVED: {
    id: 'TRANSFER_APPROVED',
    name: 'تایید حواله',
    pattern: `همکار گرامی %name%
حواله %amount% تومان به %recipient%
با موفقیت انجام شد.
شماره تراکنش: %transaction_id%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی تایید حواله',
    variables: ['name', 'amount', 'recipient', 'transaction_id'],
    enabled: true
  },

  // اعلان‌های سیستم
  PRICE_CHANGE: {
    id: 'PRICE_CHANGE',
    name: 'اعلان تغییر قیمت',
    pattern: `همکار گرامی %name%
قیمت %product_name% به %new_price% تومان
تغییر کرد.
آخرین به‌روزرسانی: %time%
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی تغییر قیمت محصولات',
    variables: ['name', 'product_name', 'new_price', 'time'],
    enabled: false // غیرفعال - نباید خودکار ارسال شود
  },

  MAINTENANCE_NOTICE: {
    id: 'MAINTENANCE_NOTICE',
    name: 'اعلان تعمیرات سیستم',
    pattern: `همکار گرامی %name%
سامانه در تاریخ %date%
از ساعت %start_time% تا %end_time%
در حال تعمیرات خواهد بود.
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی تعمیرات سیستم',
    variables: ['name', 'date', 'start_time', 'end_time'],
    enabled: true
  },

  GENERAL_ANNOUNCEMENT: {
    id: 'GENERAL_ANNOUNCEMENT',
    name: 'اعلان عمومی',
    pattern: `همکار گرامی %name%
%message%
سامانه هوشمند نیشابوری`,
    description: 'ارسال پیام‌های عمومی به کاربران',
    variables: ['name', 'message'],
    enabled: true
  },

  // امنیتی
  SECURITY_ALERT: {
    id: 'SECURITY_ALERT',
    name: 'هشدار ورود غیرمجاز',
    pattern: `همکار گرامی %name%
ورود غیرمجاز از IP %ip%
در تاریخ %date% ساعت %time%
شناسایی شد.
در صورت عدم اطلاع، فوراً با ما تماس بگیرید.
سامانه هوشمند نیشابوری`,
    description: 'هشدار امنیتی برای ورودهای مشکوک',
    variables: ['name', 'ip', 'date', 'time'],
    enabled: true
  },

  PASSWORD_CHANGED: {
    id: 'PASSWORD_CHANGED',
    name: 'تغییر رمز عبور',
    pattern: `همکار گرامی %name%
رمز عبور حساب شما در تاریخ %date%
ساعت %time% تغییر کرد.
در صورت عدم اطلاع، فوراً با ما تماس بگیرید.
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی تغییر رمز عبور',
    variables: ['name', 'date', 'time'],
    enabled: true
  },

  ACCOUNT_LOCKED: {
    id: 'ACCOUNT_LOCKED',
    name: 'قفل شدن حساب',
    pattern: `همکار گرامی %name%
حساب شما به دلیل %reason%
قفل شده است.
برای رفع قفل با پشتیبانی تماس بگیرید.
سامانه هوشمند نیشابوری`,
    description: 'اطلاع‌رسانی قفل شدن حساب',
    variables: ['name', 'reason'],
    enabled: true
  },

  // سایر
  LOW_BALANCE_REMINDER: {
    id: 'LOW_BALANCE_REMINDER',
    name: 'یادآوری موجودی کم',
    pattern: `همکار گرامی %name%
موجودی حساب شما %balance% تومان است.
برای ادامه معاملات، لطفاً حساب خود را شارژ کنید.
سامانه هوشمند نیشابوری`,
    description: 'یادآوری موجودی کم',
    variables: ['name', 'balance'],
    enabled: false // غیرفعال - نباید خودکار ارسال شود
  },

  PROFILE_UPDATED: {
    id: 'PROFILE_UPDATED',
    name: 'تایید تغییر اطلاعات',
    pattern: `همکار گرامی %name%
تغییر اطلاعات حساب شما
تایید شد.
در صورت عدم اطلاع، فوراً با ما تماس بگیرید.
سامانه هوشمند نیشابوری`,
    description: 'تایید تغییر اطلاعات کاربر',
    variables: ['name'],
    enabled: true
  }
}

// تابع برای تولید پیام از پترن
export function generateSmsMessage(
  templateId: string,
  variables: Record<string, string | number>
): string {
  const template = SMS_TEMPLATES[templateId]
  if (!template) {
    throw new Error(`Template ${templateId} not found`)
  }

  if (!template.enabled) {
    throw new Error(`Template ${templateId} is disabled`)
  }

  let message = template.pattern

  // جایگزینی متغیرها
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `%${key}%`
    message = message.replace(new RegExp(placeholder, 'g'), String(value))
  }

  return message
}

// تابع برای بررسی وجود متغیرهای لازم
export function validateTemplateVariables(
  templateId: string,
  variables: Record<string, any>
): boolean {
  const template = SMS_TEMPLATES[templateId]
  if (!template) return false

  return template.variables.every((variable) => variable in variables)
}

// تابع برای دریافت لیست پترن‌های فعال
export function getEnabledTemplates(): SmsTemplate[] {
  return Object.values(SMS_TEMPLATES).filter((template) => template.enabled)
}

// تابع برای فعال/غیرفعال کردن پترن
export function toggleTemplate(templateId: string, enabled: boolean): void {
  const template = SMS_TEMPLATES[templateId]
  if (template) {
    template.enabled = enabled
  }
}

// تابع کمکی برای تبدیل واحدها
export function formatUnit(unit: string): string {
  const unitMap: Record<string, string> = {
    GRAM: 'گرم',
    KILOGRAM: 'کیلوگرم',
    OUNCE: 'اونس',
    POUND: 'پوند',
    PIECE: 'عدد',
    METER: 'متر',
    CENTIMETER: 'سانتی‌متر',
    MILLIMETER: 'میلی‌متر',
    LITER: 'لیتر',
    MILLILITER: 'میلی‌لیتر',
    SQUARE_METER: 'متر مربع',
    CUBIC_METER: 'متر مکعب'
  }
  return unitMap[unit.toUpperCase()] || unit
}

// تابع کمکی برای فرمت کردن نام محصول
export function formatProductName(productName: string): string {
  // اگر نام محصول خالی است، نام پیش‌فرض استفاده کن
  if (!productName || productName.trim() === '') {
    return 'محصول'
  }
  return productName.trim()
}
