import { db, schema } from '@nuxthub/db'
import { and, eq } from 'drizzle-orm'

import {
  createError,
  defineEventHandler,
  readBody,
} from 'h3'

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

export default defineEventHandler(async (event) => {
  // دریافت اطلاعات جستجوی سفارش
  const body = await readBody<Record<string, unknown>>(event)

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات پیگیری سفارش معتبر نیست.',
    })
  }

  // بررسی شماره سفارش
  const orderIdText = String(body.orderId ?? '').trim()

  if (!/^[1-9]\d*$/.test(orderIdText)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شماره سفارش معتبر نیست.',
    })
  }

  const orderId = Number(orderIdText)

  if (!Number.isSafeInteger(orderId)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شماره سفارش معتبر نیست.',
    })
  }

  // بررسی شماره موبایل
  if (typeof body.phone !== 'string' || body.phone.length > 30) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شماره موبایل معتبر نیست.',
    })
  }

  const phone = normalizeDigits(body.phone)

  if (!/^09\d{9}$/.test(phone)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شماره موبایل باید ۱۱ رقم باشد.',
    })
  }

  // جستجوی سفارش با شماره سفارش و موبایل
  const [order] = await db
    .select({
      id: schema.orders.id,
      fullName: schema.orders.fullName,
      subtotal: schema.orders.subtotal,
      shippingCost: schema.orders.shippingCost,
      totalAmount: schema.orders.totalAmount,
      status: schema.orders.status,
      paymentStatus: schema.orders.paymentStatus,
      shippingProvider: schema.orders.shippingProvider,
      shippingService: schema.orders.shippingService,
      shippingTrackingCode: schema.orders.shippingTrackingCode,
      createdAt: schema.orders.createdAt,
    })
    .from(schema.orders)
    .where(
      and(
        eq(schema.orders.id, orderId),
        eq(schema.orders.phone, phone),
      )
    )
    .limit(1)

  // اگر سفارش پیدا نشد
  if (!order) {
    throw createError({
      statusCode: 404,
      statusMessage: 'سفارشی با این شماره سفارش و شماره موبایل پیدا نشد.',
    })
  }

  // دریافت محصولات سفارش
  const items = await db
    .select({
      id: schema.orderItems.id,
      productName: schema.orderItems.productName,
      productSubtitle: schema.orderItems.productSubtitle,
      unitPrice: schema.orderItems.unitPrice,
      quantity: schema.orderItems.quantity,
      lineTotal: schema.orderItems.lineTotal,
    })
    .from(schema.orderItems)
    .where(eq(schema.orderItems.orderId, orderId))

  // نمایش اطلاعات سفارش
  return {
    success: true,
    order: {
      ...order,
      items,
    },
  }
})