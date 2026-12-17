
<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useImageUrl } from '~/composables/useImageUrl'

definePageMeta({
  middleware: 'admin',
})

const getImageUrl = useImageUrl()

interface AdminProduct {
  id: number
  name: string
  subtitle: string
  description: string | null
  price: number
  oldPrice: number | null
  badge: string | null
mark: string
visualBg: string
screenBg: string
imagePath: string | null
  stock: number

  // مشخصات بسته‌بندی
  weightGrams: number
  packageLengthCm: number
  packageWidthCm: number
  packageHeightCm: number

  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface ProductsResponse {
  success: boolean
  products: AdminProduct[]
}

// دریافت محصولات از API مدیریت
const {
  data,
  pending,
  error,
  refresh,
} = await useFetch<ProductsResponse>('/api/admin/products', {
  key: 'admin-products-list',
  default: () => ({
    success: true,
    products: [],
  }),
})

const products = computed(() => data.value?.products ?? [])
// فرمت قیمت و اعداد
const formatPrice = (price: number) => {
  return new Intl.NumberFormat('fa-IR').format(price)
}
// طرح‌های ظاهری آماده برای محصولات
const designOptions = [
  {
    value: 'slate',
    label: 'خاکستری و تیره',
    visualBg: 'linear-gradient(135deg, #64748b, #334155, #0f172a)',
    screenBg: 'linear-gradient(145deg, #94a3b8, #334155, #0f172a)',
  },
  {
    value: 'blue',
    label: 'آبی',
    visualBg: 'linear-gradient(135deg, #64748b, #475569, #172554)',
    screenBg: 'linear-gradient(145deg, #38bdf8, #2563eb, #172554)',
  },
  {
    value: 'orange',
    label: 'نارنجی',
    visualBg: 'linear-gradient(135deg, #f97316, #c2410c, #431407)',
    screenBg: 'linear-gradient(145deg, #fdba74, #ea580c, #7c2d12)',
  },
  {
    value: 'green',
    label: 'سبز',
    visualBg: 'linear-gradient(135deg, #475569, #1e293b, #020617)',
    screenBg: 'linear-gradient(145deg, #a3e635, #16a34a, #064e3b)',
  },
]

const form = reactive({
  name: '',
  subtitle: '',
  description: '',
  price: 0,
  stock: 0,

  // مشخصات بسته‌بندی
  weightGrams: 500,
  packageLengthCm: 22,
  packageWidthCm: 14,
  packageHeightCm: 10,

  oldPrice: '' as number | '',
  badge: '',
  mark: '',
  design: 'slate',
})

// تصویر انتخاب‌شده برای محصول
const selectedImage = ref<File | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const imageError = ref('')

// بررسی و انتخاب تصویر
const handleImageChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null

  imageError.value = ''
  selectedImage.value = null

  if (!file) return

  // فرمت‌های مجاز تصویر
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ]

  if (!allowedTypes.includes(file.type)) {
    imageError.value =
      'فقط تصاویر JPEG، PNG و WebP قابل قبول هستند.'

    input.value = ''
    return
  }

  // حداکثر حجم تصویر: ۴ مگابایت
  if (file.size > 4 * 1024 * 1024) {
    imageError.value =
      'حجم تصویر نباید بیشتر از ۴ مگابایت باشد.'

    input.value = ''
    return
  }

  selectedImage.value = file
}

const isSubmitting = ref(false)
const formError = ref('')
const formSuccess = ref('')


// شناسه محصولی که در حال ویرایش است
const editingProductId = ref<number | null>(null)

// وضعیت ذخیره تغییرات
const savingProductId = ref<number | null>(null)

// شناسه محصولی که در حال حذف است
const deletingProductId = ref<number | null>(null)

  // شناسه محصولی که تصویر آن در حال حذف است
const deletingImageProductId = ref<number | null>(null)

// پیام‌های ویرایش و تغییر وضعیت
const productActionError = ref('')
const productActionSuccess = ref('')

// اطلاعات فرم ویرایش
const editForm = reactive({
  name: '',
  subtitle: '',
  description: '',
  price: 0,
  stock: 0,

  // مشخصات بسته‌بندی
  weightGrams: 500,
  packageLengthCm: 22,
  packageWidthCm: 14,
  packageHeightCm: 10,

  oldPrice: '' as number | '',
  badge: '',
  mark: '',
})

