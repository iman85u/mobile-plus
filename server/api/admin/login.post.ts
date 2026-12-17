import {
  createError,
  defineEventHandler,
  readBody,
} from 'h3'

import { isHashValid, verifyPassword } from '#server/utils/password'
import {
  getClientIP,
  checkRateLimit,
  resetRateLimit,
  cleanupExpiredRateLimits,
} from '#server/utils/rate-limit'
import { validateContentType } from '#server/utils/request-guard'

interface LoginBody {
  username?: unknown
  password?: unknown
}

export default defineEventHandler(async (event) => {
  // بررسی Content-Type برای APIهای JSON
  validateContentType(event)

  // دریافت تنظیمات محرمانه سرور
  const config = useRuntimeConfig(event)

  // دریافت IP درخواست‌کننده
  const clientIP = getClientIP(event)

  // بررسی Rate Limit
  const rateLimit = await checkRateLimit(clientIP)
  if (rateLimit.error) {
    // Fail Closed: خطای دیتابیس – سرویس در دسترس نیست
    throw createError({
      statusCode: 503,
      statusMessage: 'سرویس احراز هویت موقتاً در دسترس نیست. لطفاً بعداً تلاش کنید.',
    })
  }
  if (!rateLimit.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً بعداً تلاش کنید.',
    })
  }

  // پاک‌سازی فرصت‌طلبانه رکوردهای منقضی (۱٪ احتمال) — بدون تأثیر بر ورود
  if (Math.random() < 0.01) {
    try {
      await cleanupExpiredRateLimits()
    } catch {
      // خطای پاک‌سازی نباید ورود را مختل کند
    }
  }

  // دریافت اطلاعات فرم ورود
  const body = await readBody<LoginBody>(event)

  // Fail Closed: اگر هش تعریف نشده یا نامعتبر باشد، ورود ممکن نیست
  if (!isHashValid(config.adminPasswordHash)) {
    throw createError({
      statusCode: 500,
      statusMessage: 'سیستم احراز هویت پیکربندی نشده است. لطفاً هش رمز را تنظیم کنید.',
    })
  }

  // بررسی نام کاربری
  if (
    !body ||
    typeof body.username !== 'string' ||
    body.username.length > 100 ||
    body.username !== config.adminUsername
  ) {
    throw createError({
      statusCode: 401,
      statusMessage: 'نام کاربری یا رمز عبور اشتباه است.',
    })
  }

  // بررسی رمز عبور با argon2
  let isValid: boolean
  try {
    isValid = await verifyPassword(
      typeof body.password === 'string' ? body.password : '',
      config.adminPasswordHash
    )
  } catch {
    // خطای داخلی رمزنگاری - پیام عمومی به کاربر
    throw createError({
      statusCode: 500,
      statusMessage: 'خطا در بررسی اطلاعات ورود.',
    })
  }

  if (!isValid) {
    throw createError({
      statusCode: 401,
      statusMessage: 'نام کاربری یا رمز عبور اشتباه است.',
    })
  }

  // ورود موفق – پاک کردن شمارنده Rate Limit
  await resetRateLimit(clientIP)

  // ایجاد نشست مدیر
  await setUserSession(event, {
    user: {
      username: config.adminUsername,
      role: 'admin',
    },
  })

  // پاسخ موفقیت
  return {
    success: true,
    message: 'ورود مدیر با موفقیت انجام شد.',
  }
})