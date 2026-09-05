import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useRiderAuth } from '../auth/RiderAuthContext'

export function RiderLoginPage() {
  const { token, login } = useRiderAuth(); const [email, setEmail] = useState(''); const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false); const [error, setError] = useState(''); const navigate = useNavigate(); const location = useLocation()
  if (token) return <Navigate to="/rider" replace />
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!email.trim() || !password || submitting) return
    setSubmitting(true); setError('')
    try { await login(email.trim(), password); setPassword(''); navigate((location.state as { from?: string } | null)?.from ?? '/rider', { replace: true }) }
    catch { setPassword(''); setError('This account does not have active Rider access') }
    finally { setSubmitting(false) }
  }
  return <main className="login-page"><form className="login-card" onSubmit={(event) => void submit(event)}>
    <div className="wordmark">FoodNest <span>Rider</span></div><h1>Delivery partner sign in</h1><p>Use the account activated by FoodNest operations.</p>
    <label htmlFor="rider-email">Email</label><input id="rider-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
    <label htmlFor="rider-password">Password</label><input id="rider-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
    {error && <div className="error" role="alert">{error}</div>}<button disabled={submitting || !email.trim() || !password}>{submitting ? 'Signing in…' : 'Sign in'}</button>
  </form></main>
}