// طرح انتخاب‌شده
const selectedDesign = computed(() => {
  const design = designOptions.find(
    design => design.value === form.design
  )

  return design ?? {
    value: 'slate',
    label: 'خاکستری و تیره',
    visualBg: 'linear-gradient(135deg, #64748b, #334155, #0f172a)',
    screenBg: 'linear-gradient(145deg, #94a3b8, #334155, #0f172a)',
  }
})

// فرمت قیمت
// بررسی معتبر بودن وزن و ابعاد بسته‌بندی
const isValidPackageNumber = (value: number) => {
  return (
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= 2147483647
  )
}

// ثبت محصول جدید
const submitProduct = async () => {
  formError.value = ''
  formSuccess.value = ''

  if (isSubmitting.value) return
if (imageError.value) return

  const name = form.name.trim()
  const subtitle = form.subtitle.trim()
  const mark = form.mark.trim()
  const price = Number(form.price)
const stock = Number(form.stock)

const weightGrams = Number(form.weightGrams)
const packageLengthCm = Number(form.packageLengthCm)
const packageWidthCm = Number(form.packageWidthCm)
const packageHeightCm = Number(form.packageHeightCm)

const oldPrice =
  form.oldPrice === '' ? null : Number(form.oldPrice)

// بررسی تعداد موجودی
if (
  !Number.isSafeInteger(stock) ||
  stock < 0 ||
  stock > 2147483647
) {
  formError.value = 'تعداد موجودی باید یک عدد صحیح و صفر یا بیشتر باشد.'
  return
}
// اعتبارسنجی مشخصات بسته‌بندی
if (
  !isValidPackageNumber(weightGrams) ||
  !isValidPackageNumber(packageLengthCm) ||
  !isValidPackageNumber(packageWidthCm) ||
  !isValidPackageNumber(packageHeightCm)
) {
  formError.value =
    'وزن و ابعاد بسته‌بندی باید اعداد صحیح و بزرگ‌تر از صفر باشند.'
  return
}
  if (name.length < 2 || name.length > 150) {
    formError.value = 'نام محصول باید بین ۲ تا ۱۵۰ کاراکتر باشد.'
    return
  }

  if (subtitle.length < 2 || subtitle.length > 180) {
    formError.value = 'توضیحات محصول معتبر نیست.'
    return
  }

  const description = form.description.trim()

  if (description.length > 5000) {
    formError.value = 'توضیحات کامل نباید بیشتر از ۵۰۰۰ کاراکتر باشد.'
    return
  }

  if (!Number.isSafeInteger(price) || price <= 0) {
    formError.value = 'قیمت محصول باید یک عدد صحیح و مثبت باشد.'
    return
  }

  if (
    oldPrice !== null &&
    (
      !Number.isSafeInteger(oldPrice) ||
      oldPrice < price
    )
  ) {
    formError.value = 'قیمت قبلی باید از قیمت فعلی بیشتر یا برابر باشد.'
    return
  }

  if (!mark || mark.length > 8) {
    formError.value = 'نشان محصول باید حداکثر ۸ کاراکتر باشد.'
    return
  }

  if (form.badge.trim().length > 50) {
    formError.value = 'برچسب محصول نباید بیشتر از ۵۰ کاراکتر باشد.'
    return
  }

  isSubmitting.value = true

  try {
    const result = await $fetch<{
      success: boolean
      message: string
      product: {
        id: number
        name: string
      }
    }>('/api/admin/products', {
      method: 'POST',
     body: {
  name,
  subtitle,
  description: description || null,
  price,
  oldPrice,
  stock,
  weightGrams,
packageLengthCm,
packageWidthCm,
packageHeightCm,
  badge: form.badge.trim() || null,
  mark,
  visualBg: selectedDesign.value.visualBg,
  screenBg: selectedDesign.value.screenBg,
  isActive: true,
},
    })
// آپلود تصویر پس از ثبت محصول
let imageUploadError = ''

if (selectedImage.value) {
  const formData = new FormData()

  formData.append('file', selectedImage.value)

  try {
    await $fetch(
      `/api/admin/products/${result.product.id}/image`,
      {
        method: 'POST',
        body: formData,
      },
    )
  } catch (imageErr) {
    const responseError = imageErr as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    imageUploadError =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'بارگذاری تصویر محصول ناموفق بود.'
  }
}
    // دریافت مجدد محصولات از دیتابیس
    await refresh()

formSuccess.value =
  `محصول «${result.product.name}» با شناسه ${result.product.id} ثبت شد.`

if (imageUploadError) {
  formError.value =
    `محصول ثبت شد، اما تصویر آن بارگذاری نشد: ${imageUploadError}`
}

    // پاک‌کردن فرم پس از ثبت موفق
    form.name = ''
    form.subtitle = ''
    form.description = ''
    form.price = 0
    form.oldPrice = ''
    form.badge = ''
    form.mark = ''
    form.design = 'slate'
    form.stock = 0
    form.weightGrams = 500
form.packageLengthCm = 22
form.packageWidthCm = 14
form.packageHeightCm = 10

  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    formError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'ثبت محصول انجام نشد. دوباره تلاش کنید.'

  } finally {
    isSubmitting.value = false
  }
}

