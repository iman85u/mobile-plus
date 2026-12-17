<script setup lang="ts">
import type { Product } from '~/data/products'

// دریافت محصولات از API عمومی
const {
  data: products,
  pending,
  error,
} = await useFetch<Product[]>('/api/products', {
  key: 'home-products',
  default: () => [],
})

// حداکثر ۸ محصول برای نمایش در صفحه اصلی
const featuredProducts = computed(() =>
  (products.value ?? []).slice(0, 8)
)

// تنظیمات سئو
useSeoMeta({
  title: 'فروشگاه اینترنتی موبایل پلاس | خرید گوشی هوشمند',
  description: 'خرید اینترنتی گوشی‌های هوشمند از فروشگاه موبایل پلاس — مشاهده مشخصات، مقایسه قیمت و ثبت سفارش آسان.',
})
</script>

<template>
  <div dir="rtl">

    <!-- ─── Hero ─── -->
    <HomeHero />

    <!-- ─── محصولات منتخب ─── -->
    <section
      id="featured-products"
      class="mx-auto max-w-7xl px-5 py-16 sm:px-8"
    >

      <div class="mb-8 flex flex-wrap items-end justify-between gap-4">

        <div>

          <span class="text-sm font-bold text-blue-600">
            MOBILE PLUS
          </span>

          <h2 class="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
            منتخب محصولات
          </h2>

          <p class="mt-3 max-w-xl text-sm leading-8 text-slate-500">
            جدیدترین گوشی‌های هوشمند موجود در فروشگاه را بررسی کنید.
          </p>

        </div>

        <NuxtLink
          to="/products"
          class="inline-flex shrink-0 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50"
        >
          مشاهده همه محصولات
        </NuxtLink>

      </div>

      <!-- وضعیت بارگذاری -->
      <div
        v-if="pending"
        class="rounded-2xl border border-slate-200 bg-white py-20 text-center"
      >
        <p class="font-bold text-slate-500">
          در حال دریافت محصولات...
        </p>
      </div>

      <!-- وضعیت خطا -->
      <div
        v-else-if="error"
        class="rounded-2xl border border-red-200 bg-red-50 py-16 text-center"
      >
        <p class="font-bold text-red-600">
          دریافت محصولات با مشکل مواجه شد.
        </p>
        <button
          type="button"
          @click="refreshNuxtData('home-products')"
          class="mt-4 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
        >
          تلاش مجدد
        </button>
      </div>

      <!-- محصولات -->
      <div
        v-else-if="featuredProducts.length > 0"
        class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        <ProductCard
          v-for="product in featuredProducts"
          :key="product.id"
          :product="product"
        />
      </div>

      <!-- خالی -->
      <div
        v-else
        class="rounded-2xl border border-slate-200 bg-white py-20 text-center"
      >
        <p class="font-bold text-slate-500">
          هنوز محصولی ثبت نشده است.
        </p>
      </div>

    </section>

    <!-- ─── مزایای فروشگاه ─── -->
    <section class="border-t border-slate-200 bg-white">

      <div class="mx-auto max-w-7xl px-5 py-16 sm:px-8">

        <div class="text-center">

          <h2 class="text-2xl font-black text-slate-900 sm:text-3xl">
            چرا موبایل پلاس؟
          </h2>

          <p class="mx-auto mt-4 max-w-xl text-sm leading-8 text-slate-500">
            امکاناتی که تجربه خرید از فروشگاه را ساده‌تر می‌کنند.
          </p>

        </div>

        <div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

          <!-- مزیت ۱ -->
          <div class="rounded-2xl border border-slate-200 bg-white p-6 text-center">

            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
              📋
            </div>

            <h3 class="mt-4 font-bold text-slate-900">
              اطلاعات کامل محصولات
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              مشخصات فنی، قیمت و توضیحات هر محصول را
              پیش از خرید مشاهده کنید.
            </p>

          </div>

          <!-- مزیت ۲ -->
          <div class="rounded-2xl border border-slate-200 bg-white p-6 text-center">

            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
              🔎
            </div>

            <h3 class="mt-4 font-bold text-slate-900">
              جستجو و مرتب‌سازی
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              محصولات را بر اساس قیمت مرتب کنید یا
              با جستجو سریع‌تر پیدا کنید.
            </p>

          </div>

          <!-- مزیت ۳ -->
          <div class="rounded-2xl border border-slate-200 bg-white p-6 text-center">

            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
              🛒
            </div>

            <h3 class="mt-4 font-bold text-slate-900">
              ثبت سفارش اینترنتی
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              سفارش خود را به‌صورت آنلاین ثبت کنید
              و اطلاعات ارسال را تکمیل کنید.
            </p>

          </div>

          <!-- مزیت ۴ -->
          <div class="rounded-2xl border border-slate-200 bg-white p-6 text-center">

            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
              📦
            </div>

            <h3 class="mt-4 font-bold text-slate-900">
              پیگیری وضعیت سفارش
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              با شماره سفارش، وضعیت پردازش و ارسال
              سفارش خود را پیگیری کنید.
            </p>

          </div>

        </div>

      </div>

    </section>

    <!-- ─── دعوت به خرید ─── -->
    <section class="mx-auto max-w-7xl px-5 py-16 sm:px-8">

      <div class="rounded-3xl bg-slate-950 px-6 py-14 text-center sm:px-12">

        <span class="text-sm font-bold text-blue-400">
          SHOP NOW
        </span>

        <h2 class="mt-4 text-2xl font-black text-white sm:text-3xl">
          محصول خود را پیدا کنید
        </h2>

        <p class="mx-auto mt-4 max-w-xl text-sm leading-8 text-slate-400">
          جدیدترین گوشی‌های هوشمند را با مشخصات کامل بررسی کنید
          و انتخاب مناسبی داشته باشید.
        </p>

        <NuxtLink
          to="/products"
          class="mt-8 inline-flex rounded-xl bg-blue-600 px-8 py-4 font-bold text-white transition hover:bg-blue-700"
        >
          مشاهده همه محصولات
        </NuxtLink>

      </div>

    </section>

  </div>
</template>