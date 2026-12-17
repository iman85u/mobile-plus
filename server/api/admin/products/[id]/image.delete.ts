
import { db, schema } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { getStorage } from '#server/utils/storage'
import {
  createError,
  defineEventHandler,
  getRouterParam,
} from 'h3'

export default defineEventHandler(async (event) => {
  // بررسی نشست کاربر
  const session = await requireUserSession(event)

  // بررسی نقش مدیر
  const adminUser = session.user as { role?: string } | undefined

  if (adminUser?.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: 'شما اجازه حذف تصویر محصول را ندارید.',
    })
  }

  // دریافت و اعتبارسنجی شناسه محصول
  const id = getRouterParam(event, 'id')

  if (
    !id ||
    !/^[1-9]\d*$/.test(id) ||
    !Number.isSafeInteger(Number(id))
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شناسه محصول معتبر نیست.',
    })
  }

  const productId = Number(id)

  // دریافت اطلاعات محصول
  const [product] = await db
    .select({
      id: schema.products.id,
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

  // بررسی وجود تصویر
  if (!product.imagePath) {
    return {
      success: true,
      message: 'این محصول تصویری برای حذف ندارد.',
      productId: product.id,
      imagePath: null,
    }
  }

  // حذف مسیر تصویر از دیتابیس
  const [updatedProduct] = await db
    .update(schema.products)
    .set({
      imagePath: null,
    })
    .where(eq(schema.products.id, productId))
    .returning({
      id: schema.products.id,
      imagePath: schema.products.imagePath,
    })

  if (!updatedProduct) {
    throw createError({
      statusCode: 500,
      statusMessage: 'حذف تصویر از اطلاعات محصول انجام نشد.',
    })
  }

  // حذف فایل تصویر از فضای Blob
  try {
    await getStorage().del(product.imagePath)
  } catch {
    // خطای حذف فایل نباید باعث خراب‌شدن اطلاعات محصول شود
  }

  return {
    success: true,
    message: 'تصویر محصول با موفقیت حذف شد.',
    productId: product.id,
    imagePath: null,
  }
})
