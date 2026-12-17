import { db, schema } from '@nuxthub/db'
import { eq } from 'drizzle-orm'

import {
  createError,
  defineEventHandler,
  getRouterParam,
  readBody,
} from 'h3'

import { validateContentType } from '#server/utils/request-guard'

// شرکت‌های حمل‌ونقل مجاز
const allowedProviders = ['post', 'tipax'] as const

type ShippingProvider = typeof allowedProviders[number]

// اعتبارسنجی متن‌های اختیاری
const getOptionalText = (
  value: unknown,
  fieldName: string,
  maxLength: number,
): string | null => {
  if (value === undefined || value === null || value === '') {
    return null
  }

  if (
    typeof value !== 'string' ||
    value.trim().length > maxLength
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: `${fieldName} معتبر نیست.`,
    })
  }

  return value.trim() || null
}

// اعتبارسنجی اعداد مثبت اختیاری
const getOptionalPositiveInteger = (
  value: unknown,
  fieldName: string,
): number | null => {
  if (value === undefined || value === null || value === '') {
    return null
  }

  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value <= 0 ||
    value > 2147483647
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: `${fieldName} معتبر نیست.`,
    })
  }

  return value
}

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
      statusMessage: 'شما اجازه ویرایش اطلاعات ارسال را ندارید.',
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

  // دریافت اطلاعات درخواست
  const body = await readBody<Record<string, unknown>>(event)

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات ارسال نامعتبر است.',
    })
  }

  // بررسی شرکت حمل‌ونقل
  if (
    typeof body.shippingProvider !== 'string' ||
    !allowedProviders.includes(body.shippingProvider as ShippingProvider)
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شرکت حمل‌ونقل انتخاب‌شده معتبر نیست.',
    })
  }

  const shippingProvider = body.shippingProvider as ShippingProvider

  // بررسی هزینه ارسال
  const shippingCost = body.shippingCost

  if (
    typeof shippingCost !== 'number' ||
    !Number.isSafeInteger(shippingCost) ||
    shippingCost < 0
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'هزینه ارسال معتبر نیست.',
    })
  }

  // دریافت اطلاعات تکمیلی ارسال
  const shippingService = getOptionalText(
    body.shippingService,
    'نوع سرویس ارسال',
    50,
  )

  const shippingTrackingCode = getOptionalText(
    body.shippingTrackingCode,
    'کد رهگیری',
    100,
  )

  // دریافت وزن و ابعاد بسته
  const shippingWeightGrams = getOptionalPositiveInteger(
    body.shippingWeightGrams,
    'وزن محصولات',
  )

  const shippingPackageWeightGrams = getOptionalPositiveInteger(
    body.shippingPackageWeightGrams,
    'وزن نهایی بسته',
  )

  const shippingLengthCm = getOptionalPositiveInteger(
    body.shippingLengthCm,
    'طول بسته',
  )

  const shippingWidthCm = getOptionalPositiveInteger(
    body.shippingWidthCm,
    'عرض بسته',
  )

  const shippingHeightCm = getOptionalPositiveInteger(
    body.shippingHeightCm,
    'ارتفاع بسته',
  )

  // بررسی کامل بودن ابعاد بسته
  const dimensions = [
    shippingLengthCm,
    shippingWidthCm,
    shippingHeightCm,
  ]

  const hasSomeDimensions = dimensions.some(value => value !== null)
  const hasAllDimensions = dimensions.every(value => value !== null)

  if (hasSomeDimensions && !hasAllDimensions) {
    throw createError({
      statusCode: 400,
      statusMessage: 'طول، عرض و ارتفاع بسته باید همگی وارد شوند.',
    })
  }

  // وزن نهایی نباید کمتر از وزن محصولات باشد
  if (
    shippingWeightGrams !== null &&
    shippingPackageWeightGrams !== null &&
    shippingPackageWeightGrams < shippingWeightGrams
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'وزن نهایی بسته نمی‌تواند کمتر از وزن محصولات باشد.',
    })
  }

  // بررسی وجود سفارش
  const [existingOrder] = await db
    .select({
      id: schema.orders.id,
      subtotal: schema.orders.subtotal,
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

  // سفارش لغوشده قابل ارسال نیست
  if (existingOrder.status === 'cancelled') {
    throw createError({
      statusCode: 409,
      statusMessage: 'امکان ثبت اطلاعات ارسال برای سفارش لغوشده وجود ندارد.',
    })
  }

  // محاسبه مبلغ نهایی سفارش
  const totalAmount = existingOrder.subtotal + shippingCost

  if (!Number.isSafeInteger(totalAmount)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'مبلغ نهایی سفارش معتبر نیست.',
    })
  }

  // ذخیره اطلاعات ارسال در دیتابیس
  const [updatedOrder] = await db
    .update(schema.orders)
    .set({
      shippingProvider,
      shippingService,
      shippingTrackingCode,
      shippingCost,
      totalAmount,
      shippingWeightGrams,
      shippingPackageWeightGrams,
      shippingLengthCm,
      shippingWidthCm,
      shippingHeightCm,
      updatedAt: new Date(),
    })
    .where(eq(schema.orders.id, orderId))
    .returning({
      id: schema.orders.id,
      shippingProvider: schema.orders.shippingProvider,
      shippingService: schema.orders.shippingService,
      shippingTrackingCode: schema.orders.shippingTrackingCode,
      shippingCost: schema.orders.shippingCost,
      totalAmount: schema.orders.totalAmount,
      shippingWeightGrams: schema.orders.shippingWeightGrams,
      shippingPackageWeightGrams: schema.orders.shippingPackageWeightGrams,
      shippingLengthCm: schema.orders.shippingLengthCm,
      shippingWidthCm: schema.orders.shippingWidthCm,
      shippingHeightCm: schema.orders.shippingHeightCm,
    })

  if (!updatedOrder) {
    throw createError({
      statusCode: 500,
      statusMessage: 'ذخیره اطلاعات ارسال انجام نشد.',
    })
  }

  return {
    success: true,
    message: 'اطلاعات ارسال سفارش با موفقیت ذخیره شد.',
    order: updatedOrder,
  }
})