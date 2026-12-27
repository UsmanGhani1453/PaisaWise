import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ShieldCheck, Sparkles, WalletCards } from 'lucide-react'
import { motion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { api, type Currency, type User } from './lib/api'
import { ChartColumnMark } from './components/BrandIcons'

type AuthPageProps = {
  mode: 'login' | 'signup'
  onAuthenticated: (user: User, notice?: string) => void
}

function AuthPage({ mode, onAuthenticated }: AuthPageProps) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [currency, setCurrency] = useState<Currency>('PKR')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isSignup = mode === 'signup'

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      let notice: string | undefined
      if (isSignup) {
        const registration = await api.register({
          name,
          email,
          password,
          base_currency: currency,
        })
        notice = registration.welcome_email_queued
          ? `Your account is ready. A welcome email is on its way to ${registration.email}.`
          : 'Your account is ready, but the welcome email could not be sent. Please check the email service configuration.'
      }

      const result = await api.login(email, password)
      localStorage.setItem('paisawise_token', result.access_token)
      const user = await api.me()
      onAuthenticated(user, notice)
      navigate('/', { replace: true })
    } catch (submitError) {
      localStorage.removeItem('paisawise_token')
      setError(submitError instanceof Error ? submitError.message : 'Could not complete sign in')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-showcase">
        <button className="auth-brand" onClick={() => navigate('/')}>
          <span className="auth-brand-mark">
            <ChartColumnMark />
          </span>
          PaisaWise
        </button>

        <div className="showcase-content">
          <span className="showcase-kicker">
            <Sparkles size={14} /> YOUR MONEY, WITH A PLAN
          </span>
          <h1>
            Small steps today.
            <br />
            <span>More freedom tomorrow.</span>
          </h1>
          <p>
            Bring your spending, budgets, and savings goals together in one calm, clear space.
          </p>

          <motion.div
            className="showcase-card"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          >
            <div className="showcase-card-heading">
              <span>
                <WalletCards size={17} />
              </span>
              <div>
                <strong>Your financial picture</strong>
                <small>A little more clarity, every day</small>
              </div>
            </div>
            <div className="showcase-graph" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <svg viewBox="0 0 360 92" preserveAspectRatio="none">
                <motion.path
                  d="M2 76c26-3 31-31 60-27s34 28 62 12 27-32 58-19 34 31 58 16 32-35 60-21 34 14 58-24"
                  initial={{ clipPath: 'inset(-10% 100% -10% 0%)' }}
                  animate={{ clipPath: 'inset(-10% 0% -10% 0%)' }}
                  transition={{ duration: 0.8, delay: 0.3, ease: 'easeInOut' }}
                />
              </svg>
            </div>
            <div className="showcase-card-footer">
              <span>
                <Check size={13} /> Spending overview
              </span>
              <span>
                <Check size={13} /> Saving goals
              </span>
            </div>
          </motion.div>
        </div>

        <div className="showcase-footnote">
          <ShieldCheck size={14} /> Your finances stay yours. You control your account and data.
        </div>
        <div className="showcase-orb orb-one" />
        <div className="showcase-orb orb-two" />
      </section>

      <section className="auth-form-side">
        <button className="auth-back" onClick={() => navigate('/')}>
          <ArrowLeft size={15} /> Back to dashboard
        </button>
        <div className="auth-form-card">
          <p className="auth-overline">{isSignup ? 'GET STARTED' : 'WELCOME BACK'}</p>
          <h2>{isSignup ? 'Create your account' : 'Sign in to PaisaWise'}</h2>
          <p className="auth-description">
            {isSignup
              ? 'Start building healthier money habits, one step at a time.'
              : 'Your financial overview is just a sign in away.'}
          </p>

          <form onSubmit={submit} className="auth-form-fields">
            {isSignup && (
              <label>
                Full name
                <input
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </label>
            )}
            <label>
              Email address
              <input
                autoComplete="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <label>
              Password
              <input
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isSignup ? 'At least 8 characters' : 'Enter your password'}
                minLength={isSignup ? 8 : undefined}
                required
              />
            </label>
            {isSignup && (
              <label>
                Preferred currency
                <select
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value as Currency)}
                >
                  <option value="PKR">PKR — Pakistani Rupee</option>
                  <option value="USD">USD — US Dollar</option>
                </select>
              </label>
            )}
            {error && (
              <p className="auth-page-error" role="alert">
                {error}
              </p>
            )}
            <button className="auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? isSignup
                  ? 'Creating account...'
                  : 'Signing in...'
                : isSignup
                  ? 'Create account'
                  : 'Sign in'}
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>

          <p className="auth-switch">
            {isSignup ? 'Already have an account?' : 'New to PaisaWise?'}
            <button onClick={() => navigate(isSignup ? '/login' : '/signup')}>
              {isSignup ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </div>
        <p className="auth-legal">By continuing, you agree to use PaisaWise responsibly.</p>
      </section>
    </main>
  )
}

export default AuthPage
