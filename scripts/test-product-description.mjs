/**
 * آزمایش ایزوله – فیلد description محصولات
 * بررسی می‌کند:
 *  ۱. POST با description معتبر – ذخیره و بازگشت مقدار
 *  ۲. POST بدون description – مقدار null
 *  ۳. POST با description خالی – مقدار null
 *  ۴. POST با description بیش از ۵۰۰۰ کاراکتر – خطای ۴۰۰
 *  ۵. PATCH با description – بروزرسانی مقدار
 *  ۶. PATCH با description=null – پاک کردن مقدار
 *  ۷. PATCH با description بیش از ۵۰۰۰ کاراکتر – خطای ۴۰۰
 *  ۸. GET محصول – فیلد description در پاسخ وجود دارد
 *
 * اجرا: node scripts/test-product-description.mjs
 */

import { createServer } from 'node:http'

// ─── شبیه‌سازی دیتابیس ───

let nextId = 1
const mockProducts = [
  { id: 1, name: 'آیفون ۱۶ پرو', subtitle: '256 گیگ', description: 'توضیحات تست', price: 98500000, isActive: true, stock: 5 },
  { id: 2, name: 'سامسونگ S25', subtitle: '256 گیگ', description: null, price: 89500000, isActive: true, stock: 3 },
]

// ─── توابع شبیه‌سازی API ───

