
import { db, schema } from '@nuxthub/db'
import {
  createError,
  defineEventHandler,
  readBody,
  setResponseStatus,
} from 'h3'

import { validateContentType } from '#server/utils/request-guard'

// بررسی متن‌های ضروری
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

// اعتبارسنجی اعداد صحیح مثبت مربوط به بسته‌بندی
const getPositiveInteger = (
  value: unknown,
  defaultValue: number,
  fieldName: string,
): number => {
  const result = value === undefined ? defaultValue : value

  if (
    typeof result !== 'number' ||
    !Number.isSafeInteger(result) ||
    result <= 0 ||
    result > 2147483647
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: `${fieldName} معتبر نیست.`,
    })
  }

  return result
}
// بررسی پس‌زمینه‌های گرادیانی مجاز
const isValidGradient = (value: string) => {
  return /^linear-gradient\(\s*-?\d+(?:\.\d+)?deg\s*,\s*(?:#[0-9a-fA-F]{6}\s*,\s*)*#[0-9a-fA-F]{6}\s*\)$/.test(value)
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
      statusMessage: 'شما اجازه ثبت محصول را ندارید.',
    })
  }
  const body = await readBody<Record<string, unknown>>(event)

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات محصول نامعتبر است.',
    })
  }

  // دریافت اطلاعات اصلی محصول
  const name = getRequiredText(body.name, 'نام محصول', 150)

  const subtitle = getRequiredText(
    body.subtitle,
    'توضیحات کوتاه محصول',
    180,
  )

  // بررسی توضیحات کامل (اختیاری)
  let description: string | null = null

  if (body.description !== undefined && body.description !== null) {
    if (
      typeof body.description !== 'string' ||
      body.description.trim().length > 5000
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: 'توضیحات محصول نامعتبر است.',
      })
    }

    description = body.description.trim() || null
  }

  const mark = getRequiredText(body.mark, 'نشان محصول', 8)

  // بررسی قیمت محصول
  const price = body.price

  if (
    typeof price !== 'number' ||
    !Number.isSafeInteger(price) ||
    price <= 0
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'قیمت محصول معتبر نیست.',
    })
  }

  // دریافت و بررسی موجودی انبار
const stock = body.stock === undefined ? 0 : body.stock

if (
  typeof stock !== 'number' ||
  !Number.isSafeInteger(stock) ||
  stock < 0 ||
  stock > 2147483647
) {
  throw createError({
    statusCode: 400,
    statusMessage: 'تعداد موجودی محصول معتبر نیست.',
  })
}

// دریافت مشخصات بسته‌بندی
const weightGrams = getPositiveInteger(
  body.weightGrams,
  500,
  'وزن بسته‌بندی',
)

const packageLengthCm = getPositiveInteger(
  body.packageLengthCm,
  22,
  'طول بسته‌بندی',
)

const packageWidthCm = getPositiveInteger(
  body.packageWidthCm,
  14,
  'عرض بسته‌بندی',
)

const packageHeightCm = getPositiveInteger(
  body.packageHeightCm,
  10,
  'ارتفاع بسته‌بندی',
)
  // بررسی قیمت قبلی محصول
  let oldPrice: number | null = null

  if (body.oldPrice !== undefined && body.oldPrice !== null) {
    if (
      typeof body.oldPrice !== 'number' ||
      !Number.isSafeInteger(body.oldPrice) ||
      body.oldPrice < price
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: 'قیمت قبلی باید از قیمت فعلی بیشتر یا برابر باشد.',
      })
    }

    oldPrice = body.oldPrice
  }

  // بررسی برچسب محصول
  let badge: string | null = null

  if (body.badge !== undefined && body.badge !== null && body.badge !== '') {
    badge = getRequiredText(body.badge, 'برچسب محصول', 50)
  }

  // دریافت رنگ‌بندی کارت محصول
  const visualBg = getRequiredText(
    body.visualBg,
    'پس‌زمینه بدنه محصول',
    300,
  )

  const screenBg = getRequiredText(
    body.screenBg,
    'پس‌زمینه صفحه محصول',
    300,
  )

  if (!isValidGradient(visualBg) || !isValidGradient(screenBg)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'رنگ‌بندی محصول معتبر نیست.',
    })
  }

  // بررسی وضعیت فعال بودن محصول
  const isActive = body.isActive === undefined ? true : body.isActive

  if (typeof isActive !== 'boolean') {
    throw createError({
      statusCode: 400,
      statusMessage: 'وضعیت محصول معتبر نیست.',
    })
  }

  // ذخیره محصول در دیتابیس
  const [newProduct] = await db
    .insert(schema.products)
    .values({
  name,
  subtitle,
  description,
  price,
  oldPrice,
  badge,
  mark,
  visualBg,
  screenBg,
  stock,
weightGrams,
packageLengthCm,
packageWidthCm,
packageHeightCm,
isActive,
})
    .returning({
      id: schema.products.id,
      name: schema.products.name,
      subtitle: schema.products.subtitle,
      description: schema.products.description,
      price: schema.products.price,
      oldPrice: schema.products.oldPrice,
      badge: schema.products.badge,
      mark: schema.products.mark,
      visualBg: schema.products.visualBg,
      screenBg: schema.products.screenBg,
stock: schema.products.stock,
weightGrams: schema.products.weightGrams,
packageLengthCm: schema.products.packageLengthCm,
packageWidthCm: schema.products.packageWidthCm,
packageHeightCm: schema.products.packageHeightCm,
isActive: schema.products.isActive,
    })

  if (!newProduct) {
    throw createError({
      statusCode: 500,
      statusMessage: 'ذخیره محصول انجام نشد.',
    })
  }

  setResponseStatus(event, 201)

  return {
    success: true,
    message: 'محصول با موفقیت ثبت شد.',
    product: newProduct,
  }
})
