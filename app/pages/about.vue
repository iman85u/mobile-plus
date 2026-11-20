<template>
  <main class="mx-auto min-h-screen max-w-7xl px-5 py-16 sm:px-8" dir="rtl">
    <section class="rounded-3xl bg-slate-950 px-6 py-16 text-center sm:px-12">
      <span class="text-sm font-bold text-blue-400">
        ABOUT MOBILE PLUS
      </span>

      <h1 class="mt-5 text-3xl font-black text-white sm:text-5xl">
        درباره موبایل پلاس
      </h1>

      <p class="mx-auto mt-6 max-w-2xl text-sm leading-9 text-slate-300">
        موبایل پلاس با هدف ایجاد تجربه‌ای ساده و لذت‌بخش از خرید اینترنتی
        محصولات دیجیتال طراحی شده است. تلاش می‌کنیم مسیر انتخاب و خرید
        گوشی هوشمند را برای مشتریان آسان‌تر کنیم.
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

<script setup lang="ts">
useSeoMeta({
  title: 'درباره ما | موبایل پلاس',
  description: 'با فروشگاه اینترنتی موبایل پلاس آشنا شوید.'
})
</script>