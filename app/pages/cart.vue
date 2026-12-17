

<script setup lang="ts">
import type { Product } from '~/data/products'
import { useImageUrl } from '~/composables/useImageUrl'

// دریافت امکانات سبد خرید


const {
  items,
  isRestored,
  updateQuantity,
  removeItem,
  clearCart,
  syncStock,
} = useCart()

const getImageUrl = useImageUrl()



// دریافت اطلاعات محصولات از دیتابیس
const {
  data: products,
  pending,
  error,
  refresh,
} = await useFetch<Product[]>('/api/products', {
  key: 'cart-products',
  default: () => [],
})

// هماهنگ‌کردن تعداد محصولات سبد خرید با موجودی دیتابیس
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

// ترکیب اطلاعات دیتابیس با تعداد محصولات سبد خرید
const cartProducts = computed(() => {
  return items.value.flatMap((item) => {
    const product = (products.value ?? []).find(
      product => product.id === item.productId
    )

    if (!product) return []

    return [{
      ...product,
      quantity: item.quantity,
    }]
  })
})


// بررسی وجود محصولات ناموجود یا دارای تعداد نامعتبر
const hasUnavailableItems = computed(() => {
  return cartProducts.value.some(item =>
    item.stock <= 0 || item.quantity > item.stock
  )
})

// محاسبه مبلغ کل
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

// تبدیل قیمت به فرمت فارسی
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}

// تنظیمات سئو
useSeoMeta({
  title: 'سبد خرید | موبایل پلاس',
  description: 'مشاهده و مدیریت محصولات انتخاب‌شده در سبد خرید موبایل پلاس.',
})
</script>



<template>
  <main
    class="mx-auto min-h-screen max-w-7xl px-5 py-12 sm:px-8"
    dir="rtl"
  >
    <!-- عنوان صفحه -->
    <div class="mb-10">
      <span class="text-sm font-bold text-blue-600">
        MOBILE PLUS
      </span>

      <h1 class="mt-3 text-3xl font-black text-slate-900">
        سبد خرید شما
      </h1>

      <p class="mt-3 text-sm text-slate-500">
        محصولات انتخاب‌شده خود را بررسی و مدیریت کنید.
      </p>
    </div>

    <!-- وضعیت بارگذاری -->
    <div
      v-if="!isRestored|| pending"
      class="rounded-2xl border border-slate-200 bg-white py-20 text-center"
    >
      <p class="font-bold text-slate-600">
        در حال بارگذاری سبد خرید...
      </p>
    </div>

<section
  v-else-if="error"
  class="rounded-2xl border border-red-200 bg-red-50 p-12 text-center"
>
  <h2 class="font-bold text-red-600">
    دریافت اطلاعات محصولات با مشکل مواجه شد.
  </h2>

  <button
    type="button"
    @click="refresh()"
    class="mt-5 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white"
  >
    تلاش مجدد
  </button>
</section>

    <!-- سبد خرید خالی -->
    <div
      v-else-if="cartProducts.length === 0"
      class="rounded-3xl border border-slate-200 bg-white px-5 py-20 text-center"
    >
      <div class="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 text-3xl">
        🛒
      </div>

      <h2 class="mt-6 text-xl font-black text-slate-900">
        سبد خرید شما خالی است!
      </h2>

      <p class="mt-3 text-sm text-slate-500">
        هنوز محصولی به سبد خرید اضافه نکرده‌اید.
      </p>

      <NuxtLink
        to="/products"
        class="mt-7 inline-flex rounded-xl bg-blue-600 px-7 py-4 text-sm font-bold text-white transition hover:bg-blue-700"
      >
        مشاهده محصولات
      </NuxtLink>
    </div>

    <!-- محصولات سبد خرید -->
    <div
      v-else
      class="grid items-start gap-8 lg:grid-cols-3"
    >
      <!-- فهرست محصولات -->
      <section class="space-y-5 lg:col-span-2">

        <article
          v-for="item in cartProducts"
          :key="item.id"
          class="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row"
        >
<!-- تصویر واقعی محصول -->
<div
  class="relative mx-auto flex aspect-square w-full max-w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 sm:mx-0 sm:w-36"
  :style="{
    background: item.imagePath ? '#ffffff' : item.visualBg
  }"
>
  <!-- تصویر واقعی محصول -->
  <img
    v-if="item.imagePath"
    :src="getImageUrl(item.imagePath)"
    :alt="item.name"
    width="1080"
    height="1080"
    class="h-full w-full object-contain p-3"
    loading="lazy"
  />

  <!-- طرح گرافیکی جایگزین -->
  <template v-else>
    <div
      class="flex h-28 w-16 items-center justify-center rounded-2xl border-4 border-slate-950 bg-slate-900 p-1 shadow-xl"
    >
      <div
        class="flex h-full w-full items-center justify-center rounded-xl"
        :style="{ background: item.screenBg }"
      >
        <span class="text-2xl font-black text-white">
          {{ item.mark }}
        </span>
      </div>
    </div>
  </template>
