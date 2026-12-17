import { sql } from 'drizzle-orm'
import { getRequestHeader } from 'h3'
import { db } from '@nuxthub/db'

// تنظیمات Rate Limiting
const MAX_ATTEMPTS = 5
const WINDOW_MINUTES = 15
const WINDOW_SECONDS = WINDOW_MINUTES * 60

/**
 * بررسی معتبر بودن فرمت IP (IPv4 یا IPv6)
 */
function isValidIP(ip: string): boolean {
  // IPv4
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/
  const match4 = v4.exec(ip)
  if (match4) {
    return match4.slice(1).every((octet) => {
      const n = Number(octet)
      return n >= 0 && n <= 255
    })
  }
  // IPv6 (شامل farmتند با ::)
  if (ip.includes(':') && /^[0-9a-f:.]+$/i.test(ip)) {
    return true
  }
  return false
}

/**
 * استخراج IP واقعی درخواست‌کننده
 *
 * - اگر اتصال از loopback باشد (Tunnel محلی Cloudflare یا Development):
 *   هدر CF-Connecting-IP (که Cloudflare همیشه ست می‌کند) فقط در همین حالت
 *   و در صورت معتبر بودن قابل اعتماد است.
 * - در درخواست مستقیم محلی/Development (بدون هدر CF معتبر) رفتار قبلی حفظ
 *   می‌شود: همان IP سوکت loopback کلید می‌شود تا Rate Limiting مؤثر بماند.
 * - در درخواست مستقیم (غیرloopback) فقط IP سوکت واقعی استفاده می‌شود و
 *   هدرهای دلخواه کاربر (X-Forwarded-For / X-Real-IP) نادیده گرفته می‌شوند.
 * - در IP نامعتبر/ناشناخته یک کلید ثابت مشترک برگردانده می‌شود تا Rate
 *   Limiting بی‌اثر نشود (بدون کلید تصادفی در هر درخواست).
 */
export function getClientIP(event: any): string {
  const rawRemote = event.node?.req?.socket?.remoteAddress
  const remote = rawRemote ? String(rawRemote).replace(/^::ffff:/, '') : ''

  // فقط اتصال loopback می‌تواند Tunnel محلی Cloudflare یا Development باشد
  const isLoopback =
    remote === '127.0.0.1' || remote === '::1' || remote === 'localhost'

  if (isLoopback) {
    const cfHeader = getRequestHeader(event, 'cf-connecting-ip')
    if (cfHeader) {
      const ip = String(cfHeader).trim().replace(/^::ffff:/, '')
      if (isValidIP(ip)) {
        return ip
      }
    }
    // درخواست مستقیم محلی/Development بدون هدر CF معتبر:
    // همان IP سوکت loopback کلید می‌شود (رفتار قبلی، Rate Limiting مؤثر)
    return remote || '127.0.0.1'
  }

  // درخواست مستقیم غیرloopback: فقط IP سوکت واقعی (بدون اعتماد به هدر کاربر)
  if (remote && isValidIP(remote)) {
    return remote
  }

  // IP نامعتبر/ناشناخته: کلید ثابت مشترک تا Rate Limiting بی‌اثر نشود
  return 'unknown'
}

/**
 * بررسی و افزایش شمارنده Rate Limit برای یک IP
 * با استفاده از عملیات اتمیک PostgreSQL (INSERT ... ON CONFLICT)
 *
 * @returns { allowed: boolean, count: number, error: boolean }
 *          - allowed: false + error: false → Rate Limit exceeded (429)
 *          - allowed: false + error: true  → Database error (503)
 */
export async function checkRateLimit(ip: string): Promise<{ allowed: boolean; count: number; error: boolean }> {
  const key = `ratelimit:admin-login:${ip}`

  try {
    // عملیات اتمیک: درج یا افزایش شمارنده
    // اگر رکورد منقضی شده باشد، شمارنده ریست و پنجره جدید شروع می‌شود
    const result = await db.execute(sql`
      INSERT INTO rate_limits (key, count, expires_at)
      VALUES (${key}, 1, NOW() + INTERVAL '${sql.raw(String(WINDOW_SECONDS))} seconds')
      ON CONFLICT (key) DO UPDATE SET
        count = CASE
          WHEN rate_limits.expires_at <= NOW() THEN 1
          ELSE rate_limits.count + 1
        END,
        expires_at = CASE
          WHEN rate_limits.expires_at <= NOW()
          THEN NOW() + INTERVAL '${sql.raw(String(WINDOW_SECONDS))} seconds'
          ELSE rate_limits.expires_at
        END
      RETURNING count
    `)

    const row = result.rows[0] as Record<string, unknown> | undefined
    const count = typeof row?.count === 'number' ? row.count : 0

    // اگر شمارنده از حد مجاز بیشتر شد
    if (count > MAX_ATTEMPTS) {
      return { allowed: false, count, error: false }
    }

    return { allowed: true, count, error: false }
  } catch (error) {
    // Fail Closed: اگر دیتابیس در دسترس نباشد، ورود را مسدود کن
    console.error('[RateLimit] Database error, failing closed:', error)
    return { allowed: false, count: 0, error: true }
  }
}

/**
 * پاک کردن شمارنده Rate Limit برای یک IP (پس از ورود موفق)
 */
export async function resetRateLimit(ip: string): Promise<void> {
  const key = `ratelimit:admin-login:${ip}`

  try {
    await db.execute(sql`
      DELETE FROM rate_limits WHERE key = ${key}
    `)
  } catch (error) {
    console.error('[RateLimit] Failed to reset rate limit:', error)
  }
}

/**
 * پاک کردن رکوردهای منقضی شده (اختیاری – برای تمیز کردن دوره‌ای)
 */
export async function cleanupExpiredRateLimits(): Promise<number> {
  try {
    const result = await db.execute(sql`
      DELETE FROM rate_limits WHERE expires_at < NOW()
      RETURNING key
    `)
    return result.rows.length
  } catch (error) {
    console.error('[RateLimit] Failed to cleanup expired entries:', error)
    return 0
  }
}