/**
 * دریافت هزینه ثابت ارسال برای نمایش در رابط کاربری
 *
 * - مقدار از runtimeConfig.public.shippingCost خوانده می‌شود
 * - در Development: اگر خالی یا نامعتبر باشد، ۰ با isValid=false
 * - در Production: اگر خالی یا نامعتبر باشد، isValid=false
 */
export const useShippingCost = () => {
  const config = useRuntimeConfig()
  const raw = config.public.shippingCost

  const parsed = computed(() => {
    const isEmpty =
      raw === undefined ||
      raw === null ||
      raw === '' ||
      (typeof raw === 'string' && raw.trim() === '')

    if (isEmpty) {
      return { value: 0, isValid: import.meta.dev }
    }

    const num = Number(raw)

    if (!Number.isSafeInteger(num) || num < 0) {
      return { value: 0, isValid: false }
    }

    return { value: num, isValid: true }
  })

  const shippingCost = computed(() => parsed.value.value)
  const isValid = computed(() => parsed.value.isValid)

  return { shippingCost, isValid }
}