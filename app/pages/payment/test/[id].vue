
<script setup lang="ts">
interface TestPaymentOrder {
  success: boolean
  orderId: number
  totalAmount: number
  status: string
  paymentStatus: string
}

interface TestPaymentResponse {
  success: boolean
  message: string
  orderId: number
  status: string
  paymentStatus: string
}

type TestPaymentResult = 'success' | 'failed'

// این صفحه فقط در محیط توسعه قابل استفاده است
if (!import.meta.dev) {
  throw createError({
    statusCode: 404,
    statusMessage: 'این صفحه در دسترس نیست.',
  })
}

// دریافت شناسه سفارش از آدرس
const route = useRoute()
const rawOrderId = route.params.id
const orderId = Array.isArray(rawOrderId)
  ? rawOrderId[0]
  : rawOrderId

if (
  typeof orderId !== 'string' ||
  !/^[1-9]\d*$/.test(orderId) ||
  !Number.isSafeInteger(Number(orderId))
) {
  throw createError({
    statusCode: 400,
    statusMessage: 'شناسه سفارش معتبر نیست.',
  })
}

const numericOrderId = Number(orderId)

// دریافت اطلاعات سفارش از دیتابیس
const {
  data: paymentOrder,
  pending,
  error: loadError,
} = await useFetch<TestPaymentOrder>(
  `/api/payments/test/${numericOrderId}`,
  {
    key: `test-payment-order-${numericOrderId}`,
  }
)

// وضعیت عملیات پرداخت
const isProcessing = ref(false)
const processingResult = ref<TestPaymentResult | null>(null)
const actionError = ref('')
const actionMessage = ref('')

// فرمت قیمت
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}
// تبدیل وضعیت سفارش به متن فارسی
const orderStatusLabel = computed(() => {
  const labels: Record<string, string> = {
    pending: 'در انتظار بررسی',
    confirmed: 'تأیید شده',
    processing: 'در حال آماده‌سازی',
    shipped: 'ارسال شده',
    delivered: 'تحویل داده شده',
    cancelled: 'لغو شده',
  }

  return labels[paymentOrder.value?.status ?? ''] ?? 'نامشخص'
})

// تبدیل وضعیت پرداخت به متن فارسی
const paymentStatusLabel = computed(() => {
  const labels: Record<string, string> = {
    unpaid: 'پرداخت‌نشده',
    paid: 'پرداخت‌شده',
    failed: 'ناموفق',
    refunded: 'مستردشده',
  }

  return labels[paymentOrder.value?.paymentStatus ?? ''] ?? 'نامشخص'
})
// شبیه‌سازی نتیجه پرداخت
const submitTestPayment = async (result: TestPaymentResult) => {
  if (
    isProcessing.value ||
    !paymentOrder.value ||
    paymentOrder.value.paymentStatus !== 'unpaid' ||
    paymentOrder.value.status === 'cancelled'
  ) {
    return
  }

  isProcessing.value = true
  processingResult.value = result
  actionError.value = ''
  actionMessage.value = ''

  try {
    const response = await $fetch<TestPaymentResponse>(
      '/api/payments/test',
      {
        method: 'POST',
        body: {
          orderId: numericOrderId,
          result,
        },
      }
    )

    // به‌روزرسانی وضعیت سفارش در صفحه
    paymentOrder.value = {
      success: response.success,
      orderId: response.orderId,
      totalAmount: paymentOrder.value.totalAmount,
      status: response.status,
      paymentStatus: response.paymentStatus,
    }

    actionMessage.value = response.message
  } catch (error) {
    const responseError = error as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    actionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'ثبت نتیجه پرداخت با مشکل مواجه شد.'
  } finally {
    isProcessing.value = false
    processingResult.value = null
  }
}

useSeoMeta({
  title: 'پرداخت آزمایشی | موبایل پلاس',
  description: 'صفحه شبیه‌سازی پرداخت سفارش در فروشگاه موبایل پلاس.',
})
</script>

<template>
  <main
    dir="rtl"
    class="mx-auto min-h-screen max-w-3xl px-5 py-12 sm:px-8"
  >
    <section class="mb-10 text-center">
      <span class="text-sm font-black tracking-widest text-blue-600">
        MOBILE PLUS
      </span>

      <h1 class="mt-4 text-3xl font-black text-slate-900">
        درگاه پرداخت آزمایشی
      </h1>

      <p class="mt-4 text-sm leading-8 text-slate-500">
        این صفحه برای آزمایش فرایند پرداخت فروشگاه طراحی شده است.
        هیچ مبلغ واقعی از حساب شما کسر نمی‌شود.
      </p>
    </section>

    <!-- بارگذاری اطلاعات سفارش -->
    <div
      v-if="pending"
      class="rounded-3xl border border-slate-200 bg-white p-10 text-center"
    >
      در حال دریافت اطلاعات سفارش...
    </div>

    <!-- خطای دریافت سفارش -->
    <div
      v-else-if="loadError"
      class="rounded-3xl border border-red-200 bg-red-50 p-8 text-center"
    >
      <h2 class="font-black text-red-700">
        دریافت اطلاعات سفارش ناموفق بود.
      </h2>

<p class="mt-3 text-sm text-red-600">
  {{ loadError.statusMessage || 'سفارش موردنظر پیدا نشد.' }}
