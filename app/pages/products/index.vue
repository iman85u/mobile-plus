<script setup lang="ts">
import type { Product } from '~/data/products'

// دریافت محصولات از دیتابیس
const {
  data: products,
  pending: productsPending,
  error: productsError,
  refresh: refreshProducts,
} = await useFetch<Product[]>('/api/products', {
  key: 'products-list',
  default: () => [],
})

// دریافت مجدد اطلاعات هنگام ورود به صفحه
onMounted(() => {
  refreshProducts()
})

// عبارت جست‌وجوی کاربر
const searchQuery = ref('')

// روش مرتب‌سازی محصولات
const sortBy = ref<'default' | 'price-asc' | 'price-desc'>('default')

// فیلتر و مرتب‌سازی محصولات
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

// تنظیمات سئو
useSeoMeta({
  title: 'محصولات | فروشگاه اینترنتی موبایل پلاس',
  description: 'مشاهده و بررسی گوشی‌های هوشمند در فروشگاه اینترنتی موبایل پلاس.',
})
</script>

<template>
  <main class="mx-auto min-h-screen max-w-7xl px-5 py-12 sm:px-8" dir="rtl">

    <!-- عنوان صفحه -->
    <section class="mb-10">
      <span class="text-sm font-bold text-blue-600">
        MOBILE PLUS
      </span>

      <h1 class="mt-4 text-3xl font-black text-slate-900 sm:text-4xl">
        محصولات موبایل پلاس
      </h1>

      <p class="mt-4 max-w-2xl text-sm leading-8 text-slate-500">
        جدیدترین محصولات دنیای موبایل را بررسی کنید و با مقایسه
        مشخصات و قیمت‌ها، انتخاب مناسبی داشته باشید.
      </p>
    </section>

    <!-- جست‌وجو و مرتب‌سازی -->
    <section class="mb-8 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">

      <!-- جست‌وجوی محصول -->
      <div class="w-full sm:max-w-md">
        <label for="product-search" class="mb-2 block text-sm font-bold text-slate-700">
          جست‌وجوی محصول
        </label>

        <input
          id="product-search"
          v-model="searchQuery"
          type="search"
          placeholder="نام محصول یا حافظه آن را وارد کنید..."
          class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      <!-- مرتب‌سازی -->
      <div class="w-full sm:w-56">
        <label for="product-sort" class="mb-2 block text-sm font-bold text-slate-700">
          مرتب‌سازی محصولات
        </label>

        <select
          id="product-sort"
          v-model="sortBy"
          class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500"
        >
          <option value="default">پیش‌فرض</option>
          <option value="price-asc">ارزان‌ترین</option>
          <option value="price-desc">گران‌ترین</option>
        </select>
      </div>

    </section>

    <!-- تعداد محصولات -->
    <div class="mb-6 flex items-center justify-between">
      <h2 class="font-bold text-slate-900">
        فهرست محصولات
      </h2>

      <span class="text-sm text-slate-500">
        {{ filteredProducts.length }} محصول
      </span>
    </div>

    <!-- نمایش محصولات -->
    <!-- وضعیت دریافت محصولات -->
<section
  v-if="productsPending"
  class="rounded-2xl border border-slate-200 bg-white p-12 text-center"
>
  در حال دریافت اطلاعات محصولات...
</section>

<!-- خطای دریافت محصولات -->
<section
  v-else-if="productsError"
  class="rounded-2xl border border-red-200 bg-red-50 p-12 text-center text-red-600"
>
  دریافت اطلاعات محصولات با مشکل مواجه شد.
</section>

<!-- نمایش محصولات -->
<section
  v-else-if="filteredProducts.length > 0"
  class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
>
  <ProductCard
    v-for="product in filteredProducts"
    :key="product.id"
    :product="product"
  />
</section>

<!-- نتیجه‌ای پیدا نشد -->
<section
  v-else
  class="rounded-3xl border border-slate-200 bg-white px-5 py-20 text-center"
>
  <div class="text-4xl">
    🔍
  </div>

  <h2 class="mt-5 text-xl font-black text-slate-900">
    محصولی پیدا نشد!
  </h2>

  <p class="mt-3 text-sm text-slate-500">
    عبارت جست‌وجو را تغییر بده و دوباره امتحان کن.
  </p>

  <button
    type="button"
    @click="searchQuery = ''; sortBy = 'default'"
    class="mt-6 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
  >
    نمایش همه محصولات
  </button>
</section>

  </main>
</template>