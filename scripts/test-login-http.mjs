/**
 * آزمایش HTTP واقعی برای مسیر ورود مدیر
 * با استفاده از سرور HTTP واقعی، PGlite و Argon2
 *
 * این تست مسیر کامل HTTP را آزمایش می‌کند:
 * - پاسخ‌های ۴۰۱، ۴۲۹، ۵۰۳، ۲۰۰
 * - ریست شمارنده پس از ورود موفق
 * - خطای پاک‌سازی بدون تأثیر بر ورود
 * - خطای پاک‌سازی بدون دور زدن Rate Limiting
 *
 * اجرا: node scripts/test-login-http.mjs
 */

import { createServer } from 'node:http'
import { PGlite } from '@electric-sql/pglite'
import argon2 from 'argon2'

// ─── تنظیمات (همان مقادیر rate-limit.ts) ───
const MAX_ATTEMPTS = 5
const WINDOW_SECONDS = 15 * 60

// ─── اطلاعات تست (جداگانه – رمز واقعی نیست) ───
const TEST_USERNAME = 'testadmin'
const TEST_PASSWORD = 'TestOnly-Not-Real-Pass-123!'

// ─── توابع Rate Limiting (همان منطق rate-limit.ts) ───

async function createTestDb() {
  const db = await PGlite.create()
  await db.exec(`
    CREATE TABLE IF NOT EXISTS "rate_limits" (
      "key" varchar(255) PRIMARY KEY NOT NULL,
      "count" integer DEFAULT 1 NOT NULL,
      "expires_at" timestamp with time zone NOT NULL
    );
  `)
  return db
}

async function checkRateLimit(db, ip) {
  const key = `ratelimit:admin-login:${ip}`
  try {
    const result = await db.query(
      `INSERT INTO rate_limits (key, count, expires_at)
       VALUES ($1, 1, NOW() + INTERVAL '${WINDOW_SECONDS} seconds')
       ON CONFLICT (key) DO UPDATE SET
         count = CASE
           WHEN rate_limits.expires_at <= NOW() THEN 1
           ELSE rate_limits.count + 1
         END,
         expires_at = CASE
           WHEN rate_limits.expires_at <= NOW()
           THEN NOW() + INTERVAL '${WINDOW_SECONDS} seconds'
           ELSE rate_limits.expires_at
         END
       RETURNING count`,
      [key]
    )
    const count = result.rows[0]?.count ?? 0
    if (count > MAX_ATTEMPTS) {
      return { allowed: false, count, error: false }
    }
    return { allowed: true, count, error: false }
  } catch {
    return { allowed: false, count: 0, error: true }
  }
}

async function resetRateLimit(db, ip) {
  const key = `ratelimit:admin-login:${ip}`
  try {
    await db.query('DELETE FROM rate_limits WHERE key = $1', [key])
  } catch {
    // Ignore
  }
}

async function cleanupExpiredRateLimits(db) {
  try {
    const result = await db.query(
      'DELETE FROM rate_limits WHERE expires_at < NOW() RETURNING key'
    )
    return result.rows.length
  } catch {
    return 0
  }
}

// ─── سرور HTTP ───

function getClientIP(req) {
  const addr = req.socket.remoteAddress
  if (!addr) return 'unknown'
  return addr.replace(/^::ffff:/, '')
}

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

/**
 * ساخت هندلر ورود – همان منطق login.post.ts
 * با قابلیت تزریق cleanupFn و forceCleanup برای تست
 */
