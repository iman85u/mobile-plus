
import { db, schema } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import {
  createError,
  defineEventHandler,
  getRouterParam,
  readBody,
} from 'h3'

import { validateContentType } from '#server/utils/request-guard'

type ProductUpdate = {
  name?: string
  subtitle?: string
  description?: string | null
  price?: number
  oldPrice?: number | null
  badge?: string | null
  mark?: string
  visualBg?: string
  screenBg?: string
  stock?: number
  weightGrams?: number
  packageLengthCm?: number
  packageWidthCm?: number
  packageHeightCm?: number
  isActive?: boolean
}

const allowedFields = [
  'name',
  'subtitle',
  'description',
  'price',
  'oldPrice',
  'badge',
  'mark',
  'visualBg',
  'screenBg',
  'stock',
  'weightGrams',
  'packageLengthCm',
  'packageWidthCm',
  'packageHeightCm',
  'isActive',
]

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

// اعتبارسنجی وزن و ابعاد بسته‌بندی
const getPositiveInteger = (
  value: unknown,
  fieldName: string,
): number => {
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
      statusMessage: 'شما اجازه ویرایش محصول را ندارید.',
    })
  }

  // دریافت شناسه محصول
  const id = getRouterParam(event, 'id')

if (!id || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {   throw createError({
      statusCode: 400,
      statusMessage: 'شناسه محصول معتبر نیست.',
    })
  }

  const productId = Number(id)

  // دریافت محصول فعلی از دیتابیس
  const [currentProduct] = await db
    .select({
      id: schema.products.id,
      price: schema.products.price,
      oldPrice: schema.products.oldPrice,
    })
    .from(schema.products)
    .where(eq(schema.products.id, productId))
    .limit(1)

  if (!currentProduct) {
    throw createError({
      statusCode: 404,
      statusMessage: 'محصول موردنظر پیدا نشد.',
    })
  }

  // دریافت اطلاعات جدید
  const body = await readBody<Record<string, unknown>>(event)

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعات ارسالی معتبر نیست.',
    })
  }

  // جلوگیری از ارسال فیلدهای غیرمجاز
  if (
    Object.keys(body).some(key => !allowedFields.includes(key))
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'فیلد ارسالی مجاز نیست.',
    })
  }

  const updates: ProductUpdate = {}

  const hasField = (field: string) =>
    Object.prototype.hasOwnProperty.call(body, field)

  // نام محصول
  if (hasField('name')) {
    updates.name = getRequiredText(body.name, 'نام محصول', 150)
  }

  // توضیحات محصول
  if (hasField('subtitle')) {
    updates.subtitle = getRequiredText(
      body.subtitle,
      'توضیحات محصول',
      180,
    )
  }

  // توضیحات کامل محصول (اختیاری)
  if (hasField('description')) {
    if (body.description === null) {
      updates.description = null
    } else if (
      typeof body.description !== 'string' ||
      body.description.trim().length > 5000
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: 'توضیحات محصول نامعتبر است.',
      })
    } else {
      updates.description = body.description.trim() || null
    }
  }

  // نشان محصول
  if (hasField('mark')) {
    updates.mark = getRequiredText(body.mark, 'نشان محصول', 8)
  }

  // قیمت محصول
  if (hasField('price')) {
    if (
      typeof body.price !== 'number' ||
      !Number.isSafeInteger(body.price) ||
      body.price <= 0
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: 'قیمت محصول معتبر نیست.',
      })
    }

    updates.price = body.price
  }

  // قیمت قبلی
  if (hasField('oldPrice')) {
    if (body.oldPrice === null) {
      updates.oldPrice = null
    } else if (
      typeof body.oldPrice === 'number' &&
      Number.isSafeInteger(body.oldPrice)
    ) {
      updates.oldPrice = body.oldPrice
    } else {
      throw createError({
        statusCode: 400,
        statusMessage: 'قیمت قبلی محصول معتبر نیست.',
      })
    }
  }

  // بررسی تناسب قیمت فعلی و قبلی
  const finalPrice = updates.price ?? currentProduct.price

  const finalOldPrice = hasField('oldPrice')
    ? updates.oldPrice ?? null
    : currentProduct.oldPrice

  if (
    finalOldPrice !== null &&
    finalOldPrice < finalPrice
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'قیمت قبلی نمی‌تواند از قیمت فعلی کمتر باشد.',
    })
  }

  // برچسب محصول
  if (hasField('badge')) {
    if (body.badge === null || body.badge === '') {
      updates.badge = null
    } else {
      updates.badge = getRequiredText(
        body.badge,
        'برچسب محصول',
        50,
      )
    }
  }

  // رنگ‌بندی بدنه
  if (hasField('visualBg')) {
    const visualBg = getRequiredText(
      body.visualBg,
      'پس‌زمینه بدنه',
      300,
    )

    if (!isValidGradient(visualBg)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'پس‌زمینه بدنه معتبر نیست.',
      })
    }

    updates.visualBg = visualBg
  }

  // رنگ‌بندی صفحه نمایش
  if (hasField('screenBg')) {
    const screenBg = getRequiredText(
      body.screenBg,
      'پس‌زمینه صفحه',
      300,
    )

    if (!isValidGradient(screenBg)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'پس‌زمینه صفحه معتبر نیست.',
      })
    }

    updates.screenBg = screenBg
  }

  // بررسی موجودی انبار
if (hasField('stock')) {
  if (
    typeof body.stock !== 'number' ||
    !Number.isSafeInteger(body.stock) ||
    body.stock < 0 ||
    body.stock > 2147483647
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'تعداد موجودی محصول معتبر نیست.',
    })
  }

  updates.stock = body.stock
}
// بررسی وزن بسته‌بندی
if (hasField('weightGrams')) {
  updates.weightGrams = getPositiveInteger(
    body.weightGrams,
    'وزن بسته‌بندی',
  )
}

// بررسی طول بسته‌بندی
if (hasField('packageLengthCm')) {
  updates.packageLengthCm = getPositiveInteger(
    body.packageLengthCm,
    'طول بسته‌بندی',
  )
}

// بررسی عرض بسته‌بندی
if (hasField('packageWidthCm')) {
  updates.packageWidthCm = getPositiveInteger(
    body.packageWidthCm,
    'عرض بسته‌بندی',
  )
}

// بررسی ارتفاع بسته‌بندی
if (hasField('packageHeightCm')) {
  updates.packageHeightCm = getPositiveInteger(
    body.packageHeightCm,
    'ارتفاع بسته‌بندی',
  )
}
  // وضعیت فعال یا غیرفعال
  if (hasField('isActive')) {
    if (typeof body.isActive !== 'boolean') {
      throw createError({
        statusCode: 400,
        statusMessage: 'وضعیت محصول معتبر نیست.',
      })
    }

    updates.isActive = body.isActive
  }

  // جلوگیری از درخواست خالی
  if (Object.keys(updates).length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'اطلاعاتی برای بروزرسانی ارسال نشده است.',
    })
  }

  // ذخیره تغییرات در دیتابیس
  const [updatedProduct] = await db
    .update(schema.products)
    .set(updates)
    .where(eq(schema.products.id, productId))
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

  if (!updatedProduct) {
    throw createError({
      statusCode: 500,
      statusMessage: 'بروزرسانی محصول انجام نشد.',
    })
  }

  return {
    success: true,
    message: 'اطلاعات محصول با موفقیت بروزرسانی شد.',
    product: updatedProduct,
  }
})
