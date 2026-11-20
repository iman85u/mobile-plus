
<script setup lang="ts">
import type { Product } from '~/data/products'

// دریافت محصولات از دیتابیس
const {
  data: products,
  pending,
  error,
} = await useFetch<Product[]>('/api/products', {
  key: 'products-list-page',
  default: () => [],
})

// عبارت جست‌وجو
const searchQuery = ref('')

// روش مرتب‌سازی
const sortBy = ref<'default' | 'price-asc' | 'price-desc'>('default')

// فیلتر و مرتب‌سازی
const filteredProducts = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  let result = (products.value ?? []).filter((product) => {
    return (
      product.name.toLowerCase().includes(query) ||
      product.subtitle.toLowerCase().includes(query)
    )
  })

  if (sortBy.value === 'price-asc') {
    result = [...result].sort((a, b) => a.price - b.price)
  }

  if (sortBy.value === 'price-desc') {
    result = [...result].sort((a, b) => b.price - a.price)
  }

  return result
})

// فرمت قیمت
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}

// تنظیمات سئو
useSeoMeta({
  title: 'محصولات | فروشگاه اینترنتی موبایل پلاس',
  description: 'مشاهده و بررسی گوشی‌های هوشمند در فروشگاه اینترنتی موبایل پلاس.',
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

      <h1 class="mt-4 text-3xl font-black text-slate-900 sm:text-4xl">
        محصولات موبایل پلاس
      </h1>

      <p class="mt-4 max-w-2xl text-sm leading-8 text-slate-500">
        جدیدترین محصولات دنیای موبایل را بررسی کنید و انتخاب مناسبی داشته باشید.
      </p>
    </section>

    <!-- جست‌وجو و مرتب‌سازی -->
    <section
      class="mb-8 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
    >

      <div class="w-full sm:max-w-md">
        <label
          for="product-search"
          class="mb-2 block text-sm font-bold text-slate-700"
        >
          جست‌وجوی محصول
        </label>

        <input
          id="product-search"
          v-model="searchQuery"
          type="search"
          placeholder="نام محصول یا جزئیات..."
          class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <div class="w-full sm:w-56">
        <label
          for="product-sort"
          class="mb-2 block text-sm font-bold text-slate-700"
        >
          مرتب‌سازی محصولات
        </label>

        <select
          id="product-sort"
          v-model="sortBy"
          class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
        >
          <option value="default">پیش‌فرض</option>
          <option value="price-asc">ارزان‌ترین</option>
          <option value="price-desc">گران‌ترین</option>
        </select>
      </div>

    </section>

    <!-- وضعیت بارگذاری -->
    <section
      v-if="pending"
      class="rounded-2xl border border-slate-200 bg-white p-16 text-center"
    >
      <p class="font-bold text-slate-600">
        در حال دریافت محصولات...
      </p>
    </section>

    <!-- وضعیت خطا -->
    <section
      v-else-if="error"
      class="rounded-2xl border border-red-200 bg-red-50 p-16 text-center"
    >
      <p class="font-bold text-red-600">
        دریافت محصولات با مشکل مواجه شد.
      </p>

      <button
        type="button"
        @click="refreshNuxtData('products-list-page')"
        class="mt-4 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white"
      >
        تلاش مجدد
      </button>
    </section>

    <!-- محصولات -->
    <section
      v-else-if="filteredProducts.length > 0"
    >

      <div class="mb-6 flex items-center justify-between">
        <h2 class="font-bold text-slate-900">
          فهرست محصولات
        </h2>

        <span class="text-sm text-slate-500">
          {{ filteredProducts.length }} محصول
        </span>
      </div>

      <div
        class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        <ProductCard
          v-for="product in filteredProducts"
          :key="product.id"
          :product="product"
        />
      </div>

    </section>

    <!-- فهرست خالی -->
    <section
      v-else
      class="rounded-3xl border border-slate-200 bg-white px-5 py-20 text-center"
    >
      <h2 class="text-xl font-black text-slate-900">
        محصولی پیدا نشد!
      </h2>

      <p class="mt-3 text-sm text-slate-500">
        عبارت جست‌وجو را تغییر بده و دوباره امتحان کن.
      </p>

      <button
        type="button"
        @click="searchQuery = ''; sortBy = 'default'"
        class="mt-6 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white"
      >
        نمایش همه محصولات
      </button>
    </section>

  </main>
</template>