// پاک‌کردن تصویر انتخاب‌شده
selectedImage.value = null
imageError.value = ''

if (imageInput.value) {
  imageInput.value.value = ''
}

// شروع ویرایش یک محصول
const startEditing = (product: AdminProduct) => {
  editingProductId.value = product.id

  editForm.name = product.name
editForm.subtitle = product.subtitle
editForm.description = product.description ?? ''
editForm.price = product.price
editForm.stock = product.stock
editForm.weightGrams = product.weightGrams
editForm.packageLengthCm = product.packageLengthCm
editForm.packageWidthCm = product.packageWidthCm
editForm.packageHeightCm = product.packageHeightCm
editForm.oldPrice = product.oldPrice ?? ''
editForm.badge = product.badge ?? ''
editForm.mark = product.mark

  productActionError.value = ''
  productActionSuccess.value = ''
}

// لغو ویرایش
const cancelEditing = () => {
  editingProductId.value = null
  productActionError.value = ''
}

// ذخیره تغییرات محصول
const saveProductChanges = async (product: AdminProduct) => {
  if (
    editingProductId.value !== product.id ||
    savingProductId.value !== null
  ) {
    return
  }

  productActionError.value = ''
  productActionSuccess.value = ''

  const name = editForm.name.trim()
  const subtitle = editForm.subtitle.trim()
  const mark = editForm.mark.trim()
  const price = Number(editForm.price)
const stock = Number(editForm.stock)

const weightGrams = Number(editForm.weightGrams)
const packageLengthCm = Number(editForm.packageLengthCm)
const packageWidthCm = Number(editForm.packageWidthCm)
const packageHeightCm = Number(editForm.packageHeightCm)

const oldPrice =
  editForm.oldPrice === ''
    ? null
    : Number(editForm.oldPrice)

// بررسی موجودی محصول
if (
  !Number.isSafeInteger(stock) ||
  stock < 0 ||
  stock > 2147483647
) {
  productActionError.value = 'موجودی باید عدد صحیح و صفر یا بیشتر باشد.'
  return
}
// اعتبارسنجی مشخصات بسته‌بندی
if (
  !isValidPackageNumber(weightGrams) ||
  !isValidPackageNumber(packageLengthCm) ||
  !isValidPackageNumber(packageWidthCm) ||
  !isValidPackageNumber(packageHeightCm)
) {
  productActionError.value =
    'وزن و ابعاد بسته‌بندی باید اعداد صحیح و بزرگ‌تر از صفر باشند.'
  return
}
  const badge = editForm.badge.trim() || null

  // اعتبارسنجی اطلاعات
  if (name.length < 2 || name.length > 150) {
    productActionError.value = 'نام محصول باید بین ۲ تا ۱۵۰ کاراکتر باشد.'
    return
  }

  if (subtitle.length < 2 || subtitle.length > 180) {
    productActionError.value = 'توضیحات محصول معتبر نیست.'
    return
  }

  const description = editForm.description.trim()

  if (description.length > 5000) {
    productActionError.value = 'توضیحات کامل نباید بیشتر از ۵۰۰۰ کاراکتر باشد.'
    return
  }

  if (!Number.isSafeInteger(price) || price <= 0) {
    productActionError.value = 'قیمت محصول معتبر نیست.'
    return
  }

  if (
    oldPrice !== null &&
    (!Number.isSafeInteger(oldPrice) || oldPrice < price)
  ) {
    productActionError.value =
      'قیمت قبلی باید بیشتر یا مساوی قیمت فعلی باشد.'
    return
  }

  if (!mark || mark.length > 8) {
    productActionError.value = 'نشان محصول حداکثر باید ۸ کاراکتر باشد.'
    return
  }

  if (badge && badge.length > 50) {
    productActionError.value = 'برچسب محصول بیش از حد طولانی است.'
    return
  }

  savingProductId.value = product.id

  try {
await $fetch(`/api/admin/products/${product.id}`, {
  method: 'PATCH',
  body: {
    name,
    subtitle,
    description: description || null,
    price,
    oldPrice,
    stock,

    // مشخصات بسته‌بندی
    weightGrams,
    packageLengthCm,
    packageWidthCm,
    packageHeightCm,

    badge,
    mark,
  },
})

    await refresh()

    editingProductId.value = null

    productActionSuccess.value =
      `اطلاعات محصول «${name}» با موفقیت ذخیره شد.`

  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    productActionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'ویرایش محصول انجام نشد.'

  } finally {
    savingProductId.value = null
  }
}

