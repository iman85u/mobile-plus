
import { db, schema } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import {
  createError,
  defineEventHandler,
  getRouterParam,
} from 'h3'

export default defineEventHandler(async (event) => {
  // این API فقط در محیط توسعه فعال است
  if (!import.meta.dev) {
    throw createError({
      statusCode: 404,
      statusMessage: 'این مسیر در دسترس نیست.',
    })
  }

  // دریافت شناسه سفارش از آدرس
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

  // دریافت اطلاعات ضروری سفارش از دیتابیس
  const [order] = await db
    .select({
      id: schema.orders.id,
      totalAmount: schema.orders.totalAmount,
      status: schema.orders.status,
      paymentStatus: schema.orders.paymentStatus,
    })
    .from(schema.orders)
    .where(eq(schema.orders.id, orderId))
    .limit(1)

  if (!order) {
    throw createError({
      statusCode: 404,
      statusMessage: 'سفارش موردنظر پیدا نشد.',
    })
  }

  return {
    success: true,
    orderId: order.id,
    totalAmount: order.totalAmount,
    status: order.status,
    paymentStatus: order.paymentStatus,
  }
})
