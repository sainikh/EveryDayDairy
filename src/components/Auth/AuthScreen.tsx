import { useState, type FormEvent } from 'react'
import { BookOpen, Loader2, AlertCircle, CheckCircle2, HardDrive } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

export default function AuthScreen() {
  const {
    loading,
    error,
    isConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    continueInLocalMode,
    clearError,
  } = useAuthStore()

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [confirmationSent, setConfirmationSent] = useState(false)

  const supabaseReady = isConfigured()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setConfirmationSent(false)
    if (mode === 'signin') {
      await signInWithEmail(email, password)
    } else {
      const needsConfirmation = await signUpWithEmail(email, password, displayName)
      if (needsConfirmation) {
        setConfirmationSent(true)
      }
    }
  }

  return (
    <div className="min-h-full w-full flex items-center justify-center p-4 bg-[var(--color-surface)] overflow-y-auto">
      <div className="app-card w-full max-w-md rounded-2xl bg-[var(--color-bg)] p-6 sm:p-8">
        {/* ── Brand Header ── */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[var(--color-primary-bg)] text-[var(--color-primary)] mb-3">
            <BookOpen size={26} />
          </div>
          <h1 className="font-display text-3xl font-semibold text-[var(--color-primary)]">EveryDay Diary</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            Your private daily journal, synced securely to your account.
          </p>
        </div>

        {/* ── Missing Env Notice ── */}
        {!supabaseReady && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-xs text-[var(--color-warning)]">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
            <span>
              Supabase environment variables (<code>VITE_SUPABASE_URL</code>,{' '}
              <code>VITE_SUPABASE_ANON_KEY</code>) are not configured yet. You can still use Local Mode below.
            </span>
          </div>
        )}

        {/* ── Error Banner ── */}
        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger)]">
            <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
            <span className="flex-1">{error}</span>
          </div>
        )}

        {/* ── Email Confirmation Notice ── */}
        {confirmationSent && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success-bg)] p-3 text-xs text-[var(--color-success)]">
            <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5" />
            <span>Check your inbox to confirm your email address, then sign in.</span>
          </div>
        )}

        {/* ── Google OAuth Button ── */}
        <button
          type="button"
          disabled={loading || !supabaseReady}
          onClick={() => void signInWithGoogle()}
          className="w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] hover:bg-[var(--color-surface-hover)] text-sm font-medium text-[var(--color-text)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : <GoogleIcon />}
          <span>Continue with Google</span>
        </button>

        {/* ── Divider ── */}
        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[var(--color-border)]" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-[var(--color-bg)] px-2 text-[var(--color-text-secondary)]">
              or with email
            </span>
          </div>
        </div>

        {/* ── Email / Password Form ── */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <label htmlFor="display-name" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                Name
              </label>
              <input
                id="display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                clearError()
                setEmail(e.target.value)
              }}
              placeholder="you@example.com"
              className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => {
                clearError()
                setPassword(e.target.value)
              }}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !supabaseReady}
            className="w-full py-2.5 rounded-xl bg-[var(--color-primary)] text-[var(--color-on-primary)] text-sm font-medium hover:brightness-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* ── Mode Toggle ── */}
        <p className="text-center text-xs text-[var(--color-text-secondary)] mt-4">
          {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={() => {
              clearError()
              setConfirmationSent(false)
              setMode(mode === 'signin' ? 'signup' : 'signin')
            }}
            className="text-[var(--color-primary)] font-medium hover:underline"
          >
            {mode === 'signin' ? 'Sign up' : 'Sign in'}
          </button>
        </p>

        {/* ── Local Mode Option ── */}
        <div className="mt-5 pt-4 border-t border-[var(--color-border)]">
          <button
            type="button"
            onClick={continueInLocalMode}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] transition-colors"
          >
            <HardDrive size={14} />
            <span>Continue locally without an account</span>
          </button>
        </div>
      </div>
    </div>
  )
}
