
<script setup lang="ts">
import { useImageUrl } from '~/composables/useImageUrl'
defineProps<{
  product: {
    id: number
    name: string
    subtitle: string
    price: number
    oldPrice?: number | null
    badge?: string | null
    mark: string
    visualBg: string
    screenBg: string
    stock: number
    imagePath?: string | null
  }
}>()

const getImageUrl = useImageUrl()

const formatPrice = (price: number) =>
  new Intl.NumberFormat('fa-IR').format(price)
</script>

<template>
  <NuxtLink
    :to="`/products/${product.id}`"
    class="group block overflow-hidden rounded-2xl border border-slate-200 bg-white text-inherit no-underline transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    dir="rtl"
  >
<!-- Product image -->
<div
  class="relative flex aspect-square w-full items-center justify-center overflow-hidden"
:style="{
  background: product.imagePath ? '#ffffff' : product.visualBg
}"
>
  <!-- برچسب محصول -->
  <span
    v-if="product.badge"
    class="absolute right-4 top-4 z-10 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm"
  >
    {{ product.badge }}
  </span>

  <!-- وضعیت موجودی -->
  <span
    v-if="product.stock === 0"
    class="absolute left-4 top-4 z-10 rounded-full bg-red-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm"
  >
    ناموجود
  </span>

  <!-- تصویر واقعی محصول -->
  <img
    v-if="product.imagePath"
    :src="getImageUrl(product.imagePath)"
    :alt="product.name"
    width="1080"
    height="1080"
    class="h-full w-full object-contain p-6"
    loading="lazy"
  />

  <!-- طرح جایگزین -->
  <template v-else>
    <div class="absolute h-40 w-40 rounded-full border border-white/20"></div>

    <div
      class="relative h-40 w-[82px] rotate-6 rounded-[1.5rem] border-[5px] border-slate-950/80 bg-slate-900 p-1.5 shadow-2xl transition duration-500 group-hover:-rotate-3 group-hover:scale-105"
    >
      <div
        class="relative flex h-full items-center justify-center overflow-hidden rounded-[1rem]"
        :style="{ background: product.screenBg }"
      >
        <div class="absolute top-1.5 h-2 w-8 rounded-full bg-slate-950"></div>

        <span class="text-3xl font-black text-white drop-shadow-lg">
          {{ product.mark }}
        </span>
      </div>
    </div>
  </template>

  <span class="absolute bottom-3 left-4 text-xs font-medium text-white/70">
    MOBILE PLUS
  </span>
</div>

    <!-- Product information -->
    <div class="p-4">
      <h3 class="text-base font-extrabold text-slate-900">
        {{ product.name }}
      </h3>

      <p class="mt-2 text-xs text-slate-500">
        {{ product.subtitle }}
      </p>

      <!-- نمایش موجودی -->
      <div class="mt-3">
        <span
          v-if="product.stock > 0"
          class="inline-flex items-center gap-1.5 rounded-lg bg-green-50 px-3 py-2 text-xs font-bold text-green-700"
        >
          <span class="h-2 w-2 rounded-full bg-green-500"></span>
          {{ formatPrice(product.stock) }} عدد موجود
        </span>

        <span
          v-else
          class="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
        >
          <span class="h-2 w-2 rounded-full bg-red-500"></span>
          ناموجود
        </span>
      </div>

      <div class="mt-5 border-t border-slate-100 pt-4">
        <p
          v-if="product.oldPrice"
          class="mb-1 text-xs text-slate-400 line-through"
        >
          {{ formatPrice(product.oldPrice) }} تومان
        </p>

        <div class="flex items-center justify-between gap-2">
          <div>
            <p class="text-lg font-black text-slate-900">
              {{ formatPrice(product.price) }}
            </p>

            <span class="text-xs text-slate-500">
              تومان
            </span>
          </div>

          <span
            class="inline-block rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition group-hover:bg-blue-100"
          >
            مشاهده محصول
          </span>
        </div>
      </div>
    </div>
  </NuxtLink>
</template>
