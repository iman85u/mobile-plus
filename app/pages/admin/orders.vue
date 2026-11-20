
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

definePageMeta({
  middleware: 'admin',
})

type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'

  type PaymentStatus =
  | 'unpaid'
  | 'paid'
  | 'failed'
  | 'refunded'

interface OrderItem {
  id: number
  orderId: number
  productId: number
  productName: string
  productSubtitle: string
  unitPrice: number
  quantity: number
  lineTotal: number
}

interface AdminOrder {
  id: number
  fullName: string
  phone: string

  province: string
  city: string
  provinceCode: number | null
  cityCode: number | null

  address: string
  postalCode: string
  notes: string | null

  subtotal: number
  shippingCost: number
  totalAmount: number

  shippingProvider: string | null
  shippingService: string | null
  shippingTrackingCode: string | null

  shippingWeightGrams: number | null
  shippingPackageWeightGrams: number | null
  shippingLengthCm: number | null
  shippingWidthCm: number | null
  shippingHeightCm: number | null

  status: OrderStatus
paymentStatus: PaymentStatus
  createdAt: string
  items: OrderItem[]
}

type ShippingProvider = 'post' | 'tipax'

interface ShippingDraft {
  shippingProvider: ShippingProvider
  shippingService: string
  shippingTrackingCode: string
  shippingCost: number | ''

  shippingWeightGrams: number | ''
  shippingPackageWeightGrams: number | ''

  shippingLengthCm: number | ''
  shippingWidthCm: number | ''
  shippingHeightCm: number | ''
}

interface UpdateShippingResponse {
  success: boolean
  message: string
  order: {
    id: number
    shippingProvider: string | null
    shippingService: string | null
    shippingTrackingCode: string | null
    shippingCost: number
    totalAmount: number
    shippingWeightGrams: number | null
    shippingPackageWeightGrams: number | null
    shippingLengthCm: number | null
    shippingWidthCm: number | null
    shippingHeightCm: number | null
  }
}

interface OrdersResponse {
  success: boolean
  orders: AdminOrder[]
}

interface UpdateStatusResponse {
  success: boolean
  message: string
  orderId: number
  status: OrderStatus
}

// دریافت سفارش‌ها از API
const {
  data,
  pending,
  error,
  refresh,
} = await useFetch<OrdersResponse>('/api/admin/orders', {
  key: 'admin-orders-list',
  default: () => ({
    success: true,
    orders: [],
  }),
})

// فهرست سفارش‌ها
const orders = computed(() => data.value?.orders ?? [])

// جستجو و فیلتر
const searchQuery = ref('')
const statusFilter = ref<'all' | OrderStatus>('all')
const paymentStatusFilter = ref<'all' | PaymentStatus>('all')

// سفارش بازشده
const expandedOrderId = ref<number | null>(null)

// وضعیت انتخاب‌شده برای هر سفارش
const statusDraft = reactive<Record<number, OrderStatus>>({})

// اطلاعات فرم ارسال هر سفارش
const shippingDraft = reactive<Record<number, ShippingDraft>>({})

// وضعیت ذخیره اطلاعات ارسال
const savingShippingOrderId = ref<number | null>(null)

// پیام‌های مربوط به ارسال
const shippingActionError = ref('')
const shippingActionSuccess = ref('')

// وضعیت عملیات
const savingOrderId = ref<number | null>(null)
const actionError = ref('')
const actionSuccess = ref('')

// گزینه‌های وضعیت سفارش
const statusOptions: {
  value: OrderStatus
  label: string
}[] = [
  { value: 'pending', label: 'در انتظار بررسی' },
  { value: 'confirmed', label: 'تأیید شده' },
  { value: 'processing', label: 'در حال پردازش' },
  { value: 'shipped', label: 'ارسال شده' },
  { value: 'delivered', label: 'تحویل شده' },
  { value: 'cancelled', label: 'لغو شده' },
]

