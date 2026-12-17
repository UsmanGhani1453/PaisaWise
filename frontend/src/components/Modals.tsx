import { useState } from 'react'
import { X } from 'lucide-react'
import type { Budget, Currency, SavingGoal, Transaction, User } from '../lib/api'
import { EXPENSE_CATEGORIES } from '../lib/constants'

type TransactionModalProps = {
  editingTransaction: Transaction | null
  defaultCurrency: Currency
  today: string
  error: string
  onClose: () => void
  onSave: (payload: {
    type: 'income' | 'expense'
    description: string
    amount: string
    currency: Currency
    category: string
    transaction_date: string
  }) => Promise<void>
}

export function TransactionModal({
  editingTransaction,
  defaultCurrency,
  today,
  error,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [txType, setTxType] = useState<'income' | 'expense'>(
    editingTransaction?.type ?? 'expense',
  )
  const categoryOptions =
    editingTransaction &&
    editingTransaction.type === 'expense' &&
    !EXPENSE_CATEGORIES.includes(editingTransaction.category as (typeof EXPENSE_CATEGORIES)[number])
      ? [editingTransaction.category, ...EXPENSE_CATEGORIES]
      : EXPENSE_CATEGORIES

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const description = String(form.get('name')).trim()
    const amount = Number(form.get('amount'))
    if (!description || !amount || amount <= 0) return
    await onSave({
      type: txType,
      description,
      amount: amount.toFixed(2),
      currency: String(form.get('currency')) as Currency,
      category: txType === 'income' ? 'Income' : String(form.get('category')),
      transaction_date: String(form.get('date')),
    })
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">{editingTransaction ? 'Update record' : 'New record'}</p>
            <h2>{editingTransaction ? 'Edit transaction' : 'Add transaction'}</h2>
          </div>
          <button className="icon-button" aria-label="Close transaction dialog" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <label>
            Transaction type
            <select
              name="type"
              value={txType}
              onChange={(event) => setTxType(event.target.value as 'income' | 'expense')}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label>
            Description
            <input
              name="name"
              defaultValue={editingTransaction?.description ?? ''}
              placeholder="e.g. Carrefour"
              required
            />
          </label>
          <div className="form-row">
            <label>
              Amount
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                defaultValue={editingTransaction?.amount ?? ''}
                placeholder="0"
                required
              />
            </label>
            <label>
              Currency
              <select
                name="currency"
                defaultValue={editingTransaction?.currency ?? defaultCurrency}
              >
                <option value="PKR">PKR</option>
                <option value="USD">USD</option>
              </select>
            </label>
          </div>
          <div className="form-row">
            {txType === 'expense' ? (
              <label>
                Category
                <select
                  name="category"
                  defaultValue={
                    editingTransaction?.type === 'expense'
                      ? editingTransaction.category
                      : EXPENSE_CATEGORIES[0]
                  }
                >
                  {categoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label>
                Category
                <input value="Income" disabled aria-label="Income category" />
              </label>
            )}
            <label>
              Date
              <input
                name="date"
                type="date"
                defaultValue={editingTransaction?.transaction_date ?? today}
                required
              />
            </label>
          </div>
          {error && <p className="auth-error">{error}</p>}
          <button className="primary-button full-button" type="submit">
            {editingTransaction ? 'Update transaction' : 'Save transaction'}
          </button>
        </form>
      </div>
    </div>
  )
}

type PlannerModalProps = {
  mode: 'budget' | 'goal'
  editingBudget: Budget | null
  editingGoal: SavingGoal | null
  currentMonth: string
  baseCurrency: Currency
  error: string
  onClose: () => void
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => Promise<void>
}

export function PlannerModal({
  mode,
  editingBudget,
  editingGoal,
  currentMonth,
  baseCurrency,
  error,
  onClose,
  onSubmit,
}: PlannerModalProps) {
  const categoryOptions =
    editingBudget &&
    !EXPENSE_CATEGORIES.includes(editingBudget.category as (typeof EXPENSE_CATEGORIES)[number])
      ? [editingBudget.category, ...EXPENSE_CATEGORIES]
      : EXPENSE_CATEGORIES

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">
              {mode === 'budget' ? 'Plan your spending' : 'Build your savings'}
            </p>
            <h2>
              {mode === 'budget'
                ? editingBudget
                  ? 'Edit budget'
                  : 'Create budget'
                : editingGoal
                  ? 'Update saving goal'
                  : 'Create saving goal'}
            </h2>
          </div>
          <button className="icon-button" aria-label="Close planner dialog" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={onSubmit}>
          {mode === 'budget' ? (
            <>
              {!editingBudget && (
                <label>
                  Budget month
                  <input name="month" type="month" defaultValue={currentMonth} required />
                </label>
              )}
              <label>
                Category
                <select name="category" defaultValue={editingBudget?.category ?? EXPENSE_CATEGORIES[0]}>
                  {categoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Monthly limit ({baseCurrency})
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  defaultValue={editingBudget?.limit_amount ?? ''}
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Goal name
                <input
                  name="name"
                  defaultValue={editingGoal?.name ?? ''}
                  placeholder="e.g. Emergency fund"
                  required
                />
              </label>
              <div className="form-row">
                <label>
                  Target amount ({baseCurrency})
                  <input
                    name="target_amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    defaultValue={editingGoal?.target_amount ?? ''}
                    required
                  />
                </label>
                <label>
                  Already saved
                  <input
                    name="saved_amount"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={editingGoal?.saved_amount ?? '0'}
                    required
                  />
                </label>
              </div>
              <label>
                Target date (optional)
                <input
                  name="target_date"
                  type="date"
                  defaultValue={editingGoal?.target_date ?? ''}
                />
              </label>
            </>
          )}
          {error && <p className="auth-error">{error}</p>}
          <button className="primary-button full-button" type="submit">
            {mode === 'budget' ? 'Save budget' : 'Save goal'}
          </button>
        </form>
      </div>
    </div>
  )
}

type ProfileSettingsModalProps = {
  user: User
  hasRecords: boolean
  error: string
  onClose: () => void
  onSave: (payload: { name: string; base_currency: Currency }) => Promise<void>
}

export function ProfileSettingsModal({
  user,
  hasRecords,
  error,
  onClose,
  onSave,
}: ProfileSettingsModalProps) {
  const [name, setName] = useState(user.name)
  const [currency, setCurrency] = useState<Currency>(user.base_currency)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave({ name: name.trim(), base_currency: currency })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <p className="eyebrow">Account preferences</p>
            <h2>Settings</h2>
          </div>
          <button className="icon-button" aria-label="Close settings dialog" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <label>
            Full name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              minLength={2}
              maxLength={100}
              required
            />
          </label>
          <label>
            Email address
            <input value={user.email} disabled />
          </label>
          <label>
            Base currency
            <select
              value={currency}
              onChange={(event) => setCurrency(event.target.value as Currency)}
              disabled={hasRecords}
            >
              <option value="PKR">PKR — Pakistani Rupee</option>
              <option value="USD">USD — US Dollar</option>
            </select>
            {hasRecords && (
              <small className="field-hint">
                Base currency is locked once transactions, budgets, or goals exist.
              </small>
            )}
          </label>
          {error && <p className="auth-error">{error}</p>}
          <button className="primary-button full-button" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </div>
    </div>
  )
}
