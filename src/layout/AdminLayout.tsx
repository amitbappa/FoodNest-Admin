import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { adminNotificationsApi } from '../api/notificationsApi'
import { useEffect } from 'react'

const links = [['Dashboard', '/'], ['Stores', '/stores'], ['Seller Applications', '/seller-applications'], ['Delivery Partners', '/delivery-partners'], ['Promotions', '/promotions'], ['Financial Settings', '/financial-settings'], ['Seller Settlements', '/settlements'], ['Statutory Withholding', '/statutory-withholding'], ['Rider Settlements', '/rider-settlements'], ['Provider Settlements', '/provider-settlements'], ['Platform Revenue', '/platform-revenue'], ['Billing Documents', '/billing-documents'], ['Payment Reconciliation', '/payment-reconciliation'], ['Support / Issues', '/support'], ['Categories', '/categories'], ['Products', '/products'], ['Seller History', '/catalog-audit'], ['Orders', '/orders'], ['Riders', '/riders']]

export function AdminLayout() {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [unread, setUnread] = useState(0); const location = useLocation()
  useEffect(() => { void adminNotificationsApi.unreadCount().then((result) => setUnread(result.unreadCount)).catch(() => setUnread(0)) }, [location.pathname])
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
        <NavLink key={path} to={path} end={path === '/'}>{label}</NavLink>)}
        <NavLink to="/notifications">Notifications{unread > 0 ? ` (${unread})` : ''}</NavLink></nav>
    </aside>
    <div className="main-column">
      <header><span className="admin-identity">{session?.email}</span><button className="secondary" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Signing out…' : 'Logout'}</button></header>
      {logoutError && <div className="error" role="alert">{logoutError}</div>}
      <main className="content"><Outlet /></main>
    </div>
  </div>
}