// هماهنگ‌کردن وضعیت اولیه سفارش‌ها با منوی انتخاب
watch(
  orders,
  (currentOrders) => {
    for (const order of currentOrders) {
      statusDraft[order.id] = order.status
    }
  },
  { immediate: true },
)

// هماهنگ‌کردن اطلاعات اولیه فرم ارسال با سفارش‌ها
watch(
  orders,
  (currentOrders) => {
    for (const order of currentOrders) {
      shippingDraft[order.id] = {
        shippingProvider:
          order.shippingProvider === 'tipax' ? 'tipax' : 'post',

        shippingService: order.shippingService ?? '',
        shippingTrackingCode: order.shippingTrackingCode ?? '',

        shippingCost: order.shippingCost ?? 0,

        shippingWeightGrams:
          order.shippingWeightGrams ?? '',

        shippingPackageWeightGrams:
          order.shippingPackageWeightGrams ?? '',

        shippingLengthCm: order.shippingLengthCm ?? '',
        shippingWidthCm: order.shippingWidthCm ?? '',
        shippingHeightCm: order.shippingHeightCm ?? '',
      }
    }
  },
  { immediate: true },
)
// جستجو و فیلتر سفارش‌ها
const filteredOrders = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  return orders.value.filter((order) => {
    const matchesSearch =
      !query ||
      order.fullName.toLowerCase().includes(query) ||
      order.phone.includes(query) ||
      String(order.id).includes(query)

const matchesStatus =
  statusFilter.value === 'all' ||
  order.status === statusFilter.value

const matchesPaymentStatus =
  paymentStatusFilter.value === 'all' ||
  order.paymentStatus === paymentStatusFilter.value

return matchesSearch && matchesStatus && matchesPaymentStatus
  })
})

// بازه زمانی آمار مالی
const revenuePeriod = ref<'all' | '7days' | '30days'>('all')

// سفارش‌های داخل بازه زمانی انتخاب‌شده
const financialOrders = computed(() => {
  if (revenuePeriod.value === 'all') {
    return orders.value
  }

  const now = Date.now()

  const periodInDays =
    revenuePeriod.value === '7days' ? 7 : 30

  const startTime =
    now - periodInDays * 24 * 60 * 60 * 1000

  return orders.value.filter((order) => {
    const orderTime = new Date(order.createdAt).getTime()

    return (
      Number.isFinite(orderTime) &&
      orderTime >= startTime &&
      orderTime <= now
    )
  })
})

// تعداد سفارش‌های پرداخت‌شده در بازه انتخابی
const paidOrdersCount = computed(() => {
  return financialOrders.value.filter(
    order => order.paymentStatus === 'paid',
  ).length
})

// مجموع مبلغ سفارش‌های پرداخت‌شده در بازه انتخابی
const paidRevenue = computed(() => {
  return financialOrders.value.reduce((total, order) => {
    if (order.paymentStatus !== 'paid') {
      return total
    }

    return total + order.totalAmount
  }, 0)
})
// میانگین مبلغ هر سفارش پرداخت‌شده
const averagePaidOrderValue = computed(() => {
  if (paidOrdersCount.value === 0) {
    return 0
  }

  return Math.round(
    paidRevenue.value / paidOrdersCount.value,
  )
})
// فرمت قیمت
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}

// فرمت تاریخ
const formatDate = (date: string) => {
  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Tehran',
  }).format(new Date(date))
}

// عنوان وضعیت سفارش
const getStatusLabel = (status: OrderStatus) => {
  return statusOptions.find(option => option.value === status)?.label ?? status
}

