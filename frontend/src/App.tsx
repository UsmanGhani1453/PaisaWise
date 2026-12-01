import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Activity,
  Bell,
  BriefcaseBusiness,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  FileText,
  Home,
  PieChart as PieChartIcon,
  Plus,
  Pencil,
  PiggyBank,
  ReceiptText,
  Search,
  Settings,
  Send,
  ShoppingCart,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Utensils,
  WalletCards,
  X,
  Zap,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import './App.css'
import {
  api,
  type Budget,
  type CategoryBreakdown,
  type DashboardSummary,
  type SavingGoal,
  type Transaction as ApiTransaction,
  type TrendPoint,
  type User,
} from './lib/api'
import AuthPage from './AuthPage'

type Transaction = {
  id: string | number
  name: string
  category: string
  date: string
  amount: number
  type: 'income' | 'expense'
  color: string
}

const initialTransactions: Transaction[] = []
const today = (() => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
})()
const thisMonth = today.slice(0, 7)
const displayMonth = new Date(`${thisMonth}-01T12:00:00`).toLocaleDateString('en-US', {
  month: 'long',
  year: 'numeric',
})
const categoryColors = ['#12b890', '#4389ff', '#a568f5', '#ffad36', '#8e91ae']

const navItems = [
  { label: 'Dashboard', icon: Home, target: 'dashboard' },
  { label: 'Transactions', icon: ReceiptText },
  { label: 'Budgets', icon: CalendarDays },
  { label: 'Goals', icon: Target },
  { label: 'Insights', icon: Activity },
  { label: 'AI Assistant', icon: Sparkles },
  { label: 'Reports', icon: FileText },
]

const formatPKR = (value: number) =>
  `Rs. ${value.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`

const formatCurrency = (value: string | number, currency: 'PKR' | 'USD' = 'PKR') => {
  const amount = Number(value)
  if (currency === 'USD') {
    return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  }
  return formatPKR(amount)
}

function ChartColumnMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" className="brand-chart">
      <path d="M3 23h22M6 19v-5m6 5V9m6 10v-8m5-5v13M5 11l7-5 5 3 7-6" />
      <path d="M19 3h5v5" />
    </svg>
  )
}

function TrendingUpMark() {
  return <TrendingUp className="banner-trend" size={30} aria-hidden="true" />
}

function MiniSparkline({ color }: { color: string }) {
  return (
    <svg className="mini-sparkline" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true">
      <path d="M1 29c9 0 8-7 16-7s8 5 15 1 7-8 15-6 7 4 14 0 7-8 14-7 8 3 14-1 8-7 14-5 7 2 17-3" fill="none" stroke={color} strokeWidth="2" />
    </svg>
  )
}

function getTransactionIcon(category: string, type: Transaction['type']) {
  if (type === 'income') return <BriefcaseBusiness size={17} />
  const normalized = category.toLocaleLowerCase()
  if (normalized.includes('transport')) return <Car size={17} />
  if (normalized.includes('food') || normalized.includes('dining')) return <Utensils size={17} />
  if (normalized.includes('bill')) return <Zap size={17} />
  if (normalized.includes('shop') || normalized.includes('grocer')) return <ShoppingCart size={17} />
  return <ReceiptText size={17} />
}