// فعال یا غیرفعال کردن محصول
const toggleProductStatus = async (product: AdminProduct) => {
  if (savingProductId.value !== null) return

  productActionError.value = ''
  productActionSuccess.value = ''

  savingProductId.value = product.id

  try {
    await $fetch(`/api/admin/products/${product.id}`, {
      method: 'PATCH',
      body: {
        isActive: !product.isActive,
      },
    })

    await refresh()

    productActionSuccess.value = product.isActive
      ? `محصول «${product.name}» غیرفعال شد.`
      : `محصول «${product.name}» فعال شد.`

  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    productActionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'تغییر وضعیت محصول انجام نشد.'

  } finally {
    savingProductId.value = null
  }
}

// آپلود یا تغییر تصویر محصول
const uploadProductImage = async (
  event: Event,
  product: AdminProduct,
) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null

  // امکان انتخاب مجدد همان تصویر
  input.value = ''

  if (!file) return

  if (savingProductId.value !== null) {
    productActionError.value =
      'لطفاً ابتدا عملیات قبلی را تمام کنید.'
    return
  }

  productActionError.value = ''
  productActionSuccess.value = ''

  // بررسی فرمت تصویر
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ]

  if (!allowedTypes.includes(file.type)) {
    productActionError.value =
      'فقط تصاویر JPEG، PNG و WebP قابل قبول هستند.'
    return
  }

  // بررسی حجم تصویر
  if (file.size > 4 * 1024 * 1024) {
    productActionError.value =
      'حجم تصویر نباید بیشتر از ۴ مگابایت باشد.'
    return
  }

  savingProductId.value = product.id

  try {
    const formData = new FormData()
    formData.append('file', file)

    await $fetch(
      `/api/admin/products/${product.id}/image`,
      {
        method: 'POST',
        body: formData,
      },
    )

    // دریافت تصویر و اطلاعات به‌روز از دیتابیس
    await refresh()

    productActionSuccess.value =
      `تصویر محصول «${product.name}» با موفقیت تغییر کرد.`

  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    productActionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'تغییر تصویر محصول انجام نشد.'

  } finally {
    savingProductId.value = null
  }
}

// حذف تصویر محصول
const deleteProductImage = async (product: AdminProduct) => {
  if (!product.imagePath) return

  if (savingProductId.value !== null) return

  // تأیید حذف توسط مدیر
  const confirmed = window.confirm(
    `آیا از حذف تصویر محصول «${product.name}» مطمئن هستید؟`,
  )

  if (!confirmed) return

  productActionError.value = ''
  productActionSuccess.value = ''

  savingProductId.value = product.id
  deletingImageProductId.value = product.id

  try {
    await $fetch(`/api/admin/products/${product.id}/image`, {
      method: 'DELETE',
    })

    // دریافت اطلاعات به‌روز محصول
    await refresh()

    productActionSuccess.value =
      `تصویر محصول «${product.name}» با موفقیت حذف شد.`
  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    productActionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'حذف تصویر محصول انجام نشد.'
  } finally {
    savingProductId.value = null
    deletingImageProductId.value = null
  }
}

