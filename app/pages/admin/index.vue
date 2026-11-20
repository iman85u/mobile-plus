
<script setup lang="ts">
definePageMeta({
  middleware: 'admin',
})

const { user, clear } = useUserSession()

const loggingOut = ref(false)
const logoutError = ref('')

const logout = async () => {
  if (loggingOut.value) return

  loggingOut.value = true
  logoutError.value = ''

  try {
    // پاک‌کردن نشست مدیر
    await clear()

    await navigateTo('/admin/login')
  } catch {
    logoutError.value = 'خروج انجام نشد. دوباره تلاش کنید.'
    loggingOut.value = false
  }
}

useSeoMeta({
  title: 'پنل مدیریت | موبایل پلاس',
  robots: 'noindex, nofollow',
})
</script>

<template>
  <main
    dir="rtl"
    class="min-h-screen bg-slate-100 px-5 py-10 sm:px-8"
  >
    <div class="mx-auto max-w-6xl">

      <header class="mb-10 flex flex-wrap items-center justify-between gap-5">
        <div>
          <span class="text-sm font-bold text-blue-600">
            MOBILE PLUS
          </span>

          <h1 class="mt-3 text-3xl font-black text-slate-900">
            پنل مدیریت
          </h1>

          <p class="mt-2 text-sm text-slate-500">
            خوش آمدید، {{ user?.username }}
          </p>
        </div>

        <button
          :disabled="loggingOut"
          class="rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
          @click="logout"
        >
          {{ loggingOut ? 'در حال خروج...' : 'خروج از حساب' }}
        </button>
      </header>

      <p
        v-if="logoutError"
        role="alert"
        class="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-600"
      >
        {{ logoutError }}
      </p>

      <section class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

        <div class="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 class="text-lg font-black text-slate-900">
            مدیریت سفارش‌ها
          </h2>

          <p class="mt-3 text-sm leading-7 text-slate-500">
            مشاهده و بررسی سفارش‌های ثبت‌شده مشتریان.
          </p>

          <NuxtLink
  to="/admin/orders"
  class="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
>
  مشاهده سفارش‌ها
</NuxtLink>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 class="text-lg font-black text-slate-900">
            مدیریت محصولات
          </h2>

          <p class="mt-3 text-sm leading-7 text-slate-500">
            افزودن، ویرایش و غیرفعال‌کردن محصولات فروشگاه.
          </p>

          <NuxtLink
  to="/admin/products"
  class="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
>
  مدیریت محصولات
</NuxtLink>
        </div>

        <div class="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 class="text-lg font-black text-slate-900">
            اطلاعات فروشگاه
          </h2>

          <p class="mt-3 text-sm leading-7 text-slate-500">
            تنظیمات عمومی و اطلاعات فروشگاه موبایل پلاس.
          </p>

          <NuxtLink
  to="/admin/orders"
  class="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
>
  مشاهده سفارش‌ها
</NuxtLink>
        </div>

      </section>

    </div>
  </main>
</template>
