import type { Currency } from './api'

export const EXPENSE_CATEGORIES = [
  'Groceries',
  'Shopping',
  'Transport',
  'Bills',
  'Entertainment',
  'Health',
  'Dining',
  'Other',
] as const

export const CATEGORY_COLORS = ['#12b890', '#4389ff', '#a568f5', '#ffad36', '#8e91ae']

export function getTodayIso(): string {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatMonthLabel(yearMonth: string): string {
  const parsed = new Date(`${yearMonth}-01T12:00:00`)
  return Number.isNaN(parsed.getTime())
    ? yearMonth
    : parsed.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}

export function formatPKR(value: number): string {
  return `Rs. ${value.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

export function formatCurrency(value: string | number, currency: Currency = 'PKR'): string {
  const amount = Number(value)
  if (currency === 'USD') {
    return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  }
  return formatPKR(amount)
}

export function formatTransactionDate(value: string): string {
  const parsedDate = new Date(`${value.slice(0, 10)}T12:00:00`)
  return Number.isNaN(parsedDate.getTime())
    ? value
    : parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function getUserInitials(name?: string | null): string {
  if (!name?.trim()) return 'PW'
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function getTimeGreeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}
