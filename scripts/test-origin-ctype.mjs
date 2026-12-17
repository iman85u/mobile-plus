/**
 * آزمایش HTTP ایزوله – Origin Validation + Content-Type Validation
 * با شبیه‌سازی منطق request-guard.ts
 *
 * اجرا: node scripts/test-origin-ctype.mjs
 */

import { createServer } from 'node:http'

// ─── تنظیمات ───
const VALID_ORIGIN = 'http://localhost:3000'
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// ─── توابع شبیه‌سازی (دقیقاً مطابق request-guard.ts) ───

function getValidOrigin(hostHeader) {
  // شبیه‌سازی NUXT_APP_ORIGIN تنظیم‌شده
  return VALID_ORIGIN
}

function validateOrigin(req) {
  if (!MUTATING_METHODS.has(req.method)) return

  const validOrigin = getValidOrigin()

  // ۱. بررسی Origin هدر
  const origin = req.headers['origin']

  if (origin !== undefined) {
    if (origin === 'null') {
      return { error: true, statusCode: 403, message: 'منبع درخواست نامعتبر است.' }
    }

    try {
      const originUrl = new URL(origin)
      const validUrl = new URL(validOrigin)

      if (originUrl.origin === validUrl.origin) {
        return { error: false }
      }
    } catch {
      // Origin نامعتبر
    }

    // Origin موجود اما نامعتبر → Referer را بررسی نکن
    return { error: true, statusCode: 403, message: 'منبع درخواست نامعتبر است.' }
  }

  // ۲. Origin ناموجود → Referer را بررسی کن
  const referer = req.headers['referer']

  if (referer !== undefined && referer !== '') {
    try {
      const refererUrl = new URL(referer)
      const validUrl = new URL(validOrigin)

      if (refererUrl.origin === validUrl.origin) {
        return { error: false }
      }
    } catch {
      // Referer نامعتبر
    }
  }

  // ۳. هر دو ناموجود یا نامعتبر
  return { error: true, statusCode: 403, message: 'منبع درخواست نامعتبر است. لطفاً از طریق سایت اصلی اقدام کنید.' }
}

function validateContentType(req, expectedType = 'application/json', requireBoundary = false) {
  const contentType = req.headers['content-type']

  if (!contentType) {
    return { error: true, statusCode: 415, message: 'نوع محتوای درخواست نامعتبر است.' }
  }

  const mediaType = (contentType.split(';')[0] ?? '').trim().toLowerCase()

  if (mediaType !== expectedType.toLowerCase()) {
    return { error: true, statusCode: 415, message: `نوع محتوای درخواست نامعتبر است. انتظار می‌رود ${expectedType} باشد.` }
  }

  // بررسی وجود boundary برای multipart/form-data
  if (requireBoundary && mediaType === 'multipart/form-data') {
    const boundaryMatch = /;\s*boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType)
    const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2]

    if (!boundary || boundary.trim() === '') {
      return { error: true, statusCode: 400, message: 'Content-Type multipart/form-data فاقد boundary معتبر است.' }
    }
  }

  return { error: false }
}

// ─── سرور HTTP ───

function createApp() {
  return async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`)

    // ─── مسیر Login (POST) ───
    if (url.pathname === '/api/admin/login' && req.method === 'POST') {
      // Origin check (از middleware)
      const originCheck = validateOrigin(req)
      if (originCheck.error) {
        res.writeHead(originCheck.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: originCheck.message }))
        return
      }

      // Content-Type check (از handler)
      const ctypeCheck = validateContentType(req)
      if (ctypeCheck.error) {
        res.writeHead(ctypeCheck.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: ctypeCheck.message }))
        return
      }

      // بدنه
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString()) }
      catch { return sendJson(res, 400, { message: 'بدنه نامعتبر' }) }

      // Login logic (simplified)
      if (!body.username || body.username !== 'testadmin') {
        return sendJson(res, 401, { message: 'نام کاربری یا رمز عبور اشتباه است.' })
      }
      if (!body.password || body.password !== 'TestPass123!') {
        return sendJson(res, 401, { message: 'نام کاربری یا رمز عبور اشتباه است.' })
      }

      return sendJson(res, 200, { success: true, message: 'ورود موفق' })
    }

    // ─── مسیر Products (POST – JSON) ───
    if (url.pathname === '/api/admin/products' && req.method === 'POST') {
      // Origin check
      const originCheck = validateOrigin(req)
      if (originCheck.error) {
        res.writeHead(originCheck.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: originCheck.message }))
        return
      }

      // Content-Type check
      const ctypeCheck = validateContentType(req)
      if (ctypeCheck.error) {
        res.writeHead(ctypeCheck.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: ctypeCheck.message }))
        return
      }

      // بدنه
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString()) }
      catch { return sendJson(res, 400, { message: 'بدنه نامعتبر' }) }

      if (!body.name || typeof body.name !== 'string') {
        return sendJson(res, 400, { message: 'نام محصول نامعتبر است.' })
      }

      return sendJson(res, 201, { success: true, message: 'محصول ثبت شد', product: { id: 1, name: body.name } })
    }

    // ─── مسیر Image Upload (POST – multipart) ───
    if (url.pathname === '/api/admin/products/1/image' && req.method === 'POST') {
      // Origin check
      const originCheck = validateOrigin(req)
      if (originCheck.error) {
        res.writeHead(originCheck.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: originCheck.message }))
        return
      }

      // Content-Type check: multipart/form-data با boundary الزامی
      const ctypeCheck = validateContentType(req, 'multipart/form-data', true)
      if (ctypeCheck.error) {
        res.writeHead(ctypeCheck.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: ctypeCheck.message }))
        return
      }

      // شبیه‌سازی آپلود موفق
      return sendJson(res, 200, { success: true, message: 'تصویر آپلود شد', productId: 1, imagePath: 'products/1/test.webp' })
    }

    // ─── مسیر Image Delete (DELETE – بدون body) ───
    if (url.pathname === '/api/admin/products/1/image' && req.method === 'DELETE') {
      // Origin check
      const originCheck = validateOrigin(req)
      if (originCheck.error) {
        res.writeHead(originCheck.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: originCheck.message }))
        return
      }

      // بدون Content-Type check (بدون body)
      return sendJson(res, 200, { success: true, message: 'تصویر حذف شد', productId: 1, imagePath: null })
    }

    sendJson(res, 404, { message: 'Not Found' })
  }
}

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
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

async function startServer() {
  const handler = createApp()
  const server = createServer(handler)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  return { server, baseUrl: `http://127.0.0.1:${port}` }
}

