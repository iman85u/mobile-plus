import {
  createError,
  defineEventHandler,
} from 'h3'
import { db, schema } from '@nuxthub/db'
import { desc, inArray } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  // بررسی نشست کاربر
  const session = await requireUserSession(event)

  // بررسی نقش مدیر
  const adminUser = session.user as { role?: string } | undefined

  if (adminUser?.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: 'شما اجازه دسترسی به سفارش‌ها را ندارید.',
    })
  }  // دریافت ۵۰ سفارش آخر
  const orders = await db
    .select({
      id: schema.orders.id,
      fullName: schema.orders.fullName,
      phone: schema.orders.phone,
      province: schema.orders.province,
city: schema.orders.city,
provinceCode: schema.orders.provinceCode,
cityCode: schema.orders.cityCode,
address: schema.orders.address,

// اطلاعات ارسال
shippingProvider: schema.orders.shippingProvider,
shippingService: schema.orders.shippingService,
shippingTrackingCode: schema.orders.shippingTrackingCode,
shippingWeightGrams: schema.orders.shippingWeightGrams,
shippingPackageWeightGrams: schema.orders.shippingPackageWeightGrams,
shippingLengthCm: schema.orders.shippingLengthCm,
shippingWidthCm: schema.orders.shippingWidthCm,
shippingHeightCm: schema.orders.shippingHeightCm,
      postalCode: schema.orders.postalCode,
      notes: schema.orders.notes,
      subtotal: schema.orders.subtotal,
      shippingCost: schema.orders.shippingCost,
      totalAmount: schema.orders.totalAmount,
      status: schema.orders.status,
      paymentStatus: schema.orders.paymentStatus,
      createdAt: schema.orders.createdAt,
    })
    .from(schema.orders)
    .orderBy(desc(schema.orders.createdAt))
    .limit(50)

  // اگر سفارشی وجود نداشت
  if (orders.length === 0) {
    return {
      success: true,
      orders: [],
    }
  }

  // دریافت محصولات مربوط به سفارش‌های بالا
  const orderItems = await db
    .select({
      id: schema.orderItems.id,
      orderId: schema.orderItems.orderId,
      productId: schema.orderItems.productId,
      productName: schema.orderItems.productName,
      productSubtitle: schema.orderItems.productSubtitle,
      unitPrice: schema.orderItems.unitPrice,
      quantity: schema.orderItems.quantity,
      lineTotal: schema.orderItems.lineTotal,
    })
    .from(schema.orderItems)
    .where(
      inArray(
        schema.orderItems.orderId,
        orders.map(order => order.id)
      )
    )

  // دسته‌بندی محصولات بر اساس شماره سفارش
  const itemsByOrder = new Map<number, typeof orderItems>()

  for (const item of orderItems) {
    const currentItems = itemsByOrder.get(item.orderId) ?? []

    currentItems.push(item)

    itemsByOrder.set(item.orderId, currentItems)
  }

  // ترکیب سفارش‌ها با محصولاتشان
  return {
    success: true,
    orders: orders.map(order => ({
      ...order,
      items: itemsByOrder.get(order.id) ?? [],
    })),
  }
})
