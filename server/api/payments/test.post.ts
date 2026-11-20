
import { db, schema } from '@nuxthub/db'
import { and, eq, sql } from 'drizzle-orm'
import {
  createError,
  defineEventHandler,
  readBody,
} from 'h3'

type TestPaymentResult = 'success' | 'failed'

export default defineEventHandler(async (event) => {
  // درگاه آزمایشی فقط در محیط توسعه فعال است
  if (!import.meta.dev) {
    throw createError({
      statusCode: 404,
      statusMessage: 'این مسیر در دسترس نیست.',
    })
  }

  // دریافت اطلاعات پرداخت
  const body = await readBody<Record<string, unknown>>(event)

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    typeof body.orderId !== 'number' ||
    !Number.isSafeInteger(body.orderId) ||
    body.orderId <= 0 ||
    (body.result !== 'success' && body.result !== 'failed')
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات پرداخت آزمایشی نامعتبر است.',
    })
  }

  const orderId = body.orderId
  const paymentResult = body.result as TestPaymentResult

  // ثبت نتیجه پرداخت و مدیریت موجودی در یک تراکنش
  const result = await db.transaction(async (tx) => {
    // دریافت وضعیت فعلی سفارش
    const [existingOrder] = await tx
      .select({
        id: schema.orders.id,
        status: schema.orders.status,
        paymentStatus: schema.orders.paymentStatus,
      })
      .from(schema.orders)
      .where(eq(schema.orders.id, orderId))
      .limit(1)

    if (!existingOrder) {
      throw createError({
        statusCode: 404,
        statusMessage: 'سفارش موردنظر پیدا نشد.',
      })
    }

    // سفارش لغوشده قابل پرداخت نیست
    if (existingOrder.status === 'cancelled') {
      throw createError({
        statusCode: 409,
        statusMessage: 'این سفارش لغو شده و امکان پرداخت ندارد.',
      })
    }

    // جلوگیری از پرداخت مجدد
    if (existingOrder.paymentStatus !== 'unpaid') {
      throw createError({
        statusCode: 409,
        statusMessage: 'وضعیت پرداخت این سفارش قبلاً ثبت شده است.',
      })
    }

    // تعیین وضعیت جدید سفارش و پرداخت
    const updateValues =
      paymentResult === 'success'
        ? {
            paymentStatus: 'paid' as const,
          }
        : {
            paymentStatus: 'failed' as const,
            status: 'cancelled' as const,
          }

    // به‌روزرسانی مشروط برای جلوگیری از پردازش هم‌زمان
    const [updatedOrder] = await tx
      .update(schema.orders)
      .set(updateValues)
      .where(
        and(
          eq(schema.orders.id, orderId),
          eq(schema.orders.status, existingOrder.status),
          eq(schema.orders.paymentStatus, 'unpaid'),
        )
      )
      .returning({
        id: schema.orders.id,
        status: schema.orders.status,
        paymentStatus: schema.orders.paymentStatus,
      })

    if (!updatedOrder) {
      throw createError({
        statusCode: 409,
        statusMessage:
          'وضعیت سفارش هم‌زمان تغییر کرده است. دوباره بررسی کنید.',
      })
    }

    // در صورت پرداخت ناموفق، موجودی به انبار برمی‌گردد
    if (paymentResult === 'failed') {
      const orderItems = await tx
        .select({
          productId: schema.orderItems.productId,
          quantity: schema.orderItems.quantity,
        })
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, orderId))

      for (const item of orderItems) {
        // محصولی که قبلاً حذف شده است
        if (item.productId === null) continue

        await tx
          .update(schema.products)
          .set({
            stock: sql`${schema.products.stock} + ${item.quantity}`,
          })
          .where(eq(schema.products.id, item.productId))
      }
    }

    return updatedOrder
  })

  return {
    success: true,
    message:
      paymentResult === 'success'
        ? 'پرداخت آزمایشی با موفقیت انجام شد.'
        : 'پرداخت ناموفق بود و سفارش لغو شد. موجودی محصولات به انبار برگشت.',
    orderId: result.id,
    status: result.status,
    paymentStatus: result.paymentStatus,
  }
})
