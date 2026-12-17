/**
 * آزمایش ایزوله – محصولات فعال و غیرفعال
 * بررسی می‌کند:
 *  ۱. API عمومی فقط محصولات فعال را برمی‌گرداند
 *  ۲. API مدیریت تمام محصولات (فعال + غیرفعال) را برمی‌گرداند
 *  ۳. فیلد isActive در خروجی حفظ می‌شود
 *  ۴. PATCH با isActive برای فعال/غیرفعال کردن کار می‌کند
 *
 * اجرا: node scripts/test-active-products.mjs
 */

import { createServer } from 'node:http'

// ─── شبیه‌سازی دیتابیس ───

const mockProducts = [
  { id: 1, name: 'محصول فعال ۱', isActive: true, stock: 10, price: 1000 },
  { id: 2, name: 'محصول غیرفعال', isActive: false, stock: 5, price: 2000 },
  { id: 3, name: 'محصول فعال ۲', isActive: true, stock: 0, price: 3000 },
]

// ─── توابع شبیه‌سازی API ───

function publicProductsGet() {
  // API عمومی: فقط محصولات فعال
  return mockProducts.filter(p => p.isActive)
}

function adminProductsGet() {
  // API مدیریت: تمام محصولات
  return [...mockProducts]
}

function adminProductPatch(id, body) {
  // شبیه‌سازی PATCH
  const product = mockProducts.find(p => p.id === id)
  if (!product) return null

  if (body.isActive !== undefined) {
    product.isActive = body.isActive
  }

  return { ...product }
}

// ─── سرور HTTP ───

function createApp() {
  return async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`)

    // GET /api/products (عمومی)
    if (url.pathname === '/api/products' && req.method === 'GET') {
      const products = publicProductsGet()
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(products))
      return
    }

    // GET /api/admin/products (مدیریت)
    if (url.pathname === '/api/admin/products' && req.method === 'GET') {
      const products = adminProductsGet()
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ success: true, products }))
      return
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

      const updated = adminProductPatch(id, body)
      if (!updated) {
        return sendJson(res, 404, { message: 'محصول پیدا نشد.' })
      }

      return sendJson(res, 200, { success: true, product: updated })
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

async function test1_publicApiOnlyActive() {
  console.log('\n━━━ تست ۱: API عمومی فقط محصولات فعال را برمی‌گرداند ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/products')

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert(Array.isArray(body), `خروجی آرایه است`)
  assert(body?.length === 2, `تعداد محصولات: ${body?.length} (باید ۲ باشد – فقط فعال‌ها)`)

  const allActive = body?.every(p => p.isActive === true)
  assert(allActive, `تمام محصولات فعال هستند (isActive=true)`)

  // محصول غیرفعال نباید وجود داشته باشد
  const hasInactive = body?.some(p => p.id === 2)
  assert(!hasInactive, `محصول غیرفعال (id=2) در خروجی نیست`)

  server.close()
}

async function test2_adminApiReturnsAll() {
  console.log('\n━━━ تست ۲: API مدیریت تمام محصولات (فعال + غیرفعال) را برمی‌گرداند ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products')

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert(body?.success === true, `success=true`)
  assert(Array.isArray(body?.products), `products آرایه است`)
  assert(body?.products?.length === 3, `تعداد محصولات: ${body?.products?.length} (باید ۳ باشد – همه)`)

  // فیلد isActive باید حفظ شود
  const hasIsActive = body?.products?.every(p => typeof p.isActive === 'boolean')
  assert(hasIsActive, `فیلد isActive در تمام محصولات وجود دارد`)

  // محصولات فعال و غیرفعال هر دو باید باشند
  const activeProducts = body?.products?.filter(p => p.isActive === true)
  const inactiveProducts = body?.products?.filter(p => p.isActive === false)

  assert(activeProducts?.length === 2, `محصولات فعال: ${activeProducts?.length} (باید ۲ باشد)`)
  assert(inactiveProducts?.length === 1, `محصولات غیرفعال: ${inactiveProducts?.length} (باید ۱ باشد)`)

  server.close()
}

async function test3_patchActivateInactive() {
  console.log('\n━━━ تست ۳: فعال‌سازی محصول غیرفعال با PATCH ━━━')
  const { server, baseUrl } = await startServer()

  // محصول ۲ غیرفعال است
  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/2', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive: true }),
  })

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert(body?.product?.isActive === true, `محصول ۲ اکنون فعال است`)

  server.close()
}

async function test4_patchDeactivateActive() {
  console.log('\n━━━ تست ۴: غیرفعال‌سازی محصول فعال با PATCH ━━━')
  const { server, baseUrl } = await startServer()

  // محصول ۱ فعال است
  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive: false }),
  })

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert(body?.product?.isActive === false, `محصول ۱ اکنون غیرفعال است`)

  server.close()
}

async function test5_patchPreservesOtherFields() {
  console.log('\n━━━ تست ۵: PATCH با isActive سایر فیلدها را حفظ می‌کند ━━━')
  const { server, baseUrl } = await startServer()

  const { status, body } = await fetchApi(baseUrl, '/api/admin/products/1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive: false }),
  })

  assert(status === 200, `HTTP ${status} (باید ۲۰۰ باشد)`)
  assert(body?.product?.name === 'محصول فعال ۱', `نام محصول حفظ شده`)
  assert(body?.product?.stock === 10, `موجودی حفظ شده`)
  assert(body?.product?.price === 1000, `قیمت حفظ شده`)

  server.close()
}

async function test6_publicApiAfterDeactivation() {
  console.log('\n━━━ تست ۶: API عمومی پس از غیرفعال‌سازی، محصول را نمایش نمی‌دهد ━━━')
  const { server, baseUrl } = await startServer()

  // غیرفعال کردن محصول ۱
  await fetchApi(baseUrl, '/api/admin/products/1', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive: false }),
  })

  // بررسی API عمومی
  const { body } = await fetchApi(baseUrl, '/api/products')
  const hasProduct1 = body?.some(p => p.id === 1)
  assert(!hasProduct1, `محصول ۱ (غیرفعال‌شده) در API عمومی نیست`)

  server.close()
}

// ─── اجرای تست‌ها ───

async function main() {
  console.log('╔══════════════════════════════════════════════════════╗')
  console.log('║  آزمایش محصولات فعال و غیرفعال  ║')
  console.log('╚══════════════════════════════════════════════════════╝')

  await test1_publicApiOnlyActive()
  await test2_adminApiReturnsAll()
  await test3_patchActivateInactive()
  await test4_patchDeactivateActive()
  await test5_patchPreservesOtherFields()
  await test6_publicApiAfterDeactivation()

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