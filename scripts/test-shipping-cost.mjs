/**
 * آزمایش HTTP ایزوله – هزینه ثابت ارسال
 *
 * ۸ سناریو:
 *  ۱. هزینه ارسال صفر در Development
 *  ۲. هزینه ارسال ثابت غیرصفر
 *  ۳. محاسبه صحیح subtotal + shippingCost
 *  ۴. ذخیره صحیح shippingCost و totalAmount در دیتابیس
 *  ۵. جلوگیری از دست‌کاری هزینه ارسال توسط کاربر
 *  ۶. یکسان بودن مبلغ سبد خرید، تسویه و سفارش ثبت‌شده
 *  ۷. خطای تنظیم نبودن هزینه ارسال در Production
 *  ۸. حفظ عملکرد فعلی موجودی، ثبت سفارش و تراکنش
 *
 * اجرا: node scripts/test-shipping-cost.mjs
 */

import { createServer } from 'node:http'

// ─── شبیه‌سازی دیتابیس ───

let nextOrderId = 100

const mockProducts = [
  { id: 1, name: 'محصول ۱', subtitle: 'توضیحات ۱', price: 5000, stock: 10, isActive: true },
  { id: 2, name: 'محصول ۲', subtitle: 'توضیحات ۲', price: 3000, stock: 5, isActive: true },
  { id: 3, name: 'محصول ۳', subtitle: 'توضیحات ۳', price: 2000, stock: 8, isActive: true },
]

const mockOrders = []

// ─── تنظیمات shipping cost (قابل تغییر در هر تست) ───

let currentShippingCost = 0
let isProduction = false

// ─── توابع شبیه‌سازی ───

function getShippingCost() {
  // شبیه‌سازی منطق server/utils/shipping.ts
  const raw = currentShippingCost === null ? '' : String(currentShippingCost)

  const isEmpty =
    raw === undefined ||
    raw === null ||
    raw === '' ||
    (typeof raw === 'string' && raw.trim() === '')

  if (!isProduction) {
    // Dev: خالی → 0
    if (isEmpty) return 0
    const parsed = Number(raw)
    if (!Number.isSafeInteger(parsed) || parsed < 0) return 0
    return parsed
  }

  // Production: خالی → خطا
  if (isEmpty) {
    return { error: true, statusCode: 500, message: 'هزینه ارسال تنظیم نشده است.' }
  }

  const parsed = Number(raw)
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return { error: true, statusCode: 500, message: 'هزینه ارسال نامعتبر است.' }
  }

  return parsed
}

function createOrder(body) {
  // شبیه‌سازی orders.post.ts
  const shippingResult = getShippingCost()

  if (shippingResult?.error) {
    return { error: true, statusCode: shippingResult.statusCode, message: shippingResult.message }
  }

  const shippingCost = shippingResult

  // شبیه‌سازی تراکنش
  const orderLines = []
  const stockUpdates = new Map()

  for (const item of body.items) {
    const product = mockProducts.find(p => p.id === item.productId && p.isActive)

    if (!product || product.stock < item.quantity) {
      return { error: true, statusCode: 409, message: `محصول ${item.productId} ناموجود یا موجودی کافی نیست.` }
    }

    // کاهش موجودی
    const currentStock = stockUpdates.get(product.id) ?? product.stock
    if (currentStock < item.quantity) {
      return { error: true, statusCode: 409, message: `موجودی محصول ${product.id} کافی نیست.` }
    }
    stockUpdates.set(product.id, currentStock - item.quantity)

    orderLines.push({
      productId: product.id,
      productName: product.name,
      productSubtitle: product.subtitle,
      unitPrice: product.price,
      quantity: item.quantity,
      lineTotal: product.price * item.quantity,
    })
  }

  // اعمال کاهش موجودی
  for (const [productId, newStock] of stockUpdates) {
    const product = mockProducts.find(p => p.id === productId)
    if (product) product.stock = newStock
  }

  const subtotal = orderLines.reduce((total, item) => total + item.lineTotal, 0)
  const totalAmount = subtotal + shippingCost

  const order = {
    id: nextOrderId++,
    ...body,
    subtotal,
    shippingCost,
    totalAmount,
    status: 'pending',
    paymentStatus: 'unpaid',
    items: orderLines,
  }

  mockOrders.push(order)

  return {
    success: true,
    orderId: order.id,
    subtotal,
    shippingCost,
    totalAmount,
    status: 'pending',
    paymentStatus: 'unpaid',
  }
}

