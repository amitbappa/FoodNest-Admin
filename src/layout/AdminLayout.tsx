import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const links = [['Dashboard', '/'], ['Stores', '/stores'], ['Categories', '/categories'], ['Products', '/products'], ['Seller History', '/catalog-audit'], ['Orders', '/orders']]

export function AdminLayout() {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const signOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    setLogoutError('')
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch {
      setLogoutError('Unable to sign out securely. Your session is still active; please try again.')
    } finally {
      setSigningOut(false)
    }
  }
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="wordmark">FoodNest <span>Admin</span></div>
      <nav aria-label="Primary navigation">{links.map(([label, path]) =>
        <NavLink key={path} to={path} end={path === '/'}>{label}</NavLink>)}</nav>
    </aside>
    <div className="main-column">
      <header><span className="admin-identity">{session?.email}</span><button className="secondary" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Signing out…' : 'Logout'}</button></header>
      {logoutError && <div className="error" role="alert">{logoutError}</div>}
      <main className="content"><Outlet /></main>
    </div>
  </div>
}
