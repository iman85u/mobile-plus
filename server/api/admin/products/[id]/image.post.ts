
import { db, schema } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { getStorage } from '#server/utils/storage'
import {
  createError,
  defineEventHandler,
  getRouterParam,
  readMultipartFormData,
} from 'h3'
import sharp from 'sharp'

import { validateContentType } from '#server/utils/request-guard'

const MAX_FILE_SIZE = 4 * 1024 * 1024
const MAX_IMAGE_PIXELS = 40_000_000

export default defineEventHandler(async (event) => {
  // بررسی نشست کاربر
  const session = await requireUserSession(event)

  // بررسی نقش مدیر
  const adminUser = session.user as { role?: string } | undefined

  if (adminUser?.role !== 'admin') {
    throw createError({
      statusCode: 403,
      statusMessage: 'شما اجازه آپلود تصویر محصول را ندارید.',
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

  // بررسی وجود محصول در دیتابیس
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

  // بررسی Content-Type: فقط multipart/form-data با boundary مجاز است
  validateContentType(event, 'multipart/form-data', true)

  // دریافت فایل ارسالی
  const formData = await readMultipartFormData(event)

  const imageParts = formData?.filter(
    (part) => part.name === 'file',
  ) ?? []

  const imagePart = imageParts[0]

  if (
    imageParts.length !== 1 ||
    !imagePart?.filename ||
    !imagePart.data?.byteLength
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'لطفاً یک تصویر معتبر انتخاب کنید.',
    })
  }

  // بررسی حجم فایل
  if (imagePart.data.byteLength > MAX_FILE_SIZE) {
    throw createError({
      statusCode: 413,
      statusMessage: 'حجم تصویر نباید بیشتر از ۴ مگابایت باشد.',
    })
  }

const imageBuffer = new Uint8Array(imagePart.data)
  // تشخیص فرمت واقعی تصویر
  const metadata = await sharp(imageBuffer, {
    limitInputPixels: MAX_IMAGE_PIXELS,
  })
    .metadata()
    .catch(() => null)

  const allowedFormats = ['jpeg', 'png', 'webp']

  if (!metadata || !allowedFormats.includes(metadata.format ?? '')) {
    throw createError({
      statusCode: 400,
      statusMessage: 'فرمت تصویر معتبر نیست. فقط JPEG، PNG و WebP مجاز هستند.',
    })
  }

  // جلوگیری از آپلود تصاویر متحرک
  if (metadata.pages && metadata.pages > 1) {
    throw createError({
      statusCode: 400,
      statusMessage: 'تصاویر متحرک پشتیبانی نمی‌شوند.',
    })
  }

  // تبدیل تصویر به WebP با ابعاد دقیق ۱۰۸۰ در ۱۰۸۰
let processedImage: Uint8Array
  try {
    processedImage = await sharp(imageBuffer, {
      limitInputPixels: MAX_IMAGE_PIXELS,
    })
      .rotate()
      .resize({
        width: 1080,
        height: 1080,
        fit: 'contain',
        position: 'centre',
        background: {
          r: 255,
          g: 255,
          b: 255,
          alpha: 0,
        },
      })
      .webp({
        quality: 90,
        alphaQuality: 100,
        effort: 4,
      })
      .toBuffer()
  } catch {
    throw createError({
      statusCode: 400,
      statusMessage: 'پردازش تصویر انجام نشد. لطفاً تصویر دیگری انتخاب کنید.',
    })
  }

  // ذخیره تصویر پردازش‌شده در Blob
const uploadedImage = await getStorage().put(
  `products/${productId}/${crypto.randomUUID()}.webp`,
  processedImage,
  {
    contentType: 'image/webp',
  },
)

  // ثبت مسیر تصویر در دیتابیس
  try {
    const [updatedProduct] = await db
      .update(schema.products)
      .set({
        imagePath: uploadedImage.pathname,
      })
      .where(eq(schema.products.id, productId))
      .returning({
        id: schema.products.id,
        imagePath: schema.products.imagePath,
      })

    if (!updatedProduct) {
      throw createError({
        statusCode: 500,
        statusMessage: 'ثبت تصویر محصول انجام نشد.',
      })
    }
  } catch (error) {
    // اگر ثبت در دیتابیس ناموفق بود، تصویر جدید حذف می‌شود
    try {
      await getStorage().del(uploadedImage.pathname)
    } catch {
      // جلوگیری از باقی ماندن خطای پاک‌سازی
    }

    throw error
  }

  // حذف تصویر قبلی پس از ثبت موفق تصویر جدید
  if (product.imagePath) {
    try {
      await getStorage().del(product.imagePath)
    } catch {
      // خطای حذف تصویر قبلی مانع ثبت تصویر جدید نمی‌شود
    }
  }

  return {
    success: true,
    message: 'تصویر محصول با موفقیت بارگذاری و استانداردسازی شد.',
    productId: product.id,
    imagePath: uploadedImage.pathname,
    imageUrl: `/images/${uploadedImage.pathname}`,
  }
})
