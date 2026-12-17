<script setup lang="ts">
const config = useRuntimeConfig()

// ─── اطلاعات تماس از runtimeConfig ───

const phone = computed(() =>
  (config.public.contactPhone as string)?.trim() ?? ''
)

const email = computed(() =>
  (config.public.contactEmail as string)?.trim() ?? ''
)

// لینک‌های تماس — فقط در صورت وجود مقدار معتبر

const phoneLink = computed(() => {
  const value = phone.value
  if (!value) return ''
  const cleaned = value.replace(/[\s\-]/g, '')
  return `tel:${cleaned}`
})

const emailLink = computed(() => {
  const value = email.value
  if (!value) return ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return ''
  return `mailto:${value}`
})

// آیا حداقل یک راه ارتباطی تنظیم شده است؟

const hasAnyContact = computed(() =>
  !!(phone.value || email.value)
)

useSeoMeta({
  title: 'درباره ما | موبایل پلاس',
  description: 'با فروشگاه اینترنتی موبایل پلاس آشنا شوید — تجربه خرید، امکانات و اصول ما.',
})
</script>

<template>
  <main
    class="mx-auto min-h-screen max-w-7xl px-5 py-16 sm:px-8"
    dir="rtl"
  >

    <!-- ─── بخش قهرمان ─── -->
    <section class="rounded-3xl bg-slate-950 px-6 py-16 text-center sm:px-12">

      <span class="text-sm font-bold text-blue-400">
        ABOUT MOBILE PLUS
      </span>

      <h1 class="mt-5 text-3xl font-black text-white sm:text-5xl">
        درباره موبایل پلاس
      </h1>

      <p class="mx-auto mt-6 max-w-2xl text-sm leading-9 text-slate-300 sm:text-base">
        موبایل پلاس با هدف ساده‌سازی فرآیند انتخاب و خرید گوشی هوشمند
        شکل گرفته است. ما باور داریم خرید اینترنتی باید شفاف، بی‌دغدغه
        و مطابق با نیاز واقعی هر مشتری باشد.
      </p>

      <NuxtLink
        to="/products"
        class="mt-8 inline-flex rounded-xl bg-blue-600 px-7 py-4 font-bold text-white transition hover:bg-blue-700"
      >
        مشاهده محصولات
      </NuxtLink>

    </section>

    <!-- ─── معرفی و هدف ─── -->
    <section class="mx-auto mt-16 max-w-3xl text-center">

      <h2 class="text-2xl font-black text-slate-900">
        هدف ما
      </h2>

      <p class="mt-5 text-sm leading-9 text-slate-500 sm:text-base">
        بازار گوشی‌های هوشمند پر از گزینه‌های متنوع است و انتخاب محصول مناسب
        می‌تواند دشوار باشد. موبایل پلاس تلاش می‌کند با ارائه اطلاعات دقیق
        و شفاف از محصولات، مسیر انتخاب را برای مشتریان هموارتر کند.
      </p>

      <p class="mt-4 text-sm leading-9 text-slate-500 sm:text-base">
        تمرکز ما بر ارائه مشخصات کامل محصولات، قیمت‌گذاری روشن و
        فرآیند خرید ساده است تا مشتریان بتوانند با اطمینان تصمیم بگیرند.
      </p>

    </section>

    <!-- ─── تجربه خرید ─── -->
    <section class="mx-auto mt-16 max-w-5xl">

      <h2 class="text-2xl font-black text-slate-900">
        تجربه خرید از موبایل پلاس
      </h2>

      <div class="mt-8 grid gap-5 sm:grid-cols-3">

        <!-- مرحله ۱ -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl">
            🔍
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            انتخاب محصول
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            محصولات را با مشخصات کامل بررسی کنید، قیمت‌ها را مقایسه کنید
            و محصول مناسب خود را انتخاب کنید.
          </p>

        </div>

        <!-- مرحله ۲ -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl">
            🛒
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            ثبت سفارش
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            محصول انتخابی را به سبد خرید اضافه کنید و با تکمیل
            اطلاعات ارسال، سفارش خود را ثبت کنید.
          </p>

        </div>

        <!-- مرحله ۳ -->
        <div class="rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-xl">
            📦
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            پیگیری سفارش
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            وضعیت سفارش خود را در هر مرحله مشاهده کنید و
            از ارسال تا تحویل در جریان باشید.
          </p>

        </div>

      </div>

    </section>

    <!-- ─── امکانات سایت ─── -->
    <section class="mx-auto mt-16 max-w-5xl">

      <h2 class="text-2xl font-black text-slate-900">
        امکانات فروشگاه
      </h2>

      <div class="mt-8 grid gap-5 sm:grid-cols-2">

        <!-- مشاهده محصولات -->
        <div class="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl">
            📱
          </div>

          <div>

            <h3 class="font-bold text-slate-900">
              مشاهده جزئیات محصولات
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              برای هر محصول، مشخصات فنی، قیمت، موجودی و توضیحات کامل
              در دسترس است تا انتخاب دقیق‌تری داشته باشید.
            </p>

          </div>

        </div>

        <!-- جستجو و مرتب‌سازی -->
        <div class="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl">
            🔎
          </div>

          <div>

            <h3 class="font-bold text-slate-900">
              جستجو و مرتب‌سازی
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              محصولات را بر اساس قیمت مرتب کنید یا با جستجوی نام محصول،
              گزینه مورد نظر خود را سریع‌تر پیدا کنید.
            </p>

          </div>

        </div>

        <!-- سبد خرید -->
        <div class="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl">
            🛍️
          </div>

          <div>

            <h3 class="font-bold text-slate-900">
              سبد خرید
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              محصولات انتخابی خود را در سبد خرید نگه دارید و
              پیش از نهایی‌سازی سفارش، سفارش خود را بازبینی کنید.
            </p>

          </div>

        </div>

        <!-- پیگیری سفارش -->
        <div class="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6">

          <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-2xl">
            🚚
          </div>

          <div>

            <h3 class="font-bold text-slate-900">
              پیگیری آنلاین سفارش
            </h3>

            <p class="mt-2 text-sm leading-7 text-slate-500">
              با وارد کردن شماره سفارش، وضعیت پردازش و ارسال
              سفارش خود را در هر لحظه بررسی کنید.
            </p>

          </div>

        </div>

      </div>

    </section>

    <!-- ─── اصول فروشگاه ─── -->
    <section class="mt-16 rounded-3xl border border-slate-200 bg-white p-8 sm:p-12">

      <h2 class="text-center text-2xl font-black text-slate-900">
        اصول ما
      </h2>

      <div class="mt-8 grid gap-8 sm:grid-cols-3">

        <!-- اصل ۱ -->
        <div class="text-center">

          <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">
            ✓
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            اطلاعات شفاف
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            مشخصات و قیمت محصولات را بدون اغراق و به‌طور کامل
            ارائه می‌دهیم تا انتخاب آگاهانه ممکن باشد.
          </p>

        </div>

        <!-- اصل ۲ -->
        <div class="text-center">

          <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">
            ✓
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            پشتیبانی مشتریان
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            در تمام مراحل خرید و پس از آن، پاسخگوی پرسش‌ها و
            مشکلات مشتریان هستیم.
          </p>

        </div>

        <!-- اصل ۳ -->
        <div class="text-center">

          <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-2xl">
            ✓
          </div>

          <h3 class="mt-4 font-bold text-slate-900">
            فرآیند ساده
          </h3>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            از انتخاب محصول تا ثبت سفارش و پیگیری، مسیر خرید
            را تا حد امکان کوتاه و ساده نگه می‌داریم.
          </p>

        </div>

      </div>

    </section>

    <!-- ─── دعوت به مشاهده محصولات ─── -->
    <section class="mx-auto mt-16 max-w-3xl text-center">

      <h2 class="text-2xl font-black text-slate-900">
        محصول خود را پیدا کنید
      </h2>

      <p class="mt-4 text-sm leading-8 text-slate-500">
        جدیدترین گوشی‌های هوشمند را با مشخصات کامل بررسی کنید
        و انتخاب مناسبی داشته باشید.
      </p>

      <NuxtLink
        to="/products"
        class="mt-7 inline-flex rounded-xl bg-blue-600 px-8 py-4 font-bold text-white transition hover:bg-blue-700"
      >
        مشاهده محصولات
      </NuxtLink>

    </section>

    <!-- ─── ارتباط با ما ─── -->
    <section class="mx-auto mt-16 max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center sm:p-10">

      <h2 class="text-xl font-black text-slate-900">
        ارتباط با موبایل پلاس
      </h2>

      <p class="mt-3 text-sm leading-8 text-slate-500">
        برای پرسش درباره محصولات یا سفارش‌ها با ما در تماس باشید.
      </p>

      <!-- اطلاعات تماس — فقط در صورت تنظیم -->
      <div
        v-if="hasAnyContact"
        class="mt-6 flex flex-col items-center gap-3"
      >

        <a
          v-if="phoneLink"
          :href="phoneLink"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50"
          dir="ltr"
        >
          📞
          {{ phone }}
        </a>

        <a
          v-if="emailLink"
          :href="emailLink"
          class="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50"
          dir="ltr"
        >
          📧
          {{ email }}
        </a>

      </div>

      <NuxtLink
        to="/contact"
        class="mt-6 inline-flex rounded-xl bg-blue-600 px-7 py-3.5 font-bold text-white transition hover:bg-blue-700"
      >
        صفحه تماس با ما
      </NuxtLink>

    </section>

  </main>
</template>