async function fetchApi(baseUrl, path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, options)
  let body
  try { body = await res.json() } catch { body = null }
  return { status: res.status, body }
}

// ─── تست‌ها ───

async function test1_validOrigin() {
  console.log('\n━━━ تست ۱: Origin معتبر → درخواست مجاز ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 200, `Origin معتبر + JSON معتبر → HTTP ${status} (باید ۲۰۰)`, `got ${status}`)

  server.close()
}

async function test2_foreignOrigin() {
  console.log('\n━━━ تست ۲: Origin سایت خارجی → ۴۰۳ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': 'https://evil.com',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 403, `Origin خارجی → HTTP ${status} (باید ۴۰۳)`, `got ${status}`)

  server.close()
}

async function test3_nullOrigin() {
  console.log('\n━━━ تست ۳: Origin = null → ۴۰۳ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': 'null',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 403, `Origin=null → HTTP ${status} (باید ۴۰۳)`, `got ${status}`)

  server.close()
}

async function test4_noOriginValidReferer() {
  console.log('\n━━━ تست ۴: بدون Origin + Referer معتبر → مجاز ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Referer': `${VALID_ORIGIN}/admin/login`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 200, `بدون Origin + Referer معتبر → HTTP ${status} (باید ۲۰۰)`, `got ${status}`)

  server.close()
}

async function test5_noHeaders() {
  console.log('\n━━━ تست ۵: هر دو هدر ناموجود → ۴۰۳ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 403, `بدون Origin و Referer → HTTP ${status} (باید ۴۰۳)`, `got ${status}`)

  server.close()
}

async function test6_invalidOriginValidReferer() {
  console.log('\n━━━ تست ۶: Origin نامعتبر + Referer معتبر → ۴۰۳ (Referer نادیده گرفته شود) ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': 'https://evil.com',
      'Referer': `${VALID_ORIGIN}/admin/login`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 403, `Origin نامعتبر + Referer معتبر → HTTP ${status} (باید ۴۰۳)`, `got ${status}`)

  server.close()
}

async function test7_textPlainRejected() {
  console.log('\n━━━ تست ۷: Content-Type: text/plain → ۴۱۵ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'text/plain',
    },
    body: 'username=testadmin&password=TestPass123!',
  })

  assert(status === 415, `text/plain → HTTP ${status} (باید ۴۱۵)`, `got ${status}`)

  server.close()
}

async function test8_urlencodedRejected() {
  console.log('\n━━━ تست ۸: Content-Type: application/x-www-form-urlencoded → ۴۱۵ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'username=testadmin&password=TestPass123!',
  })

  assert(status === 415, `urlencoded → HTTP ${status} (باید ۴۱۵)`, `got ${status}`)

  server.close()
}

async function test9_multipartUpload() {
  console.log('\n━━━ تست ۹: آپلود multipart معتبر → عملکرد طبیعی ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/1/image', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'multipart/form-data; boundary=----test',
    },
    body: '------test\r\nContent-Disposition: form-data; name="file"; filename="test.webp"\r\nContent-Type: image/webp\r\n\r\nfake-image-data\r\n------test--',
  })

  assert(status === 200, `multipart آپلود → HTTP ${status} (باید ۲۰۰)`, `got ${status}`)
  assert(body?.success === true, `پاسخ: success=true`, `got ${body?.success}`)

  server.close()
}

