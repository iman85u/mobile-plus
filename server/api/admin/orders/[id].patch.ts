import {
  createError,
  defineEventHandler,
  getRouterParam,
  readBody,
} from 'h3'

import { db, schema } from '@nuxthub/db'
import { and, eq, sql } from 'drizzle-orm'

import { validateContentType } from '#server/utils/request-guard'

const allowedStatuses = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
] as const

type OrderStatus = typeof allowedStatuses[number]

export default defineEventHandler(async (event) => {
  // بررسی Content-Type برای APIهای JSON
  validateContentType(event)

  // بررسی نشست کاربر
  const session = await requireUserSession(event)

  // بررسی نقش مدیر
  const adminUser = session.user as { role?: string } | undefined

  if (adminUser?.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: 'شما اجازه تغییر وضعیت سفارش را ندارید.',
    })
  }

  // دریافت شناسه سفارش
  const id = getRouterParam(event, 'id')

if (!id || !/^[1-9]\d*$/.test(id)) {
      throw createError({
      statusCode: 400,
      statusMessage: 'شناسه سفارش معتبر نیست.',
    })
  }

  const orderId = Number(id)

  if (!Number.isSafeInteger(orderId)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شناسه سفارش معتبر نیست.',
    })
  }

  // دریافت وضعیت جدید
  const body = await readBody<{ status?: unknown }>(event)

  if (
    !body ||
    typeof body.status !== 'string' ||
    !allowedStatuses.includes(body.status as OrderStatus)
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'وضعیت انتخاب‌شده معتبر نیست.',
    })
  }

  const newStatus = body.status as OrderStatus

  // دریافت وضعیت فعلی سفارش
  const [existingOrder] = await db
    .select({
      id: schema.orders.id,
      status: schema.orders.status,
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

  // اگر وضعیت تغییری نکرده، موجودی دست‌نخورده باقی می‌ماند
  if (existingOrder.status === newStatus) {
    return {
      success: true,
      message: 'وضعیت سفارش تغییری نکرده است.',
      orderId: existingOrder.id,
      status: existingOrder.status,
    }
  }

  // سفارش لغوشده قابل فعال‌سازی مجدد نیست
  if (existingOrder.status === 'cancelled') {
    throw createError({
      statusCode: 409,
      statusMessage: 'سفارش لغوشده قابل فعال‌سازی مجدد نیست.',
    })
  }

  // سفارش ارسال‌شده یا تحویل‌شده قابل لغو نیست
  if (
    newStatus === 'cancelled' &&
    (
      existingOrder.status === 'shipped' ||
      existingOrder.status === 'delivered'
    )
  ) {
    throw createError({
      statusCode: 409,
      statusMessage: 'سفارش ارسال‌شده یا تحویل‌شده قابل لغو نیست.',
    })
  }

  // تغییر وضعیت و بازگرداندن موجودی در یک تراکنش
  const updatedOrder = await db.transaction(async (tx) => {

    // تغییر وضعیت سفارش
    const [updated] = await tx
      .update(schema.orders)
      .set({
        status: newStatus,
      })
      .where(
        and(
          eq(schema.orders.id, orderId),
          eq(schema.orders.status, existingOrder.status),
        )
      )
      .returning({
        id: schema.orders.id,
        status: schema.orders.status,
      })

    if (!updated) {
      throw createError({
        statusCode: 409,
        statusMessage: 'وضعیت سفارش هم‌زمان تغییر کرده است. صفحه را به‌روزرسانی کنید.',
      })
    }

    // اگر سفارش لغو شده، موجودی محصولات را برگردان
    if (newStatus === 'cancelled') {

      // دریافت محصولات سفارش
      const orderItems = await tx
        .select({
          productId: schema.orderItems.productId,
          quantity: schema.orderItems.quantity,
        })
        .from(schema.orderItems)
        .where(eq(schema.orderItems.orderId, orderId))

      // افزایش موجودی هر محصول
      for (const item of orderItems) {

        // ممکن است محصول قبلاً حذف شده باشد
        if (item.productId === null) continue

        await tx
          .update(schema.products)
          .set({
            stock: sql`${schema.products.stock} + ${item.quantity}`,
          })
          .where(eq(schema.products.id, item.productId))
      }
    }

    return updated
  })

  return {
    success: true,
    message: newStatus === 'cancelled'
      ? 'سفارش لغو شد و موجودی محصولات به انبار برگشت.'
      : 'وضعیت سفارش با موفقیت تغییر کرد.',
    orderId: updatedOrder.id,
    status: updatedOrder.status,
  }
})