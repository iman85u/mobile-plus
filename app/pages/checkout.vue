

<script setup lang="ts">
import type { Product } from '~/data/products'
import { useCart } from '~/composables/useCart'
import { useShippingCost } from '~/composables/useShippingCost'

// دریافت سبد خرید
const {
  items,
  isRestored,
  clearCart,
  syncStock,
} = useCart()

// دریافت محصولات از دیتابیس
const {
  data: products,
  pending: productsPending,
  error: productsError,
} = await useFetch<Product[]>('/api/products', {
  key: 'checkout-products',
  default: () => [],
})

// هماهنگ‌سازی موجودی سبد خرید با دیتابیس
watch(
  [isRestored, products],
  ([restored, currentProducts]) => {
    if (!restored || !currentProducts) return

    syncStock(
      currentProducts.map(product => ({
        productId: product.id,
        stock: product.stock,
      }))
    )
  },
  { immediate: true }
)

// اطلاعات گیرنده سفارش
const customer = reactive({
  fullName: '',
  phone: '',
  province: '',
  city: '',
  address: '',
  postalCode: '',
  notes: '',
})

// وضعیت فرم و ثبت سفارش
const formError = ref('')
const orderError = ref('')
const showReview = ref(false)
const isSubmitting = ref(false)

interface OrderResponse {
  success: boolean
  message: string
  orderId: number
  subtotal: number
  shippingCost: number
  totalAmount: number
  status: string
  paymentStatus: string
}

const orderResult = ref<OrderResponse | null>(null)

// ترکیب محصولات دیتابیس با تعداد سبد خرید
const cartProducts = computed(() => {
  return items.value.flatMap((item) => {
    const product = products.value?.find(
      product => product.id === item.productId
    )

    if (!product) return []

    return [{
      ...product,
      quantity: item.quantity,
    }]
  })
})

// بررسی اعتبار موجودی تمام محصولات سفارش
const hasUnavailableItems = computed(() => {
  const availableProductIds = new Set(
    cartProducts.value.map(product => product.id)
  )

  // بررسی محصولات حذف‌شده یا غیرفعال
  const hasMissingProduct = items.value.some(
    item => !availableProductIds.has(item.productId)
  )

  // بررسی موجودی و تعداد محصولات
  const hasInvalidStock = cartProducts.value.some(
    product =>
      product.stock <= 0 ||
      product.quantity > product.stock
  )

  return hasMissingProduct || hasInvalidStock
})
// محاسبه مبلغ محصولات
const totalPrice = computed(() => {
  return cartProducts.value.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  )
})

// هزینه ثابت ارسال
const { shippingCost, isValid: isShippingValid } = useShippingCost()

// مبلغ نهایی = مجموع محصولات + هزینه ارسال
const finalTotal = computed(() => totalPrice.value + shippingCost.value)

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

// فرمت قیمت
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}

// بررسی اولیه اطلاعات فرم
const submitOrder = () => {
  formError.value = ''
  orderError.value = ''
  showReview.value = false

  const phone = normalizeDigits(customer.phone)
  const postalCode = normalizeDigits(customer.postalCode)

  if (!customer.fullName.trim() || customer.fullName.trim().length < 3) {
    formError.value = 'نام و نام خانوادگی را به‌درستی وارد کنید.'
    return
  }

  if (!/^09\d{9}$/.test(phone)) {
    formError.value = 'شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.'
    return
  }

  if (!customer.province.trim() || !customer.city.trim()) {
    formError.value = 'استان و شهر را وارد کنید.'
    return
  }

  if (customer.address.trim().length < 10) {
    formError.value = 'نشانی دقیق باید حداقل ۱۰ کاراکتر باشد.'
    return
  }

  if (!/^\d{10}$/.test(postalCode)) {
    formError.value = 'کد پستی باید دقیقاً ۱۰ رقم باشد.'
    return
  }

  if (cartProducts.value.length === 0) {
    formError.value = 'محصولی برای ثبت سفارش وجود ندارد.'
    return
  }

  if (hasUnavailableItems.value) {
  formError.value =
    'موجودی یکی از محصولات کافی نیست یا محصول دیگر در دسترس نیست. لطفاً سبد خرید خود را بررسی کنید.'
  return
}
  customer.phone = phone
  customer.postalCode = postalCode

  // نمایش خلاصه برای تأیید نهایی
  showReview.value = true
}