</div>

          <!-- اطلاعات محصول -->
          <div class="flex flex-1 flex-col justify-between gap-5">

            <div>
              <NuxtLink
                :to="`/products/${item.id}`"
                class="text-lg font-black text-slate-900 transition hover:text-blue-600"
              >
                {{ item.name }}
              </NuxtLink>

              <p class="mt-2 text-sm text-slate-500">
  {{ item.subtitle }}
</p>

<!-- وضعیت موجودی محصول -->
<div class="mt-3">
  <p
    v-if="item.stock > 0"
    class="text-xs font-bold text-green-700"
  >
    موجودی انبار: {{ formatPrice(item.stock) }} عدد
  </p>

  <p
    v-else
    class="text-xs font-bold text-red-600"
  >
    این محصول ناموجود است؛ برای ادامه خرید آن را حذف کنید.
  </p>
</div>

<p class="mt-4 font-black text-slate-900">
  {{ formatPrice(item.price) }} تومان
</p>
            </div>

            <!-- مدیریت تعداد و حذف -->
            <div class="flex flex-wrap items-center justify-between gap-4">

              <div class="flex items-center gap-3 rounded-xl border border-slate-200 p-1">
                <button
  type="button"
  :disabled="item.quantity >= Math.min(item.stock, 99)"
  @click="updateQuantity(
    item.id,
    item.quantity + 1,
    item.stock
  )"
  class="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 font-bold transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
  aria-label="افزایش تعداد"
>
  +
</button>

                <span class="min-w-6 text-center font-bold">
                  {{ item.quantity }}
                </span>

                <button
  type="button"
  :disabled="item.quantity <= 1"
  @click="updateQuantity(
    item.id,
    item.quantity - 1,
    item.stock
  )"
  class="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 font-bold transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
  aria-label="کاهش تعداد"
>
  −
</button>
              </div>

              <button
                type="button"
                @click="removeItem(item.id)"
                class="text-sm font-bold text-red-500 transition hover:text-red-700"
              >
                حذف محصول
              </button>

            </div>
          </div>
        </article>

        <button
          type="button"
          @click="clearCart"
          class="text-sm font-bold text-red-500 transition hover:text-red-700"
        >
          خالی کردن سبد خرید
        </button>

      </section>

      <!-- خلاصه سفارش -->
      <aside class="rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-32">

        <h2 class="text-lg font-black text-slate-900">
          خلاصه سفارش
        </h2>

        <div class="mt-6 flex items-center justify-between text-sm text-slate-500">
          <span>تعداد محصولات</span>
          <span class="font-bold text-slate-900">
            {{ cartProducts.reduce((total, item) => total + item.quantity, 0) }}
          </span>
        </div>

        <div class="mt-5 flex items-center justify-between text-sm text-slate-500">
          <span>هزینه ارسال</span>
          <span
            v-if="isShippingValid"
            class="font-bold text-slate-900"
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
          <span class="font-bold text-slate-700">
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

        <!-- هشدار ناموجود بودن محصول -->
<p
  v-if="hasUnavailableItems"
  role="alert"
  class="mt-5 rounded-xl bg-red-50 p-4 text-xs leading-7 text-red-700"
>
  یکی از محصولات سبد خرید موجود نیست.
  برای ادامه خرید، محصولات ناموجود را حذف کنید.
</p>

<p
  v-else
  class="mt-5 rounded-xl bg-green-50 p-4 text-xs leading-7 text-green-700"
>
  موجودی محصولات سبد خرید بررسی شده است.
</p>

<!-- هشدار نامعتبر بودن هزینه ارسال -->
<p
  v-if="!isShippingValid"
  role="alert"
  class="mt-5 rounded-xl bg-red-50 p-4 text-xs leading-7 text-red-700"
>
  هزینه ارسال تنظیم نشده یا نامعتبر است. لطفاً با پشتیبانی تماس بگیرید.
</p>

<NuxtLink
  v-if="!hasUnavailableItems && isShippingValid"
  to="/checkout"
  class="mt-6 flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-4 text-sm font-bold text-white transition hover:bg-blue-700"
>
  ادامه فرایند خرید
</NuxtLink>

<!-- جلوگیری از ادامه خرید در صورت نامعتبر بودن هزینه ارسال -->
<button
  v-else-if="!isShippingValid"
  type="button"
  disabled
  class="mt-6 w-full cursor-not-allowed rounded-xl bg-slate-200 px-5 py-4 text-sm font-bold text-slate-500"
>
  هزینه ارسال نامعتبر است
</button>

<!-- جلوگیری از ادامه خرید در صورت وجود کالای ناموجود -->
<button
  v-else
  type="button"
  disabled
  class="mt-6 w-full cursor-not-allowed rounded-xl bg-slate-200 px-5 py-4 text-sm font-bold text-slate-500"
>
  ابتدا محصولات ناموجود را حذف کنید
</button>
      </aside>
    </div>
  </main>
</template>