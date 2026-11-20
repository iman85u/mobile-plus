<script setup lang="ts">
import { ref } from 'vue'

// وضعیت‌های سفارش
type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'

// ساختار محصولات سفارش
interface TrackingItem {
  id: number
  productName: string
  productSubtitle: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

// ساختار سفارش دریافتی از سرور
interface TrackingOrder {
  id: number
  fullName: string
  subtotal: number
  shippingCost: number
  totalAmount: number
  status: OrderStatus
  paymentStatus: string
  shippingProvider: string | null
  shippingService: string | null
  shippingTrackingCode: string | null
  createdAt: string
  items: TrackingItem[]
}

// اطلاعات فرم
const orderId = ref('')
const phone = ref('')

// وضعیت صفحه
const isLoading = ref(false)
const errorMessage = ref('')
const order = ref<TrackingOrder | null>(null)

// وضعیت کپی کد رهگیری
const trackingCodeCopied = ref(false)
const trackingCodeCopyError = ref('')

// تبدیل اعداد فارسی و عربی به انگلیسی
const normalizeDigits = (value: string) => {
  return value
    .replace(/[۰-۹]/g, digit =>
      String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))
    )
    .replace(/[٠-٩]/g, digit =>
      String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit))
    )
    .replace(/\D/g, '')
}

// عنوان وضعیت سفارش
const statusLabels: Record<OrderStatus, string> = {
  pending: 'در انتظار بررسی',
  confirmed: 'تأیید شده',
  processing: 'در حال پردازش',
  shipped: 'ارسال شده',
  delivered: 'تحویل شده',
  cancelled: 'لغو شده',
}

// مراحل پیشرفت سفارش
const trackingSteps = [
  {
    status: 'pending',
    title: 'ثبت سفارش',
    description: 'سفارش شما با موفقیت ثبت شده است.',
  },
  {
    status: 'confirmed',
    title: 'تأیید سفارش',
    description: 'سفارش شما توسط فروشگاه تأیید شده است.',
  },
  {
    status: 'processing',
    title: 'آماده‌سازی سفارش',
    description: 'سفارش شما در حال آماده‌سازی است.',
  },
  {
    status: 'shipped',
    title: 'ارسال سفارش',
    description: 'سفارش به شرکت حمل‌ونقل تحویل داده شده است.',
  },
  {
    status: 'delivered',
    title: 'تحویل سفارش',
    description: 'سفارش به گیرنده تحویل داده شده است.',
  },
] as const

// مشخص کردن مرحله فعلی سفارش
const getStatusStepIndex = (status: OrderStatus) => {
  if (status === 'cancelled') return -1

  return trackingSteps.findIndex(
    step => step.status === status
  )
}

// وضعیت پرداخت
const paymentLabels: Record<string, string> = {
  unpaid: 'پرداخت نشده',
  paid: 'پرداخت شده',
  failed: 'پرداخت ناموفق',
  refunded: 'مسترد شده',
}

// عنوان شرکت حمل‌ونقل
const getShippingProvider = (provider: string | null) => {
  if (provider === 'post') return 'پست ایران'
  if (provider === 'tipax') return 'تیپاکس'
  return 'هنوز مشخص نشده'
}

// فرمت قیمت
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}

// فرمت تاریخ
const formatDate = (date: string) => {
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(new Date(date))
}

// کپی کد رهگیری
const copyTrackingCode = async () => {
  const trackingCode = order.value?.shippingTrackingCode

  if (!trackingCode) return

  trackingCodeCopyError.value = ''
  trackingCodeCopied.value = false

  try {
    await navigator.clipboard.writeText(trackingCode)

    trackingCodeCopied.value = true
  } catch {
    trackingCodeCopyError.value =
      'کپی خودکار انجام نشد؛ لطفاً کد رهگیری را دستی کپی کنید.'
  }
}

// پیگیری سفارش
const trackOrder = async () => {
  errorMessage.value = ''
  order.value = null
trackingCodeCopied.value = false
trackingCodeCopyError.value = ''
  const normalizedOrderId = normalizeDigits(orderId.value)
  const normalizedPhone = normalizeDigits(phone.value)

if (!normalizedOrderId || !/^[1-9]\d*$/.test(normalizedOrderId)) {
        errorMessage.value = 'شماره سفارش معتبر نیست.'
    return
  }

  if (!/^09\d{9}$/.test(normalizedPhone)) {
    errorMessage.value = 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.'
    return
  }

  isLoading.value = true

  try {
    const result = await $fetch<{
      success: boolean
      order: TrackingOrder
    }>('/api/orders/track', {
      method: 'POST',
      body: {
        orderId: normalizedOrderId,
        phone: normalizedPhone,
      },
    })

    order.value = result.order

  } catch (err) {
    const responseError = err as {
      data?: {
        statusMessage?: string
      }
      statusMessage?: string
    }

    errorMessage.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'دریافت اطلاعات سفارش با مشکل مواجه شد.'

  } finally {
    isLoading.value = false
  }
}

