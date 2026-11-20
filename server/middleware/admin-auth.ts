
import {
  createError,
  defineEventHandler,
  getRequestURL,
} from 'h3'

export default defineEventHandler(async (event) => {
  const pathname = getRequestURL(event).pathname

  // فقط درخواست‌های API مدیریت بررسی می‌شوند
  if (!pathname.startsWith('/api/admin/')) {
    return
  }

  // مسیر ورود باید بدون نشست هم قابل دسترسی باشد
  if (pathname === '/api/admin/login') {
    return
  }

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