// عنوان وضعیت پرداخت
const getPaymentLabel = (status: string) => {
  const labels: Record<string, string> = {
    unpaid: 'پرداخت نشده',
    paid: 'پرداخت شده',
    failed: 'پرداخت ناموفق',
    refunded: 'مسترد شده',
  }

  return labels[status] ?? status
}
// رنگ‌بندی وضعیت پرداخت
const getPaymentClass = (status: string) => {
  const classes: Record<string, string> = {
    unpaid: 'bg-amber-100 text-amber-700',
    paid: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
    refunded: 'bg-purple-100 text-purple-700',
  }

  return classes[status] ?? 'bg-slate-100 text-slate-700'
}
// تغییر وضعیت سفارش
const updateStatus = async (order: AdminOrder) => {
  const newStatus = statusDraft[order.id]

  if (
    !newStatus ||
    newStatus === order.status ||
    savingOrderId.value !== null
  ) {
    return
  }

  const previousStatus = order.status

  savingOrderId.value = order.id
  actionError.value = ''
  actionSuccess.value = ''

  try {
    const result = await $fetch<UpdateStatusResponse>(
      `/api/admin/orders/${order.id}`,
      {
        method: 'PATCH',
        body: {
          status: newStatus,
        },
      },
    )

    // به‌روزرسانی اطلاعات صفحه پس از پاسخ موفق سرور
    order.status = result.status
    statusDraft[order.id] = result.status

    actionSuccess.value =
      `وضعیت سفارش شماره ${order.id} با موفقیت تغییر کرد.`
  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    // بازگرداندن وضعیت قبلی در صورت خطا
    statusDraft[order.id] = previousStatus

    actionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'تغییر وضعیت سفارش انجام نشد.'
  } finally {
    savingOrderId.value = null
  }
}

// ذخیره اطلاعات ارسال سفارش
const saveShippingInfo = async (order: AdminOrder) => {
  const draft = shippingDraft[order.id]

  if (!draft || savingShippingOrderId.value !== null) {
    return
  }

  shippingActionError.value = ''
  shippingActionSuccess.value = ''

  // بررسی هزینه ارسال
  if (
    draft.shippingCost === '' ||
    !Number.isSafeInteger(Number(draft.shippingCost)) ||
    Number(draft.shippingCost) < 0
  ) {
    shippingActionError.value =
      'هزینه ارسال باید یک عدد صحیح و صفر یا بیشتر باشد.'
    return
  }

  // بررسی ابعاد بسته
  const dimensions = [
    draft.shippingLengthCm,
    draft.shippingWidthCm,
    draft.shippingHeightCm,
  ]

  const hasSomeDimensions = dimensions.some(value => value !== '')
  const hasAllDimensions = dimensions.every(value => value !== '')

  if (hasSomeDimensions && !hasAllDimensions) {
    shippingActionError.value =
      'طول، عرض و ارتفاع بسته باید همگی وارد شوند.'
    return
  }

  // بررسی وزن‌ها
  const weights = [
    draft.shippingWeightGrams,
    draft.shippingPackageWeightGrams,
  ]

  if (
    weights.some(
      value =>
        value !== '' &&
        (!Number.isSafeInteger(Number(value)) || Number(value) <= 0)
    )
  ) {
    shippingActionError.value =
      'وزن‌ها باید اعداد صحیح و بزرگ‌تر از صفر باشند.'
    return
  }

  if (
    draft.shippingWeightGrams !== '' &&
    draft.shippingPackageWeightGrams !== '' &&
    Number(draft.shippingPackageWeightGrams) <
      Number(draft.shippingWeightGrams)
  ) {
    shippingActionError.value =
      'وزن نهایی بسته نمی‌تواند کمتر از وزن محصولات باشد.'
    return
  }

  savingShippingOrderId.value = order.id

  try {
    const result = await $fetch<UpdateShippingResponse>(
      `/api/admin/orders/${order.id}/shipping`,
      {
        method: 'PATCH',
        body: {
          shippingProvider: draft.shippingProvider,
          shippingService: draft.shippingService.trim() || null,
          shippingTrackingCode:
            draft.shippingTrackingCode.trim() || null,

          shippingCost: Number(draft.shippingCost),

          shippingWeightGrams:
            draft.shippingWeightGrams === ''
              ? null
              : Number(draft.shippingWeightGrams),

          shippingPackageWeightGrams:
            draft.shippingPackageWeightGrams === ''
              ? null
              : Number(draft.shippingPackageWeightGrams),

          shippingLengthCm:
            draft.shippingLengthCm === ''
              ? null
              : Number(draft.shippingLengthCm),

          shippingWidthCm:
            draft.shippingWidthCm === ''
              ? null
              : Number(draft.shippingWidthCm),

          shippingHeightCm:
            draft.shippingHeightCm === ''
              ? null
              : Number(draft.shippingHeightCm),
        },
      },
    )

    // به‌روزرسانی اطلاعات سفارش در صفحه
    order.shippingProvider = result.order.shippingProvider
    order.shippingService = result.order.shippingService
    order.shippingTrackingCode = result.order.shippingTrackingCode

    order.shippingCost = result.order.shippingCost
    order.totalAmount = result.order.totalAmount

    order.shippingWeightGrams =
      result.order.shippingWeightGrams

    order.shippingPackageWeightGrams =
      result.order.shippingPackageWeightGrams

    order.shippingLengthCm = result.order.shippingLengthCm
    order.shippingWidthCm = result.order.shippingWidthCm
    order.shippingHeightCm = result.order.shippingHeightCm

    shippingActionSuccess.value =
      `اطلاعات ارسال سفارش شماره ${order.id} با موفقیت ذخیره شد.`

  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    shippingActionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'ذخیره اطلاعات ارسال انجام نشد.'
  } finally {
    savingShippingOrderId.value = null
  }
}