// حذف کامل محصول
const deleteProduct = async (product: AdminProduct) => {
  if (deletingProductId.value !== null) return

  const confirmed = window.confirm(
    `آیا از حذف کامل محصول «${product.name}» مطمئن هستید؟\n\n` +
    `این عملیات غیرقابل بازگشت است. اطلاعات سفارش‌های قبلی حفظ می‌شوند اما ارتباط با این محصول از بین می‌رود.`,
  )

  if (!confirmed) return

  productActionError.value = ''
  productActionSuccess.value = ''

  deletingProductId.value = product.id

  try {
    const response = await $fetch<{
      success: boolean
      message: string
      imageCleanupError?: string
    }>(`/api/admin/products/${product.id}`, {
      method: 'DELETE',
    })

    await refresh()

    let successMessage = response.message

    if (response.imageCleanupError) {
      successMessage += ` (هشدار: ${response.imageCleanupError})`
    }

    productActionSuccess.value = successMessage
  } catch (err) {
    const responseError = err as {
      data?: { statusMessage?: string }
      statusMessage?: string
    }

    productActionError.value =
      responseError.data?.statusMessage ||
      responseError.statusMessage ||
      'حذف محصول انجام نشد.'
  } finally {
    deletingProductId.value = null
  }
}

useSeoMeta({
  title: 'مدیریت محصولات | موبایل پلاس',
  robots: 'noindex, nofollow',
})
</script>

<template>
  <main
    dir="rtl"
    class="min-h-screen bg-slate-100 px-5 py-10 sm:px-8"
  >
    <div class="mx-auto max-w-7xl">

      <!-- سربرگ -->
      <header class="mb-10 flex flex-wrap items-center justify-between gap-5">
        <div>
          <span class="text-sm font-bold text-blue-600">
            MOBILE PLUS
          </span>

          <h1 class="mt-3 text-3xl font-black text-slate-900">
            مدیریت محصولات
          </h1>

          <p class="mt-2 text-sm text-slate-500">
            افزودن و مشاهده محصولات فروشگاه
          </p>
        </div>

        <div class="flex flex-wrap gap-3">
          <NuxtLink
            to="/admin"
            class="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            بازگشت به پنل
          </NuxtLink>

          <button
            type="button"
            :disabled="pending"
            class="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            @click="refresh()"
          >
            بروزرسانی محصولات
          </button>
        </div>
      </header>


<!-- پیام موفقیت ویرایش یا تغییر وضعیت -->
<p
  v-if="productActionSuccess"
  role="status"
  class="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-bold text-green-700"
>
  {{ productActionSuccess }}
</p>

<!-- پیام خطای ویرایش یا تغییر وضعیت -->
<p
  v-if="productActionError"
  role="alert"
  class="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700"
>
  {{ productActionError }}
</p>

      <div class="grid items-start gap-8 lg:grid-cols-3">

        <!-- فرم افزودن محصول -->
        <section class="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-1">

          <h2 class="text-xl font-black text-slate-900">
            افزودن محصول جدید
          </h2>

          <p class="mt-2 text-sm leading-7 text-slate-500">
            مشخصات محصول جدید را وارد کنید.
          </p>

          <form
            class="mt-7 space-y-5"
            @submit.prevent="submitProduct"
          >

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                نام محصول
              </label>

              <input
                v-model.trim="form.name"
                type="text"
                required
                maxlength="150"
                placeholder="مثلاً آیفون 17 پرو"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                توضیحات کوتاه
              </label>

              <input
                v-model.trim="form.subtitle"
                type="text"
                required
                maxlength="180"
                placeholder="مثلاً حافظه 256 گیگابایت"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <!-- توضیحات کامل محصول -->
            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                توضیحات کامل (اختیاری)
              </label>

              <textarea
                v-model="form.description"
                rows="4"
                maxlength="5000"
                placeholder="توضیحات کامل محصول را وارد کنید..."
                class="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 outline-none focus:border-blue-500"
              ></textarea>

              <p class="mt-2 text-xs text-slate-400">
                حداکثر ۵۰۰۰ کاراکتر
              </p>
            </div>

<!-- انتخاب تصویر محصول -->
<div>
  <label class="mb-2 block text-sm font-bold text-slate-700">
    تصویر محصول (اختیاری)
  </label>

  <input
    ref="imageInput"
    type="file"
    accept="image/jpeg,image/png,image/webp"
    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm file:ml-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-bold file:text-blue-700"
    @change="handleImageChange"
  />

  <p class="mt-2 text-xs leading-6 text-slate-400">
    فرمت‌های مجاز: JPEG، PNG و WebP؛ حداکثر حجم ۴ مگابایت.
  </p>

  <p
    v-if="selectedImage"
    class="mt-2 text-sm font-bold text-green-700"
  >
    تصویر انتخاب‌شده: {{ selectedImage.name }}
  </p>

  <p
    v-if="imageError"
    role="alert"
    class="mt-2 text-sm text-red-600"
  >
    {{ imageError }}
  </p>