function createLoginHandler(db, passwordHash, options = {}) {
  const { cleanupFn = cleanupExpiredRateLimits, forceCleanup = false } = options

  return async (req, res) => {
    const clientIP = getClientIP(req)

    // ─── بررسی Rate Limit ───
    const rateLimit = await checkRateLimit(db, clientIP)
    if (rateLimit.error) {
      return sendJson(res, 503, { message: 'سرویس احراز هویت موقتاً در دسترس نیست.' })
    }
    if (!rateLimit.allowed) {
      return sendJson(res, 429, { message: 'تعداد تلاش‌های ناموفق بیش از حد مجاز است.' })
    }

    // ─── پاک‌سازی فرصت‌طلبانه (await شده – سازگار با Serverless) ───
    if (forceCleanup || Math.random() < 0.01) {
      try {
        await cleanupFn(db)
      } catch {
        // خطای پاک‌سازی نباید ورود را مختل کند
      }
    }

    // ─── خواندن بدنه درخواست ───
    const chunks = []
    for await (const chunk of req) {
      chunks.push(chunk)
    }
    const rawBody = Buffer.concat(chunks).toString()

    let body
    try {
      body = JSON.parse(rawBody)
    } catch {
      return sendJson(res, 400, { message: 'بدنه درخواست نامعتبر است.' })
    }

    // ─── بررسی نام کاربری ───
    if (
      !body.username ||
      typeof body.username !== 'string' ||
      body.username !== TEST_USERNAME
    ) {
      return sendJson(res, 401, { message: 'نام کاربری یا رمز عبور اشتباه است.' })
    }

    // ─── بررسی رمز عبور با argon2 ───
    let isValid
    try {
      isValid = await argon2.verify(
        passwordHash,
        typeof body.password === 'string' ? body.password : ''
      )
    } catch {
      return sendJson(res, 500, { message: 'خطا در بررسی اطلاعات ورود.' })
    }

    if (!isValid) {
      return sendJson(res, 401, { message: 'نام کاربری یا رمز عبور اشتباه است.' })
    }

    // ─── ورود موفق – پاک کردن شمارنده ───
    await resetRateLimit(db, clientIP)

    return sendJson(res, 200, { success: true, message: 'ورود مدیر با موفقیت انجام شد.' })
  }
}

// ─── ابزار تست ───

let passed = 0
let failed = 0

function assert(condition, testName, detail) {
  if (condition) {
    console.log(`  ✅ ${testName}`)
    passed++
  } else {
    console.log(`  ❌ ${testName}${detail ? ' – ' + detail : ''}`)
    failed++
  }
}

async function startServer(db, passwordHash, options) {
  const handler = createLoginHandler(db, passwordHash, options)
  const server = createServer(handler)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  return { server, baseUrl: `http://127.0.0.1:${port}` }
}

async function makeLoginRequest(baseUrl, username, password) {
  const res = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  return { status: res.status, body: await res.json() }
}

// ─── تست‌ها ───

async function test1_fiveFailedAttemptsReturn401() {
  console.log('\n━━━ تست ۱: پنج تلاش ناموفق → همه ۴۰۱ ━━━')
  const db = await createTestDb()
  const hash = await argon2.hash(TEST_PASSWORD)
  const { server, baseUrl } = await startServer(db, hash)

  for (let i = 1; i <= 5; i++) {
    const { status } = await makeLoginRequest(baseUrl, TEST_USERNAME, 'wrong-password')
    assert(status === 401, `تلاش ${i}: HTTP ${status} (باید ۴۰۱ باشد)`, `got ${status}`)
  }

  server.close()
  await db.close()
}

async function test2_sixthAttemptReturns429() {
  console.log('\n━━━ تست ۲: تلاش ششم → ۴۲۹ ━━━')
  const db = await createTestDb()
  const hash = await argon2.hash(TEST_PASSWORD)
  const { server, baseUrl } = await startServer(db, hash)

  // ۵ تلاش ناموفق
  for (let i = 0; i < 5; i++) {
    await makeLoginRequest(baseUrl, TEST_USERNAME, 'wrong-password')
  }

  // تلاش ششم
  const { status } = await makeLoginRequest(baseUrl, TEST_USERNAME, 'wrong-password')
  assert(status === 429, `تلاش ۶: HTTP ${status} (باید ۴۲۹ باشد)`, `got ${status}`)

  server.close()
  await db.close()
}

async function test3_successfulLoginReturns200AndResets() {
  console.log('\n━━━ تست ۳: ورود موفق → ۲۰۰ و ریست شمارنده ━━━')
  const db = await createTestDb()
  const hash = await argon2.hash(TEST_PASSWORD)
  const { server, baseUrl } = await startServer(db, hash)

  // ۳ تلاش ناموفق
  for (let i = 0; i < 3; i++) {
    await makeLoginRequest(baseUrl, TEST_USERNAME, 'wrong-password')
  }

  // ورود موفق
  const { status, body } = await makeLoginRequest(baseUrl, TEST_USERNAME, TEST_PASSWORD)
  assert(status === 200, `ورود موفق: HTTP ${status} (باید ۲۰۰ باشد)`, `got ${status}`)
  assert(body.success === true, `پاسخ: success=true`, `got ${body.success}`)

  // تلاش بعدی باید از صفر شروع شود (نه ۴۲۹)
  const { status: nextStatus } = await makeLoginRequest(baseUrl, TEST_USERNAME, 'wrong-password')
  assert(nextStatus === 401, `پس از ریست: HTTP ${nextStatus} (باید ۴۰۱، نه ۴۲۹)`, `got ${nextStatus}`)

  server.close()
  await db.close()
}

