import {
  pgTable,
  pgEnum,
  serial,
  text,
  varchar,
  integer,
  bigint,
  boolean,
  timestamp,
} from 'drizzle-orm/pg-core'

// وضعیت سفارش
export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
])

// وضعیت پرداخت
export const paymentStatusEnum = pgEnum('payment_status', [
  'unpaid',
  'paid',
  'failed',
  'refunded',
])

// جدول محصولات
export const products = pgTable('products', {
  id: serial().primaryKey(),

  name: varchar({ length: 180 }).notNull(),

  subtitle: text().notNull(),

  // توضیحات کامل محصول (اختیاری)
  description: text(),

  price: bigint({ mode: 'number' }).notNull(),

  oldPrice: bigint({ mode: 'number' }),

  badge: text(),

  mark: varchar({ length: 20 }).notNull(),

visualBg: text().notNull(),

screenBg: text().notNull(),

// مسیر تصویر محصول در فضای ذخیره‌سازی
imagePath: text(),

// تعداد موجودی محصول در انبار
// تعداد موجودی محصول در انبار
stock: integer().notNull().default(0),

// مشخصات بسته‌بندی محصول
weightGrams: integer().notNull().default(500),
packageLengthCm: integer().notNull().default(22),
packageWidthCm: integer().notNull().default(14),
packageHeightCm: integer().notNull().default(10),

isActive: boolean().notNull().default(true),
  createdAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow(),
})

// جدول سفارش‌ها
export const orders = pgTable('orders', {
  id: serial().primaryKey(),

  fullName: varchar({ length: 120 }).notNull(),

  phone: varchar({ length: 11 }).notNull(),

  province: varchar({ length: 100 }).notNull(),

  city: varchar({ length: 100 }).notNull(),

  address: text().notNull(),

  // کدهای شناسایی مقصد برای سرویس حمل‌ونقل
provinceCode: integer(),
cityCode: integer(),

// اطلاعات روش ارسال
shippingProvider: varchar({ length: 20 }),
shippingService: varchar({ length: 50 }),
shippingTrackingCode: varchar({ length: 100 }),

// مشخصات مرسوله هنگام استعلام هزینه
shippingWeightGrams: integer(),
shippingPackageWeightGrams: integer(),
shippingLengthCm: integer(),
shippingWidthCm: integer(),
shippingHeightCm: integer(),

  postalCode: varchar({ length: 10 }).notNull(),

  notes: text(),

  subtotal: bigint({ mode: 'number' }).notNull(),

  shippingCost: bigint({ mode: 'number' })
    .notNull()
    .default(0),

  totalAmount: bigint({ mode: 'number' }).notNull(),

  status: orderStatusEnum()
    .notNull()
    .default('pending'),

  paymentStatus: paymentStatusEnum()
    .notNull()
    .default('unpaid'),

  createdAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow(),
})

// جدول اقلام سفارش
export const orderItems = pgTable('order_items', {
  id: serial().primaryKey(),

  orderId: integer()
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),

  productId: integer()
    .references(() => products.id, { onDelete: 'set null' }),

  productName: varchar({ length: 180 }).notNull(),

  productSubtitle: text().notNull(),

  unitPrice: bigint({ mode: 'number' }).notNull(),

  quantity: integer().notNull(),

  lineTotal: bigint({ mode: 'number' }).notNull(),

createdAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow(),
})

// جدول محدودیت نرخ تلاش ورود مدیر
export const rateLimits = pgTable('rate_limits', {
  // کلید یکتا: ترکیبی از نوع محدودیت و شناسه (مثلاً IP یا global)
  key: varchar({ length: 255 }).primaryKey(),

  // تعداد تلاش‌های ناموفق
  count: integer().notNull().default(1),

  // زمان انقضای محدودیت
  expiresAt: timestamp({ withTimezone: true }).notNull(),
})