async function test10_deleteWithoutBody() {
  console.log('\n━━━ تست ۱۰: حذف تصویر بدون body → عملکرد طبیعی ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/1/image', {
    method: 'DELETE',
    headers: {
      'Origin': VALID_ORIGIN,
    },
  })

  assert(status === 200, `DELETE بدون body → HTTP ${status} (باید ۲۰۰)`, `got ${status}`)
  assert(body?.success === true, `پاسخ: success=true`, `got ${body?.success}`)

  server.close()
}

async function test11_noContentTypeRejected() {
  console.log('\n━━━ تست ۱۱: بدون Content-Type → ۴۱۵ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 415, `بدون Content-Type → HTTP ${status} (باید ۴۱۵)`, `got ${status}`)

  server.close()
}

async function test12_validJsonWithCharset() {
  console.log('\n━━━ تست ۱۲: application/json; charset=utf-8 → مجاز ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/login', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({ username: 'testadmin', password: 'TestPass123!' }),
  })

  assert(status === 200, `JSON با charset → HTTP ${status} (باید ۲۰۰)`, `got ${status}`)

  server.close()
}

async function test13_getRequestSkipped() {
  console.log('\n━━━ تست ۱۳: درخواست GET بدون Origin → بدون بررسی (allowed) ━━━')
  const { server, baseUrl } = await startServer()

  // درخواست GET به مسیر admin (بدون متد تغییردهنده)
  // در پروژه واقعی، GET products نیاز به Session دارد اما Origin check نمی‌شود
  const { status } = await fetchApi(baseUrl, '/api/admin/products')

  // شبیه‌سازی: مسیر GET وجود ندارد → 404
  // نکته: Origin check برای GET اجرا نمی‌شود
  assert(status === 404, `GET بدون Origin → HTTP ${status} (Origin check رد شد)`, `got ${status}`)

  server.close()
}

// ─── تست‌های جدید: Image Upload Content-Type Validation ───

async function test14_imageUploadTextPlain() {
  console.log('\n━━━ تست ۱۴: آپلود تصویر با Content-Type: text/plain → ۴۱۵ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/products/1/image', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'text/plain',
    },
    body: 'fake-image-data',
  })

  assert(status === 415, `text/plain برای آپلود → HTTP ${status} (باید ۴۱۵)`, `got ${status}`)

  server.close()
}

async function test15_imageUploadNoBoundary() {
  console.log('\n━━━ تست ۱۵: آپلود multipart بدون boundary → ۴۰۰ ━━━')
  const { server, baseUrl } = await startServer()

  const { status } = await fetchApi(baseUrl, '/api/admin/products/1/image', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'multipart/form-data',
    },
    body: 'fake-data-without-boundary',
  })

  assert(status === 400, `multipart بدون boundary → HTTP ${status} (باید ۴۰۰)`, `got ${status}`)

  server.close()
}

async function test16_imageUploadValidMultipart() {
  console.log('\n━━━ تست ۱۶: آپلود multipart معتبر با boundary → عبور از Content-Type Validation ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/1/image', {
    method: 'POST',
    headers: {
      'Origin': VALID_ORIGIN,
      'Content-Type': 'multipart/form-data; boundary=----WebKitFormBoundary7MA4YWxkTrZu0gW',
    },
    body: '------WebKitFormBoundary7MA4YWxkTrZu0gW\r\nContent-Disposition: form-data; name="file"; filename="test.webp"\r\nContent-Type: image/webp\r\n\r\nfake-image-data\r\n------WebKitFormBoundary7MA4YWxkTrZu0gW--',
  })

  assert(status === 200, `multipart با boundary معتبر → HTTP ${status} (باید ۲۰۰)`, `got ${status}`)
  assert(body?.success === true, `پاسخ: success=true (عبور از CT validation و رسیدن به منطق تصویر)`, `got ${body?.success}`)

  server.close()
}

// ─── اجرای تست‌ها ───

async function main() {
  console.log('╔══════════════════════════════════════════════════════╗')
  console.log('║  آزمایش Origin + Content-Type Validation  ║')
  console.log('╚══════════════════════════════════════════════════════╝')

  await test1_validOrigin()
  await test2_foreignOrigin()
  await test3_nullOrigin()
  await test4_noOriginValidReferer()
  await test5_noHeaders()
  await test6_invalidOriginValidReferer()
  await test7_textPlainRejected()
  await test8_urlencodedRejected()
  await test9_multipartUpload()
  await test10_deleteWithoutBody()
  await test11_noContentTypeRejected()
  await test12_validJsonWithCharset()
  await test13_getRequestSkipped()
  await test14_imageUploadTextPlain()
  await test15_imageUploadNoBoundary()
  await test16_imageUploadValidMultipart()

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