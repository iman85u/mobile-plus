import { db, schema } from '@nuxthub/db'
import { desc, eq } from 'drizzle-orm'
import { defineEventHandler } from 'h3'

export default defineEventHandler(async () => {
  // دریافت محصولات فعال از دیتابیس
  const products = await db
    .select({
      id: schema.products.id,
      name: schema.products.name,
      subtitle: schema.products.subtitle,
      price: schema.products.price,
      oldPrice: schema.products.oldPrice,
      badge: schema.products.badge,
      mark: schema.products.mark,
      visualBg: schema.products.visualBg,
      screenBg: schema.products.screenBg,
      imagePath: schema.products.imagePath,

      stock: schema.products.stock,

      weightGrams: schema.products.weightGrams,
      packageLengthCm: schema.products.packageLengthCm,
      packageWidthCm: schema.products.packageWidthCm,
      packageHeightCm: schema.products.packageHeightCm,

      isActive: schema.products.isActive,
      createdAt: schema.products.createdAt,
      updatedAt: schema.products.updatedAt,
    })
    .from(schema.products)
    .where(eq(schema.products.isActive, true))
    .orderBy(desc(schema.products.createdAt))

  return {
    success: true,
    products,
  }
})