import { db, schema } from '@nuxthub/db'

export default defineEventHandler(async () => {
  // این API فقط در محیط توسعه قابل استفاده است
  if (!import.meta.dev) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Not Found',
    })
  }

  // جلوگیری از ثبت دوباره محصولات
  const existingProducts = await db
    .select({ id: schema.products.id })
    .from(schema.products)
    .limit(1)

  if (existingProducts.length > 0) {
    return {
      success: true,
      inserted: 0,
      message: 'محصولات قبلاً وارد دیتابیس شده‌اند.',
    }
  }

  // محصولات اولیه فروشگاه
  const initialProducts = [
    {
      name: 'آیفون 16 پرو',
      subtitle: 'حافظه 256 گیگابایت',
      price: 98500000,
      oldPrice: 105000000,
      badge: 'پیشنهاد ویژه',
      mark: '16',
      visualBg: 'linear-gradient(135deg, #64748b, #334155, #0f172a)',
      screenBg: 'linear-gradient(145deg, #94a3b8, #334155, #0f172a)',
    },
    {
      name: 'سامسونگ S25 Ultra',
      subtitle: 'حافظه 256 گیگابایت',
      price: 89500000,
      mark: 'S',
      visualBg: 'linear-gradient(135deg, #64748b, #475569, #172554)',
      screenBg: 'linear-gradient(145deg, #38bdf8, #2563eb, #172554)',
    },
    {
      name: 'شیائومی 15',
      subtitle: 'حافظه 512 گیگابایت',
      price: 62500000,
      oldPrice: 68000000,
      badge: 'تخفیف ویژه',
      mark: '15',
      visualBg: 'linear-gradient(135deg, #f97316, #c2410c, #431407)',
      screenBg: 'linear-gradient(145deg, #fdba74, #ea580c, #7c2d12)',
    },
    {
      name: 'پوکو X7 Pro',
      subtitle: 'حافظه 256 گیگابایت',
      price: 34500000,
      mark: 'X',
      visualBg: 'linear-gradient(135deg, #475569, #1e293b, #020617)',
      screenBg: 'linear-gradient(145deg, #a3e635, #16a34a, #064e3b)',
    },
  ]

  // ذخیره محصولات در دیتابیس
  const insertedProducts = await db
    .insert(schema.products)
    .values(initialProducts)
    .returning({
      id: schema.products.id,
      name: schema.products.name,
    })

  return {
    success: true,
    inserted: insertedProducts.length,
    products: insertedProducts,
  }
})