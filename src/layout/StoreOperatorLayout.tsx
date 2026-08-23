import { NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'

export function StoreOperatorLayout() {
  const { stores, logout } = useStoreOperatorAuth()
  const navigate = useNavigate(); const { storeId } = useParams()
  const selected = Number(storeId) || stores[0]?.id
  const signOut = () => { logout(); navigate('/store-operator/login', { replace: true }) }
  return <div className="app-shell operator-shell">
    <aside className="sidebar"><div className="wordmark">FoodNest <span>Operator</span></div>
      <nav aria-label="Store Operator navigation">
        <NavLink to="/store-operator" end>Stores</NavLink>
        {selected && <><NavLink to={`/store-operator/stores/${selected}`}>My Store</NavLink><NavLink to={`/store-operator/stores/${selected}/catalog`}>Catalog</NavLink><NavLink to={`/store-operator/stores/${selected}/daily-update`}>Daily Update</NavLink><NavLink to={`/store-operator/stores/${selected}/orders`}>Orders</NavLink></>}
      </nav>
    </aside>
    <div className="main-column"><header><span className="admin-identity">Store Operator</span><button className="secondary" onClick={signOut}>Logout</button></header><main className="content"><Outlet /></main></div>
  </div>
}
