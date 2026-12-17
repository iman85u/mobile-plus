
<script setup lang="ts">
import type { Product } from '~/data/products'
import { useImageUrl } from '~/composables/useImageUrl'

// دریافت شناسه محصول از آدرس
const route = useRoute()

const productId = computed(() =>
  String(route.params.id ?? '')
)

// دریافت اطلاعات محصول از دیتابیس
const {
  data: product,
  pending,
  error,
} = await useFetch<Product>(
  () => `/api/products/${productId.value}`,
  {
    key: () => `product-detail-${productId.value}`,
  }
)

const getImageUrl = useImageUrl()

// امکانات سبد خرید

const { addItem, items } = useCart()

// وضعیت نمایش پیام موفقیت
const addedToCart = ref(false)

// پیام خطای افزودن محصول
const cartError = ref('')

// تعداد فعلی محصول در سبد خرید
const currentCartQuantity = computed(() => {
  const currentProduct = product.value

  if (!currentProduct) return 0

  const cartItem = items.value.find(
    item => item.productId === currentProduct.id
  )

  return cartItem?.quantity ?? 0
})

// افزودن محصول به سبد خرید
const addCurrentProduct = () => {
  const currentProduct = product.value

  if (!currentProduct) return

  addedToCart.value = false
  cartError.value = ''

  // بررسی موجودی
  if (currentProduct.stock <= 0) {
    cartError.value = 'این محصول در حال حاضر ناموجود است.'
    return
  }

  // بررسی حداکثر تعداد قابل سفارش
  const maxQuantity = Math.min(currentProduct.stock, 99)

  if (currentCartQuantity.value >= maxQuantity) {
    cartError.value = 'به حداکثر تعداد موجودی این محصول در سبد خرید رسیده‌اید.'
    return
  }

  // افزودن محصول
  const added = addItem(
    currentProduct.id,
    currentProduct.stock
  )

  if (!added) {
    cartError.value = 'امکان افزودن این محصول وجود ندارد.'
    return
  }

  addedToCart.value = true
}

// پاک کردن پیام‌ها هنگام تغییر محصول
watch(productId, () => {
  addedToCart.value = false
  cartError.value = ''
})


// پاک کردن پیام موفقیت هنگام تغییر محصول
watch(productId, () => {
  addedToCart.value = false
})

// فرمت قیمت
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}

// تنظیمات سئو
useSeoMeta({
  title: () => product.value
    ? `${product.value.name} | موبایل پلاس`
    : 'جزئیات محصول | موبایل پلاس',

  description: () => product.value
    ? `${product.value.name}، ${product.value.subtitle} در فروشگاه موبایل پلاس.`
    : 'مشاهده محصولات فروشگاه موبایل پلاس.',
})
</script>

<template>
  <main class="mx-auto min-h-screen max-w-7xl px-5 py-10 sm:px-8" dir="rtl">

    <!-- وضعیت بارگذاری -->
<section
  v-if="pending"
  class="rounded-2xl border border-slate-200 bg-white p-16 text-center"
>
  <p class="font-bold text-slate-600">
    در حال دریافت اطلاعات محصول...
  </p>
</section>

<!-- وضعیت خطا یا محصول ناموجود -->
<section
  v-else-if="error || !product"
  class="rounded-2xl border border-slate-200 bg-white p-16 text-center"
>
  <h1 class="text-xl font-black text-slate-900">
    محصول مورد نظر پیدا نشد!
  </h1>

  <p class="mt-3 text-sm text-slate-500">
    ممکن است محصول حذف شده باشد یا دریافت اطلاعات آن با مشکل مواجه شده باشد.
  </p>

  <NuxtLink
    to="/products"
    class="mt-6 inline-flex rounded-xl bg-blue-600 px-6 py-3 font-bold text-white"
  >
    بازگشت به محصولات
  </NuxtLink>
</section>

<!-- اطلاعات محصول -->

<div v-else>

  <!-- Breadcrumb -->
  <nav class="mb-8 flex flex-wrap items-center gap-2 text-sm text-slate-500">

    <NuxtLink to="/" class="transition hover:text-blue-600">
      صفحه اصلی
    </NuxtLink>

    <span>/</span>

    <NuxtLink to="/products" class="transition hover:text-blue-600">
      محصولات
    </NuxtLink>

    <span>/</span>

    <span class="font-bold text-slate-900">
      {{ product.name }}
    </span>

  </nav>

  <!-- Product detail -->
  <section class="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">

<!-- Product image -->
<div
  class="relative mx-auto flex aspect-square w-full max-w-[540px] items-center justify-center overflow-hidden rounded-3xl p-6 sm:p-10"
