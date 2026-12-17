import { db, schema } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import {
  createError,
  defineEventHandler,
  getRouterParam,
} from 'h3'

import { getStorage } from '#server/utils/storage'

export default defineEventHandler(async (event) => {
  // بررسی نشست کاربر
  const session = await requireUserSession(event)

  // بررسی نقش مدیر
  const adminUser = session.user as { role?: string } | undefined

  if (adminUser?.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: 'شما اجازه حذف محصول را ندارید.',
    })
  }

  // دریافت شناسه محصول
  const id = getRouterParam(event, 'id')

  if (!id || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شناسه محصول معتبر نیست.',
    })
  }

  const productId = Number(id)

  // دریافت اطلاعات محصول قبل از حذف (برای imagePath)
  const [product] = await db
    .select({
      id: schema.products.id,
      name: schema.products.name,
      imagePath: schema.products.imagePath,
    })
    .from(schema.products)
    .where(eq(schema.products.id, productId))
    .limit(1)

  if (!product) {
    throw createError({
      statusCode: 404,
      statusMessage: 'محصول موردنظر پیدا نشد.',
    })
  }

  // حذف محصول از دیتابیس
  await db
    .delete(schema.products)
    .where(eq(schema.products.id, productId))

  // پاک‌سازی تصویر محصول از Storage (اگر وجود داشته باشد)
  let imageCleanupError = null

  if (product.imagePath) {
    try {
      await getStorage().del(product.imagePath)
    } catch (err) {
      const storageError = err as { statusMessage?: string; message?: string }
      imageCleanupError = storageError.statusMessage || storageError.message || 'حذف تصویر ناموفق بود'
    }
  }

  const response: {
    success: boolean
    message: string
    imageCleanupError?: string
  } = {
    success: true,
    message: `محصول «${product.name}» با موفقیت حذف شد.`,
  }

  if (imageCleanupError) {
    response.imageCleanupError = imageCleanupError
  }

  return response
})