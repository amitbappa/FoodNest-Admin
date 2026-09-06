import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useSellerAuth } from '../auth/SellerAuthContext'

export function SellerLoginPage() {
  const { token, login } = useSellerAuth(); const navigate = useNavigate(); const location = useLocation()
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  if (token) return <Navigate to="/seller/application" replace />
  const submit = async (event: FormEvent) => { event.preventDefault(); if (busy) return; setBusy(true); setError('')
    try { await login(email.trim(), password); navigate((location.state as { from?: string } | null)?.from ?? '/seller/application', { replace: true }) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to sign in') }
    finally { setBusy(false); setPassword('') }
  }
  return <main className="login-page"><form className="login-card" onSubmit={(event) => void submit(event)}>
    <div className="wordmark">FoodNest <span>Seller</span></div><h1>Become a FoodNest seller</h1><p>Use your existing FoodNest account. You can continue using the same account as a customer.</p>
    <label htmlFor="seller-email">Email</label><input id="seller-email" type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
    <label htmlFor="seller-password">Password</label><input id="seller-password" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
    {error && <div className="error" role="alert">{error}</div>}<button disabled={busy || !email.trim() || !password}>{busy ? 'Signing in…' : 'Continue'}</button>
  </form></main>
}
