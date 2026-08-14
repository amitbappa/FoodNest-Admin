import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

const links = [['Dashboard', '/'], ['Stores', '/stores'], ['Categories', '/categories'], ['Products', '/products'], ['Orders', '/orders']]

export function AdminLayout() {
  const { session, logout } = useAuth()
  const navigate = useNavigate()
  const signOut = async () => { await logout(); navigate('/login', { replace: true }) }
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="wordmark">FoodNest <span>Admin</span></div>
      <nav aria-label="Primary navigation">{links.map(([label, path]) =>
        <NavLink key={path} to={path} end={path === '/'}>{label}</NavLink>)}</nav>
    </aside>
    <div className="main-column">
      <header><span className="admin-identity">{session?.email}</span><button className="secondary" onClick={() => void signOut()}>Logout</button></header>
      <main className="content"><Outlet /></main>
    </div>
  </div>
}
