
<script setup lang="ts">
import { useCart } from '~/composables/useCart'

const { totalQuantity } = useCart()

const menuItems = [
  { title: 'صفحه اصلی', link: '/' },
  { title: 'محصولات', link: '/products' },
  { title: 'پیگیری سفارش', link: '/order-tracking' },
  { title: 'درباره ما', link: '/about' },
  { title: 'تماس با ما', link: '/contact' },
]
</script>

<template>
  <header class="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">

    <!-- نوار اطلاع رسانی -->
    <div class="bg-slate-950 px-4 py-2 text-center text-xs text-white sm:text-sm">
      خرید آسان، انتخاب هوشمندانه | همراه شما در دنیای تکنولوژی
    </div>

    <!-- بخش اصلی سربرگ -->
    <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4">

      <!-- لوگو -->
      <NuxtLink to="/" class="flex shrink-0 items-center gap-2">
        <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-lg font-black text-white">
          M+
        </span>

        <span class="text-xl font-black text-slate-900">
          موبایل پلاس
        </span>
      </NuxtLink>

      <!-- منوی ناوبری -->
      <nav class="hidden items-center gap-7 lg:flex">
        <NuxtLink
          v-for="item in menuItems"
          :key="item.link"
          :to="item.link"
          class="text-sm font-medium text-slate-600 transition hover:text-blue-600"
        >
          {{ item.title }}
        </NuxtLink>
      </nav>

      <!-- دکمه اقدام -->
<div class="flex shrink-0 items-center gap-2">
<NuxtLink
  to="/order-tracking"
  class="lg:hidden rounded-xl border border-blue-200 bg-blue-50 px-3 py-3 text-xs font-bold text-blue-700 transition hover:bg-blue-100 sm:text-sm"
>
  پیگیری سفارش
</NuxtLink>
  <NuxtLink
    to="/cart"
    class="relative rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
  >
    سبد خرید

    <span
      v-if="totalQuantity > 0"
      class="mr-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs text-white"
    >
      {{ totalQuantity }}
    </span>
  </NuxtLink>

  <NuxtLink
    to="/products"
class="hidden sm:inline-flex rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-700"  >
    مشاهده محصولات
  </NuxtLink>

</div>

    </div>
  </header>
</template>