// تنظیمات سئو
useSeoMeta({
  title: 'پیگیری سفارش | موبایل پلاس',
  description: 'وضعیت سفارش و اطلاعات ارسال خرید خود را در فروشگاه موبایل پلاس پیگیری کنید.',
})
</script>

<template>
  <main
    dir="rtl"
    class="min-h-screen bg-slate-50 px-5 py-12 sm:px-8"
  >
    <div class="mx-auto max-w-4xl">

      <!-- سربرگ -->
      <section class="mb-10 text-center">

        <span class="text-sm font-bold text-blue-600">
          MOBILE PLUS
        </span>

        <h1 class="mt-4 text-3xl font-black text-slate-900">
          پیگیری سفارش
        </h1>

        <p class="mt-4 text-sm leading-8 text-slate-500">
          برای مشاهده وضعیت سفارش، شماره سفارش و شماره موبایل
          ثبت‌شده هنگام خرید را وارد کنید.
        </p>

      </section>

      <!-- فرم پیگیری -->
      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">

        <form
          class="space-y-5"
          @submit.prevent="trackOrder"
        >

          <div>
            <label class="mb-2 block text-sm font-bold text-slate-700">
              شماره سفارش
            </label>

            <input
              v-model.trim="orderId"
              type="text"
              inputmode="numeric"
              required
              placeholder="مثلاً 100"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label class="mb-2 block text-sm font-bold text-slate-700">
              شماره موبایل ثبت‌شده هنگام خرید
            </label>

            <input
              v-model.trim="phone"
              type="tel"
              inputmode="numeric"
              required
              placeholder="09123456789"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <!-- پیام خطا -->
          <p
            v-if="errorMessage"
            role="alert"
            class="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-600"
          >
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="isLoading"
            class="w-full rounded-xl bg-blue-600 px-6 py-4 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{
              isLoading
                ? 'در حال جستجوی سفارش...'
                : 'پیگیری سفارش'
            }}
          </button>

        </form>

      </section>

      <!-- نتیجه پیگیری -->
      <section
        v-if="order"
        class="mt-8 space-y-6"
      >

        <!-- اطلاعات اصلی سفارش -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex flex-wrap items-center justify-between gap-4">

            <div>
              <p class="text-sm text-slate-500">
                شماره سفارش
              </p>

              <h2 class="mt-2 text-2xl font-black text-slate-900">
                #{{ order.id }}
              </h2>
            </div>

            <span
              class="rounded-full bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700"
            >
              {{ statusLabels[order.status] }}
            </span>

          </div>

          <div class="mt-6 border-t border-slate-100 pt-5">

            <p class="text-sm text-slate-500">
              نام گیرنده
            </p>

            <p class="mt-2 font-bold text-slate-800">
              {{ order.fullName }}
            </p>

            <p class="mt-4 text-sm text-slate-500">
              تاریخ ثبت سفارش
            </p>

            <p class="mt-2 text-sm font-bold text-slate-800">
              {{ formatDate(order.createdAt) }}
            </p>

          </div>

        </div>

        <!-- خط زمانی وضعیت سفارش -->
<div class="rounded-2xl border border-slate-200 bg-white p-6">

  <h3 class="text-lg font-black text-slate-900">
    مراحل سفارش شما
  </h3>

  <!-- سفارش لغوشده -->
  <div
    v-if="order.status === 'cancelled'"
    class="mt-5 rounded-xl bg-red-50 p-5"
  >
    <p class="font-bold text-red-700">
      سفارش شما لغو شده است.
    </p>

    <p class="mt-2 text-sm leading-7 text-red-600">
      برای اطلاعات بیشتر درباره لغو سفارش با پشتیبانی فروشگاه تماس بگیرید.
    </p>
  </div>

  <!-- مراحل عادی سفارش -->
  <ol
    v-else
    class="mt-6 space-y-6"
  >

    <li
      v-for="(step, index) in trackingSteps"
      :key="step.status"
      class="flex gap-4"
    >

      <!-- نشان وضعیت -->
      <div class="flex flex-col items-center">

        <div
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-black"
          :class="
            index <= getStatusStepIndex(order.status)
              ? 'bg-green-600 text-white'
              : 'bg-slate-200 text-slate-500'
          "
        >
          {{
            index <= getStatusStepIndex(order.status)
              ? '✓'
              : index + 1
          }}
        </div>

        <div
          v-if="index !== trackingSteps.length - 1"
          class="mt-2 min-h-8 w-0.5 flex-1"
          :class="
            index < getStatusStepIndex(order.status)
              ? 'bg-green-500'
              : 'bg-slate-200'
          "
        ></div>

      </div>

      <!-- اطلاعات مرحله -->
      <div class="pb-3">

        <p
          class="font-bold"
          :class="
            index <= getStatusStepIndex(order.status)
              ? 'text-green-700'
              : 'text-slate-400'
          "
        >
          {{ step.title }}
        </p>

        <p class="mt-2 text-sm leading-7 text-slate-500">
          {{ step.description }}
        </p>

      </div>

    </li>

  </ol>