function formatTransactionDate(value: string) {
  const parsedDate = new Date(`${value.slice(0, 10)}T12:00:00`)
  return Number.isNaN(parsedDate.getTime())
    ? value
    : parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [activeNav, setActiveNav] = useState('Dashboard')
  const [transactions, setTransactions] = useState(initialTransactions)
  const [showAllTransactions, setShowAllTransactions] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [assistantQuery, setAssistantQuery] = useState('')
  const [assistantLoading, setAssistantLoading] = useState(false)
  const [assistantMessages, setAssistantMessages] = useState([
    { role: 'assistant', text: 'Ask me about your spending, budgets, or savings goals.' },
  ])
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [authNotice, setAuthNotice] = useState('')
  const [editingTransaction, setEditingTransaction] = useState<ApiTransaction | null>(null)
  const [transactionError, setTransactionError] = useState('')
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [categories, setCategories] = useState<CategoryBreakdown[]>([])
  const [trends, setTrends] = useState<TrendPoint[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [goals, setGoals] = useState<SavingGoal[]>([])
  const [spendingForecast, setSpendingForecast] = useState<{ predicted_expense: string; lookback_months: number; note: string } | null>(null)
  const [plannerDialog, setPlannerDialog] = useState<'budget' | 'goal' | null>(null)
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null)
  const [editingGoal, setEditingGoal] = useState<SavingGoal | null>(null)
  const [plannerError, setPlannerError] = useState('')
  const currentMonth = thisMonth
  const baseCurrency = summary?.base_currency ?? currentUser?.base_currency ?? 'PKR'
  const visibleTransactions = useMemo(() => {
    const needle = searchQuery.trim().toLocaleLowerCase()
    if (!needle) return transactions
    return transactions.filter((item) =>
      `${item.name} ${item.category} ${item.date}`.toLocaleLowerCase().includes(needle),
    )
  }, [searchQuery, transactions])
  const categoryTotals = useMemo(
    () => categories.reduce((total, category) => total + Number(category.amount), 0),
    [categories],
  )
  const savingsRate = summary && Number(summary.income) > 0
    ? Math.max(0, (Number(summary.savings) / Number(summary.income)) * 100)
    : 0

  function navigateTo(label: string, target?: string) {
    setActiveNav(label)
    const section = target ?? ({
      Transactions: 'transactions',
      Budgets: 'budgets',
      Goals: 'goals',
      Insights: 'analytics',
      Reports: 'analytics',
      'AI Assistant': 'assistant',
    } as Record<string, string>)[label]
    if (section) {
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  useEffect(() => {
    const token = localStorage.getItem('paisawise_token')
    if (token) {
      api.me().then(setCurrentUser).catch(() => localStorage.removeItem('paisawise_token'))
    }
  }, [])

  useEffect(() => {
    if (!currentUser) {
      setTransactions([])
      setSummary(null)
      setCategories([])
      setTrends([])
      setBudgets([])
      setGoals([])
      setSpendingForecast(null)
      return
    }
    refreshTransactions()
  }, [currentUser])

  async function refreshTransactions() {
    try {
      const records = await api.transactions()
      setTransactions(records.map((item) => ({
        id: item.id,
        name: item.description,
        category: item.category,
        date: item.transaction_date,
        amount: Number(item.amount_in_base_currency),
        type: item.type,
        color: item.type === 'income' ? '#4f75ff' : '#fb9d75',
      })))
      const [nextSummary, nextCategories, nextTrends, nextBudgets, nextGoals, nextForecast] = await Promise.all([
        api.dashboardSummary(),
        api.categoryAnalytics(),
        api.trendAnalytics(6),
        api.budgets(currentMonth),
        api.goals(),
        api.spendingForecast(6),
      ])
      setSummary(nextSummary)
      setCategories(nextCategories)
      setTrends(nextTrends)
      setBudgets(nextBudgets)
      setGoals(nextGoals)
      setSpendingForecast(nextForecast)
    } catch (error) {
      setTransactionError(error instanceof Error ? error.message : 'Could not load transactions')
    }
  }

  async function savePlannerRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!currentUser || !plannerDialog) return
    const form = new FormData(event.currentTarget)
    setPlannerError('')
    try {
      if (plannerDialog === 'budget') {
        const category = String(form.get('category'))
        const limitAmount = String(form.get('amount'))
        if (editingBudget) {
          await api.updateBudget(editingBudget.id, {
            category,
            limit_amount: limitAmount,
          })
        } else {
          await api.createBudget({
            month: String(form.get('month')),
            category,
            limit_amount: limitAmount,
          })
        }
      } else {
        const name = String(form.get('name'))
        const targetAmount = String(form.get('target_amount'))
        const savedAmount = String(form.get('saved_amount'))
        const targetDate = String(form.get('target_date')) || null
        if (editingGoal) {
          await api.updateGoal(editingGoal.id, {
            name,
            target_amount: targetAmount,
            saved_amount: savedAmount,
            target_date: targetDate,
          })
        } else {
          await api.createGoal({
            name,
            target_amount: targetAmount,
            saved_amount: savedAmount,
            target_date: targetDate,
          })
        }
      }
      await refreshTransactions()
      setPlannerDialog(null)
      setEditingBudget(null)
      setEditingGoal(null)
    } catch (error) {
      setPlannerError(error instanceof Error ? error.message : 'Could not save this item')
    }
  }

  async function removeBudget(budget: Budget) {
    setPlannerError('')
    try {
      await api.deleteBudget(budget.id)
      await refreshTransactions()
    } catch (error) {
      setPlannerError(error instanceof Error ? error.message : 'Could not delete budget')
    }
  }

  async function removeGoal(goal: SavingGoal) {
    setPlannerError('')
    try {
      await api.deleteGoal(goal.id)
      await refreshTransactions()
    } catch (error) {
      setPlannerError(error instanceof Error ? error.message : 'Could not delete saving goal')
    }
  }

  function logout() {
    localStorage.removeItem('paisawise_token')
    setCurrentUser(null)
    setAuthNotice('')
  }

  const totals = useMemo(() => {
    const income = transactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + item.amount, 0)
    const expense = transactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + item.amount, 0)
    return { income, expense, balance: income - expense }
  }, [transactions])

  async function saveTransaction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const type = form.get('type') as 'income' | 'expense'
    const name = String(form.get('name'))
    const amount = Number(form.get('amount'))
    if (!name || !amount) return
    if (!currentUser) {
      setShowModal(false)
      navigate('/login')
      return
    }

    setTransactionError('')
    try {
      const payload = {
        type,
        description: name,
        amount: amount.toFixed(2),
        currency: String(form.get('currency')) as 'PKR' | 'USD',
        category: type === 'income' ? 'Income' : String(form.get('category')),
        transaction_date: String(form.get('date')),
      }
      if (editingTransaction) {
        await api.updateTransaction(String(editingTransaction.id), payload)
      } else {
        await api.createTransaction(payload)
      }
      await refreshTransactions()
      setEditingTransaction(null)
      setShowModal(false)
    } catch (error) {
      setTransactionError(error instanceof Error ? error.message : 'Could not save transaction')
    }
  }

  async function deleteTransaction(transaction: Transaction) {
    setTransactionError('')
    try {
      await api.deleteTransaction(String(transaction.id))
      await refreshTransactions()
    } catch (error) {
      setTransactionError(error instanceof Error ? error.message : 'Could not delete transaction')
    }
  }

  async function submitQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = assistantQuery.trim()
    if (!question || assistantLoading) return
    setAssistantMessages((current) => [...current, { role: 'user', text: question }])
    setAssistantQuery('')
    setAssistantLoading(true)
    try {
      const result = await api.askAssistant(question)
      setAssistantMessages((current) => [...current, { role: 'assistant', text: result.answer }])
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The AI assistant could not respond.'
      setAssistantMessages((current) => [...current, { role: 'assistant', text: message }])
    } finally {
      setAssistantLoading(false)
    }
  }

  if (location.pathname === '/login' || location.pathname === '/signup') {
    return (
      <AuthPage
        mode={location.pathname === '/signup' ? 'signup' : 'login'}
        onAuthenticated={(user, notice) => {
          setCurrentUser(user)
          setAuthNotice(notice ?? '')
        }}
      />
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><ChartColumnMark /></div>
          <span>PaisaWise</span>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          {navItems.map(({ label, icon: Icon, target }) => (
            <button
              key={label}
              className={activeNav === label ? 'nav-item active' : 'nav-item'}
              aria-current={activeNav === label ? 'page' : undefined}
              onClick={() => navigateTo(label, target)}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <button className="nav-item settings-link" onClick={() => setActiveNav('Settings')}>
          <Settings size={18} strokeWidth={1.8} />
          <span>Settings</span>
        </button>

        <div className="sidebar-promo">
          <div className="promo-art"><PiggyBank size={38} strokeWidth={1.6} /></div>
          <strong>Save smarter<br />with PaisaWise</strong>
          <button onClick={() => { setEditingGoal(null); setPlannerDialog('goal'); setPlannerError('') }}>
            Set a goal <ArrowRight size={14} />
          </button>
        </div>

        <button className="profile-card" onClick={currentUser ? logout : () => navigate('/login')}>
          <div className="avatar">{currentUser?.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() ?? 'US'}</div>
          <div>
            <strong>{currentUser?.name ?? 'Usman Shah'}</strong>
            <span>{currentUser ? 'Sign out' : 'Sign in to sync'}</span>
          </div>
          <ChevronDown size={16} />
        </button>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand"><ChartColumnMark /> PaisaWise</div>
          <label className="search-box">
            <Search size={17} />
            <input
              aria-label="Search transactions"
              placeholder="Search transactions..."
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                if (event.target.value) navigateTo('Transactions')
              }}
            />
          </label>
          <div className="top-actions">
            <span className="currency-badge"><span aria-hidden="true">◉</span> {baseCurrency}<ChevronDown size={13} /></span>
            <button className="icon-button notification-button" aria-label="Notifications"><Bell size={18} /></button>
            {currentUser ? (
              <button className="user-button user-profile" onClick={logout} title="Sign out">
                <span className="avatar">{currentUser.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span>
                <span>{currentUser.name.split(' ')[0]}</span><ChevronDown size={14} />
              </button>
            ) : (
              <button className="secondary-button" onClick={() => navigate('/login')}>Sign in</button>
            )}
          </div>
        </header>

        <div className="page" id="dashboard">
          {authNotice && (
            <div className="auth-success" role="status">
              <Check size={17} />
              <span>{authNotice}</span>
              <button aria-label="Dismiss welcome message" onClick={() => setAuthNotice('')}><X size={15} /></button>
            </div>
          )}
          {transactionError && <p className="planner-error page-error">{transactionError}</p>}
          <div className="dashboard-layout">
            <div className="dashboard-main">
              <section className="intro-row">
                <div className="page-heading">
                  <p className="eyebrow">{displayMonth}</p>
                  <h1>Good morning, {currentUser?.name.split(' ')[0] ?? 'Usman'}!</h1>
                  <p className="welcome-copy">Here&apos;s your financial overview for {displayMonth}</p>
                </div>
                <div className="insight-banner">
                  <span className="insight-sparkle"><Sparkles size={21} /></span>
                  <div>
                    <strong>{savingsRate > 0 ? 'You’re building a saving habit!' : 'Your financial overview, at a glance'}</strong>
                    <span>{savingsRate > 0 ? `You saved ${savingsRate.toFixed(0)}% of recorded income this month.` : 'Add activity to see your monthly savings insights.'}</span>
                  </div>
                  <TrendingUpMark />
                </div>
              </section>

              <section className="stat-grid" aria-label="Financial summary">
                <article className="stat-card income-card">
                  <div className="stat-heading"><span>Total income</span><span className="card-icon mint"><WalletCards size={18} /></span></div>
                  <strong>{formatCurrency(summary?.income ?? totals.income, baseCurrency)}</strong>
                  <div className="trend positive"><ArrowUpRight size={14} /> This month</div>
                  <MiniSparkline color="#12b890" />
                </article>
                <article className="stat-card expense-card">
                  <div className="stat-heading"><span>Total expenses</span><span className="card-icon rose"><ShoppingCart size={18} /></span></div>
                  <strong>{formatCurrency(summary?.expenses ?? totals.expense, baseCurrency)}</strong>
                  <div className="trend expense-trend"><ArrowDownRight size={14} /> This month</div>
                  <MiniSparkline color="#ff7192" />
                </article>
                <article className="stat-card savings-card">
                  <div className="stat-heading"><span>Savings</span><span className="card-icon lilac"><Target size={18} /></span></div>
                  <strong>{formatCurrency(summary?.savings ?? 0, baseCurrency)}</strong>
                  <div className="trend positive"><ArrowUpRight size={14} /> This month</div>
                  <MiniSparkline color="#9b6cff" />
                </article>
              </section>

              <section className="analytics-grid" id="analytics">
                <article className="panel spending-panel">
                  <div className="panel-heading">
                    <div><h2><PieChartIcon size={17} /> Spending overview</h2><p>Expense categories this month</p></div>
                    <span className="period-label">{displayMonth.split(' ')[0]} <ChevronDown size={13} /></span>
                  </div>
                  {categories.length === 0 ? (
                    <div className="chart-empty">Add an expense to see your spending breakdown.</div>
                  ) : (
                    <div className="spending-content">
                      <div className="donut-wrap">
                        <ResponsiveContainer width="100%" height="100%">
                          <RechartsPieChart>
                            <Pie data={categories} dataKey="amount" nameKey="category" innerRadius="62%" outerRadius="88%" paddingAngle={2} stroke="none">
                              {categories.map((item, index) => <Cell key={item.category} fill={categoryColors[index % categoryColors.length]} />)}
                            </Pie>
                            <Tooltip formatter={(value) => formatCurrency(Number(value), baseCurrency)} />
                          </RechartsPieChart>
                        </ResponsiveContainer>
                        <div className="donut-center">
                          <strong>{formatCurrency(summary?.expenses ?? categoryTotals, baseCurrency)}</strong>
                          <span>Total expenses</span>
                        </div>
                      </div>
                      <div className="category-list">
                        {categories.slice(0, 5).map((item, index) => (
                          <div className="category-row" key={item.category}>
                            <div className="category-label"><i style={{ background: categoryColors[index % categoryColors.length] }} />{item.category}</div>
                            <strong>{item.percentage}%</strong>
                            <span>{formatCurrency(item.amount, baseCurrency)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>

                <article className="panel trend-panel">
                  <div className="panel-heading">
                    <div><h2>Monthly trend</h2><p>Income and expenses over time</p></div>
                    <div className="legend"><span><i className="dot income-dot" />Income</span><span><i className="dot expense-dot" />Expenses</span></div>
                  </div>
                  <div className="trend-chart">
                    {trends.length === 0 ? <div className="chart-empty">Your monthly trend will appear when you add transactions.</div> : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trends} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                          <defs>
                            <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#10b98d" stopOpacity={0.17} />
                              <stop offset="100%" stopColor="#10b98d" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#ba58f0" stopOpacity={0.14} />
                              <stop offset="100%" stopColor="#ba58f0" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#edf0f5" vertical />
                          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#929aaa', fontSize: 10 }} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#929aaa', fontSize: 10 }} tickFormatter={(value) => `${value / 1000}k`} />
                          <Tooltip formatter={(value) => formatCurrency(Number(value), baseCurrency)} contentStyle={{ borderRadius: 10, border: '1px solid #edf0f5', boxShadow: '0 8px 24px rgba(30,38,60,.08)' }} />
                          <Area type="monotone" dataKey="income" name="Income" stroke="#10b98d" strokeWidth={2.2} fill="url(#incomeFill)" />
                          <Area type="monotone" dataKey="expense" name="Expenses" stroke="#ad53ed" strokeWidth={2.2} fill="url(#expenseFill)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </article>
              </section>

              <section className="bottom-grid">
                <article className={`panel transactions-panel ${showAllTransactions ? 'show-all-transactions' : ''}`} id="transactions">
                  <div className="panel-heading">
                    <div><h2>Recent transactions</h2><p>Your latest activity</p></div>
                    <button
                      className="text-button"
                      onClick={() => {
                        setShowAllTransactions((current) => !current)
                        navigateTo('Transactions')
                      }}
                    >
                      {showAllTransactions ? 'Show fewer' : 'View all'} <ArrowRight size={13} />
                    </button>
                  </div>
                  <div className="transaction-table">
                    {visibleTransactions.length === 0 ? (
                      <p className="empty-planner">{searchQuery ? 'No transactions match your search.' : 'Your recent transactions will appear here.'}</p>
                    ) : visibleTransactions.slice(0, showAllTransactions ? visibleTransactions.length : 5).map((item) => (
                      <div className="transaction-row" key={item.id}>
                        <div className={`transaction-icon ${item.type === 'income' ? 'transaction-income' : ''}`}>{getTransactionIcon(item.category, item.type)}</div>
                        <div className="transaction-name"><strong>{item.name}</strong><span>{item.category}</span></div>
                        <span className="transaction-date">{formatTransactionDate(item.date)}</span>
                        <strong className={item.type === 'income' ? 'amount income' : 'amount expense-amount'}>
                          {item.type === 'income' ? '+' : '-'}{formatCurrency(item.amount, baseCurrency)}
                        </strong>
                        <div className="transaction-actions">
                          <button
                            className="row-action"
                            aria-label={`Edit ${item.name}`}
                            onClick={async () => {
                              const records = await api.transactions()
                              const record = records.find((record) => String(record.id) === String(item.id))
                              if (record) {
                                setEditingTransaction(record)
                                setShowModal(true)
                              }
                            }}
                          ><Pencil size={13} /></button>
                          <button className="row-action" aria-label={`Delete ${item.name}`} onClick={() => deleteTransaction(item)}><Trash2 size={13} /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                </article>

                <article className="panel goals-panel" id="goals">
                  <div className="panel-heading">
                    <div><h2><Target size={17} /> Your goals</h2><p>{goals.length} active {goals.length === 1 ? 'goal' : 'goals'}</p></div>
                    <button className="text-button" onClick={() => navigateTo('Goals')}>View all <ArrowRight size={13} /></button>
                  </div>
                  {goals.length === 0 ? <p className="empty-planner">Create a goal to start tracking your savings.</p> : goals.map((goal) => (
                    <div className="goal" key={goal.id}>
                      <div className="goal-top">
                        <div className="goal-icon purple"><Target size={17} /></div>
                        <div className="goal-copy"><strong>{goal.name}</strong><span>{formatCurrency(goal.saved_amount, goal.currency)} / {formatCurrency(goal.target_amount, goal.currency)}</span></div>
                        <span className="goal-percent">{Math.round(Number(goal.percent_complete))}%</span>
                        <div className="planner-item-actions">
                          <button className="row-action" aria-label={`Edit ${goal.name} goal`} onClick={() => { setEditingGoal(goal); setPlannerDialog('goal'); setPlannerError('') }}><Pencil size={13} /></button>
                          <button className="row-action" aria-label={`Delete ${goal.name} goal`} onClick={() => removeGoal(goal)}><Trash2 size={13} /></button>
                        </div>
                      </div>
                      <div className="progress purple-progress"><span style={{ width: `${goal.percent_complete}%` }} /></div>
                      {goal.target_date && <small className="goal-date">Target {formatTransactionDate(goal.target_date)}</small>}
                    </div>
                  ))}
                </article>

                <article className="panel quick-actions">
                  <div className="panel-heading"><h2><Zap size={17} /> Quick actions</h2></div>
                  <button onClick={() => { setEditingTransaction(null); setTransactionError(''); setShowModal(true) }}><Plus size={17} /> Add transaction</button>
                  <button onClick={() => { setEditingBudget(null); setPlannerDialog('budget'); setPlannerError('') }}><CalendarDays size={17} /> Set budget</button>
                  <button onClick={() => { setEditingGoal(null); setPlannerDialog('goal'); setPlannerError('') }}><Target size={17} /> Create goal</button>
                  <button onClick={() => navigateTo('Insights')}><PieChartIcon size={17} /> View insights</button>
                  <button onClick={() => api.downloadTransactionReport().catch((error) => setTransactionError(error instanceof Error ? error.message : 'Could not export report'))}><FileText size={17} /> Download CSV report</button>
                </article>
              </section>

              {spendingForecast && spendingForecast.lookback_months > 0 && (
                <section className="panel forecast-panel">
                  <div className="panel-heading">
                    <div><h2><TrendingUp size={17} /> Next-month spending estimate</h2><p>Based on your last {spendingForecast.lookback_months} recorded expense months</p></div>
                    <strong>{formatCurrency(spendingForecast.predicted_expense, baseCurrency)}</strong>
                  </div>
                  <small>{spendingForecast.note}</small>
                </section>
              )}

              <section className="panel budget-panel" id="budgets">
                <div className="panel-heading">
                  <div><h2><CalendarDays size={17} /> Monthly budgets</h2><p>Spending limits for {currentMonth}</p></div>
                  <button className="text-button" onClick={() => { setEditingBudget(null); setPlannerDialog('budget'); setPlannerError('') }}><Plus size={14} /> Add budget</button>
                </div>
                {budgets.length === 0 ? <p className="empty-planner">No budgets set for this month yet.</p> : (
                  <div className="budgets-grid">
                    {budgets.slice(0, 4).map((budget) => (
                      <div className="planner-item" key={budget.id}>
                        <div className="planner-item-heading">
                          <div><strong>{budget.category}</strong><span>{formatCurrency(budget.spent_amount, budget.currency)} of {formatCurrency(budget.limit_amount, budget.currency)}</span></div>
                          <div className="planner-item-actions">
                            <span className={`alert-pill ${budget.alert_status}`}>{budget.alert_status === 'exceeded' ? 'Over budget' : budget.alert_status === 'approaching' ? 'Nearly there' : 'On track'}</span>
                            <button className="row-action" aria-label={`Edit ${budget.category} budget`} onClick={() => { setEditingBudget(budget); setPlannerDialog('budget'); setPlannerError('') }}><Pencil size={13} /></button>
                            <button className="row-action" aria-label={`Delete ${budget.category} budget`} onClick={() => removeBudget(budget)}><Trash2 size={13} /></button>
                          </div>
                        </div>
                        <div className="progress"><span className={budget.alert_status === 'exceeded' ? 'over-budget' : ''} style={{ width: `${Math.min(Number(budget.percent_used), 100)}%` }} /></div>
                        <small className="remaining-label">{formatCurrency(budget.remaining_amount, budget.currency)} remaining</small>
                      </div>
                    ))}
                  </div>
                )}
                {plannerError && <p className="planner-error">{plannerError}</p>}
              </section>
            </div>

            <aside className="assistant-panel panel" id="assistant">
              <div className="assistant-heading">
                <div><span className="assistant-avatar"><Sparkles size={17} /></span><div><strong>AI Financial Assistant</strong><small>Personalized spending companion</small></div></div>
              </div>
              <div className="assistant-body">
                <div className="assistant-user-message">How can I save more money?</div>
                <div className="assistant-tip">
                  <div className="tip-heading"><Sparkles size={15} /><strong>Ideas to try</strong></div>
                  <p><Check size={14} /> Review your top spending categories each week.</p>
                  <p><Check size={14} /> Set a monthly savings goal that fits your income.</p>
                  <p><Check size={14} /> Track expenses to spot changes over time.</p>
                  {categories[0] && <div className="assistant-insight">Your highest recorded expense category is <strong>{categories[0].category}</strong>.</div>}
                </div>
                <p className="assistant-footnote">Suggestions are general and based on the information you enter.</p>
              </div>
              <div className="assistant-suggestions">
                <button onClick={() => setAssistantQuery('Summarize my spending this month')}>Summarize spending</button>
                <button onClick={() => setAssistantQuery('How are my goals progressing?')}>Review my goals</button>
              </div>
              <form className="assistant-form" onSubmit={submitQuestion}>
                <input value={assistantQuery} onChange={(event) => setAssistantQuery(event.target.value)} placeholder="Ask about your finances..." aria-label="Ask the financial assistant" disabled={assistantLoading} />
                <button type="submit" aria-label="Send" disabled={assistantLoading}><Send size={16} /></button>
              </form>
              {assistantLoading && <div className="latest-answer" role="status">Thinking about your finances...</div>}{assistantMessages.length > 1 && <div className="latest-answer">{assistantMessages[assistantMessages.length - 1].text}</div>}
            </aside>
          </div>
        </div>
      </main>

      {plannerDialog && (
        <div className="modal-backdrop" onMouseDown={() => { setPlannerDialog(null); setEditingBudget(null); setEditingGoal(null) }}>
          <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-heading">
              <div><p className="eyebrow">{plannerDialog === 'budget' ? 'Plan your spending' : 'Build your savings'}</p><h2>{plannerDialog === 'budget' ? editingBudget ? 'Edit budget' : 'Create budget' : editingGoal ? 'Update saving goal' : 'Create saving goal'}</h2></div>
              <button className="icon-button" aria-label="Close planner dialog" onClick={() => { setPlannerDialog(null); setEditingBudget(null); setEditingGoal(null) }}><X size={18} /></button>
            </div>
            <form onSubmit={savePlannerRecord}>
              {plannerDialog === 'budget' ? (
                <>
                  {!editingBudget && <label>Budget month<input name="month" type="month" defaultValue={currentMonth} required /></label>}
                  <label>Category
                    <select name="category" defaultValue={editingBudget?.category ?? 'Groceries'}>
                      <option>Groceries</option><option>Shopping</option><option>Transport</option><option>Bills</option><option>Entertainment</option><option>Health</option><option>Dining</option>
                    </select>
                  </label>
                  <label>Monthly limit ({currentUser?.base_currency ?? 'PKR'})<input name="amount" type="number" min="0.01" step="0.01" defaultValue={editingBudget?.limit_amount ?? ''} required /></label>
                </>
              ) : (
                <>
                  <label>Goal name<input name="name" defaultValue={editingGoal?.name ?? ''} placeholder="e.g. Emergency fund" required /></label>
                  <div className="form-row">
                    <label>Target amount ({currentUser?.base_currency ?? 'PKR'})<input name="target_amount" type="number" min="0.01" step="0.01" defaultValue={editingGoal?.target_amount ?? ''} required /></label>
                    <label>Already saved<input name="saved_amount" type="number" min="0" step="0.01" defaultValue={editingGoal?.saved_amount ?? '0'} required /></label>
                  </div>
                  <label>Target date (optional)<input name="target_date" type="date" defaultValue={editingGoal?.target_date ?? ''} /></label>
                </>
              )}
              {plannerError && <p className="auth-error">{plannerError}</p>}
              <button className="primary-button full-button" type="submit">{plannerDialog === 'budget' ? 'Save budget' : 'Save goal'}</button>
            </form>
          </div>
        </div>
      )}

      {showModal && (
        <div className="modal-backdrop" onMouseDown={() => setShowModal(false)}>
          <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-heading"><div><p className="eyebrow">{editingTransaction ? 'Update record' : 'New record'}</p><h2>{editingTransaction ? 'Edit transaction' : 'Add transaction'}</h2></div><button className="icon-button" aria-label="Close transaction dialog" onClick={() => { setShowModal(false); setEditingTransaction(null) }}><X size={18} /></button></div>
            <form onSubmit={saveTransaction}>
              <label>Transaction type
                <select name="type" defaultValue={editingTransaction?.type ?? 'expense'}><option value="expense">Expense</option><option value="income">Income</option></select>
              </label>
              <label>Description<input name="name" defaultValue={editingTransaction?.description ?? ''} placeholder="e.g. Carrefour" required /></label>
              <div className="form-row">
                <label>Amount<input name="amount" type="number" min="0.01" step="0.01" defaultValue={editingTransaction?.amount ?? ''} placeholder="0" required /></label>
                <label>Currency<select name="currency" defaultValue={editingTransaction?.currency ?? currentUser?.base_currency ?? 'PKR'}><option value="PKR">PKR</option><option value="USD">USD</option></select></label>
              </div>
              <div className="form-row">
                <label>Category<select name="category" defaultValue={editingTransaction?.category ?? 'Groceries'}><option>Groceries</option><option>Shopping</option><option>Transport</option><option>Bills</option><option>Entertainment</option><option>Income</option></select></label>
                <label>Date<input name="date" type="date" defaultValue={editingTransaction?.transaction_date ?? today} required /></label>
              </div>
              {transactionError && <p className="auth-error">{transactionError}</p>}
              <button className="primary-button full-button" type="submit">{editingTransaction ? 'Update transaction' : 'Save transaction'}</button>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}

export default App
