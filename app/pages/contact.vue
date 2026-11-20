<script setup lang="ts">
useSeoMeta({
  title: 'تماس با ما | موبایل پلاس',
  description: 'راه‌های ارتباط با فروشگاه موبایل پلاس.'
})
</script>

<template>
  <main
    class="mx-auto min-h-screen max-w-7xl px-5 py-16 sm:px-8"
    dir="rtl"
  >
    <section class="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 text-center sm:p-12">

      <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
        ✉️
      </div>

      <h1 class="mt-6 text-3xl font-black text-slate-900">
        تماس با ما
      </h1>

      <p class="mt-5 text-sm leading-9 text-slate-500">
        برای ارتباط با تیم موبایل پلاس و دریافت راهنمایی درباره محصولات،
        می‌توانید از راه‌های ارتباطی فروشگاه استفاده کنید.
      </p>

      <p class="mt-5 rounded-xl bg-amber-50 p-4 text-sm leading-8 text-amber-700">
        اطلاعات تماس و فرم پشتیبانی در مرحله تکمیل این صفحه اضافه خواهند شد.
      </p>

      <NuxtLink
        to="/products"
        class="mt-8 inline-flex rounded-xl bg-blue-600 px-7 py-4 font-bold text-white transition hover:bg-blue-700"
      >
        مشاهده محصولات
      </NuxtLink>

    </section>
  </main>
</template>