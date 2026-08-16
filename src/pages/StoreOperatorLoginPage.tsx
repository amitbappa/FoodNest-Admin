import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'

export function StoreOperatorLoginPage() {
  const { token, login } = useStoreOperatorAuth(); const navigate = useNavigate(); const location = useLocation()
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  if (token) return <Navigate to="/store-operator" replace />
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (busy || !email.trim() || !password) return
    setBusy(true); setError('')
    try { await login(email.trim(), password); navigate((location.state as { from?: string } | null)?.from ?? '/store-operator', { replace: true }) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to sign in') }
    finally { setBusy(false); setPassword('') }
  }
  return <main className="login-page"><form className="login-card" onSubmit={(event) => void submit(event)}>
    <div className="wordmark">FoodNest <span>Operator</span></div><h1>Store Operator sign in</h1><p>Sign in with your FoodNest account to access assigned Stores.</p>
    <label htmlFor="operator-email">Email</label><input id="operator-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
    <label htmlFor="operator-password">Password</label><input id="operator-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
    {error && <div className="error" role="alert">{error}</div>}<button disabled={busy || !email.trim() || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
  </form></main>
}