// نمایش و بستن جزئیات سفارش
const toggleDetails = (orderId: number) => {
  expandedOrderId.value =
    expandedOrderId.value === orderId ? null : orderId
}

useSeoMeta({
  title: 'مدیریت سفارش‌ها | موبایل پلاس',
  robots: 'noindex, nofollow',
})
</script>

<template>
  <main
    dir="rtl"
    class="min-h-screen bg-slate-100 px-5 py-10 sm:px-8"
  >
    <div class="mx-auto max-w-7xl">

      <!-- سربرگ -->
      <header class="mb-8 flex flex-wrap items-center justify-between gap-5">

        <div>
          <span class="text-sm font-bold text-blue-600">
            MOBILE PLUS
          </span>

          <h1 class="mt-3 text-3xl font-black text-slate-900">
            مدیریت سفارش‌ها
          </h1>

          <p class="mt-2 text-sm text-slate-500">
            مشاهده، بررسی و مدیریت سفارش‌های مشتریان
          </p>
        </div>

        <div class="flex flex-wrap gap-3">

          <NuxtLink
            to="/admin"
            class="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            بازگشت به پنل
          </NuxtLink>

          <button
            type="button"
            :disabled="pending"
            class="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
            @click="refresh()"
          >
            بروزرسانی سفارش‌ها
          </button>

        </div>
      </header>

      <!-- پیام موفقیت -->
      <div
        v-if="actionSuccess"
        role="status"
        class="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-bold text-green-700"
      >
        {{ actionSuccess }}
      </div>

      <!-- پیام خطا -->
      <div
        v-if="actionError"
        role="alert"
        class="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
      >
        {{ actionError }}
      </div>

      <!-- پیام موفقیت ذخیره اطلاعات ارسال -->
<div
  v-if="shippingActionSuccess"
  role="status"
  class="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-bold text-green-700"
>
  {{ shippingActionSuccess }}
</div>

<!-- پیام خطای ذخیره اطلاعات ارسال -->
<div
  v-if="shippingActionError"
  role="alert"
  class="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700"
>
  {{ shippingActionError }}
</div>

      <!-- وضعیت بارگذاری -->
      <div
        v-if="pending"
        class="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500"
      >
        در حال دریافت سفارش‌ها...
      </div>

      <!-- خطای دریافت سفارش‌ها -->
      <div
        v-else-if="error"
        class="rounded-2xl border border-red-200 bg-red-50 p-10 text-center"
      >
        <p class="font-bold text-red-700">
          دریافت سفارش‌ها با مشکل مواجه شد.
        </p>

        <button
          type="button"
          class="mt-5 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white"
          @click="refresh()"
        >
          تلاش مجدد
        </button>
      </div>

      <template v-else>

        <!-- آمار سفارش‌ها -->
         <!-- انتخاب بازه زمانی آمار مالی -->
