import { createError } from 'h3'
import type { H3Event } from 'h3'

/**
 * دریافت هزینه ثابت ارسال از تنظیمات سرور
 *
 * - Development: اگر تنظیم نشده باشد، صفر برمی‌گرداند
 * - Production: اگر تنظیم نشده یا نامعتبر باشد، خطای 500
 *
 * @param event - درخواست H3
 * @returns هزینه ارسال به‌صورت عدد صحیح غیرمنفی
 * @throws 500 اگر در Production تنظیم نشده یا نامعتبر باشد
 */
export function getShippingCost(event: H3Event): number {
  const config = useRuntimeConfig(event)
  const raw = config.public.shippingCost

  // بررسی خالی بودن مقدار
  const isEmpty =
    raw === undefined ||
    raw === null ||
    raw === '' ||
    (typeof raw === 'string' && raw.trim() === '')

  // در Development: اگر خالی است، صفر برگردان
  if (import.meta.dev) {
    if (isEmpty) {
      return 0
    }

    const parsed = Number(raw)

    if (!Number.isSafeInteger(parsed) || parsed < 0) {
      return 0
    }

    return parsed
  }

  // در Production: اگر تنظیم نشده → خطا
  if (isEmpty) {
    throw createError({
      statusCode: 500,
      statusMessage:
        'هزینه ارسال تنظیم نشده است. لطفاً NUXT_PUBLIC_SHIPPING_COST را تنظیم کنید.',
    })
  }

  // تبدیل امن از string به number
  const parsed = Number(raw)

  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw createError({
      statusCode: 500,
      statusMessage:
        'هزینه ارسال نامعتبر است. باید عدد صحیح و غیرمنفی باشد.',
    })
  }

  return parsed
}