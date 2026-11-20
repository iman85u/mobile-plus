import {
  createError,
  defineEventHandler,
  readBody,
} from 'h3'

import { isHashValid, verifyPassword } from '#server/utils/password'

interface LoginBody {
  username?: unknown
  password?: unknown
}

export default defineEventHandler(async (event) => {
  // دریافت تنظیمات محرمانه سرور
  const config = useRuntimeConfig(event)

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