<div class="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
  <div>
    <h3 class="font-bold text-slate-800">
      بازه زمانی آمار مالی
    </h3>

    <p class="mt-1 text-xs text-slate-500">
      بازه موردنظر را برای مشاهده آمار فروش انتخاب کنید.
    </p>
  </div>

  <select
    id="revenue-period"
    v-model="revenuePeriod"
    class="min-w-44 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700 outline-none focus:border-blue-500"
  >
    <option value="all">
      کل دوره
    </option>

    <option value="7days">
      ۷ روز اخیر
    </option>

    <option value="30days">
      ۳۰ روز اخیر
    </option>
  </select>
</div>
        <section class="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

          <div class="rounded-2xl border border-slate-200 bg-white p-6">
            <p class="text-sm text-slate-500">
              مجموع سفارش‌های دریافت‌شده
            </p>

            <p class="mt-3 text-3xl font-black text-slate-900">
              {{ formatPrice(orders.length) }}
            </p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-6">
            <p class="text-sm text-slate-500">
              سفارش‌های در انتظار بررسی
            </p>

            <p class="mt-3 text-3xl font-black text-amber-600">
              {{ formatPrice(orders.filter(order => order.status === 'pending').length) }}
            </p>
          </div>

          <div class="rounded-2xl border border-slate-200 bg-white p-6">
            <p class="text-sm text-slate-500">
              سفارش‌های ارسال‌شده
            </p>

            <p class="mt-3 text-3xl font-black text-blue-600">
              {{ formatPrice(orders.filter(order => order.status === 'shipped').length) }}
            </p>
          </div>
<div class="rounded-2xl border border-slate-200 bg-white p-6">
  <p class="text-sm text-slate-500">
    سفارش‌های پرداخت‌شده
  </p>

  <p class="mt-3 text-3xl font-black text-green-600">
    {{ formatPrice(paidOrdersCount) }}
  </p>
</div>
<div class="rounded-2xl border border-slate-200 bg-white p-6">
  <p class="text-sm text-slate-500">
    مجموع مبلغ سفارش‌های پرداخت‌شده
  </p>

  <p class="mt-3 text-2xl font-black text-emerald-600">
    {{ formatPrice(paidRevenue) }}
  </p>

  <p class="mt-2 text-xs text-slate-400">
    تومان
  </p>
</div>
<!-- میانگین مبلغ هر سفارش -->
<div class="rounded-2xl border border-slate-200 bg-white p-6">
  <p class="text-sm text-slate-500">
    میانگین مبلغ هر سفارش
  </p>

  <p class="mt-3 text-2xl font-black text-indigo-600">
    {{ formatPrice(averagePaidOrderValue) }}
  </p>

  <p class="mt-2 text-xs text-slate-400">
    تومان
  </p>
</div>
        </section>

      <!-- جستجو و فیلتر -->
<section class="mb-6 rounded-2xl border border-slate-200 bg-white p-5">

  <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

    <!-- جستجوی سفارش -->
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        جستجوی سفارش
      </label>

      <input
        v-model="searchQuery"
        type="search"
        placeholder="نام مشتری، شماره موبایل یا شماره سفارش..."
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-blue-500"
      />
    </div>

    <!-- فیلتر وضعیت سفارش -->
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        فیلتر وضعیت سفارش
      </label>

      <select
        v-model="statusFilter"
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      >
        <option value="all">
          همه سفارش‌ها
        </option>

        <option
          v-for="option in statusOptions"
          :key="option.value"
          :value="option.value"
        >
          {{ option.label }}
        </option>
      </select>
    </div>

    <!-- فیلتر وضعیت پرداخت -->
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        فیلتر وضعیت پرداخت
      </label>

      <select
        v-model="paymentStatusFilter"
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      >
        <option value="all">همه وضعیت‌های پرداخت</option>
        <option value="paid">پرداخت شده</option>
        <option value="unpaid">پرداخت نشده</option>
        <option value="failed">پرداخت ناموفق</option>
        <option value="refunded">مسترد شده</option>
      </select>
    </div>

  </div>

  <p class="mt-4 text-xs text-slate-500">
    تعداد نتایج:
    {{ formatPrice(filteredOrders.length) }}
  </p>

