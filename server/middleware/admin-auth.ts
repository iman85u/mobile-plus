
import {
  createError,
  defineEventHandler,
  getRequestURL,
} from 'h3'

import { validateOrigin } from '#server/utils/request-guard'

export default defineEventHandler(async (event) => {
  const pathname = getRequestURL(event).pathname

  // فقط درخواست‌های API مدیریت بررسی می‌شوند
  if (!pathname.startsWith('/api/admin/')) {
    return
  }

  // مسیر ورود باید بدون نشست هم قابل دسترسی باشد
  // اما همچنان باید بررسی Origin شود (جلوگیری از CSRF روی Login)
  if (pathname === '/api/admin/login') {
    // بررسی Origin برای درخواست‌های تغییردهنده (POST)
    validateOrigin(event)
    return
  }

  // بررسی Origin برای تمام درخواست‌های تغییردهنده
  validateOrigin(event)

  // بررسی نشست کاربر
  const session = await requireUserSession(event)

  // بررسی نقش مدیر
  if (session.user.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: 'شما اجازه دسترسی به این بخش را ندارید.',
    })
  }
})