function getOrder(orderId) {
  return mockOrders.find(o => o.id === orderId)
}

// ─── سرور HTTP ───

function createApp() {
  return async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`)

    // POST /api/orders
    if (url.pathname === '/api/orders' && req.method === 'POST') {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      let body
      try { body = JSON.parse(Buffer.concat(chunks).toString()) }
      catch { return sendJson(res, 400, { message: 'بدنه نامعتبر' }) }

      // شبیه‌سازی: اگر کاربر shippingCost یا totalAmount ارسال کند، نادیده بگیر
      // (سرور فقط از config استفاده می‌کند)
      const orderBody = {
        fullName: body.fullName,
        phone: body.phone,
        province: body.province,
        city: body.city,
        address: body.address,
        postalCode: body.postalCode,
        notes: body.notes,
        items: body.items,
        // shippingCost و totalAmount از body خوانده نمی‌شوند
      }

      const result = createOrder(orderBody)

      if (result.error) {
        res.writeHead(result.statusCode, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: result.message }))
        return
      }

      res.writeHead(201, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(result))
      return
    }

    // GET /api/orders/:id
    const orderMatch = url.pathname.match(/^\/api\/orders\/(\d+)$/)
    if (orderMatch && req.method === 'GET') {
      const orderId = Number(orderMatch[1])
      const order = getOrder(orderId)

      if (!order) {
        return sendJson(res, 404, { message: 'سفارش پیدا نشد.' })
      }

      return sendJson(res, 200, { success: true, order })
    }

    // GET /api/products
    if (url.pathname === '/api/products' && req.method === 'GET') {
      const active = mockProducts.filter(p => p.isActive)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(active))
      return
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

function resetProducts() {
  mockProducts[0].stock = 10
  mockProducts[1].stock = 5
  mockProducts[2].stock = 8
  mockOrders.length = 0
  nextOrderId = 100
}

const validOrderBody = {
  fullName: 'علی رضایی',
  phone: '09123456789',
  province: 'تهران',
  city: 'تهران',
  address: 'خیابان ولیعصر، پلاک ۱۰',
  postalCode: '1234567890',
  notes: '',
  items: [
    { productId: 1, quantity: 2 },
    { productId: 2, quantity: 1 },
  ],
}

// ─── تست‌ها ───

async function test1_zeroShippingDev() {
  console.log('\n━━━ تست ۱: هزینه ارسال صفر در Development ━━━')
  resetProducts()
  currentShippingCost = 0
  isProduction = false

  const { server, baseUrl } = await startServer()
  const { status, body } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validOrderBody),
  })

  assert(status === 201, `HTTP ${status} (باید ۲۰۱ باشد)`)
  assert(body?.shippingCost === 0, `shippingCost = ${body?.shippingCost} (باید ۰ باشد)`)
  // subtotal = 5000*2 + 3000*1 = 13000
  assert(body?.subtotal === 13000, `subtotal = ${body?.subtotal} (باید ۱۳۰۰۰ باشد)`)
  assert(body?.totalAmount === 13000, `totalAmount = ${body?.totalAmount} (باید ۱۳۰۰۰ باشد)`)

  server.close()
}

async function test2_nonZeroShipping() {
  console.log('\n━━━ تست ۲: هزینه ارسال ثابت غیرصفر ━━━')
  resetProducts()
  currentShippingCost = 50000
  isProduction = false

  const { server, baseUrl } = await startServer()
  const { status, body } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validOrderBody),
  })

  assert(status === 201, `HTTP ${status} (باید ۲۰۱ باشد)`)
  assert(body?.shippingCost === 50000, `shippingCost = ${body?.shippingCost} (باید ۵۰۰۰۰ باشد)`)

  server.close()
}

async function test3_correctCalculation() {
  console.log('\n━━━ تست ۳: محاسبه صحیح subtotal + shippingCost ━━━')
  resetProducts()
  currentShippingCost = 30000
  isProduction = false

  const { server, baseUrl } = await startServer()
  const { status, body } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validOrderBody),
  })

  assert(status === 201, `HTTP ${status} (باید ۲۰۱ باشد)`)
  // subtotal = 5000*2 + 3000*1 = 13000
  assert(body?.subtotal === 13000, `subtotal = ${body?.subtotal} (باید ۱۳۰۰۰ باشد)`)
  assert(body?.shippingCost === 30000, `shippingCost = ${body?.shippingCost} (باید ۳۰۰۰۰ باشد)`)
  // totalAmount = 13000 + 30000 = 43000
  assert(body?.totalAmount === 43000, `totalAmount = ${body?.totalAmount} (باید ۴۳۰۰۰ باشد)`)

  server.close()
}

async function test4_savedCorrectly() {
  console.log('\n━━━ تست ۴: ذخیره صحیح shippingCost و totalAmount در دیتابیس ━━━')
  resetProducts()
  currentShippingCost = 25000
  isProduction = false

  const { server, baseUrl } = await startServer()

  // ثبت سفارش
  const { status: createStatus, body: createBody } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validOrderBody),
  })

  assert(createStatus === 201, `ثبت سفارش: HTTP ${createStatus}`)

  //读取 سفارش
  const { status: getStatus, body: getBody } = await fetchApi(baseUrl, `/api/orders/${createBody.orderId}`)

  assert(getStatus === 200, `خواندن سفارش: HTTP ${getStatus}`)
  assert(getBody?.order?.shippingCost === 25000, `shippingCost در دیتابیس = ${getBody?.order?.shippingCost} (باید ۲۵۰۰۰ باشد)`)
  // subtotal = 13000, totalAmount = 13000 + 25000 = 38000
  assert(getBody?.order?.totalAmount === 38000, `totalAmount در دیتابیس = ${getBody?.order?.totalAmount} (باید ۳۸۰۰۰ باشد)`)
  assert(getBody?.order?.subtotal === 13000, `subtotal در دیتابیس = ${getBody?.order?.subtotal} (باید ۱۳۰۰۰ باشد)`)

  server.close()
}

async function test5_preventTampering() {
  console.log('\n━━━ تست ۵: جلوگیری از دست‌کاری هزینه ارسال توسط کاربر ━━━')
  resetProducts()
  currentShippingCost = 20000
  isProduction = false

  const { server, baseUrl } = await startServer()

  // کاربر shippingCost=1 و totalAmount=1 ارسال می‌کند
  const maliciousBody = {
    ...validOrderBody,
    shippingCost: 1,
    totalAmount: 1,
  }

  const { status, body } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(maliciousBody),
  })

  assert(status === 201, `HTTP ${status} (باید ۲۰۱ باشد – سفارش ثبت شود)`)
  // سرور باید shippingCost=20000 استفاده کند، نه 1
  assert(body?.shippingCost === 20000, `shippingCost = ${body?.shippingCost} (باید ۲۰۰۰۰ باشد – نه ۱)`)
  // subtotal = 13000, totalAmount = 13000 + 20000 = 33000
  assert(body?.totalAmount === 33000, `totalAmount = ${body?.totalAmount} (باید ۳۳۰۰۰ باشد – نه ۱)`)

  server.close()
}

async function test6_consistentAmounts() {
  console.log('\n━━━ تست ۶: یکسان بودن مبلغ سبد خرید، تسویه و سفارش ثبت‌شده ━━━')
  resetProducts()
  currentShippingCost = 15000
  isProduction = false

  // محاسبه سمت کاربر (سبد خرید)
  const userSubtotal = 5000 * 2 + 3000 * 1 // = 13000
  const userFinalTotal = userSubtotal + 15000 // = 28000

  const { server, baseUrl } = await startServer()
  const { status, body } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validOrderBody),
  })

  assert(status === 201, `HTTP ${status}`)
  assert(body?.subtotal === userSubtotal, `subtotal سفارش = ${body?.subtotal} = subtotal سبد = ${userSubtotal}`)
  assert(body?.shippingCost === 15000, `shippingCost سفارش = ${body?.shippingCost} = shippingCost نمایش = ۱۵۰۰۰`)
  assert(body?.totalAmount === userFinalTotal, `totalAmount سفارش = ${body?.totalAmount} = total نهایی سبد = ${userFinalTotal}`)

  server.close()
}

async function test7_productionError() {
  console.log('\n━━━ تست ۷: خطای تنظیم نبودن هزینه ارسال در Production ━━━')
  resetProducts()
  currentShippingCost = null // خالی
  isProduction = true

  const { server, baseUrl } = await startServer()
  const { status, body } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validOrderBody),
  })

  assert(status === 500, `HTTP ${status} (باید ۵۰۰ باشد)`)
  assert(body?.message?.includes('هزینه ارسال'), `پیام خطا: "${body?.message}"`)

  server.close()
}

async function test8_preserveStockAndTransaction() {
  console.log('\n━━━ تست ۸: حفظ عملکرد موجودی، ثبت سفارش و تراکنش ━━━')
  resetProducts()
  currentShippingCost = 10000
  isProduction = false

  const { server, baseUrl } = await startServer()

  // موجودی قبل
  const { body: productsBefore } = await fetchApi(baseUrl, '/api/products')
  const stock1Before = productsBefore.find(p => p.id === 1).stock
  const stock2Before = productsBefore.find(p => p.id === 2).stock

  // ثبت سفارش
  const { status, body: orderBody } = await fetchApi(baseUrl, '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(validOrderBody),
  })

  assert(status === 201, `ثبت سفارش: HTTP ${status}`)

  // موجودی بعد
  const { body: productsAfter } = await fetchApi(baseUrl, '/api/products')
  const stock1After = productsAfter.find(p => p.id === 1).stock
  const stock2After = productsAfter.find(p => p.id === 2).stock

  // محصول ۱: 2 عدد سفارش داده شده
  assert(stock1After === stock1Before - 2, `موجودی محصول ۱: ${stock1Before} → ${stock1After} (کاهش ۲)`)
  // محصول ۲: 1 عدد سفارش داده شده
  assert(stock2After === stock2Before - 1, `موجودی محصول ۲: ${stock2Before} → ${stock2After} (کاهش ۱)`)

  // وضعیت سفارش
  assert(orderBody?.status === 'pending', `وضعیت: ${orderBody?.status} (باید pending باشد)`)
  assert(orderBody?.paymentStatus === 'unpaid', `وضعیت پرداخت: ${orderBody?.paymentStatus} (باید unpaid باشد)`)

  server.close()
}

// ─── اجرای تست‌ها ───

async function main() {
  console.log('╔══════════════════════════════════════════════════════╗')
  console.log('║  آزمایش هزینه ثابت ارسال  ║')
  console.log('╚══════════════════════════════════════════════════════╝')

  await test1_zeroShippingDev()
  await test2_nonZeroShipping()
  await test3_correctCalculation()
  await test4_savedCorrectly()
  await test5_preventTampering()
  await test6_consistentAmounts()
  await test7_productionError()
  await test8_preserveStockAndTransaction()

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