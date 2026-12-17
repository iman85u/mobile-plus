
export interface Product {
  id: number
  name: string
  subtitle: string
  description?: string | null
  price: number
  oldPrice?: number | null
  badge?: string | null
  mark: string
  visualBg: string
  screenBg: string
  stock: number
  imagePath?: string | null
}

export const products: Product[] = [
  {
    id: 1,
    name: 'آیفون 16 پرو',
    subtitle: 'حافظه 256 گیگابایت',
    price: 98500000,
    oldPrice: 105000000,
    badge: 'پیشنهاد ویژه',
    mark: '16',
    visualBg: 'linear-gradient(135deg, #64748b, #334155, #0f172a)',
    screenBg: 'linear-gradient(145deg, #94a3b8, #334155, #0f172a)',
    stock:3,
  },
  {
    id: 2,
    name: 'سامسونگ S25 Ultra',
    subtitle: 'حافظه 256 گیگابایت',
    price: 89500000,
    mark: 'S',
    visualBg: 'linear-gradient(135deg, #64748b, #475569, #172554)',
    screenBg: 'linear-gradient(145deg, #38bdf8, #2563eb, #172554)',
    stock:7,
  },
  {
    id: 3,
    name: 'شیائومی 15',
    subtitle: 'حافظه 512 گیگابایت',
    price: 62500000,
    oldPrice: 68000000,
    badge: 'تخفیف ویژه',
    mark: '15',
    visualBg: 'linear-gradient(135deg, #f97316, #c2410c, #431407)',
    screenBg: 'linear-gradient(145deg, #fdba74, #ea580c, #7c2d12)',
    stock:25,
  },
  {
    id: 4,
    name: 'پوکو X7 Pro',
    subtitle: 'حافظه 256 گیگابایت',
    price: 34500000,
    mark: 'X',
    visualBg: 'linear-gradient(135deg, #475569, #1e293b, #020617)',
    screenBg: 'linear-gradient(145deg, #a3e635, #16a34a, #064e3b)',
    stock:0,
  },
]
