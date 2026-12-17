<script setup lang="ts">
const config = useRuntimeConfig()

// ─── اطلاعات تماس از runtimeConfig ───

const phone = computed(() =>
  (config.public.contactPhone as string)?.trim() ?? ''
)

const email = computed(() =>
  (config.public.contactEmail as string)?.trim() ?? ''
)

const address = computed(() =>
  (config.public.contactAddress as string)?.trim() ?? ''
)

const whatsapp = computed(() =>
  (config.public.contactWhatsapp as string)?.trim() ?? ''
)

const hours = computed(() =>
  (config.public.contactHours as string)?.trim() ?? ''
)

// ─── لینک‌های تماس — فقط در صورت وجود مقدار معتبر ───

const phoneLink = computed(() => {
  const value = phone.value
  if (!value) return ''

  // حذف فاصله و خط تیره برای لینک tel
  const cleaned = value.replace(/[\s\-]/g, '')
  return `tel:${cleaned}`
})

const emailLink = computed(() => {
  const value = email.value
  if (!value) return ''

  // بررسی ساده ایمیل
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return ''
  return `mailto:${value}`
})

const whatsappLink = computed(() => {
  const value = whatsapp.value
  if (!value) return ''

  // فقط عدد و حداکثر ۱۵ رقم
  if (!/^\d{10,15}$/.test(value)) return ''
  return `https://wa.me/${value}`
})

// ─── بررسی وجود اطلاعات تماس ───

const hasAnyContact = computed(() =>
  !!(phone.value || email.value || address.value || whatsapp.value || hours.value)
)

useSeoMeta({
  title: 'تماس با ما | موبایل پلاس',
  description: 'راه‌های ارتباط با فروشگاه موبایل پلاس — تلفن، ایمیل، واتساپ و آدرس.',
})
</script>

