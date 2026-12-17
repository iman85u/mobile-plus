import { createError } from 'h3'

/**
 * بررسی نشست مدیر – تابع مشترک برای تمام APIهای مدیریتی
 *
 * - بدون Session → 401
 * - نقش نامعتبر → 403
 * - مدیر مجاز → Session برگردانده می‌شود
 *
 * استفاده:
 *   await requireAdminSession(event)
 */
export async function requireAdminSession(event: Parameters<typeof requireUserSession>[0]) {
  const session = await requireUserSession(event)

  const user = session.user as { role?: string } | undefined

  if (user?.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: 'شما اجازه دسترسی به این بخش را ندارید.',
    })
  }

  return session
}