async function test4_databaseErrorReturns503() {
  console.log('\n━━━ تست ۴: خطای دیتابیس → ۵۰۳ ━━━')
  const db = await createTestDb()
  const hash = await argon2.hash(TEST_PASSWORD)

  // بستن دیتابیس برای شبیه‌سازی قطع اتصال
  await db.close()

  const { server, baseUrl } = await startServer(db, hash)

  const { status } = await makeLoginRequest(baseUrl, TEST_USERNAME, TEST_PASSWORD)
  assert(status === 503, `خطای دیتابیس: HTTP ${status} (باید ۵۰۳ باشد)`, `got ${status}`)

  server.close()
  // db قبلاً بسته شده
}

async function test5_cleanupErrorDoesNotAffectLogin() {
  console.log('\n━━━ تست ۵: خطای پاک‌سازی نباید ورود را مختل کند ━━━')
  const db = await createTestDb()
  const hash = await argon2.hash(TEST_PASSWORD)

  // تابع پاک‌سازی که همیشه خطا می‌دهد
  const failingCleanup = async () => {
    throw new Error('Simulated cleanup failure')
  }

  // پاک‌سازی اجباری روی هر درخواست
  const { server, baseUrl } = await startServer(db, hash, {
    cleanupFn: failingCleanup,
    forceCleanup: true,
  })

  // ورود با رمز صحیح – پاک‌سازی خطا می‌دهد اما باید نادیده گرفته شود
  const { status } = await makeLoginRequest(baseUrl, TEST_USERNAME, TEST_PASSWORD)
  assert(status === 200, `ورود موفق علیرغم خطای پاک‌سازی: HTTP ${status} (باید ۲۰۰)`, `got ${status}`)

  server.close()
  await db.close()
}

async function test6_cleanupErrorDoesNotBypassRateLimit() {
  console.log('\n━━━ تست ۶: خطای پاک‌سازی نباید Rate Limiting را دور بزند ━━━')
  const db = await createTestDb()
  const hash = await argon2.hash(TEST_PASSWORD)

  // تابع پاک‌سازی که همیشه خطا می‌دهد
  const failingCleanup = async () => {
    throw new Error('Simulated cleanup failure')
  }

  // پاک‌سازی اجباری روی هر درخواست
  const { server, baseUrl } = await startServer(db, hash, {
    cleanupFn: failingCleanup,
    forceCleanup: true,
  })

  // ۵ تلاش ناموفق (هر کدام پاک‌سازی خطادار را اجرا می‌کنند)
  for (let i = 0; i < 5; i++) {
    await makeLoginRequest(baseUrl, TEST_USERNAME, 'wrong-password')
  }

  // تلاش ششم باید ۴۲۹ باشد (Rate Limiting مستقل از پاک‌سازی)
  const { status } = await makeLoginRequest(baseUrl, TEST_USERNAME, 'wrong-password')
  assert(status === 429, `تلاش ۶ با خطای پاک‌سازی: HTTP ${status} (باید ۴۲۹)`, `got ${status}`)

  server.close()
  await db.close()
}

// ─── اجرای تست‌ها ───

async function main() {
  console.log('╔══════════════════════════════════════════════════════╗')
  console.log('║    آزمایش HTTP واقعی – مسیر ورود مدیر        ║')
  console.log('╚══════════════════════════════════════════════════════╝')

  await test1_fiveFailedAttemptsReturn401()
  await test2_sixthAttemptReturns429()
  await test3_successfulLoginReturns200AndResets()
  await test4_databaseErrorReturns503()
  await test5_cleanupErrorDoesNotAffectLogin()
  await test6_cleanupErrorDoesNotBypassRateLimit()

  console.log('\n══════════════════════════════════════════════════════')
  console.log(`  ✅ موفق: ${passed}  |  ❌ ناموفق: ${failed}`)
  console.log('══════════════════════════════════════════════════════')

  if (failed > 0) {
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('خطای غیرمنتظره:', err)
  process.exit(1)
})