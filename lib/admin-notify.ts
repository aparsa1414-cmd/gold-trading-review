import { toast } from '@/hooks/use-toast'
import { handleErrorWithRetry } from '@/lib/error-handler-ux'

type ApiContext =
  | 'settings'
  | 'settings.debtMode'
  | 'settings.media'
  | 'admin.requests'
  | 'admin.notifications'
  | 'generic'

function resolveContextLabel(context: ApiContext): string {
  switch (context) {
    case 'settings':
      return 'تنظیمات سامانه'
    case 'settings.debtMode':
      return 'روش محاسبه بدهی'
    case 'settings.media':
      return 'فایل‌های برندینگ'
    case 'admin.requests':
      return 'درخواست‌های مشتریان'
    case 'admin.notifications':
      return 'اعلان‌های ادمین'
    default:
      return 'عملیات'
  }
}

export function showAdminApiSuccess(
  context: ApiContext,
  customMessage?: string
) {
  const base = resolveContextLabel(context)
  toast({
    title: 'موفق',
    description: customMessage || `${base} با موفقیت انجام شد`,
    variant: 'success'
  })
}

export function showAdminSessionExpired() {
  toast({
    title: 'پایان نشست',
    description: 'نشست ادمین شما منقضی شده است. لطفاً دوباره وارد شوید.',
    variant: 'destructive'
  })
  if (typeof window !== 'undefined') {
    window.location.href = '/auth/admin'
  }
}

export function showAdminApiError(
  context: ApiContext,
  error: unknown,
  options?: {
    onRetry?: () => void | Promise<void>
    retryLabel?: string
    status?: number
  }
) {
  const base = resolveContextLabel(context)

  // وضعیت‌های متداول را به پیام فارسی قابل‌فهم تبدیل می‌کنیم
  if (options?.status === 401) {
    showAdminSessionExpired()
    return
  }

  let friendlyPrefix = `${base} با خطا مواجه شد`
  if (options?.status === 403) {
    toast({
      title: 'عدم دسترسی',
      description: `${friendlyPrefix}؛ شما دسترسی لازم برای این عملیات را ندارید.`,
      variant: 'destructive'
    })
    return
  }

  if (options?.status === 429) {
    toast({
      title: 'محدودیت درخواست',
      description:
        'تعداد درخواست‌ها زیاد است؛ لطفاً کمی صبر کنید و دوباره تلاش کنید.',
      variant: 'destructive'
    })
    return
  }

  if (options?.status === 410) {
    toast({
      title: 'منقضی شد',
      description:
        'زمان اعتبار این درخواست به پایان رسیده است (۵ دقیقه). لطفاً لیست درخواست‌ها را بروزرسانی کنید.',
      variant: 'destructive'
    })
    return
  }

  const { message, action } = handleErrorWithRetry(error, {
    onRetry: options?.onRetry,
    retryLabel: options?.retryLabel
  })

  toast({
    title: 'خطا',
    description: `${friendlyPrefix}: ${message}`,
    variant: 'destructive',
    action
  })
}