</div>

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                قیمت فعلی (تومان)
              </label>

              <input
                v-model.number="form.price"
                type="number"
                min="1"
                step="1"
                required
                placeholder="قیمت محصول"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <!-- موجودی انبار -->
<div>
  <label class="mb-2 block text-sm font-bold text-slate-700">
    تعداد موجودی انبار
  </label>

  <input
    v-model.number="form.stock"
    type="number"
    min="0"
    max="2147483647"
    step="1"
    required
    placeholder="مثلاً ۱۰"
    class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
  />

  <p class="mt-2 text-xs text-slate-400">
    تعداد گوشی‌های موجود در انبار را وارد کنید.
  </p>
</div>
<!-- مشخصات بسته‌بندی -->
<div class="rounded-xl border border-slate-200 p-4 space-y-4">
  <h3 class="font-bold text-slate-800">
    مشخصات بسته‌بندی محصول
  </h3>

  <div class="grid gap-4 sm:grid-cols-2">
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        وزن بسته‌بندی (گرم)
      </label>

      <input
        v-model.number="form.weightGrams"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        طول بسته (سانتی‌متر)
      </label>

      <input
        v-model.number="form.packageLengthCm"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        عرض بسته (سانتی‌متر)
      </label>

      <input
        v-model.number="form.packageWidthCm"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        ارتفاع بسته (سانتی‌متر)
      </label>

      <input
        v-model.number="form.packageHeightCm"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>
  </div>

  <p class="text-xs leading-6 text-slate-400">
    اطلاعات بسته‌بندی برای برآورد هزینه ارسال استفاده می‌شوند.
  </p>
</div>
            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                قیمت قبلی (اختیاری)
              </label>

              <input
                v-model.number="form.oldPrice"
                type="number"
                min="1"
                step="1"
                placeholder="قیمت قبل از تخفیف"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                برچسب محصول (اختیاری)
              </label>

              <input
                v-model.trim="form.badge"
                type="text"
                maxlength="50"
                placeholder="مثلاً پیشنهاد ویژه"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                نشان ظاهری محصول
              </label>

              <input
                v-model.trim="form.mark"
                type="text"
                required
                maxlength="8"
                placeholder="مثلاً 17 یا S"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label class="mb-2 block text-sm font-bold text-slate-700">
                رنگ‌بندی محصول
              </label>

              <select
                v-model="form.design"
                class="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-blue-500"
              >
                <option
                  v-for="design in designOptions"
                  :key="design.value"
                  :value="design.value"
                >
                  {{ design.label }}
                </option>
              </select>

              <div
                class="mt-3 h-14 rounded-xl"
                :style="{ background: selectedDesign.visualBg }"
              ></div>
            </div>

            <!-- پیام‌ها -->
            <p
              v-if="formError"
              role="alert"
              class="rounded-xl bg-red-50 p-4 text-sm leading-6 text-red-600"
            >
              {{ formError }}
            </p>

            <p
              v-if="formSuccess"
              role="status"
              class="rounded-xl bg-green-50 p-4 text-sm leading-6 text-green-700"
            >
              {{ formSuccess }}
            </p>

            <button
              type="submit"
              :disabled="isSubmitting"
              class="w-full rounded-xl bg-blue-600 px-5 py-4 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {{
                isSubmitting
                  ? 'در حال ثبت محصول...'
                  : 'ثبت محصول جدید'
              }}
            </button>

          </form>
        </section>

        <!-- فهرست محصولات -->
        <section class="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">

          <div class="mb-6 flex items-center justify-between gap-3">
            <div>
              <h2 class="text-xl font-black text-slate-900">
                محصولات فروشگاه
              </h2>

              <p class="mt-2 text-sm text-slate-500">
                تعداد محصولات: {{ products.length }}
              </p>
            </div>
          </div>

          <div
            v-if="pending"
            class="py-12 text-center text-slate-500"
          >
            در حال دریافت محصولات...
          </div>

          <div
            v-else-if="error"
            class="rounded-xl bg-red-50 p-5 text-sm text-red-600"
          >
            دریافت محصولات با مشکل مواجه شد.

            <button
              type="button"
              class="mt-3 block font-bold text-blue-600"
              @click="refresh()"
            >
              تلاش مجدد
            </button>
          </div>

          <div
            v-else-if="products.length === 0"
            class="py-12 text-center text-slate-500"
          >
            هنوز محصولی ثبت نشده است.
          </div>

          <div v-else class="space-y-4">

            <article
              v-for="product in products"
              :key="product.id"
              class="rounded-xl border border-slate-200 p-5"
            >

              <div class="flex flex-wrap items-start justify-between gap-4">

                <div class="flex items-center gap-3">