</div>

        <!-- وضعیت ارسال -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <h3 class="text-lg font-black text-slate-900">
            اطلاعات ارسال سفارش
          </h3>

          <div class="mt-5 space-y-4">

            <div class="flex justify-between gap-3 text-sm">
              <span class="text-slate-500">
                شرکت حمل‌ونقل
              </span>

              <span class="font-bold text-slate-800">
                {{ getShippingProvider(order.shippingProvider) }}
              </span>
            </div>

            <div
              v-if="order.shippingService"
              class="flex justify-between gap-3 text-sm"
            >
              <span class="text-slate-500">
                نوع سرویس
              </span>

              <span class="font-bold text-slate-800">
                {{ order.shippingService }}
              </span>
            </div>

            <div
  v-if="order.shippingTrackingCode"
  class="rounded-xl bg-blue-50 p-4"
>
  <p class="text-sm text-blue-700">
    کد رهگیری مرسوله
  </p>

  <div class="mt-3 flex flex-wrap items-center justify-between gap-3">

    <p
      class="text-lg font-black text-blue-900"
      dir="ltr"
    >
      {{ order.shippingTrackingCode }}
    </p>

    <button
      type="button"
      @click="copyTrackingCode"
      class="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700"
    >
      {{
        trackingCodeCopied
          ? 'کپی شد ✓'
          : 'کپی کد رهگیری'
      }}
    </button>

  </div>

  <p
    v-if="trackingCodeCopyError"
    role="alert"
    class="mt-3 text-xs text-red-600"
  >
    {{ trackingCodeCopyError }}
  </p>

  <p
    v-if="trackingCodeCopied"
    role="status"
    class="mt-3 text-xs text-green-700"
  >
    کد رهگیری با موفقیت کپی شد.
  </p>

</div>

            <p
              v-else
              class="rounded-xl bg-slate-50 p-4 text-sm text-slate-500"
            >
              هنوز کد رهگیری برای سفارش شما ثبت نشده است.
            </p>

          </div>

        </div>

        <!-- محصولات سفارش -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <h3 class="text-lg font-black text-slate-900">
            محصولات سفارش
          </h3>

          <div class="mt-5 space-y-4">

            <div
              v-for="item in order.items"
              :key="item.id"
              class="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 last:border-0"
            >

              <div>
                <p class="font-bold text-slate-800">
                  {{ item.productName }}
                </p>

                <p class="mt-1 text-xs text-slate-500">
                  {{ item.productSubtitle }}
                </p>

                <p class="mt-2 text-xs text-slate-500">
                  تعداد: {{ formatPrice(item.quantity) }}
                </p>
              </div>

              <p class="whitespace-nowrap text-sm font-bold text-slate-800">
                {{ formatPrice(item.lineTotal) }} تومان
              </p>

            </div>

          </div>

        </div>

        <!-- مبلغ سفارش -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <h3 class="text-lg font-black text-slate-900">
            خلاصه مالی سفارش
          </h3>

          <div class="mt-5 space-y-4">

            <div class="flex justify-between text-sm">
              <span class="text-slate-500">
                مجموع محصولات
              </span>

              <span class="font-bold">
                {{ formatPrice(order.subtotal) }} تومان
              </span>
            </div>

            <div class="flex justify-between text-sm">
              <span class="text-slate-500">
                هزینه ارسال
              </span>

              <span class="font-bold">
                {{ formatPrice(order.shippingCost) }} تومان
              </span>
            </div>

            <div class="flex justify-between border-t border-slate-100 pt-4">
              <span class="font-bold text-slate-800">
                مبلغ نهایی
              </span>

              <span class="text-xl font-black text-blue-600">
                {{ formatPrice(order.totalAmount) }} تومان
              </span>
            </div>

            <div class="flex justify-between text-sm">
              <span class="text-slate-500">
                وضعیت پرداخت
              </span>

              <span class="font-bold text-slate-800">
                {{ paymentLabels[order.paymentStatus] || order.paymentStatus }}
              </span>
            </div>

          </div>

        </div>

      </section>

      <!-- بازگشت به محصولات -->
      <div class="mt-8 text-center">

        <NuxtLink
          to="/products"
          class="inline-flex rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
        >
          بازگشت به فروشگاه
        </NuxtLink>

      </div>

    </div>
  </main>
</template>