// ارسال سفارش به سرور و ذخیره در دیتابیس
const confirmOrder = async () => {
  if (isSubmitting.value || !showReview.value) return

  // بررسی هزینه ارسال
  if (!isShippingValid.value) {
    orderError.value =
      'هزینه ارسال تنظیم نشده یا نامعتبر است. لطفاً با پشتیبانی تماس بگیرید.'
    return
  }

  orderError.value = ''

  // بررسی مجدد موجودی قبل از ارسال سفارش
  if (hasUnavailableItems.value) {
    orderError.value =
      'موجودی محصولات تغییر کرده است. لطفاً اطلاعات سفارش را دوباره بررسی کنید.'

    showReview.value = false
    return
  }

  isSubmitting.value = true

  try {
    const result = await $fetch<OrderResponse>('/api/orders', {
      method: 'POST',
      body: {
        fullName: customer.fullName.trim(),
        phone: normalizeDigits(customer.phone),
        province: customer.province.trim(),
        city: customer.city.trim(),
        address: customer.address.trim(),
        postalCode: normalizeDigits(customer.postalCode),
        notes: customer.notes.trim(),

        // فقط شناسه و تعداد محصول ارسال می‌شود.
        // قیمت نهایی را سرور از دیتابیس محاسبه می‌کند.
        items: items.value.map(item => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
      },
    })

    // پس از ثبت سفارش، سبد خرید خالی می‌شود.
    clearCart()
    showReview.value = false

    // نمایش نتیجه سفارش در همان صفحه
    orderResult.value = result
  } catch (error) {
    const responseError = error as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    orderError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'ثبت سفارش انجام نشد. لطفاً دوباره تلاش کنید.'
  } finally {
    isSubmitting.value = false
  }
}

useSeoMeta({
  title: 'تسویه حساب | موبایل پلاس',
  description: 'ثبت اطلاعات گیرنده و بررسی سفارش در فروشگاه موبایل پلاس.',
})
</script>


<template>
  <main
    class="mx-auto min-h-screen max-w-7xl px-5 py-12 sm:px-8"
    dir="rtl"
  >

    <!-- عنوان صفحه -->
    <section class="mb-10">
      <span class="text-sm font-bold text-blue-600">
        MOBILE PLUS
      </span>

      <h1 class="mt-4 text-3xl font-black text-slate-900">
        تکمیل اطلاعات سفارش
      </h1>

      <p class="mt-3 text-sm leading-8 text-slate-500">
        اطلاعات گیرنده و نشانی تحویل سفارش خود را وارد کنید.
      </p>
    </section>

    <!-- وضعیت بارگذاری -->
    <div
      v-if="!isRestored"
      class="rounded-2xl border border-slate-200 bg-white p-10 text-center"
    >
      در حال بارگذاری اطلاعات سبد خرید...
    </div>

    
<!-- وضعیت بارگذاری محصولات از دیتابیس -->
<div
  v-else-if="productsPending"
  class="rounded-2xl border border-slate-200 bg-white p-10 text-center"
>
  در حال دریافت اطلاعات محصولات...
</div>

<!-- خطای دریافت محصولات -->
<div
  v-else-if="productsError"
  class="rounded-2xl border border-red-200 bg-red-50 p-10 text-center text-red-600"
>
  دریافت اطلاعات محصولات با مشکل مواجه شد.
</div>


    <!-- سبد خرید خالی -->
    <div
v-else-if="cartProducts.length === 0 && !orderResult"
      class="rounded-2xl border border-slate-200 bg-white p-12 text-center"
    >
      <h2 class="text-xl font-black text-slate-900">
        سبد خرید شما خالی است.
      </h2>

      <NuxtLink
        to="/products"
        class="mt-6 inline-flex rounded-xl bg-blue-600 px-6 py-3 font-bold text-white"
      >
        مشاهده محصولات
      </NuxtLink>
    </div>

    <!-- ─── تأیید موفقیت سفارش ─── -->
    <section
      v-else-if="orderResult"
      class="mx-auto max-w-2xl"
    >

      <div class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">

        <!-- نوار بالای کارت -->
        <div class="border-b border-slate-100 bg-green-50 px-6 py-8 text-center sm:px-10">

          <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl">
            ✓
          </div>

          <h2 class="mt-5 text-2xl font-black text-green-800">
            سفارش شما با موفقیت ثبت شد
          </h2>

          <p class="mt-3 text-sm leading-7 text-green-700">
            همکاران فروشگاه برای هماهنگی ادامه سفارش با شما تماس خواهند گرفت.
          </p>

        </div>

        <!-- جزئیات سفارش -->
        <div class="p-6 sm:p-10">

          <div class="grid gap-5 sm:grid-cols-2">

            <!-- شماره سفارش -->
            <div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p class="text-xs font-medium text-slate-500">
                شماره سفارش
              </p>
              <p class="mt-2 text-lg font-black text-slate-900">
                {{ orderResult.orderId }}
              </p>
            </div>

            <!-- مبلغ نهایی -->
            <div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p class="text-xs font-medium text-slate-500">
                مبلغ نهایی
              </p>
              <p class="mt-2 text-lg font-black text-slate-900">
                {{ formatPrice(orderResult.totalAmount) }} تومان
              </p>
            </div>

            <!-- هزینه ارسال -->
            <div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p class="text-xs font-medium text-slate-500">
                هزینه ارسال
              </p>
              <p class="mt-2 text-base font-bold text-slate-700">
                {{ formatPrice(orderResult.shippingCost) }} تومان
              </p>
            </div>

            <!-- وضعیت سفارش -->
            <div class="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p class="text-xs font-medium text-amber-600">
                وضعیت سفارش
              </p>
              <p class="mt-2 text-base font-bold text-amber-800">
                در انتظار بررسی
              </p>
            </div>

          </div>

          <!-- وضعیت پرداخت -->
          <div class="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p class="text-xs font-medium text-slate-500">
              وضعیت پرداخت
            </p>
            <p class="mt-2 text-base font-bold text-slate-700">
              پرداخت‌نشده
            </p>
          </div>

          <!-- دکمه‌ها -->
          <div class="mt-8 flex flex-col gap-3 sm:flex-row">

            <NuxtLink
              to="/"
              class="flex-1 rounded-xl bg-blue-600 px-6 py-4 text-center text-sm font-bold text-white transition hover:bg-blue-700"
            >
              بازگشت به صفحه اصلی
            </NuxtLink>

            <NuxtLink
              to="/order-tracking"
              class="flex-1 rounded-xl border border-slate-200 bg-white px-6 py-4 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              پیگیری سفارش
            </NuxtLink>

          </div>

        </div>

      </div>

    </section>

    <!-- فرم تسویه حساب -->
    <div
      v-else
      class="grid items-start gap-8 lg:grid-cols-3"
    >

      <!-- اطلاعات گیرنده -->
      <section class="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">

        <h2 class="text-xl font-black text-slate-900">
          اطلاعات گیرنده سفارش
        </h2>

        <p class="mt-2 text-sm text-slate-500">
          لطفاً اطلاعات را با دقت وارد کنید.
        </p>

        <form
        v-if="!orderResult"
        class="mt-8 space-y-6"
        @submit.prevent="submitOrder"
        @input="showReview = false; orderError = ''"
        >

          <!-- نام و شماره موبایل -->
          <div class="grid gap-5 sm:grid-cols-2">

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                نام و نام خانوادگی
              </label>

              <input
                v-model.trim="customer.fullName"
                type="text"
                required
                minlength="3"
                autocomplete="name"
                placeholder="مثلاً علی رضایی"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                شماره موبایل
              </label>

              <input
                v-model="customer.phone"
                type="tel"
                required
                inputmode="numeric"
                autocomplete="tel"
                placeholder="09123456789"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

          </div>

          <!-- استان و شهر -->
          <div class="grid gap-5 sm:grid-cols-2">

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                استان
              </label>

              <input
                v-model.trim="customer.province"
                type="text"
                required
                autocomplete="address-level1"
                placeholder="نام استان"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                شهر
              </label>

              <input
                v-model.trim="customer.city"
                type="text"
                required
                autocomplete="address-level2"
                placeholder="نام شهر"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

          </div>

          <!-- آدرس -->
          <div>
            <label class="mb-2 block text-sm font-bold text-slate-700">
              نشانی دقیق
            </label>

            <textarea
              v-model.trim="customer.address"
              required
              minlength="10"
              rows="3"
              autocomplete="street-address"
              placeholder="خیابان، کوچه، پلاک و واحد..."
              class="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 outline-none focus:border-blue-500"
            ></textarea>
          </div>

          <!-- کد پستی -->
          <div>
            <label class="mb-2 block text-sm font-bold text-slate-700">
              کد پستی
            </label>

            <input
              v-model="customer.postalCode"
              type="text"
              required
              inputmode="numeric"
              autocomplete="postal-code"
              placeholder="کد پستی ۱۰ رقمی"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500 sm:max-w-xs"
            />
          </div>

          <!-- توضیحات اختیاری -->
          <div>
            <label class="mb-2 block text-sm font-bold text-slate-700">
              توضیحات سفارش (اختیاری)
            </label>

            <textarea
              v-model.trim="customer.notes"
              rows="2"
              placeholder="توضیحات تکمیلی برای تحویل سفارش..."
              class="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 outline-none focus:border-blue-500"
            ></textarea>
          </div>

          <!-- پیام خطا -->
          <p
            v-if="formError"
            role="alert"
            class="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-600"
          >
            {{ formError }}
          </p>

          <!-- دکمه بررسی سفارش -->
          <button
            type="submit"
            class="w-full rounded-xl bg-blue-600 px-6 py-4 font-bold text-white transition hover:bg-blue-700"
          >
            بررسی اطلاعات سفارش
          </button>

        </form>
        </section>
        
<!-- بررسی و تأیید نهایی سفارش -->
<div
  v-if="showReview && !orderResult"
  class="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-5"
>
  <h3 class="font-black text-blue-700">
    بررسی نهایی سفارش
  </h3>

  <p class="mt-3 text-sm leading-7 text-slate-700">
    نام گیرنده: {{ customer.fullName }}
  </p>

  <p class="text-sm leading-7 text-slate-700">
    شماره موبایل: {{ customer.phone }}
  </p>

  <p class="text-sm leading-7 text-slate-700">
    نشانی: {{ customer.province }}، {{ customer.city }}،
    {{ customer.address }}
  </p>

  <p class="mt-3 font-bold text-blue-700">
    مبلغ محصولات: {{ formatPrice(totalPrice) }} تومان
  </p>

  <p
    v-if="isShippingValid"
    class="text-sm leading-7 text-slate-600"
  >
    هزینه ارسال: {{ formatPrice(shippingCost) }} تومان
  </p>

  <p class="mt-2 text-base font-black text-blue-700">
    مبلغ نهایی: {{ formatPrice(finalTotal) }} تومان
  </p>

  <p
    v-if="!isShippingValid"
    role="alert"
    class="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700"
  >
    هزینه ارسال تنظیم نشده یا نامعتبر است. امکان ثبت سفارش وجود ندارد.
  </p>

  <p
    v-if="orderError"
    role="alert"
    class="mt-4 rounded-lg bg-red-100 p-3 text-sm text-red-700"
  >
    {{ orderError }}
  </p>

  <button
    type="button"
    :disabled="isSubmitting || !isShippingValid"
    class="mt-5 w-full rounded-xl bg-blue-600 px-5 py-4 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
    @click="confirmOrder"
  >
    {{ isSubmitting ? 'در حال ثبت سفارش...' : 'تأیید و ثبت نهایی سفارش' }}
  </button>
      </div>


      <!-- خلاصه سفارش -->
      <aside class="rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-32">

        <h2 class="text-lg font-black text-slate-900">
          خلاصه سفارش
        </h2>

        <div class="mt-6 space-y-5">

          <div
            v-for="item in cartProducts"
            :key="item.id"
            class="flex items-start justify-between gap-3"
          >
            <div>
              <p class="text-sm font-bold text-slate-800">
                {{ item.name }}
              </p>

<p class="mt-1 text-xs text-slate-500">
  تعداد سفارش: {{ item.quantity }}
</p>

<p
  v-if="item.stock >= item.quantity"
  class="mt-1 text-xs font-bold text-green-600"
>
  موجودی قابل تأیید است.
</p>

<p
  v-else
  class="mt-1 text-xs font-bold text-red-600"
>
  موجودی این محصول کافی نیست.
</p>
            </div>

            <span class="whitespace-nowrap text-sm font-bold text-slate-800">
              {{ formatPrice(item.price * item.quantity) }}
            </span>
          </div>

        </div>

        <div class="my-6 border-t border-slate-100"></div>

        <div class="flex items-center justify-between text-sm">
          <span class="text-slate-500">
            هزینه ارسال
          </span>

          <span
            v-if="isShippingValid"
            class="font-bold text-slate-800"
          >
            {{ formatPrice(shippingCost) }} تومان
          </span>
          <span
            v-else
            class="font-bold text-red-600"
          >
            نامعتبر
          </span>
        </div>

        <div class="my-6 border-t border-slate-100"></div>

        <div class="flex items-center justify-between gap-3">
          <span class="font-bold text-slate-800">
            مبلغ نهایی
          </span>

          <div class="text-left">
            <p class="text-xl font-black text-blue-600">
              {{ formatPrice(finalTotal) }}
            </p>

            <span class="text-xs text-slate-500">
              تومان
            </span>
          </div>
        </div>

        <NuxtLink
          to="/cart"
          class="mt-6 flex w-full justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-100"
        >
          بازگشت به سبد خرید
        </NuxtLink>

      </aside>

    </div>

  </main>
</template>