<!-- نمایش تصویر واقعی محصول -->
<img
  v-if="product.imagePath"
  :src="getImageUrl(product.imagePath)"
  :alt="product.name"
  class="h-14 w-12 rounded-xl object-cover"
  loading="lazy"
/>

<!-- نمایش طرح رنگی در صورت نداشتن تصویر -->
<div
  v-else
  class="flex h-14 w-12 items-center justify-center rounded-xl text-lg font-black text-white"
  :style="{ background: product.visualBg }"
>
  {{ product.mark }}
</div>

                  <div>
                    <h3 class="font-black text-slate-900">
                      {{ product.name }}
                    </h3>

                    <p class="mt-1 text-xs text-slate-500">
                      {{ product.subtitle }}
                    </p>

                    <p class="mt-1 text-xs text-slate-400">
                      شناسه محصول: {{ product.id }}
                    </p>
                  </div>

                </div>

                <span
                  class="rounded-full px-3 py-1 text-xs font-bold"
                  :class="product.isActive
                    ? 'bg-green-50 text-green-700'
                    : 'bg-red-50 text-red-700'"
                >
                  {{ product.isActive ? 'فعال' : 'غیرفعال' }}
                </span>

              </div>

              <div class="mt-5 flex flex-wrap items-center justify-between gap-3">

                <div>
                  <p class="text-lg font-black text-blue-600">
                    {{ formatPrice(product.price) }} تومان
                  </p>

                  <!-- نمایش موجودی -->
<div class="mt-3 flex items-center gap-2">
  <span class="text-sm text-slate-500">
    موجودی انبار:
  </span>

  <span class="text-sm font-bold text-slate-800">
    {{ formatPrice(product.stock) }} عدد
  </span>

  <span
    class="rounded-full px-2 py-1 text-xs font-bold"
    :class="product.stock > 0
      ? 'bg-green-50 text-green-700'
      : 'bg-red-50 text-red-700'"
  >
    {{ product.stock > 0 ? 'موجود' : 'ناموجود' }}
  </span>
</div>
                  <p
                    v-if="product.oldPrice"
                    class="mt-1 text-xs text-slate-400 line-through"
                  >
                    {{ formatPrice(product.oldPrice) }} تومان
                  </p>
                </div>

                <span
                  v-if="product.badge"
                  class="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700"
                >
                  {{ product.badge }}
                </span>

              </div>


<!-- دکمه‌های مدیریت محصول -->
<div class="mt-5 flex flex-wrap gap-3">

  <button
    type="button"
    :disabled="savingProductId !== null"
    class="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:opacity-50"
    @click="startEditing(product)"
  >
    ویرایش محصول
  </button>

  <button
    type="button"
    :disabled="savingProductId !== null"
    class="rounded-xl border px-5 py-3 text-sm font-bold transition disabled:opacity-50"
    :class="product.isActive
      ? 'border-red-200 text-red-600 hover:bg-red-50'
      : 'border-green-200 text-green-700 hover:bg-green-50'"
    @click="toggleProductStatus(product)"
  >
    {{
      savingProductId === product.id
        ? 'در حال ذخیره...'
        : product.isActive
          ? 'غیرفعال کردن محصول'
          : 'فعال کردن محصول'
    }}
  </button>

  <button
    type="button"
    :disabled="savingProductId !== null || deletingProductId !== null"
    class="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-sm font-bold text-red-600 transition hover:bg-red-100 disabled:opacity-50"
    @click="deleteProduct(product)"
  >
    {{
      deletingProductId === product.id
        ? 'در حال حذف...'
        : 'حذف محصول'
    }}
  </button>

</div>

<!-- انتخاب و تغییر تصویر محصول -->
<label
  class="mt-3 inline-flex cursor-pointer items-center rounded-xl border border-purple-200 px-5 py-3 text-sm font-bold text-purple-700 transition hover:bg-purple-50"
  :class="savingProductId !== null
    ? 'pointer-events-none opacity-50'
    : ''"
>
  {{
    savingProductId === product.id
      ? deletingImageProductId === product.id
        ? 'در حال حذف تصویر...'
        : 'در حال آپلود تصویر...'
      : product.imagePath
        ? 'تغییر تصویر'
        : 'افزودن تصویر'
  }}

  <input
    type="file"
    accept="image/jpeg,image/png,image/webp"
    class="sr-only"
    :disabled="savingProductId !== null"
    @change="uploadProductImage($event, product)"
  />
