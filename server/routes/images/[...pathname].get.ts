
import { getStorage } from '#server/utils/storage'
import {
  createError,
  defineEventHandler,
  getRouterParam,
  setHeader,
} from 'h3'

export default defineEventHandler(async (event) => {
  // دریافت مسیر تصویر
  const pathname = getRouterParam(event, 'pathname')

  // بررسی معتبر بودن مسیر
  if (
    !pathname ||
    !pathname.startsWith('products/') ||
    pathname.includes('..') ||
    pathname.includes('\\')
  ) {
    throw createError({
      statusCode: 404,
      statusMessage: 'تصویر موردنظر پیدا نشد.',
    })
  }

  // محدود کردن اجرای محتوای احتمالی تصویر
  setHeader(event, 'Content-Security-Policy', "default-src 'none'")
  setHeader(event, 'X-Content-Type-Options', 'nosniff')

  // دریافت و نمایش تصویر از Blob Storage
  return getStorage().serve(event, pathname)
})