</section>
        <!-- فهرست سفارش‌ها -->
        <section class="space-y-5">

          <div
            v-if="filteredOrders.length === 0"
            class="rounded-2xl border border-slate-200 bg-white p-12 text-center"
          >
            <h2 class="text-lg font-black text-slate-800">
              سفارشی پیدا نشد.
            </h2>

            <p class="mt-2 text-sm text-slate-500">
              عبارت جستجو یا فیلتر وضعیت را تغییر بده.
            </p>
          </div>

          <article
            v-for="order in filteredOrders"
            :key="order.id"
            class="overflow-hidden rounded-2xl border border-slate-200 bg-white"
          >

            <!-- اطلاعات اصلی سفارش -->
            <div class="grid gap-5 p-6 lg:grid-cols-4">

              <div>
                <p class="text-xs text-slate-400">
                  شماره سفارش
                </p>

                <p class="mt-2 text-lg font-black text-slate-900">
                  #{{ order.id }}
                </p>

                <p class="mt-2 text-xs text-slate-500">
                  {{ formatDate(order.createdAt) }}
                </p>
              </div>

              <div>
                <p class="text-xs text-slate-400">
                  اطلاعات مشتری
                </p>

                <p class="mt-2 font-bold text-slate-800">
                  {{ order.fullName }}
                </p>

                <p class="mt-1 text-sm text-slate-500" dir="ltr">
                  {{ order.phone }}
                </p>
              </div>

              <div>
                <p class="text-xs text-slate-400">
                  مبلغ سفارش
                </p>

                <p class="mt-2 text-lg font-black text-blue-600">
                  {{ formatPrice(order.totalAmount) }}
                </p>

                <p class="mt-1 text-xs text-slate-400">
                  تومان
                </p>
              </div>

             <div>
  <p class="text-xs text-slate-400">
    وضعیت پرداخت
  </p>

  <span
    :class="getPaymentClass(order.paymentStatus)"
    class="mt-2 inline-flex rounded-lg px-3 py-2 text-sm font-bold"
  >
    {{ getPaymentLabel(order.paymentStatus) }}
  </span>
</div>

            </div>

            <div class="border-t border-slate-100 px-6 py-5">

              <div class="flex flex-wrap items-center justify-between gap-4">

                <!-- تغییر وضعیت -->
                <!-- تغییر وضعیت -->
<div class="flex min-w-0 flex-1 flex-wrap items-center gap-3">

  <label
    :for="`order-status-${order.id}`"
    class="shrink-0 text-sm font-bold text-slate-700"
  >
    وضعیت سفارش:
  </label>

  <select
    :id="`order-status-${order.id}`"
    v-model="statusDraft[order.id]"
    :disabled="savingOrderId !== null"
    class="box-border w-full min-w-0 max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold outline-none focus:border-blue-500 disabled:opacity-50 sm:w-56"
    @change="updateStatus(order)"
  >
    <option
      v-for="option in statusOptions"
      :key="option.value"
      :value="option.value"
    >
      {{ option.label }}
    </option>
  </select>

  <span
    v-if="savingOrderId === order.id"
    class="text-xs text-blue-600"
  >
    در حال ذخیره...
  </span>



