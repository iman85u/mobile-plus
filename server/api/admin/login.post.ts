
import {
  createError,
  defineEventHandler,
  readBody,
} from 'h3'

interface LoginBody {
  username?: unknown
  password?: unknown
}

export default defineEventHandler(async (event) => {
  // دریافت تنظیمات محرمانه سرور
  const config = useRuntimeConfig(event)

  // دریافت اطلاعات فرم ورود
  const body = await readBody<LoginBody>(event)

  // بررسی تنظیم بودن اطلاعات مدیر
  if (!config.adminUsername || !config.adminPassword) {
    throw createError({
      statusCode: 500,
      statusMessage: 'اطلاعات مدیر در تنظیمات سرور تعریف نشده است.',
    })
  }

  // اعتبارسنجی ورودی‌ها
  if (
    !body ||
    typeof body.username !== 'string' ||
    typeof body.password !== 'string' ||
    body.username.length > 100 ||
    body.password.length > 200
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات ورود نامعتبر است.',
    })
  }

  // بررسی نام کاربری و رمز عبور
  const isValid =
    body.username === config.adminUsername &&
    body.password === config.adminPassword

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
