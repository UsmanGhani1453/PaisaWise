import { BriefcaseBusiness, Car, HeartPulse, ReceiptText, ShoppingCart, Sparkles, TrendingUp, Utensils, Zap } from 'lucide-react'

export function ChartColumnMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" className="brand-chart">
      <path d="M3 23h22M6 19v-5m6 5V9m6 10v-8m5-5v13M5 11l7-5 5 3 7-6" />
      <path d="M19 3h5v5" />
    </svg>
  )
}

export function TrendingUpMark() {
  return <TrendingUp className="banner-trend" size={30} aria-hidden="true" />
}

export function MiniSparkline({ color }: { color: string }) {
  return (
    <svg className="mini-sparkline" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M1 29c9 0 8-7 16-7s8 5 15 1 7-8 15-6 7 4 14 0 7-8 14-7 8 3 14-1 8-7 14-5 7 2 17-3"
        fill="none"
        stroke={color}
        strokeWidth="2"
      />
    </svg>
  )
}

export function TransactionIcon({
  category,
  type,
}: {
  category: string
  type: 'income' | 'expense'
}) {
  if (type === 'income') return <BriefcaseBusiness size={17} />
  const normalized = category.toLocaleLowerCase()
  if (normalized.includes('transport')) return <Car size={17} />
  if (normalized.includes('food') || normalized.includes('dining')) return <Utensils size={17} />
  if (normalized.includes('bill')) return <Zap size={17} />
  if (normalized.includes('shop') || normalized.includes('grocer')) return <ShoppingCart size={17} />
  if (normalized.includes('health')) return <HeartPulse size={17} />
  if (normalized.includes('entertain')) return <Sparkles size={17} />
  return <ReceiptText size={17} />
}
