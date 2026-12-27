import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  FileText,
  Home,
  Pencil,
  PieChart as PieChartIcon,
  PiggyBank,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  WalletCards,
  X,
  Zap,
} from 'lucide-react'
import { useAutoAnimate } from '@formkit/auto-animate/react'
import { AnimatePresence, motion } from 'motion/react'
import { useLocation, useNavigate } from 'react-router-dom'
import './App.css'
import {
  api,
  type Budget,
  type CategoryBreakdown,
  type Currency,
  type DashboardSummary,
  type SavingGoal,
  type SpendingForecast,
  type Transaction,
  type TrendPoint,
  type User,
} from './lib/api'
import {
  formatCurrency,
  formatMonthLabel,
  formatTransactionDate,
  getTimeGreeting,
  getTodayIso,
  getUserInitials,
} from './lib/constants'
import AuthPage from './AuthPage'
import { AnimatedNumber, ProgressFill } from './components/Animated'
import { AssistantPanel, type AssistantMessage } from './components/AssistantPanel'
import {
  ChartColumnMark,
  MiniSparkline,
  TransactionIcon,
  TrendingUpMark,
} from './components/BrandIcons'
import { PlannerModal, ProfileSettingsModal, TransactionModal } from './components/Modals'

const AnalyticsSection = lazy(() => import('./components/AnalyticsSection'))

const navItems = [
  { label: 'Dashboard', icon: Home, target: 'dashboard' },
  { label: 'Transactions', icon: ReceiptText, target: 'transactions' },
  { label: 'Budgets', icon: CalendarDays, target: 'budgets' },
  { label: 'Goals', icon: Target, target: 'goals' },
  { label: 'Insights', icon: Activity, target: 'analytics' },
  { label: 'AI Assistant', icon: Sparkles, target: 'assistant' },
  { label: 'Reports', icon: FileText, target: 'reports' },
]

const statCardMotion = (index: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.4, delay: index * 0.07 } },
  whileHover: { y: -3, transition: { duration: 0.15 } },
})

