const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1'

export type Currency = 'PKR' | 'USD'

export type User = {
  id: string
  name: string
  email: string
  base_currency: Currency
  preferred_currencies: Currency[]
  created_at: string
}

export type RegistrationResponse = User & {
  welcome_email_queued: boolean
}

export type Transaction = {
  id: string
  type: 'income' | 'expense'
  description: string
  amount: string
  currency: Currency
  base_currency: Currency
  exchange_rate_to_base: string
  amount_in_base_currency: string
  category: string
  transaction_date: string
  created_at: string
}

export type DashboardSummary = {
  base_currency: Currency
  income: string
  expenses: string
  balance: string
  savings: string
}

export type CategoryBreakdown = {
  category: string
  amount: string
  percentage: string
}

export type TrendPoint = {
  month: string
  year_month: string
  income: number
  expense: number
}

export type SpendingForecast = {
  method: string
  lookback_months: number
  months_used: string[]
  predicted_expense: string
  note: string
}

export type Budget = {
  id: string
  month: string
  category: string
  limit_amount: string
  currency: Currency
  spent_amount: string
  remaining_amount: string
  percent_used: string
  alert_status: 'on_track' | 'approaching' | 'exceeded'
}

export type SavingGoal = {
  id: string
  name: string
  target_amount: string
  saved_amount: string
  remaining_amount: string
  currency: Currency
  percent_complete: string
  target_date: string | null
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function handleUnauthorized(status: number, path: string): void {
  if (status === 401 && path !== '/auth/login') {
    localStorage.removeItem('paisawise_token')
    window.dispatchEvent(new Event('paisawise:unauthorized'))
  }
}

async function fetchWithAuth(path: string, options: RequestInit = {}): Promise<Response> {
  const token = localStorage.getItem('paisawise_token')
  const headers = new Headers(options.headers)
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    handleUnauthorized(response.status, path)
    const body = await response.json().catch(() => ({}))
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : Array.isArray(body?.detail) && body.detail[0]?.msg
          ? String(body.detail[0].msg)
          : 'Something went wrong'
    throw new ApiError(detail, response.status)
  }

  return response
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetchWithAuth(path, options)
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

export const api = {
  register: (payload: {
    name: string
    email: string
    password: string
    base_currency: Currency
  }) =>
    request<RegistrationResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (email: string, password: string) =>
    request<{ access_token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>('/users/me'),
  updateProfile: (
    payload: Partial<Pick<User, 'name' | 'base_currency' | 'preferred_currencies'>>,
  ) =>
    request<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  dashboardSummary: (month?: string) =>
    request<DashboardSummary>(`/dashboard/summary${month ? `?month=${month}` : ''}`),
  categoryAnalytics: (month?: string) =>
    request<CategoryBreakdown[]>(`/analytics/categories${month ? `?month=${month}` : ''}`),
  trendAnalytics: (months = 6) =>
    request<TrendPoint[]>(`/analytics/trends?months=${months}`),
  spendingForecast: (months = 6) =>
    request<SpendingForecast>(`/analytics/forecast?months=${months}`),
  askAssistant: (question: string) =>
    request<{ answer: string; model: string }>('/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  downloadTransactionReport: async () => {
    const response = await fetchWithAuth('/reports/transactions.csv')
    const file = await response.blob()
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = 'paisawise-transactions.csv'
    link.click()
    URL.revokeObjectURL(url)
  },
  budgets: (month?: string) =>
    request<Budget[]>(`/budgets${month ? `?month=${month}` : ''}`),
  createBudget: (payload: { month: string; category: string; limit_amount: string }) =>
    request<Budget>('/budgets', { method: 'POST', body: JSON.stringify(payload) }),
  updateBudget: (id: string, payload: Partial<{ category: string; limit_amount: string }>) =>
    request<Budget>(`/budgets/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteBudget: (id: string) => request<void>(`/budgets/${id}`, { method: 'DELETE' }),
  goals: () => request<SavingGoal[]>('/goals'),
  createGoal: (payload: {
    name: string
    target_amount: string
    saved_amount: string
    target_date: string | null
  }) => request<SavingGoal>('/goals', { method: 'POST', body: JSON.stringify(payload) }),
  updateGoal: (
    id: string,
    payload: Partial<{
      name: string
      target_amount: string
      saved_amount: string
      target_date: string | null
    }>,
  ) => request<SavingGoal>(`/goals/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteGoal: (id: string) => request<void>(`/goals/${id}`, { method: 'DELETE' }),
  transactions: (params: { type?: string; category?: string; search?: string } = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => Boolean(value)) as [string, string][],
    )
    return request<Transaction[]>(`/transactions${query.size ? `?${query}` : ''}`)
  },
  createTransaction: (payload: {
    type: 'income' | 'expense'
    description: string
    amount: string
    currency: Currency
    category: string
    transaction_date: string
  }) =>
    request<Transaction>('/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTransaction: (
    id: string,
    payload: Partial<{
      type: 'income' | 'expense'
      description: string
      amount: string
      currency: Currency
      category: string
      transaction_date: string
    }>,
  ) =>
    request<Transaction>(`/transactions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTransaction: (id: string) =>
    request<void>(`/transactions/${id}`, { method: 'DELETE' }),
}
