import { db, schema } from '@nuxthub/db'
import { and, eq } from 'drizzle-orm'
import {
  createError,
  defineEventHandler,
  getRouterParam,
} from 'h3'

export default defineEventHandler(async (event) => {
  // دریافت شناسه محصول از آدرس API
  const id = Number(getRouterParam(event, 'id'))

  // بررسی معتبر بودن شناسه
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'شناسه محصول نامعتبر است.',
    })
  }

  // جست‌وجوی محصول در دیتابیس
  const result = await db
    .select()
    .from(schema.products)
    .where(
      and(
        eq(schema.products.id, id),
        eq(schema.products.isActive, true)
      )
    )
    .limit(1)

  const product = result[0]

  // بررسی وجود محصول
  if (!product) {
    throw createError({
      statusCode: 404,
      statusMessage: 'محصول مورد نظر پیدا نشد.',
    })
  }

  return product
})