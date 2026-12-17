/**
 * ساخت URL کامل تصویر محصول
 *
 * - در محیط Supabase: از storagePublicBaseUrl (Public Bucket) استفاده می‌شود
 * - در محیط محلی: از مسیر /images/ استفاده می‌شود
 * - هنگام imagePath خالی، رشته خالی برمی‌گرداند
 *
 * استفاده:
 *   const getImageUrl = useImageUrl()
 *   getImageUrl(product.imagePath)
 */
export const useImageUrl = () => {
  const config = useRuntimeConfig()
  const base = config.public.storagePublicBaseUrl as string | undefined

  return (imagePath: string | null | undefined): string => {
    if (!imagePath) return ''

    if (base) {
      const normalizedBase = base.replace(/\/+$/, '')
      return `${normalizedBase}/${encodeImagePath(imagePath)}`
    }

    return `/images/${imagePath}`
  }
}

function encodeImagePath(pathname: string): string {
  return pathname.split('/').map((segment) => encodeURIComponent(segment)).join('/')
}