</div>

                <!-- جزئیات سفارش -->
                <button
                  type="button"
                  class="rounded-xl border border-blue-200 px-4 py-2 text-sm font-bold text-blue-600 transition hover:bg-blue-50"
                  @click="toggleDetails(order.id)"
                >
                  {{
                    expandedOrderId === order.id
                      ? 'بستن جزئیات'
                      : 'مشاهده جزئیات'
                  }}
                </button>

              </div>

            </div>

            <!-- اطلاعات تکمیلی سفارش -->
            <div
              v-if="expandedOrderId === order.id"
              class="border-t border-slate-100 bg-slate-50 p-6"
            >

              <h3 class="mb-5 text-lg font-black text-slate-800">
                جزئیات سفارش شماره {{ order.id }}
              </h3>

              <!-- نشانی مشتری -->
              <div class="mb-6 rounded-xl bg-white p-5">

                <h4 class="mb-3 font-bold text-slate-800">
                  نشانی و اطلاعات گیرنده
                </h4>

                <p class="text-sm leading-8 text-slate-600">
                  استان: {{ order.province }}
                </p>

                <p class="text-sm leading-8 text-slate-600">
                  شهر: {{ order.city }}
                </p>

                <p class="text-sm leading-8 text-slate-600">
                  نشانی: {{ order.address }}
                </p>

                <p class="text-sm leading-8 text-slate-600">
                  کد پستی: {{ order.postalCode }}
                </p>

                <p
                  v-if="order.notes"
                  class="mt-2 text-sm leading-8 text-slate-600"
                >
                  توضیحات مشتری: {{ order.notes }}
                </p>

              </div>

              <!-- فرم اطلاعات ارسال سفارش -->
<form
  v-if="shippingDraft[order.id]"
  class="mb-6 rounded-xl border border-blue-200 bg-white p-5"
  @submit.prevent="saveShippingInfo(order)"
>
  <h4 class="text-lg font-black text-slate-800">
    اطلاعات ارسال سفارش
  </h4>

  <p class="mt-2 text-xs leading-6 text-slate-500">
    اطلاعات شرکت حمل‌ونقل، هزینه و مشخصات بسته را وارد کنید.
  </p>

  <div class="mt-5 grid gap-4 sm:grid-cols-2">

    <!-- شرکت حمل‌ونقل -->
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        شرکت حمل‌ونقل
      </label>

      <select
        v-model="shippingDraft[order.id]!.shippingProvider"
        required
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      >
        <option value="post">
          پست ایران
        </option>

        <option value="tipax">
          تیپاکس
        </option>
      </select>
    </div>

    <!-- نوع سرویس -->
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        نوع سرویس ارسال
      </label>

      <input
        v-model.trim="shippingDraft[order.id]!.shippingService"
        type="text"
        maxlength="50"
        placeholder="مثلاً پیشتاز یا پس‌کرایه"
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <!-- هزینه ارسال -->
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        هزینه ارسال (تومان)
      </label>

      <input
        v-model.number="shippingDraft[order.id]!.shippingCost"
        type="number"
        min="0"
        step="1"
        required
        placeholder="هزینه ارسال"
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <!-- کد رهگیری -->
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        کد رهگیری مرسوله
      </label>

      <input
        v-model.trim="shippingDraft[order.id]!.shippingTrackingCode"
        type="text"
        maxlength="100"
        placeholder="کد رهگیری"
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

  </div>

  <!-- مشخصات وزن و ابعاد -->
  <div class="mt-6 border-t border-slate-100 pt-5">

    <h5 class="font-bold text-slate-800">
      مشخصات مرسوله
    </h5>

    <div class="mt-4 grid gap-4 sm:grid-cols-2">

      <div>
        <label class="mb-2 block text-sm font-bold text-slate-700">
          وزن مجموع محصولات (گرم)
        </label>

        <input
          v-model.number="shippingDraft[order.id]!.shippingWeightGrams"
          type="number"
          min="1"
          step="1"
          placeholder="وزن محصولات"
          class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div>
        <label class="mb-2 block text-sm font-bold text-slate-700">
          وزن نهایی بسته (گرم)
        </label>

        <input
          v-model.number="shippingDraft[order.id]!.shippingPackageWeightGrams"
          type="number"
          min="1"
          step="1"
          placeholder="وزن با بسته‌بندی"
          class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div>
        <label class="mb-2 block text-sm font-bold text-slate-700">
          طول بسته (سانتی‌متر)
        </label>

        <input
          v-model.number="shippingDraft[order.id]!.shippingLengthCm"
          type="number"
          min="1"
          step="1"
          placeholder="طول"
          class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div>
        <label class="mb-2 block text-sm font-bold text-slate-700">
          عرض بسته (سانتی‌متر)
        </label>

        <input
          v-model.number="shippingDraft[order.id]!.shippingWidthCm"
          type="number"
          min="1"
          step="1"
          placeholder="عرض"
          class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div>
        <label class="mb-2 block text-sm font-bold text-slate-700">
          ارتفاع بسته (سانتی‌متر)
        </label>

        <input
          v-model.number="shippingDraft[order.id]!.shippingHeightCm"
          type="number"
          min="1"
          step="1"
          placeholder="ارتفاع"
          class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
      </div>

    </div>
  </div>

  <!-- دکمه ذخیره -->
  <div class="mt-6 flex flex-wrap items-center gap-3">

    <button
      type="submit"
      :disabled="
        savingShippingOrderId !== null ||
        order.status === 'cancelled'
      "
      class="rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {{
        savingShippingOrderId === order.id
          ? 'در حال ذخیره...'
          : 'ذخیره اطلاعات ارسال'
      }}
    </button>

    <span class="text-xs text-slate-400">
      هزینه ارسال به مبلغ نهایی سفارش اضافه می‌شود.
    </span>

  </div>

  <p
    v-if="order.status === 'cancelled'"
    class="mt-3 text-sm text-red-600"
  >
    برای سفارش لغوشده امکان ثبت اطلاعات ارسال وجود ندارد.
  </p>