<template>
  <main
    class="mx-auto min-h-screen max-w-7xl px-5 py-16 sm:px-8"
    dir="rtl"
  >

    <!-- ─── سربرگ صفحه ─── -->
    <section class="mx-auto max-w-3xl text-center">

      <span class="text-sm font-bold text-blue-600">
        CONTACT US
      </span>

      <h1 class="mt-4 text-3xl font-black text-slate-900 sm:text-4xl">
        تماس با ما
      </h1>

      <p class="mt-5 text-sm leading-9 text-slate-500 sm:text-base">
        برای هرگونه پرسش درباره محصولات، سفارش‌ها یا پشتیبانی،
        می‌توانید از راه‌های ارتباطی زیر با تیم موبایل پلاس در تماس باشید.
        ما همیشه آماده شنیدن صدای شما هستیم.
      </p>

    </section>

    <!-- ─── پیام عدم تنظیم اطلاعات ─── -->
    <section
      v-if="!hasAnyContact"
      class="mx-auto mt-12 max-w-3xl rounded-2xl border border-slate-200 bg-white p-10 text-center"
    >

      <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl">
        ✉️
      </div>

      <h2 class="mt-6 text-xl font-black text-slate-900">
        اطلاعات تماس به‌زودی اعلام می‌شود
      </h2>

      <p class="mt-4 text-sm leading-8 text-slate-500">
        در حال حاضر اطلاعات تماس فروشگاه تکمیل نشده است.
        به‌زودی راه‌های ارتباطی با موبایل پلاس در همین صفحه قرار خواهد گرفت.
      </p>

      <NuxtLink
        to="/products"
        class="mt-8 inline-flex rounded-xl bg-blue-600 px-7 py-4 font-bold text-white transition hover:bg-blue-700"
      >
        مشاهده محصولات
      </NuxtLink>

    </section>

    <!-- ─── کارت‌های تماس ─── -->
    <section
      v-else
      class="mx-auto mt-12 grid max-w-5xl gap-5 sm:grid-cols-2"
    >

      <!-- کارت تلفن -->
      <a
        v-if="phoneLink"
        :href="phoneLink"
        class="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-blue-300 hover:shadow-lg"
      >

        <div class="flex items-start gap-4">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl transition group-hover:bg-blue-100">
            📞
          </div>

          <div class="min-w-0">

            <h3 class="text-sm font-bold text-slate-500">
              شماره تماس
            </h3>

            <p
              class="mt-1 truncate text-lg font-black text-slate-900"
              dir="ltr"
            >
              {{ phone }}
            </p>

            <p class="mt-2 text-xs text-blue-600">
              برای تماس کلیک کنید
            </p>

          </div>

        </div>

      </a>

      <!-- کارت ایمیل -->
      <a
        v-if="emailLink"
        :href="emailLink"
        class="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-blue-300 hover:shadow-lg"
      >

        <div class="flex items-start gap-4">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl transition group-hover:bg-blue-100">
            📧
          </div>

          <div class="min-w-0">

            <h3 class="text-sm font-bold text-slate-500">
              ایمیل پشتیبانی
            </h3>

            <p
              class="mt-1 truncate text-lg font-black text-slate-900"
              dir="ltr"
            >
              {{ email }}
            </p>

            <p class="mt-2 text-xs text-blue-600">
              ارسال ایمیل
            </p>

          </div>

        </div>

      </a>

      <!-- کارت واتساپ -->
      <a
        v-if="whatsappLink"
        :href="whatsappLink"
        target="_blank"
        rel="noopener noreferrer"
        class="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-green-300 hover:shadow-lg"
      >

        <div class="flex items-start gap-4">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 text-2xl transition group-hover:bg-green-100">
            💬
          </div>

          <div class="min-w-0">

            <h3 class="text-sm font-bold text-slate-500">
              واتساپ
            </h3>

            <p
              class="mt-1 truncate text-lg font-black text-slate-900"
              dir="ltr"
            >
              {{ whatsapp }}
            </p>

            <p class="mt-2 text-xs text-green-600">
              گفتگو در واتساپ
            </p>

          </div>

        </div>

      </a>

      <!-- کارت آدرس -->
      <div
        v-if="address"
        class="rounded-2xl border border-slate-200 bg-white p-6"
      >

        <div class="flex items-start gap-4">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-2xl">
            📍
          </div>

          <div class="min-w-0">

            <h3 class="text-sm font-bold text-slate-500">
              آدرس فروشگاه
            </h3>

            <p class="mt-1 text-base font-bold leading-8 text-slate-900">
              {{ address }}
            </p>

          </div>

        </div>

      </div>

    </section>

    <!-- ─── ساعات پاسخگویی ─── -->
    <section
      v-if="hours"
      class="mx-auto mt-6 max-w-5xl rounded-2xl border border-slate-200 bg-white p-6"
    >

      <div class="flex items-start gap-4">

        <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-2xl">
          🕐
        </div>

        <div>

          <h3 class="text-sm font-bold text-slate-500">
            ساعات پاسخگویی
          </h3>

          <p class="mt-1 text-base font-bold text-slate-900">
            {{ hours }}
          </p>

        </div>

      </div>

    </section>

    <!-- ─── راهنمای ارتباط با پشتیبانی ─── -->
    <section class="mx-auto mt-12 max-w-5xl">

      <h2 class="text-xl font-black text-slate-900">
        راهنمای ارتباط با پشتیبانی
      </h2>

      <div class="mt-6 grid gap-5 sm:grid-cols-3">

        <!-- مرحله ۱ -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-sm font-black text-white">
            ۱
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            انتخاب راه ارتباطی
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            با توجه به نوع پرسش خود، از طریق تماس تلفنی، ایمیل یا واتساپ
            با ما در ارتباط باشید.
          </p>

        </div>

        <!-- مرحله ۲ -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-sm font-black text-white">
            ۲
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            ارسال اطلاعات
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            در صورت ارتباط درباره سفارش، شماره سفارش یا کد پیگیری خود را
            اعلام کنید تا سریع‌تر پاسخگوی شما باشیم.
          </p>

        </div>

        <!-- مرحله ۳ -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-sm font-black text-white">
            ۳
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            دریافت پاسخ
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            تیم پشتیبانی موبایل پلاس در اسرع وقت به درخواست شما پاسخ خواهد داد.
            شکیبا باشید.
          </p>

        </div>

      </div>

    </section>

    <!-- ─── دکمه بازگشت ─── -->
    <section class="mt-12 text-center">

      <NuxtLink
        to="/products"
        class="inline-flex rounded-xl bg-blue-600 px-7 py-4 font-bold text-white transition hover:bg-blue-700"
      >
        مشاهده محصولات
      </NuxtLink>

    </section>

  </main>
</template>