</label>

<!-- دکمه حذف تصویر -->
<button
  v-if="product.imagePath"
  type="button"
  :disabled="savingProductId !== null"
  class="mr-2 inline-flex items-center rounded-xl border border-red-200 px-5 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
  @click="deleteProductImage(product)"
>
  {{
    deletingImageProductId === product.id
      ? 'در حال حذف تصویر...'
      : 'حذف تصویر'
  }}
</button>

<!-- فرم ویرایش محصول -->
<form
  v-if="editingProductId === product.id"
  class="mt-6 space-y-5 rounded-xl border border-blue-200 bg-blue-50/50 p-5"
  @submit.prevent="saveProductChanges(product)"
>

  <h3 class="font-black text-slate-900">
    ویرایش محصول شماره {{ product.id }}
  </h3>

  <div>
    <label class="mb-2 block text-sm font-bold text-slate-700">
      نام محصول
    </label>

    <input
      v-model.trim="editForm.name"
      type="text"
      required
      maxlength="150"
      class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
    />
  </div>

  <div>
    <label class="mb-2 block text-sm font-bold text-slate-700">
      توضیحات کوتاه
    </label>

    <input
      v-model.trim="editForm.subtitle"
      type="text"
      required
      maxlength="180"
      class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
    />
  </div>

  <!-- توضیحات کامل محصول -->
  <div>
    <label class="mb-2 block text-sm font-bold text-slate-700">
      توضیحات کامل (اختیاری)
    </label>

    <textarea
      v-model="editForm.description"
      rows="4"
      maxlength="5000"
      placeholder="توضیحات کامل محصول را وارد کنید..."
      class="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-7 outline-none focus:border-blue-500"
    ></textarea>
  </div>

  <div class="grid gap-4 sm:grid-cols-2">

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        قیمت فعلی
      </label>

      <input
        v-model.number="editForm.price"
        type="number"
        min="1"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
  <label class="mb-2 block text-sm font-bold text-slate-700">
    موجودی انبار
  </label>

  <input
    v-model.number="editForm.stock"
    type="number"
    min="0"
    max="2147483647"
    step="1"
    required
    class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
  />
</div>
<!-- مشخصات بسته‌بندی -->
<div class="rounded-xl border border-blue-200 bg-white p-4 space-y-4">
  <h3 class="font-bold text-slate-800">
    مشخصات بسته‌بندی محصول
  </h3>

  <div class="grid gap-4 sm:grid-cols-2">
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        وزن بسته‌بندی (گرم)
      </label>

      <input
        v-model.number="editForm.weightGrams"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        طول بسته (سانتی‌متر)
      </label>

      <input
        v-model.number="editForm.packageLengthCm"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        عرض بسته (سانتی‌متر)
      </label>

      <input
        v-model.number="editForm.packageWidthCm"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        ارتفاع بسته (سانتی‌متر)
      </label>

      <input
        v-model.number="editForm.packageHeightCm"
        type="number"
        min="1"
        max="2147483647"
        step="1"
        required
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>
  </div>
</div>
    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        قیمت قبلی
      </label>

      <input
        v-model.number="editForm.oldPrice"
        type="number"
        min="1"
        step="1"
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

  </div>

  <div class="grid gap-4 sm:grid-cols-2">

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        برچسب محصول
      </label>

      <input
        v-model.trim="editForm.badge"
        type="text"
        maxlength="50"
        placeholder="مثلاً پیشنهاد ویژه"
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

    <div>
      <label class="mb-2 block text-sm font-bold text-slate-700">
        نشان محصول
      </label>

      <input
        v-model.trim="editForm.mark"
        type="text"
        maxlength="8"
        required
        class="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
      />
    </div>

  </div>

  <div class="flex flex-wrap gap-3">

    <button
      type="submit"
      :disabled="savingProductId !== null"
      class="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
    >
      {{
        savingProductId === product.id
          ? 'در حال ذخیره...'
          : 'ذخیره تغییرات'
      }}
    </button>

    <button
      type="button"
      :disabled="savingProductId !== null"
      class="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
      @click="cancelEditing"
    >
      انصراف
    </button>

  </div>

</form>

            </article>

          </div>
        </section>

      </div>
    </div>
  </main>
</template>
