import {
  createError,
  getRequestHeader,
  getRequestURL,
} from 'h3'
import type { H3Event } from 'h3'

/**
 * متدهای تغییردهنده اطلاعات که باید بررسی Origin شوند
 */
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * دامنه‌های محلی مجاز در Development
 * بدون اتکا به x-forwarded-proto یا x-forwarded-host
 */
const DEV_LOCAL_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '[::1]',
])

const DEV_LOCAL_PROTOCOLS = new Set(['http', 'https'])

/**
 * استخراج Origin معتبر پروژه
 *
 * - Production: از NUXT_APP_ORIGIN استفاده می‌کند
 * - Development: در نبود NUXT_APP_ORIGIN، localhost/127.0.0.1 را می‌پذیرد
 *
 * @returns Origin معتبر به‌صورت string
 * @throws 500 اگر در Production تنظیم نشده باشد
 */
export function getValidOrigin(event: H3Event): string {
  const config = useRuntimeConfig(event)

  // اگر NUXT_APP_ORIGIN تنظیم شده، همان استفاده می‌شود
  if (config.appOrigin && typeof config.appOrigin === 'string' && config.appOrigin.trim()) {
    return config.appOrigin.trim().replace(/\/$/, '')
  }

  // در Development: از localhost استفاده کن
  if (import.meta.dev) {
    // از host هدر واقعی استفاده کن (قابل جعل نیست توسط مرورگر)
    // بدون x-forwarded-proto و x-forwarded-host
    const url = getRequestURL(event, { xForwardedHost: false, xForwardedProto: false })
    const hostname = url.hostname

    if (DEV_LOCAL_HOSTS.has(hostname)) {
      return url.origin
    }

    // اگر hostname محلی نیست اما در dev هستیم، از localhost پیش‌فرض استفاده کن
    return `http://localhost:${url.port || '3000'}`
  }

  // در Production بدون NUXT_APP_ORIGIN → خطای پیکربندی
  throw createError({
    statusCode: 500,
    statusMessage: 'تنظیمات امنیتی ناقص است. لطفاً NUXT_APP_ORIGIN را تنظیم کنید.',
  })
}

/**
 * بررسی Origin یا Referer درخواست تغییردهنده
 *
 * - Origin موجود: باید دقیقاً با Origin معتبر برابر باشد
 * - Origin == "null": رد شود
 * - Origin ناموجود: Referer بررسی شود
 * - هر دو ناموجود: رد شود
 * - Origin نامعتبر: Referer بررسی **نمی‌شود** (جلوگیری از دور زدن)
 *
 * @throws 403 اگر منبع درخواست معتبر نباشد
 */
export function validateOrigin(event: H3Event): void {
  // فقط متدهای تغییردهنده بررسی شوند
  if (!MUTATING_METHODS.has(event.method)) {
    return
  }

  const validOrigin = getValidOrigin(event)

  // ۱. بررسی Origin هدر
  const origin = getRequestHeader(event, 'origin')

  if (origin !== undefined) {
    // Origin == "null" → رد شود
    if (origin === 'null') {
      throw createError({
        statusCode: 403,
        statusMessage: 'منبع درخواست نامعتبر است.',
      })
    }

    // مقایسه دقیق با URL استاندارد
    try {
      const originUrl = new URL(origin)
      const validUrl = new URL(validOrigin)

      if (originUrl.origin === validUrl.origin) {
        return // ✅ Origin معتبر
      }
    } catch {
      // Origin نامعتبر (JSON parse error)
    }

    // Origin موجود اما نامعتبر → Referer را بررسی نکن (جلوگیری از دور زدن)
    throw createError({
      statusCode: 403,
      statusMessage: 'منبع درخواست نامعتبر است.',
    })
  }

  // ۲. Origin ناموجود → Referer را بررسی کن
  const referer = getRequestHeader(event, 'referer')

  if (referer !== undefined && referer !== '') {
    try {
      const refererUrl = new URL(referer)
      const validUrl = new URL(validOrigin)

      // مقایسه دقیق origin (نه includes یا hostname)
      if (refererUrl.origin === validUrl.origin) {
        return // ✅ Referer معتبر
      }
    } catch {
      // Referer نامعتبر
    }
  }

  // ۳. هر دو ناموجود یا نامعتبر → رد شود
  throw createError({
    statusCode: 403,
    statusMessage: 'منبع درخواست نامعتبر است. لطفاً از طریق سایت اصلی اقدام کنید.',
  })
}

/**
 * بررسی Content-Type برای APIهای JSON و multipart
 *
 * - application/json → ✅
 * - application/json; charset=utf-8 → ✅
 * - multipart/form-data; boundary=... → ✅ (با requireBoundary)
 * - multipart/form-data بدون boundary → 400 (با requireBoundary)
 * - text/plain, application/x-www-form-urlencoded,بدون Content-Type → 415
 *
 * @param event - درخواست H3
 * @param expectedType - نوع Media Type مورد انتظار (پیش‌فرض: application/json)
 * @param requireBoundary - آیا پارامتر boundary برای multipart/form-data الزامی است؟
 * @throws 415 اگر Content-Type نامعتبر باشد
 * @throws 400 اگر boundary در multipart/form-data وجود نداشته باشد
 */
export function validateContentType(
  event: H3Event,
  expectedType: string = 'application/json',
  requireBoundary: boolean = false,
): void {
  const contentType = getRequestHeader(event, 'content-type')

  if (!contentType) {
    throw createError({
      statusCode: 415,
      statusMessage: 'نوع محتوای درخواست نامعتبر است.',
    })
  }

  // استخراج دقیق media type (بدون charset و پارامترهای دیگر)
  const mediaType = (contentType.split(';')[0] ?? '').trim().toLowerCase()

  if (mediaType !== expectedType.toLowerCase()) {
    throw createError({
      statusCode: 415,
      statusMessage: `نوع محتوای درخواست نامعتبر است. انتظار می‌رود ${expectedType} باشد.`,
    })
  }

  // بررسی وجود boundary برای multipart/form-data
  if (requireBoundary && mediaType === 'multipart/form-data') {
    const boundaryMatch = /;\s*boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType)
    const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2]

    if (!boundary || boundary.trim() === '') {
      throw createError({
        statusCode: 400,
        statusMessage: 'Content-Type multipart/form-data فاقد boundary معتبر است.',
      })
    }
  }
}