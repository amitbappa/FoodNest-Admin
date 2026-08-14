import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function LoginPage() {
  const { session, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const location = useLocation()
  if (session) return <Navigate to="/" replace />

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!email.trim() || !password || submitting) return
    setSubmitting(true); setError('')
    try {
      await login(email.trim(), password)
      setPassword('')
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true })
    } catch {
      setPassword('')
      setError('Unable to sign in with those credentials')
    } finally { setSubmitting(false) }
  }

  return <main className="login-page">
    <form className="login-card" onSubmit={(event) => void submit(event)}>
      <div className="wordmark">FoodNest <span>Admin</span></div>
      <h1>Operator sign in</h1>
      <p>Use your provisioned administrator account.</p>
      <label htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="password">Password</label>
      <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <div className="error" role="alert">{error}</div>}
      <button disabled={submitting || !email.trim() || !password}>{submitting ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </main>
}
