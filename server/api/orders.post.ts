
import { db, schema } from '@nuxthub/db'
import { and, eq, gte, sql } from 'drizzle-orm'
import {
  createError,
  defineEventHandler,
  readBody,
  setResponseStatus,
} from 'h3'

import { getShippingCost } from '#server/utils/shipping'

// تبدیل اعداد فارسی و عربی به انگلیسی
const normalizeDigits = (value: string) => {
  return value
    .replace(/[۰-۹]/g, digit =>
      String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
    )
    .replace(/[٠-٩]/g, digit =>
      String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))
    )
    .replace(/\D/g, '')
}

// اعتبارسنجی اطلاعات متنی
const getRequiredText = (
  value: unknown,
  fieldName: string,
  maxLength: number,
): string => {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.trim().length > maxLength
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: `اطلاعات ${fieldName} نامعتبر است.`,
    })
  }

  return value.trim()
}

export default defineEventHandler(async (event) => {
  const body = await readBody<Record<string, unknown>>(event)

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات سفارش نامعتبر است.',
    })
  }

  // دریافت اطلاعات مشتری
  const fullName = getRequiredText(
    body.fullName,
    'نام و نام خانوادگی',
    120,
  )

  const phone = normalizeDigits(
    getRequiredText(body.phone, 'شماره موبایل', 30)
  )

  const province = getRequiredText(body.province, 'استان', 100)
  const city = getRequiredText(body.city, 'شهر', 100)
  const address = getRequiredText(body.address, 'نشانی', 1000)

  const postalCode = normalizeDigits(
    getRequiredText(body.postalCode, 'کد پستی', 30)
  )

  const notes =
    typeof body.notes === 'string'
      ? body.notes.trim().slice(0, 1000)
      : ''

  // بررسی اطلاعات مشتری
  if (fullName.length < 3 || address.length < 10) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات واردشده کامل نیست.',
    })
  }

  if (!/^09\d{9}$/.test(phone)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شماره موبایل معتبر نیست.',
    })
  }

  if (!/^\d{10}$/.test(postalCode)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'کد پستی باید ۱۰ رقم باشد.',
    })
  }

  // بررسی سبد خرید
  if (
    !Array.isArray(body.items) ||
    body.items.length === 0 ||
    body.items.length > 30
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'سبد خرید نامعتبر است.',
    })
  }

  // اعتبارسنجی شناسه و تعداد محصولات
  const seenIds = new Set<number>()

  const requestedItems = body.items.map((value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'اطلاعات محصول نامعتبر است.',
      })
    }

    const item = value as Record<string, unknown>

    const productId = item.productId
    const quantity = item.quantity

    if (
      typeof productId !== 'number' ||
      !Number.isSafeInteger(productId) ||
      productId <= 0 ||
      typeof quantity !== 'number' ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 99 ||
      seenIds.has(productId)
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: 'شناسه یا تعداد محصول نامعتبر است.',
      })
    }

    seenIds.add(productId)

    return {
      productId,
      quantity,
    }
  })

  // دریافت هزینه ثابت ارسال از تنظیمات سرور (اعتبارسنجی‌شده)
  // قبل از شروع تراکنش – در Production اگر تنظیم نشده باشد، خطا می‌دهد
  const shippingCost = getShippingCost(event)

  // ثبت سفارش و کاهش موجودی در یک تراکنش
  const orderResult = await db.transaction(async (tx) => {
    const orderLines: Array<{
      productId: number
      productName: string
      productSubtitle: string
      unitPrice: number
      quantity: number
      lineTotal: number
    }> = []

    // بررسی و کاهش موجودی هر محصول
    for (const item of requestedItems) {
      const [product] = await tx
        .update(schema.products)
        .set({
          stock: sql`${schema.products.stock} - ${item.quantity}`,
        })
        .where(
          and(
            eq(schema.products.id, item.productId),
            eq(schema.products.isActive, true),
            gte(schema.products.stock, item.quantity),
          )
        )
        .returning({
          id: schema.products.id,
          name: schema.products.name,
          subtitle: schema.products.subtitle,
          price: schema.products.price,
        })

      // محصول وجود ندارد، غیرفعال است یا موجودی کافی ندارد
      if (!product) {
        throw createError({
          statusCode: 409,
          statusMessage:
            `محصول با شناسه ${item.productId} موجود نیست یا موجودی کافی ندارد.`,
        })
      }

      // محاسبه مبلغ محصول
      const lineTotal = product.price * item.quantity

      if (
        !Number.isSafeInteger(product.price) ||
        product.price <= 0 ||
        !Number.isSafeInteger(lineTotal)
      ) {
        throw createError({
          statusCode: 500,
          statusMessage: 'مبلغ محصول معتبر نیست.',
        })
      }

      orderLines.push({
        productId: product.id,
        productName: product.name,
        productSubtitle: product.subtitle,
        unitPrice: product.price,
        quantity: item.quantity,
        lineTotal,
      })
    }

    // محاسبه مجموع محصولات
    const subtotal = orderLines.reduce(
      (total, item) => total + item.lineTotal,
      0
    )

    if (!Number.isSafeInteger(subtotal)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'مبلغ کل سفارش نامعتبر است.',
      })
    }

    // محاسبه مبلغ نهایی: مجموع محصولات + هزینه ثابت ارسال
    const totalAmount = subtotal + shippingCost

    if (!Number.isSafeInteger(totalAmount)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'مبلغ نهایی سفارش نامعتبر است.',
      })
    }

    // ثبت اطلاعات سفارش
    const [newOrder] = await tx
      .insert(schema.orders)
      .values({
        fullName,
        phone,
        province,
        city,
        address,
        postalCode,
        notes: notes || null,
        subtotal,
        shippingCost,
        totalAmount,
      })
      .returning({
        id: schema.orders.id,
      })

    if (!newOrder) {
      throw createError({
        statusCode: 500,
        statusMessage: 'ثبت سفارش در دیتابیس انجام نشد.',
      })
    }

    // ثبت محصولات سفارش
    await tx
      .insert(schema.orderItems)
      .values(
        orderLines.map(item => ({
          ...item,
          orderId: newOrder.id,
        }))
      )

    return {
      orderId: newOrder.id,
      subtotal,
      shippingCost,
      totalAmount,
    }
  })

  // پاسخ موفقیت پس از پایان تراکنش
  setResponseStatus(event, 201)

  return {
    success: true,
    message: 'سفارش با موفقیت ثبت شد.',
    ...orderResult,
    status: 'pending',
    paymentStatus: 'unpaid',
  }
})
