
<script setup lang="ts">
const credentials = reactive({
  username: '',
  password: '',
})

const loading = ref(false)
const errorMessage = ref('')

const { fetch: refreshSession } = useUserSession()

const login = async () => {
  if (loading.value) return

  loading.value = true
  errorMessage.value = ''

  try {
    // ارسال اطلاعات ورود به API
    await $fetch('/api/admin/login', {
      method: 'POST',
      body: {
        username: credentials.username.trim(),
        password: credentials.password,
      },
    })

    // دریافت وضعیت نشست جدید
    await refreshSession()

    // انتقال به پنل مدیریت
    await navigateTo('/admin')
  } catch (error) {
    const responseError = error as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    errorMessage.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'ورود انجام نشد. اطلاعات را بررسی کنید.'
  } finally {
    loading.value = false
  }
}

useSeoMeta({
  title: 'ورود مدیر | موبایل پلاس',
  robots: 'noindex, nofollow',
})
</script>

<template>
  <main
    dir="rtl"
    class="flex min-h-screen items-center justify-center bg-slate-100 px-5 py-12"
  >
    <section class="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">

      <div class="mb-8 text-center">
        <div class="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-black text-white">
          MP
        </div>

        <h1 class="text-2xl font-black text-slate-900">
          ورود مدیر فروشگاه
        </h1>

        <p class="mt-3 text-sm leading-7 text-slate-500">
          برای ورود به پنل مدیریت موبایل پلاس، اطلاعات خود را وارد کنید.
        </p>
      </div>

      <form class="space-y-5" @submit.prevent="login">

        <div>
          <label class="mb-2 block text-sm font-bold text-slate-700">
            نام کاربری
          </label>

          <input
            v-model="credentials.username"
            type="text"
            required
            maxlength="100"
            autocomplete="username"
            placeholder="نام کاربری مدیر"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-blue-500"
          />
        </div>

        <div>
          <label class="mb-2 block text-sm font-bold text-slate-700">
            رمز عبور
          </label>

          <input
            v-model="credentials.password"
            type="password"
            required
            maxlength="200"
            autocomplete="current-password"
            placeholder="رمز عبور"
            class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none transition focus:border-blue-500"
          />
        </div>

        <p
          v-if="errorMessage"
          role="alert"
          class="rounded-xl bg-red-50 p-4 text-sm leading-6 text-red-600"
        >
          {{ errorMessage }}
        </p>

        <button
          type="submit"
          :disabled="loading"
          class="w-full rounded-xl bg-blue-600 px-5 py-4 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {{ loading ? 'در حال ورود...' : 'ورود به پنل مدیریت' }}
        </button>

      </form>

      <p class="mt-8 text-center text-xs text-slate-400">
        MOBILE PLUS · مدیریت فروشگاه
      </p>

    </section>
  </main>
</template>