const revealOnScroll = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.1 },
  transition: { duration: 0.45 },
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const today = useMemo(() => getTodayIso(), [])
  const currentCalendarMonth = today.slice(0, 7)

  const [activeNav, setActiveNav] = useState('Dashboard')
  const [selectedMonth, setSelectedMonth] = useState(currentCalendarMonth)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [showAllTransactions, setShowAllTransactions] = useState(false)
  const [showAllBudgets, setShowAllBudgets] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [assistantLoading, setAssistantLoading] = useState(false)
  const [assistantMessages, setAssistantMessages] = useState<AssistantMessage[]>([])
  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [authNotice, setAuthNotice] = useState('')
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [transactionError, setTransactionError] = useState('')
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [categories, setCategories] = useState<CategoryBreakdown[]>([])
  const [trends, setTrends] = useState<TrendPoint[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [goals, setGoals] = useState<SavingGoal[]>([])
  const [spendingForecast, setSpendingForecast] = useState<SpendingForecast | null>(null)
  const [plannerDialog, setPlannerDialog] = useState<'budget' | 'goal' | null>(null)
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null)
  const [editingGoal, setEditingGoal] = useState<SavingGoal | null>(null)
  const [plannerError, setPlannerError] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [settingsError, setSettingsError] = useState('')
  const [showNotifications, setShowNotifications] = useState(false)
  const [transactionListRef] = useAutoAnimate<HTMLDivElement>()
  const [goalListRef] = useAutoAnimate<HTMLDivElement>()
  const [budgetListRef] = useAutoAnimate<HTMLDivElement>()

  const displayMonth = formatMonthLabel(selectedMonth)
  const baseCurrency: Currency = summary?.base_currency ?? currentUser?.base_currency ?? 'PKR'

  const availableMonths = useMemo(() => {
    const months = new Set<string>([currentCalendarMonth, selectedMonth])
    for (const item of transactions) {
      months.add(item.transaction_date.slice(0, 7))
    }
    for (const budget of budgets) {
      months.add(budget.month)
    }
    return Array.from(months)
      .sort()
      .reverse()
      .map((value) => ({ value, label: formatMonthLabel(value) }))
  }, [budgets, currentCalendarMonth, selectedMonth, transactions])

  const visibleTransactions = useMemo(() => {
    const needle = searchQuery.trim().toLocaleLowerCase()
    if (!needle) return transactions
    return transactions.filter((item) =>
      `${item.description} ${item.category} ${item.transaction_date}`
        .toLocaleLowerCase()
        .includes(needle),
    )
  }, [searchQuery, transactions])

  const alertBudgets = useMemo(
    () => budgets.filter((item) => item.alert_status !== 'on_track'),
    [budgets],
  )

  const savingsRate =
    summary && Number(summary.income) > 0
      ? Math.max(0, (Number(summary.savings) / Number(summary.income)) * 100)
      : 0

  const resetFinancialState = useCallback(() => {
    setTransactions([])
    setSummary(null)
    setCategories([])
    setTrends([])
    setBudgets([])
    setGoals([])
    setSpendingForecast(null)
    setAssistantMessages([])
    setTransactionError('')
    setPlannerError('')
  }, [])

  function navigateTo(label: string, target?: string) {
    setActiveNav(label)
    const section = target ?? navItems.find((item) => item.label === label)?.target
    if (section) {
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  useEffect(() => {
    const token = localStorage.getItem('paisawise_token')
    if (token) {
      api
        .me()
        .then(setCurrentUser)
        .catch(() => localStorage.removeItem('paisawise_token'))
    }
  }, [])

  useEffect(() => {
    function onUnauthorized() {
      setCurrentUser(null)
      resetFinancialState()
      navigate('/login')
    }
    window.addEventListener('paisawise:unauthorized', onUnauthorized)
    return () => window.removeEventListener('paisawise:unauthorized', onUnauthorized)
  }, [navigate, resetFinancialState])

  const loadFinancialSnapshot = useCallback((month: string) => {
    return Promise.all([
      api.transactions(),
      api.dashboardSummary(month),
      api.categoryAnalytics(month),
      api.trendAnalytics(6),
      api.budgets(month),
      api.goals(),
      api.spendingForecast(6),
    ])
  }, [])

  const applyFinancialSnapshot = useCallback(
    ([
      records,
      nextSummary,
      nextCategories,
      nextTrends,
      nextBudgets,
      nextGoals,
      nextForecast,
    ]: Awaited<ReturnType<typeof loadFinancialSnapshot>>) => {
      setTransactions(records)
      setSummary(nextSummary)
      setCategories(nextCategories)
      setTrends(nextTrends)
      setBudgets(nextBudgets)
      setGoals(nextGoals)
      setSpendingForecast(nextForecast)
    },
    [],
  )

  const refreshFinancialData = useCallback(async () => {
    try {
      applyFinancialSnapshot(await loadFinancialSnapshot(selectedMonth))
    } catch (error) {
      setTransactionError(
        error instanceof Error ? error.message : 'Could not load financial data',
      )
    }
  }, [applyFinancialSnapshot, loadFinancialSnapshot, selectedMonth])

  useEffect(() => {
    if (!currentUser) {
      return
    }
    let active = true
    loadFinancialSnapshot(selectedMonth)
      .then((snapshot) => {
        if (active) applyFinancialSnapshot(snapshot)
      })
      .catch((error) => {
        if (active) {
          setTransactionError(
            error instanceof Error ? error.message : 'Could not load financial data',
          )
        }
      })
    return () => {
      active = false
    }
  }, [applyFinancialSnapshot, currentUser, loadFinancialSnapshot, selectedMonth])

  function openPlanner(mode: 'budget' | 'goal', budget: Budget | null = null, goal: SavingGoal | null = null) {
    if (!currentUser) {
      navigate('/login')
      return
    }
    setEditingBudget(budget)
    setEditingGoal(goal)
    setPlannerError('')
    setPlannerDialog(mode)
  }

  function closePlanner() {
    setPlannerDialog(null)
    setEditingBudget(null)
    setEditingGoal(null)
    setPlannerError('')
  }

  function openTransactionDialog(record: Transaction | null = null) {
    if (!currentUser) {
      navigate('/login')
      return
    }
    setEditingTransaction(record)
    setTransactionError('')
    setShowModal(true)
  }

  function closeTransactionDialog() {
    setShowModal(false)
    setEditingTransaction(null)
    setTransactionError('')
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
      await refreshFinancialData()
      closePlanner()
    } catch (error) {
      setPlannerError(error instanceof Error ? error.message : 'Could not save this item')
    }
  }

  async function removeBudget(budget: Budget) {
    setPlannerError('')
    try {
      await api.deleteBudget(budget.id)
      await refreshFinancialData()
    } catch (error) {
      setPlannerError(error instanceof Error ? error.message : 'Could not delete budget')
    }
  }

  async function removeGoal(goal: SavingGoal) {
    setPlannerError('')
    try {
      await api.deleteGoal(goal.id)
      await refreshFinancialData()
    } catch (error) {
      setPlannerError(error instanceof Error ? error.message : 'Could not delete saving goal')
    }
  }

  function logout() {
    localStorage.removeItem('paisawise_token')
    setCurrentUser(null)
    setAuthNotice('')
    setShowSettings(false)
    setShowNotifications(false)
    resetFinancialState()
  }

  async function saveTransaction(payload: {
    type: 'income' | 'expense'
    description: string
    amount: string
    currency: Currency
    category: string
    transaction_date: string
  }) {
    setTransactionError('')
    try {
      if (editingTransaction) {
        await api.updateTransaction(editingTransaction.id, payload)
      } else {
        await api.createTransaction(payload)
      }
      await refreshFinancialData()
      closeTransactionDialog()
    } catch (error) {
      setTransactionError(
        error instanceof Error ? error.message : 'Could not save transaction',
      )
    }
  }

  async function deleteTransaction(transaction: Transaction) {
    setTransactionError('')
    try {
      await api.deleteTransaction(transaction.id)
      await refreshFinancialData()
    } catch (error) {
      setTransactionError(
        error instanceof Error ? error.message : 'Could not delete transaction',
      )
    }
  }

  async function askAssistant(question: string) {
    setAssistantMessages((current) => [...current, { role: 'user', text: question }])
    setAssistantLoading(true)
    try {
      const result = await api.askAssistant(question)
      setAssistantMessages((current) => [...current, { role: 'assistant', text: result.answer }])
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'The AI assistant could not respond.'
      setAssistantMessages((current) => [...current, { role: 'assistant', text: message }])
    } finally {
      setAssistantLoading(false)
    }
  }

  async function handleSaveSettings(payload: { name: string; base_currency: Currency }) {
    setSettingsError('')
    try {
      const updated = await api.updateProfile(payload)
      setCurrentUser(updated)
      setShowSettings(false)
      setAuthNotice('Profile settings saved.')
      await refreshFinancialData()
    } catch (error) {
      setSettingsError(error instanceof Error ? error.message : 'Could not update settings')
    }
  }

  async function handleExportCsv() {
    if (!currentUser) {
      navigate('/login')
      return
    }
    try {
      await api.downloadTransactionReport()
    } catch (error) {
      setTransactionError(error instanceof Error ? error.message : 'Could not export report')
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

  const firstName = currentUser?.name.trim().split(/\s+/)[0]
  const greeting = firstName ? `${getTimeGreeting()}, ${firstName}!` : `${getTimeGreeting()}!`
  const formatBaseCurrency = (value: number) => formatCurrency(value, baseCurrency)
  const hasAnyRecords = transactions.length > 0 || budgets.length > 0 || goals.length > 0

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <ChartColumnMark />
          </div>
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

        <button
          className={activeNav === 'Settings' ? 'nav-item settings-link active' : 'nav-item settings-link'}
          onClick={() => {
            if (!currentUser) {
              navigate('/login')
              return
            }
            setActiveNav('Settings')
            setSettingsError('')
            setShowSettings(true)
          }}
        >
          <Settings size={18} strokeWidth={1.8} />
          <span>Settings</span>
        </button>

        <div className="sidebar-promo">
          <div className="promo-art">
            <PiggyBank size={38} strokeWidth={1.6} />
          </div>
          <strong>
            Save smarter
            <br />
            with PaisaWise
          </strong>
          <button onClick={() => openPlanner('goal')}>
            Set a goal <ArrowRight size={14} />
          </button>
        </div>

        <button className="profile-card" onClick={currentUser ? logout : () => navigate('/login')}>
          <div className="avatar">{getUserInitials(currentUser?.name)}</div>
          <div>
            <strong>{currentUser?.name ?? 'Guest account'}</strong>
            <span>{currentUser ? 'Sign out' : 'Sign in to sync'}</span>
          </div>
          <ChevronDown size={16} />
        </button>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand">
            <ChartColumnMark /> PaisaWise
          </div>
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
            <button
              type="button"
              className="currency-badge"
              onClick={() => {
                if (!currentUser) {
                  navigate('/login')
                  return
                }
                setSettingsError('')
                setShowSettings(true)
              }}
              title="Currency settings"
            >
              <span aria-hidden="true">◉</span> {baseCurrency}
              <ChevronDown size={13} />
            </button>

            <div className="notification-menu">
              <button
                type="button"
                className="icon-button notification-button"
                aria-label="Notifications"
                aria-expanded={showNotifications}
                onClick={() => setShowNotifications((open) => !open)}
              >
                <Bell size={18} />
                {alertBudgets.length > 0 && (
                  <span className="notification-dot" aria-hidden="true" />
                )}
              </button>
              {showNotifications && (
                <div className="notification-popover" role="region" aria-label="Budget alerts">
                  <strong>Budget alerts</strong>
                  {alertBudgets.length === 0 ? (
                    <p>All budgets for {displayMonth} are on track.</p>
                  ) : (
                    alertBudgets.map((budget) => (
                      <div key={budget.id} className="notification-item">
                        <span>{budget.category}</span>
                        <small>
                          {budget.alert_status === 'exceeded'
                            ? `Exceeded (${budget.percent_used}% used)`
                            : `Approaching limit (${budget.percent_used}% used)`}
                        </small>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {currentUser ? (
              <button className="user-button user-profile" onClick={logout} title="Sign out">
                <span className="avatar">{getUserInitials(currentUser.name)}</span>
                <span>{firstName}</span>
                <ChevronDown size={14} />
              </button>
            ) : (
              <button className="secondary-button" onClick={() => navigate('/login')}>
                Sign in
              </button>
            )}
          </div>
        </header>

        <div className="page" id="dashboard">
          {authNotice && (
            <div className="auth-success" role="status">
              <Check size={17} />
              <span>{authNotice}</span>
              <button aria-label="Dismiss welcome message" onClick={() => setAuthNotice('')}>
                <X size={15} />
              </button>
            </div>
          )}
          {transactionError && <p className="planner-error page-error">{transactionError}</p>}
          <div className="dashboard-layout">
            <div className="dashboard-main">
              <section className="intro-row">
                <div className="page-heading">
                  <p className="eyebrow">{displayMonth}</p>
                  <h1>{greeting}</h1>
                  <p className="welcome-copy">
                    {currentUser
                      ? `Here's your financial overview for ${displayMonth}`
                      : 'Sign in to record transactions, plan budgets, and track savings goals.'}
                  </p>
                </div>
                <div className="insight-banner">
                  <span className="insight-sparkle">
                    <Sparkles size={21} />
                  </span>
                  <div>
                    <strong>
                      {savingsRate > 0
                        ? 'You’re building a saving habit!'
                        : 'Your financial overview, at a glance'}
                    </strong>
                    <span>
                      {savingsRate > 0
                        ? `You saved ${savingsRate.toFixed(0)}% of recorded income in ${displayMonth}.`
                        : 'Add activity to see your monthly savings insights.'}
                    </span>
                  </div>
                  <TrendingUpMark />
                </div>
              </section>

              <section className="stat-grid" aria-label="Financial summary">
                <motion.article className="stat-card income-card" {...statCardMotion(0)}>
                  <div className="stat-heading">
                    <span>Total income</span>
                    <span className="card-icon mint">
                      <WalletCards size={18} />
                    </span>
                  </div>
                  <strong>
                    <AnimatedNumber value={Number(summary?.income ?? 0)} format={formatBaseCurrency} />
                  </strong>
                  <div className="trend positive">
                    <ArrowUpRight size={14} /> {displayMonth}
                  </div>
                  <MiniSparkline color="#12b890" />
                </motion.article>
                <motion.article className="stat-card expense-card" {...statCardMotion(1)}>
                  <div className="stat-heading">
                    <span>Total expenses</span>
                    <span className="card-icon rose">
                      <ShoppingCart size={18} />
                    </span>
                  </div>
                  <strong>
                    <AnimatedNumber value={Number(summary?.expenses ?? 0)} format={formatBaseCurrency} />
                  </strong>
                  <div className="trend expense-trend">
                    <ArrowDownRight size={14} /> {displayMonth}
                  </div>
                  <MiniSparkline color="#ff7192" />
                </motion.article>
                <motion.article className="stat-card savings-card" {...statCardMotion(2)}>
                  <div className="stat-heading">
                    <span>Savings</span>
                    <span className="card-icon lilac">
                      <Target size={18} />
                    </span>
                  </div>
                  <strong>
                    <AnimatedNumber value={Number(summary?.savings ?? 0)} format={formatBaseCurrency} />
                  </strong>
                  <div className="trend positive">
                    <ArrowUpRight size={14} /> {displayMonth}
                  </div>
                  <MiniSparkline color="#9b6cff" />
                </motion.article>
              </section>

              <Suspense
                fallback={
                  <section className="analytics-grid" id="analytics">
                    <article className="panel spending-panel">
                      <div className="chart-empty">Loading charts...</div>
                    </article>
                    <article className="panel trend-panel">
                      <div className="chart-empty">Loading trends...</div>
                    </article>
                  </section>
                }
              >
                <AnalyticsSection
                  categories={categories}
                  trends={trends}
                  summary={summary}
                  baseCurrency={baseCurrency}
                  selectedMonth={selectedMonth}
                  availableMonths={availableMonths}
                  onMonthChange={setSelectedMonth}
                />
              </Suspense>

              <section className="bottom-grid">
                <motion.article
                  className={`panel transactions-panel ${showAllTransactions ? 'show-all-transactions' : ''}`}
                  id="transactions"
                  {...revealOnScroll}
                >
                  <div className="panel-heading">
                    <div>
                      <h2>Recent transactions</h2>
                      <p>Your latest activity</p>
                    </div>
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
                  <div className="transaction-table" ref={transactionListRef}>
                    {visibleTransactions.length === 0 ? (
                      <p className="empty-planner">
                        {searchQuery
                          ? 'No transactions match your search.'
                          : 'Your recent transactions will appear here.'}
                      </p>
                    ) : (
                      visibleTransactions
                        .slice(0, showAllTransactions ? visibleTransactions.length : 5)
                        .map((item) => (
                          <div className="transaction-row" key={item.id}>
                            <div
                              className={`transaction-icon ${item.type === 'income' ? 'transaction-income' : ''}`}
                            >
                              <TransactionIcon category={item.category} type={item.type} />
                            </div>
                            <div className="transaction-name">
                              <strong>{item.description}</strong>
                              <span>{item.category}</span>
                            </div>
                            <span className="transaction-date">
                              {formatTransactionDate(item.transaction_date)}
                            </span>
                            <strong
                              className={
                                item.type === 'income' ? 'amount income' : 'amount expense-amount'
                              }
                            >
                              {item.type === 'income' ? '+' : '-'}
                              {formatCurrency(item.amount_in_base_currency, baseCurrency)}
                            </strong>
                            <div className="transaction-actions">
                              <button
                                className="row-action"
                                aria-label={`Edit ${item.description}`}
                                onClick={() => openTransactionDialog(item)}
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                className="row-action"
                                aria-label={`Delete ${item.description}`}
                                onClick={() => deleteTransaction(item)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                  </div>
                </motion.article>

                <motion.article className="panel goals-panel" id="goals" {...revealOnScroll}>
                  <div className="panel-heading">
                    <div>
                      <h2>
                        <Target size={17} /> Your goals
                      </h2>
                      <p>
                        {goals.length} active {goals.length === 1 ? 'goal' : 'goals'}
                      </p>
                    </div>
                    <button className="text-button" onClick={() => openPlanner('goal')}>
                      <Plus size={14} /> Add goal
                    </button>
                  </div>
                  <div ref={goalListRef}>
                    {goals.length === 0 ? (
                      <p className="empty-planner">Create a goal to start tracking your savings.</p>
                    ) : (
                      goals.map((goal) => (
                        <div className="goal" key={goal.id}>
                          <div className="goal-top">
                            <div className="goal-icon purple">
                              <Target size={17} />
                            </div>
                            <div className="goal-copy">
                              <strong>{goal.name}</strong>
                              <span>
                                {formatCurrency(goal.saved_amount, goal.currency)} /{' '}
                                {formatCurrency(goal.target_amount, goal.currency)}
                              </span>
                            </div>
                            <span className="goal-percent">
                              {Math.round(Number(goal.percent_complete))}%
                            </span>
                            <div className="planner-item-actions">
                              <button
                                className="row-action"
                                aria-label={`Edit ${goal.name} goal`}
                                onClick={() => openPlanner('goal', null, goal)}
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                className="row-action"
                                aria-label={`Delete ${goal.name} goal`}
                                onClick={() => removeGoal(goal)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                          <div className="progress purple-progress">
                            <ProgressFill percent={Number(goal.percent_complete)} />
                          </div>
                          {goal.target_date && (
                            <small className="goal-date">
                              Target {formatTransactionDate(goal.target_date)}
                            </small>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </motion.article>

                <motion.article className="panel quick-actions" id="reports" {...revealOnScroll}>
                  <div className="panel-heading">
                    <h2>
                      <Zap size={17} /> Quick actions &amp; reports
                    </h2>
                  </div>
                  <button onClick={() => openTransactionDialog(null)}>
                    <Plus size={17} /> Add transaction
                  </button>
                  <button onClick={() => openPlanner('budget')}>
                    <CalendarDays size={17} /> Set budget
                  </button>
                  <button onClick={() => openPlanner('goal')}>
                    <Target size={17} /> Create goal
                  </button>
                  <button onClick={() => navigateTo('Insights')}>
                    <PieChartIcon size={17} /> View insights
                  </button>
                  <button onClick={handleExportCsv}>
                    <FileText size={17} /> Download CSV report
                  </button>
                </motion.article>
              </section>

              {spendingForecast && spendingForecast.lookback_months > 0 && (
                <section className="panel forecast-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>
                        <TrendingUp size={17} /> Next-month spending estimate
                      </h2>
                      <p>
                        Based on your last {spendingForecast.lookback_months} recorded expense
                        months
                      </p>
                    </div>
                    <strong>
                      {formatCurrency(spendingForecast.predicted_expense, baseCurrency)}
                    </strong>
                  </div>
                  <small>{spendingForecast.note}</small>
                </section>
              )}

              <motion.section className="panel budget-panel" id="budgets" {...revealOnScroll}>
                <div className="panel-heading">
                  <div>
                    <h2>
                      <CalendarDays size={17} /> Monthly budgets
                    </h2>
                    <p>Spending limits for {displayMonth}</p>
                  </div>
                  <div className="planner-item-actions">
                    {budgets.length > 4 && (
                      <button
                        className="text-button"
                        onClick={() => setShowAllBudgets((current) => !current)}
                      >
                        {showAllBudgets ? 'Show fewer' : `View all (${budgets.length})`}
                      </button>
                    )}
                    <button className="text-button" onClick={() => openPlanner('budget')}>
                      <Plus size={14} /> Add budget
                    </button>
                  </div>
                </div>
                {budgets.length === 0 ? (
                  <p className="empty-planner">No budgets set for {displayMonth} yet.</p>
                ) : (
                  <div className="budgets-grid" ref={budgetListRef}>
                    {budgets
                      .slice(0, showAllBudgets ? budgets.length : 4)
                      .map((budget) => (
                        <div className="planner-item" key={budget.id}>
                          <div className="planner-item-heading">
                            <div>
                              <strong>{budget.category}</strong>
                              <span>
                                {formatCurrency(budget.spent_amount, budget.currency)} of{' '}
                                {formatCurrency(budget.limit_amount, budget.currency)}
                              </span>
                            </div>
                            <div className="planner-item-actions">
                              <span className={`alert-pill ${budget.alert_status}`}>
                                {budget.alert_status === 'exceeded'
                                  ? 'Over budget'
                                  : budget.alert_status === 'approaching'
                                    ? 'Nearly there'
                                    : 'On track'}
                              </span>
                              <button
                                className="row-action"
                                aria-label={`Edit ${budget.category} budget`}
                                onClick={() => openPlanner('budget', budget)}
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                className="row-action"
                                aria-label={`Delete ${budget.category} budget`}
                                onClick={() => removeBudget(budget)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                          <div className="progress">
                            <ProgressFill
                              className={budget.alert_status === 'exceeded' ? 'over-budget' : ''}
                              percent={Number(budget.percent_used)}
                            />
                          </div>
                          <small className="remaining-label">
                            {formatCurrency(budget.remaining_amount, budget.currency)} remaining
                          </small>
                        </div>
                      ))}
                  </div>
                )}
                {plannerError && <p className="planner-error">{plannerError}</p>}
              </motion.section>
            </div>

            <AssistantPanel
              categories={categories}
              messages={assistantMessages}
              loading={assistantLoading}
              isAuthenticated={Boolean(currentUser)}
              onAsk={askAssistant}
              onRequireAuth={() => navigate('/login')}
            />
          </div>
        </div>
      </main>

      <AnimatePresence>
        {plannerDialog && (
          <PlannerModal
            key="planner"
            mode={plannerDialog}
            editingBudget={editingBudget}
            editingGoal={editingGoal}
            currentMonth={selectedMonth}
            baseCurrency={baseCurrency}
            error={plannerError}
            onClose={closePlanner}
            onSubmit={savePlannerRecord}
          />
        )}

        {showModal && (
          <TransactionModal
            key="transaction"
            editingTransaction={editingTransaction}
            defaultCurrency={baseCurrency}
            today={today}
            error={transactionError}
            onClose={closeTransactionDialog}
            onSave={saveTransaction}
          />
        )}

        {showSettings && currentUser && (
          <ProfileSettingsModal
            key="settings"
            user={currentUser}
            hasRecords={hasAnyRecords}
            error={settingsError}
            onClose={() => setShowSettings(false)}
            onSave={handleSaveSettings}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
