import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useSellerAuth } from '../auth/SellerAuthContext'

export function SellerLayout() {
  const { logout } = useSellerAuth(); const navigate = useNavigate()
  return <div className="app-shell seller-shell"><aside className="sidebar"><div className="wordmark">FoodNest <span>Seller</span></div>
    <nav aria-label="Seller navigation"><NavLink to="/seller/application">My application</NavLink><NavLink to="/store-operator/login">Store Operator portal</NavLink></nav>
  </aside><div className="main-column"><header><span className="admin-identity">Seller onboarding</span><button className="secondary" onClick={() => { logout(); navigate('/seller/login', { replace: true }) }}>Logout</button></header><main className="content"><Outlet /></main></div></div>
}
