
<template>
  <section class="relative isolate overflow-hidden bg-slate-950">

    <!-- Background decoration -->
    <div class="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl"></div>
    <div class="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl"></div>

    <div class="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:py-24">

      <!-- Text content -->
      <div class="relative z-10" dir="rtl">

        <span class="inline-flex rounded-full border border-blue-400/30 bg-blue-400/10 px-4 py-2 text-sm font-medium text-blue-300">
          دنیای تکنولوژی در دستان شما
        </span>

        <h1 class="mt-7 text-4xl font-black leading-tight text-white sm:text-5xl lg:text-6xl">
          تجربه خریدی
          <span class="text-blue-400">هوشمندانه</span>
          در دنیای موبایل
        </h1>

        <p class="mt-6 max-w-xl text-base leading-9 text-slate-400 sm:text-lg">
          جدیدترین گوشی‌های هوشمند و لوازم دیجیتال را با تجربه‌ای
          متفاوت، انتخابی مطمئن و خریدی آسان تهیه کنید.
        </p>

        <div class="mt-9 flex flex-wrap items-center gap-4">

          <a
            href="#shop-categories"
            class="rounded-xl bg-blue-600 px-7 py-4 text-sm font-bold text-white transition hover:bg-blue-500"
          >
            مشاهده دسته‌بندی‌ها
          </a>

          <span class="text-sm text-slate-400">
            انتخاب مطمئن، خرید آسان
          </span>

        </div>
      </div>

      <!-- Visual content -->
      <div class="relative mx-auto aspect-square w-full max-w-md">

        <div class="absolute inset-8 rounded-full bg-blue-500/20 blur-3xl"></div>

        <!-- Back phone -->
        <div class="absolute left-12 top-16 h-72 w-36 -rotate-12 rounded-[2.5rem] border border-white/20 bg-slate-800 p-2 shadow-2xl">

          <div class="flex h-full items-center justify-center rounded-[2rem] bg-gradient-to-br from-cyan-400 via-blue-600 to-indigo-950">
            <span class="text-5xl font-black text-white">M+</span>
          </div>

        </div>

        <!-- Front phone -->
        <div class="absolute right-12 top-8 h-80 w-40 rotate-6 rounded-[2.5rem] border border-white/20 bg-slate-800 p-2 shadow-2xl">

          <div class="relative h-full overflow-hidden rounded-[2rem] bg-gradient-to-b from-slate-700 via-blue-950 to-slate-950">

            <div class="mx-auto mt-3 h-4 w-16 rounded-full bg-slate-950"></div>

            <div class="mt-16 text-center">
              <p class="text-xs tracking-widest text-blue-300">
                MOBILE PLUS
              </p>

              <h2 class="mt-4 text-3xl font-black text-white">M+</h2>

              <p class="mt-3 text-xs text-slate-300">
                Smart Choice
              </p>
            </div>

            <div class="absolute bottom-7 left-5 right-5 rounded-xl border border-white/10 bg-white/10 p-3 text-center backdrop-blur">
              <span class="text-xs text-white">
                خرید هوشمندانه
              </span>
            </div>

          </div>
        </div>

        <!-- Floating information -->
        <div class="absolute -bottom-2 right-0 rounded-2xl border border-white/10 bg-slate-800/90 px-5 py-4 shadow-xl backdrop-blur">
          <p class="text-xs text-slate-400">
            تجربه خرید متفاوت
          </p>

          <p class="mt-1 font-bold text-white">
            Mobile Plus
          </p>
        </div>

      </div>
    </div>

  </section>
</template>
