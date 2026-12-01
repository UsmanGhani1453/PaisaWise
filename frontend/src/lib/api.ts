const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000/api/v1'

export type User = {
  id: string
  name: string
  email: string
  base_currency: 'PKR' | 'USD'
  preferred_currencies: ('PKR' | 'USD')[]
  created_at: string
}

export type RegistrationResponse = User & {
  welcome_email_sent: boolean
}

export type Transaction = {
  id: string
  type: 'income' | 'expense'
  description: string
  amount: string
  currency: 'PKR' | 'USD'
  base_currency: 'PKR' | 'USD'
  exchange_rate_to_base: string
  amount_in_base_currency: string
  category: string
  transaction_date: string
  created_at: string
}

export type DashboardSummary = {
  base_currency: 'PKR' | 'USD'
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

export type Budget = {
  id: string
  month: string
  category: string
  limit_amount: string
  currency: 'PKR' | 'USD'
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
  currency: 'PKR' | 'USD'
  percent_complete: string
  target_date: string | null
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('paisawise_token')
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(body.detail ?? 'Something went wrong')
  }
  return body as T
}

export const api = {
  register: (payload: {
    name: string
    email: string
    password: string
    base_currency: 'PKR' | 'USD'
  }) => request<RegistrationResponse>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (email: string, password: string) =>
    request<{ access_token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>('/users/me'),
  updateProfile: (payload: Partial<Pick<User, 'name' | 'base_currency' | 'preferred_currencies'>>) =>
    request<User>('/users/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  dashboardSummary: (month?: string) =>
    request<DashboardSummary>(`/dashboard/summary${month ? `?month=${month}` : ''}`),
  categoryAnalytics: (month?: string) =>
    request<CategoryBreakdown[]>(`/analytics/categories${month ? `?month=${month}` : ''}`),
  trendAnalytics: (months = 6) =>
    request<TrendPoint[]>(`/analytics/trends?months=${months}`),
  spendingForecast: (months = 6) =>
    request<{ method: string; lookback_months: number; months_used: string[]; predicted_expense: string; note: string }>(`/analytics/forecast?months=${months}`),
  askAssistant: (question: string) =>
    request<{ answer: string; model: string }>('/assistant/ask', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),
  downloadTransactionReport: async () => {
    const response = await fetch(`${API_BASE_URL}/reports/transactions.csv`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('paisawise_token') ?? ''}` },
    })
    if (!response.ok) throw new Error('Could not download the transaction report')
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
  createGoal: (payload: { name: string; target_amount: string; saved_amount: string; target_date: string | null }) =>
    request<SavingGoal>('/goals', { method: 'POST', body: JSON.stringify(payload) }),
  updateGoal: (id: string, payload: Partial<{ name: string; target_amount: string; saved_amount: string; target_date: string | null }>) =>
    request<SavingGoal>(`/goals/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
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
    currency: 'PKR' | 'USD'
    category: string
    transaction_date: string
  }) => request<Transaction>('/transactions', { method: 'POST', body: JSON.stringify(payload) }),
  updateTransaction: (
    id: string,
    payload: Partial<{
      type: 'income' | 'expense'
      description: string
      amount: string
      currency: 'PKR' | 'USD'
      category: string
      transaction_date: string
    }>,
  ) => request<Transaction>(`/transactions/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTransaction: (id: string) =>
    fetch(`${API_BASE_URL}/transactions/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${localStorage.getItem('paisawise_token') ?? ''}`,
      },
    }).then((response) => {
      if (!response.ok) throw new Error('Could not delete transaction')
    }),
}