function adminProductsPost(body) {
  const { name, subtitle, description, price, mark, visualBg, screenBg, stock } = body

  if (!name || name.trim().length > 150) {
    return { error: 400, message: 'اطلاعات نام محصول نامعتبر است.' }
  }
  if (!subtitle || subtitle.trim().length > 180) {
    return { error: 400, message: 'اطلاعات توضیحات کوتاه محصول نامعتبر است.' }
  }

  // بررسی description
  let desc = null
  if (description !== undefined && description !== null) {
    if (typeof description !== 'string' || description.trim().length > 5000) {
      return { error: 400, message: 'توضیحات محصول نامعتبر است.' }
    }
    desc = description.trim() || null
  }

  const product = {
    id: nextId++,
    name: name.trim(),
    subtitle: subtitle.trim(),
    description: desc,
    price,
    oldPrice: null,
    badge: null,
    mark: mark?.trim() ?? '',
    visualBg,
    screenBg,
    stock: stock ?? 0,
    isActive: true,
    weightGrams: 500,
    packageLengthCm: 22,
    packageWidthCm: 14,
    packageHeightCm: 10,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  mockProducts.push(product)
  return { product }
}

function adminProductPatch(id, body) {
  const product = mockProducts.find(p => p.id === id)
  if (!product) return { error: 404, message: 'محصول موردنظر پیدا نشد.' }

  const allowedFields = [
    'name', 'subtitle', 'description', 'price', 'oldPrice', 'badge',
    'mark', 'visualBg', 'screenBg', 'stock', 'weightGrams',
    'packageLengthCm', 'packageWidthCm', 'packageHeightCm', 'isActive',
  ]

  for (const key of Object.keys(body)) {
    if (!allowedFields.includes(key)) {
      return { error: 400, message: 'فیلد ارسالی مجاز نیست.' }
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, 'description')) {
    if (body.description === null) {
      product.description = null
    } else if (
      typeof body.description !== 'string' ||
      body.description.trim().length > 5000
    ) {
      return { error: 400, message: 'توضیحات محصول نامعتبر است.' }
    } else {
      product.description = body.description.trim() || null
    }
  }

  return { product: { ...product } }
}

function publicProductGet(id) {
  const product = mockProducts.find(p => p.id === id && p.isActive)
  if (!product) return { error: 404, message: 'محصول مورد نظر پیدا نشد.' }
  return { product }
}

// ─── سرور HTTP ───

function createApp() {
  return async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`)

    // POST /api/admin/products
    if (url.pathname === '/api/admin/products' && req.method === 'POST') {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString()) }
      catch { return sendJson(res, 400, { message: 'بدنه نامعتبر' }) }

      const result = adminProductsPost(body)
      if (result.error) {
        return sendJson(res, result.error, { statusMessage: result.message })
      }
      return sendJson(res, 201, { success: true, product: result.product })
    }

    // PATCH /api/admin/products/:id
    const patchMatch = url.pathname.match(/^\/api\/admin\/products\/(\d+)$/)
    if (patchMatch && req.method === 'PATCH') {
      const id = Number(patchMatch[1])

      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString()) }
      catch { return sendJson(res, 400, { message: 'بدنه نامعتبر' }) }

      const result = adminProductPatch(id, body)
      if (result.error) {
        return sendJson(res, result.error, { statusMessage: result.message })
      }
      return sendJson(res, 200, { success: true, product: result.product })
    }

    // GET /api/products/:id
    const getMatch = url.pathname.match(/^\/api\/products\/(\d+)$/)
    if (getMatch && req.method === 'GET') {
      const id = Number(getMatch[1])
      const result = publicProductGet(id)
      if (result.error) {
        return sendJson(res, result.error, { statusMessage: result.message })
      }
      return sendJson(res, 200, result.product)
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

const validProductBody = {
  name: 'محصول تست',
  subtitle: 'توضیح کوتاه',
  price: 1000000,
  mark: 'T',
  visualBg: 'linear-gradient(135deg, #64748b, #334155, #0f172a)',
  screenBg: 'linear-gradient(145deg, #94a3b8, #334155, #0f172a)',
  stock: 10,
}

// ─── تست‌ها ───

async function test1_postWithDescription() {
  console.log('\n━━━ تست ۱: POST با description معتبر ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...validProductBody,
      description: 'این یک توضیحات کامل تستی است.',
    }),
  })

  assert(status === 201, `HTTP ${status} (باید ۲۰۱ باشد)`)
  assert(body?.product?.description === 'این یک توضیحات کامل تستی است.', `description ذخیره شده`)
  assert(typeof body?.product?.description === 'string', `نوع description رشته است`)

  server.close()
}

async function test2_postWithoutDescription() {
  console.log('\n━━━ تست ۲: POST بدون description – مقدار null ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validProductBody),
  })

  assert(status === 201, `HTTP ${status} (باید ۲۰۱ باشد)`)
  assert(body?.product?.description === null, `description مقدار null دارد`)

  server.close()
}

async function test3_postWithEmptyDescription() {
  console.log('\n━━━ تست ۳: POST با description خالی – مقدار null ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...validProductBody,
      description: '   ',
    }),
  })

  assert(status === 201, `HTTP ${status} (باید ۲۰۱ باشد)`)
  assert(body?.product?.description === null, `description خالی به null تبدیل شده`)

  server.close()
}

async function test4_postDescriptionTooLong() {
  console.log('\n━━━ تست ۴: POST با description بیش از ۵۰۰۰ کاراکتر – خطای ۴۰۰ ━━━')
  const { server, baseUrl } = await startServer()

  const longDesc = 'ا'.repeat(5001)

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...validProductBody,
      description: longDesc,
    }),
  })

  assert(status === 400, `HTTP ${status} (باید ۴۰۰ باشد)`)
  assert(body?.statusMessage?.includes('توضیحات'), `پیام خطا درباره توضیحات است`)

  server.close()
}

async function test5_patchUpdateDescription() {
  console.log('\n━━━ تست ۵: PATCH با description – بروزرسانی ━━━')
  const { server, baseUrl } = await startServer()

  // محصول ۲ دارای description=null است
  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/2', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: 'توضیحات جدید محصول' }),
  })

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert(body?.product?.description === 'توضیحات جدید محصول', `description بروزرسانی شده`)

  server.close()
}

async function test6_patchNullDescription() {
  console.log('\n━━━ تست ۶: PATCH با description=null – پاک کردن ━━━')
  const { server, baseUrl } = await startServer()

  // محصول ۱ دارای description است
  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: null }),
  })

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert(body?.product?.description === null, `description پاک شده (null)`)

  server.close()
}

async function test7_patchDescriptionTooLong() {
  console.log('\n━━━ تست ۷: PATCH با description بیش از ۵۰۰۰ کاراکتر – خطای ۴۰۰ ━━━')
  const { server, baseUrl } = await startServer()

  const longDesc = 'ب'.repeat(5001)

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description: longDesc }),
  })

  assert(status === 400, `HTTP ${status} (باید ۴۰۰ باشد)`)
  assert(body?.statusMessage?.includes('توضیحات'), `پیام خطا درباره توضیحات است`)

  server.close()
}

async function test8_getProductIncludesDescription() {
  console.log('\n━━━ تست ۸: GET محصول – فیلد description در پاسخ ━━━')
  const { server, baseUrl } = await startServer()

  // محصول ۱: description = null (تست ۶ آن را پاک کرد)
  const { status, body } = await fetchApi(baseUrl, '/api/products/1')

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert('description' in body, `فیلد description در پاسخ وجود دارد`)
  assert(body?.description === null, `description محصول ۱ null است (تست ۶)`)

  // محصول ۲: description = 'توضیحات جدید محصول' (تست ۵ آن را بروزرسانی کرد)
  const { status: status2, body: body2 } = await fetchApi(baseUrl, '/api/products/2')
  assert(status2 === 200, `HTTP ${status2} (باید ۲۰۰ باشد – محصول ۲)`)
  assert('description' in body2, `فیلد description در پاسخ محصول ۲ وجود دارد`)
  assert(body2?.description === 'توضیحات جدید محصول', `description محصول ۲ بروزرسانی شده (تست ۵)`)

  server.close()
}

// ─── اجرای تست‌ها ───

async function main() {
  console.log('╔══════════════════════════════════════════════════════╗')
  console.log('║  آزمایش فیلد توضیحات محصول  ║')
  console.log('╚══════════════════════════════════════════════════════╝')

  await test1_postWithDescription()
  await test2_postWithoutDescription()
  await test3_postWithEmptyDescription()
  await test4_postDescriptionTooLong()
  await test5_patchUpdateDescription()
  await test6_patchNullDescription()
  await test7_patchDescriptionTooLong()
  await test8_getProductIncludesDescription()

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