:style="{
  background: product.imagePath ? '#ffffff' : product.visualBg
}"
>
  <!-- برچسب محصول -->
  <span
    v-if="product.badge"
    class="absolute right-6 top-6 z-20 rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-900 shadow"
  >
    {{ product.badge }}
  </span>

  <!-- تصویر واقعی محصول -->
  <img
    v-if="product.imagePath"
    :src="getImageUrl(product.imagePath)"
    :alt="product.name"
    width="1080"
    height="1080"
    class="relative z-10 h-full w-full object-contain"
    loading="eager"
  />

  <!-- تصویر گرافیکی جایگزین در صورت نداشتن عکس -->
  <template v-else>
    <div class="absolute h-64 w-64 rounded-full border border-white/20"></div>

    <div
      class="relative h-72 w-40 rotate-6 rounded-[2.7rem] border-[7px] border-slate-950 bg-slate-900 p-2 shadow-2xl sm:h-80 sm:w-44"
    >
      <div
        class="relative flex h-full items-center justify-center overflow-hidden rounded-[2rem]"
        :style="{ background: product.screenBg }"
      >
        <div class="absolute top-3 h-3 w-16 rounded-full bg-slate-950"></div>

        <span class="text-6xl font-black text-white drop-shadow-lg">
          {{ product.mark }}
        </span>

        <span class="absolute bottom-7 text-xs font-medium text-white/80">
          MOBILE PLUS
        </span>
      </div>
    </div>
  </template>
</div>

    <!-- Product information -->
    <div class="py-4">

      <span class="text-sm font-bold text-blue-600">
        موبایل پلاس / فروشگاه اینترنتی
      </span>

      <h1 class="mt-5 text-3xl font-black leading-relaxed text-slate-900 sm:text-4xl">
        {{ product.name }}
      </h1>

      <p class="mt-3 text-base text-slate-500">
        {{ product.subtitle }}
      </p>

      <div class="mt-8 border-y border-slate-200 py-7">

        <p
          v-if="product.oldPrice"
          class="mb-2 text-base text-slate-400 line-through"
        >
          {{ formatPrice(product.oldPrice) }} تومان
        </p>

        <p class="text-3xl font-black text-slate-900">
          {{ formatPrice(product.price) }}
        </p>

<p
  class="mt-4 text-sm font-bold"
  :class="product.stock > 0 ? 'text-green-700' : 'text-red-600'"
>
  {{
    product.stock > 0
      ? `موجودی انبار: ${formatPrice(product.stock)} عدد`
      : 'این محصول ناموجود است.'
  }}
</p>

      </div>

      <!-- Product description -->
      <div class="mt-8 rounded-2xl bg-slate-100 p-5">

        <h2 class="font-bold text-slate-900">
          درباره محصول
        </h2>

        <p
          v-if="product.description"
          class="mt-3 whitespace-pre-wrap text-sm leading-8 text-slate-600"
        >
          {{ product.description }}
        </p>

        <p
          v-else
          class="mt-3 text-sm leading-8 text-slate-400"
        >
          توضیحاتی برای این محصول ثبت نشده است.
        </p>

      </div>

      <!-- Action buttons -->
      <div class="mt-8 flex flex-wrap gap-3">

        
<!-- پیام ناموجود بودن محصول -->
<p
  v-if="product.stock <= 0"
  class="mb-4 rounded-xl bg-red-50 p-4 text-sm font-bold text-red-600"
>
  متأسفیم! این محصول در حال حاضر موجود نیست.
</p>

<!-- پیام تکمیل ظرفیت سبد خرید -->
<p
  v-else-if="currentCartQuantity >= Math.min(product.stock, 99)"
  class="mb-4 rounded-xl bg-amber-50 p-4 text-sm font-bold text-amber-700"
>
  تمام موجودی این محصول در سبد خرید شما قرار دارد.
</p>

<!-- پیام خطای افزودن -->
<p
  v-if="cartError && product.stock > 0"
  role="alert"
  class="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-600"
>
  {{ cartError }}
</p>

<!-- پیام موفقیت -->
<p
  v-if="addedToCart"
  role="status"
  class="mb-4 rounded-xl bg-green-50 p-4 text-sm font-bold text-green-700"
>
  محصول با موفقیت به سبد خرید اضافه شد.
</p>

<!-- دکمه افزودن به سبد خرید -->
<button
  type="button"
  :disabled="
    product.stock <= 0 ||
    currentCartQuantity >= Math.min(product.stock, 99)
  "
  @click="addCurrentProduct"
  class="w-full rounded-xl px-6 py-4 font-bold text-white transition"
  :class="
    product.stock > 0 &&
    currentCartQuantity < Math.min(product.stock, 99)
      ? 'bg-blue-600 hover:bg-blue-700'
      : 'cursor-not-allowed bg-slate-300'
  "
>
  {{
    product.stock <= 0
      ? 'ناموجود'
      : currentCartQuantity >= Math.min(product.stock, 99)
        ? 'حداکثر موجودی در سبد خرید'
        : 'افزودن به سبد خرید'
  }}
</button>


        <NuxtLink
          to="/products"
          class="inline-flex items-center justify-center rounded-xl border border-slate-200 px-7 py-4 font-bold text-slate-700 transition hover:bg-slate-100"
        >
          بازگشت به محصولات
        </NuxtLink>

      </div>

      <!-- Success message -->


    </div>

  </section>

</div>

  </main>
</template>
