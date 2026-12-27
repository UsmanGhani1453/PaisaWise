import { useState } from 'react'
import { Check, Send, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import type { CategoryBreakdown } from '../lib/api'

export type AssistantMessage = {
  role: 'user' | 'assistant'
  text: string
}

type AssistantPanelProps = {
  categories: CategoryBreakdown[]
  messages: AssistantMessage[]
  loading: boolean
  isAuthenticated: boolean
  onAsk: (question: string) => Promise<void>
  onRequireAuth: () => void
}

export function AssistantPanel({
  categories,
  messages,
  loading,
  isAuthenticated,
  onAsk,
  onRequireAuth,
}: AssistantPanelProps) {
  const [query, setQuery] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = query.trim()
    if (!question || loading) return
    if (!isAuthenticated) {
      onRequireAuth()
      return
    }
    setQuery('')
    await onAsk(question)
  }

  async function handleQuickPrompt(prompt: string) {
    if (loading) return
    if (!isAuthenticated) {
      onRequireAuth()
      return
    }
    await onAsk(prompt)
  }

  return (
    <aside className="assistant-panel panel" id="assistant">
      <div className="assistant-heading">
        <div>
          <span className="assistant-avatar">
            <Sparkles size={17} />
          </span>
          <div>
            <strong>AI Financial Assistant</strong>
            <small>Personalized spending companion</small>
          </div>
        </div>
      </div>
      <div className="assistant-body">
        <div className="assistant-tip">
          <div className="tip-heading">
            <Sparkles size={15} />
            <strong>Ideas to try</strong>
          </div>
          <p>
            <Check size={14} /> Review your top spending categories each week.
          </p>
          <p>
            <Check size={14} /> Set a monthly savings goal that fits your income.
          </p>
          <p>
            <Check size={14} /> Track expenses to spot changes over time.
          </p>
          {categories[0] && (
            <div className="assistant-insight">
              Your highest recorded expense category this month is{' '}
              <strong>{categories[0].category}</strong>.
            </div>
          )}
        </div>

        {messages.length > 0 && (
          <div className="assistant-thread" aria-live="polite">
            {messages.map((item, index) => (
              <motion.div
                key={`${item.role}-${index}`}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
                className={
                  item.role === 'user' ? 'assistant-user-message' : 'assistant-reply-message'
                }
              >
                {item.text}
              </motion.div>
            ))}
          </div>
        )}

        {loading && (
          <div className="assistant-reply-message" role="status">
            Thinking about your finances...
          </div>
        )}

        <p className="assistant-footnote">
          Suggestions are general and based on the information you enter.
        </p>
      </div>
      <div className="assistant-suggestions">
        <button type="button" onClick={() => handleQuickPrompt('Summarize my spending this month')}>
          Summarize spending
        </button>
        <button type="button" onClick={() => handleQuickPrompt('How are my goals progressing?')}>
          Review my goals
        </button>
      </div>
      <form className="assistant-form" onSubmit={handleSubmit}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ask about your finances..."
          aria-label="Ask the financial assistant"
          disabled={loading}
        />
        <button type="submit" aria-label="Send" disabled={loading}>
          <Send size={16} />
        </button>
      </form>
    </aside>
  )
}
