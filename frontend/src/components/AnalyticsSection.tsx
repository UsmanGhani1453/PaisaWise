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
import { PieChart as PieChartIcon } from 'lucide-react'
import type { CategoryBreakdown, Currency, DashboardSummary, TrendPoint } from '../lib/api'
import { CATEGORY_COLORS, formatCurrency } from '../lib/constants'

type AnalyticsSectionProps = {
  categories: CategoryBreakdown[]
  trends: TrendPoint[]
  summary: DashboardSummary | null
  baseCurrency: Currency
  selectedMonth: string
  availableMonths: { value: string; label: string }[]
  onMonthChange: (month: string) => void
}

// The API sends amounts as strings, but the pie chart only draws numbers.
// Defined here so the chart gets the same function on every render.
const getCategoryAmount = (item: CategoryBreakdown) => Number(item.amount)

export default function AnalyticsSection({
  categories,
  trends,
  summary,
  baseCurrency,
  selectedMonth,
  availableMonths,
  onMonthChange,
}: AnalyticsSectionProps) {
  const categoryTotals = categories.reduce((total, category) => total + Number(category.amount), 0)

  return (
    <section className="analytics-grid" id="analytics">
      <article className="panel spending-panel">
        <div className="panel-heading">
          <div>
            <h2>
              <PieChartIcon size={17} /> Spending overview
            </h2>
            <p>Expense categories for the selected month</p>
          </div>
          <label className="period-select-wrap">
            <span className="sr-only">Selected month</span>
            <select
              className="period-select"
              aria-label="Selected month"
              value={selectedMonth}
              onChange={(event) => onMonthChange(event.target.value)}
            >
              {availableMonths.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {categories.length === 0 ? (
          <div className="chart-empty">Add an expense to see your spending breakdown.</div>
        ) : (
          <div className="spending-content">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsPieChart>
                  <Pie
                    data={categories}
                    dataKey={getCategoryAmount}
                    nameKey="category"
                    innerRadius="62%"
                    outerRadius="88%"
                    paddingAngle={2}
                    stroke="none"
                  >
                    {categories.map((item, index) => (
                      <Cell
                        key={item.category}
                        fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value), baseCurrency)}
                    wrapperStyle={{ zIndex: 1 }}
                  />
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
                  <div className="category-label">
                    <i style={{ background: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }} />
                    {item.category}
                  </div>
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
          <div>
            <h2>Monthly trend</h2>
            <p>Income and expenses over time</p>
          </div>
          <div className="legend">
            <span>
              <i className="dot income-dot" />
              Income
            </span>
            <span>
              <i className="dot expense-dot" />
              Expenses
            </span>
          </div>
        </div>
        <div className="trend-chart">
          {trends.length === 0 ? (
            <div className="chart-empty">
              Your monthly trend will appear when you add transactions.
            </div>
          ) : (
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
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#929aaa', fontSize: 10 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#929aaa', fontSize: 10 }}
                  tickFormatter={(value) => `${value / 1000}k`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value), baseCurrency)}
                  contentStyle={{
                    borderRadius: 10,
                    border: '1px solid #edf0f5',
                    boxShadow: '0 8px 24px rgba(30,38,60,.08)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="income"
                  name="Income"
                  stroke="#10b98d"
                  strokeWidth={2.2}
                  fill="url(#incomeFill)"
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Expenses"
                  stroke="#ad53ed"
                  strokeWidth={2.2}
                  fill="url(#expenseFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </article>
    </section>
  )
}