</p>

      <NuxtLink
        to="/products"
        class="mt-6 inline-flex rounded-xl bg-slate-800 px-6 py-3 font-bold text-white"
      >
        بازگشت به محصولات
      </NuxtLink>
    </div>

    <!-- اطلاعات و عملیات پرداخت -->
    <div
      v-else-if="paymentOrder"
      class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
    >
      <div class="border-b border-slate-100 bg-slate-50 p-6 sm:p-8">
        <p class="text-sm font-medium text-slate-500">
          شماره سفارش
        </p>

        <p class="mt-2 text-2xl font-black text-slate-900">
          {{ paymentOrder.orderId }}
        </p>
      </div>

      <div class="p-6 sm:p-8">
        <p class="text-sm font-medium text-slate-500">
          مبلغ قابل پرداخت
        </p>

        <div class="mt-3 flex items-center gap-2">
          <span class="text-3xl font-black text-blue-600">
            {{ formatPrice(paymentOrder.totalAmount) }}
          </span>

          <span class="text-sm font-bold text-slate-500">
            تومان
          </span>
        </div>

        <div class="my-8 border-t border-slate-100"></div>

        <!-- انتخاب نتیجه پرداخت -->
        <template
          v-if="
            paymentOrder.paymentStatus === 'unpaid' &&
            paymentOrder.status !== 'cancelled'
          "
        >
          <h2 class="text-lg font-black text-slate-900">
            انتخاب نتیجه پرداخت
          </h2>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            برای آزمایش فرایند خرید، یکی از دو گزینه زیر را انتخاب کنید.
          </p>

          <div class="mt-6 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              :disabled="isProcessing"
              class="rounded-xl bg-green-600 px-5 py-4 font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
              @click="submitTestPayment('success')"
            >
              {{
                isProcessing && processingResult === 'success'
                  ? 'در حال پردازش...'
                  : 'شبیه‌سازی پرداخت موفق'
              }}
            </button>

            <button
              type="button"
              :disabled="isProcessing"
              class="rounded-xl bg-red-600 px-5 py-4 font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              @click="submitTestPayment('failed')"
            >
              {{
                isProcessing && processingResult === 'failed'
                  ? 'در حال پردازش...'
                  : 'شبیه‌سازی پرداخت ناموفق'
              }}
            </button>
          </div>
        </template>

      <!-- نمایش وضعیت سفارش و پرداخت -->
<div
  :class="[
    'rounded-2xl border p-6',
    paymentOrder.paymentStatus === 'paid'
      ? 'border-green-200 bg-green-50'
      : paymentOrder.paymentStatus === 'failed' ||
          paymentOrder.status === 'cancelled'
        ? 'border-red-200 bg-red-50'
        : 'border-slate-200 bg-slate-50',
  ]"
>
  <h2
    :class="[
      'font-black',
      paymentOrder.paymentStatus === 'paid'
        ? 'text-green-700'
        : paymentOrder.paymentStatus === 'failed' ||
            paymentOrder.status === 'cancelled'
          ? 'text-red-700'
          : 'text-slate-800',
    ]"
  >
    {{
      paymentOrder.paymentStatus === 'paid'
        ? 'پرداخت آزمایشی با موفقیت انجام شد.'
        : paymentOrder.paymentStatus === 'failed' ||
            paymentOrder.status === 'cancelled'
          ? 'پرداخت ناموفق بود.'
          : 'وضعیت فعلی سفارش'
    }}
  </h2>

  <!-- کادرهای وضعیت -->
  <div class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">

    <!-- وضعیت سفارش -->
    <div class="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <p class="text-xs font-medium text-slate-500">
        وضعیت سفارش
      </p>

      <p class="mt-2 break-words text-sm font-black leading-7 text-slate-800">
        {{ orderStatusLabel }}
      </p>
    </div>

    <!-- وضعیت پرداخت -->
    <div class="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <p class="text-xs font-medium text-slate-500">
        وضعیت پرداخت
      </p>

      <p class="mt-2 break-words text-sm font-black leading-7 text-slate-800">
        {{ paymentStatusLabel }}
      </p>
    </div>

  </div>

  <!-- توضیحات پرداخت ناموفق -->
  <p
    v-if="
      paymentOrder.paymentStatus === 'failed' ||
      paymentOrder.status === 'cancelled'
    "
    class="mt-4 text-sm leading-7 text-red-700"
  >
    سفارش لغو شده و موجودی محصولات به انبار برگشته است.
  </p>

  <!-- لینک پیگیری سفارش -->
  <NuxtLink
    v-if="paymentOrder.paymentStatus === 'paid'"
    to="/order-tracking"
    class="mt-5 flex w-full justify-center rounded-xl bg-green-600 px-5 py-4 text-sm font-bold text-white transition hover:bg-green-700"
  >
    مشاهده وضعیت سفارش
  </NuxtLink>
</div>

        <!-- پیام عملیات -->
        <p
          v-if="actionMessage"
          role="status"
          class="mt-5 rounded-xl bg-green-50 p-4 text-sm leading-7 text-green-700"
        >
          {{ actionMessage }}
        </p>

        <p
          v-if="actionError"
          role="alert"
          class="mt-5 rounded-xl bg-red-50 p-4 text-sm leading-7 text-red-700"
        >
          {{ actionError }}
        </p>

        <NuxtLink
          to="/products"
          class="mt-8 flex w-full justify-center rounded-xl border border-slate-200 px-5 py-4 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
        >
          بازگشت به محصولات
        </NuxtLink>
      </div>
    </div>
  </main>
</template>