</form>

              <!-- محصولات سفارش -->
              <div class="overflow-x-auto rounded-xl bg-white">

                <table class="w-full min-w-[600px] text-right">

                  <thead class="bg-slate-100 text-xs text-slate-500">
                    <tr>
                      <th class="p-4">محصول</th>
                      <th class="p-4">قیمت واحد</th>
                      <th class="p-4">تعداد</th>
                      <th class="p-4">مبلغ کل</th>
                    </tr>
                  </thead>

                  <tbody>

                    <tr
                      v-for="item in order.items"
                      :key="item.id"
                      class="border-t border-slate-100"
                    >
                      <td class="p-4">
                        <p class="font-bold text-slate-800">
                          {{ item.productName }}
                        </p>

                        <p class="mt-1 text-xs text-slate-500">
                          {{ item.productSubtitle }}
                        </p>
                      </td>

                      <td class="p-4 text-sm text-slate-600">
                        {{ formatPrice(item.unitPrice) }}
                      </td>

                      <td class="p-4 text-sm text-slate-600">
                        {{ formatPrice(item.quantity) }}
                      </td>

                      <td class="p-4 text-sm font-bold text-slate-800">
                        {{ formatPrice(item.lineTotal) }}
                      </td>
                    </tr>

                  </tbody>

                </table>

              </div>

              <!-- جمع سفارش -->
              <div class="mt-5 rounded-xl bg-white p-5">

                <div class="flex justify-between text-sm">
                  <span class="text-slate-500">
                    مجموع محصولات
                  </span>

                  <span class="font-bold text-slate-800">
                    {{ formatPrice(order.subtotal) }} تومان
                  </span>
                </div>

                <div class="mt-3 flex justify-between text-sm">
                  <span class="text-slate-500">
                    هزینه ارسال
                  </span>

                  <span class="font-bold text-slate-800">
                    {{ formatPrice(order.shippingCost) }} تومان
                  </span>
                </div>

                <div class="mt-4 border-t border-slate-100 pt-4">
                  <div class="flex justify-between gap-3">
                    <span class="font-bold text-slate-800">
                      مبلغ نهایی
                    </span>

                    <span class="font-black text-blue-600">
                      {{ formatPrice(order.totalAmount) }} تومان
                    </span>
                  </div>
                </div>

              </div>

            </div>

          </article>

        </section>

      </template>

    </div>
  </main>
</template>
