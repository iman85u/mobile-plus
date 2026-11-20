
export interface CartItem {
  productId: number
  quantity: number
}

const STORAGE_KEY = 'mobile-plus-cart'

// بررسی معتبر بودن اطلاعات ذخیره‌شده
function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const item = value as Record<string, unknown>

  return (
    typeof item.productId === 'number' &&
    Number.isSafeInteger(item.productId) &&
    item.productId > 0 &&
    typeof item.quantity === 'number' &&
    Number.isSafeInteger(item.quantity) &&
    item.quantity > 0 &&
    item.quantity <= 99
  )
}

export const useCart = () => {
  // وضعیت مشترک سبد خرید
  const items = useState<CartItem[]>(
    'mobile-plus-cart-items',
    () => []
  )

  // وضعیت بازیابی سبد خرید
  const isRestored = useState(
    'mobile-plus-cart-restored',
    () => false
  )

  // بازیابی اطلاعات از حافظه مرورگر
  if (import.meta.client) {
    onMounted(() => {
      if (isRestored.value) return

      try {
        const savedCart = localStorage.getItem(STORAGE_KEY)

        if (savedCart) {
          const parsed: unknown = JSON.parse(savedCart)

          if (Array.isArray(parsed)) {
            items.value = parsed.filter(isCartItem)
          }
        }
      } catch (error) {
        console.error('Cart restore failed:', error)
        localStorage.removeItem(STORAGE_KEY)
      }

      isRestored.value = true
    })

    // ذخیره تغییرات سبد خرید
    watch(
      items,
      (newItems) => {
        if (!isRestored.value) return

        try {
          localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(newItems)
          )
        } catch (error) {
          console.error('Cart save failed:', error)
        }
      },
      { deep: true }
    )
  }

  // افزودن محصول با بررسی موجودی
  const addItem = (
    productId: number,
    availableStock: number
  ): boolean => {
    if (
      !Number.isSafeInteger(productId) ||
      productId <= 0 ||
      !Number.isSafeInteger(availableStock) ||
      availableStock < 0
    ) {
      return false
    }

    const maxQuantity = Math.min(availableStock, 99)

    // محصول ناموجود است
    if (maxQuantity === 0) {
      return false
    }

    const existingItem = items.value.find(
      item => item.productId === productId
    )

    // بررسی تعداد محصولی که از قبل در سبد وجود دارد
    if (existingItem) {
      if (existingItem.quantity >= maxQuantity) {
        return false
      }

      items.value = items.value.map(item =>
        item.productId === productId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    } else {
      items.value = [
        ...items.value,
        { productId, quantity: 1 }
      ]
    }

    return true
  }

  // تغییر تعداد با کنترل موجودی
  
// تغییر تعداد محصول با کنترل موجودی
const updateQuantity = (
  productId: number,
  quantity: number,
  availableStock: number
): boolean => {
  const existingItem = items.value.find(
    item => item.productId === productId
  )

  if (!existingItem || !Number.isSafeInteger(quantity)) {
    return false
  }

  // حذف محصول در صورت رسیدن تعداد به صفر
  if (quantity <= 0) {
    removeItem(productId)
    return true
  }

  if (
    !Number.isSafeInteger(availableStock) ||
    availableStock < 0
  ) {
    return false
  }

  // اجازه کاهش تعداد حتی در صورت ناموجود شدن محصول
  if (quantity < existingItem.quantity) {
    items.value = items.value.map(item =>
      item.productId === productId
        ? { ...item, quantity }
        : item
    )

    return true
  }

  // محدودیت افزایش تعداد بر اساس موجودی
  const maxQuantity = Math.min(availableStock, 99)

  if (maxQuantity === 0 || quantity > maxQuantity) {
    return false
  }

  items.value = items.value.map(item =>
    item.productId === productId
      ? { ...item, quantity }
      : item
  )

  return true
}


  // هماهنگ‌سازی تعداد سبد خرید با موجودی جدید
  const syncStock = (
    products: Array<{
      productId: number
      stock: number
    }>
  ) => {
    const stockMap = new Map(
      products.map(product => [
        product.productId,
        product.stock,
      ])
    )

    items.value = items.value.map(item => {
      const stock = stockMap.get(item.productId)

      // اگر اطلاعات محصول دریافت نشده باشد، تغییری نمی‌دهیم
      if (
        stock === undefined ||
        !Number.isSafeInteger(stock) ||
        stock <= 0
      ) {
        return item
      }

      const maxQuantity = Math.min(stock, 99)

      if (item.quantity > maxQuantity) {
        return {
          ...item,
          quantity: maxQuantity,
        }
      }

      return item
    })
  }

  // حذف محصول
  const removeItem = (productId: number) => {
    items.value = items.value.filter(
      item => item.productId !== productId
    )
  }

  // خالی کردن سبد خرید
  const clearCart = () => {
    items.value = []
  }

  // محاسبه تعداد کل اقلام
  const totalQuantity = computed(() =>
    items.value.reduce(
      (total, item) => total + item.quantity,
      0
    )
  )

  return {
    items,
    isRestored,
    totalQuantity,
    addItem,
    updateQuantity,
    syncStock,
    removeItem,
    clearCart,
  }
}
