import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { useEffect, useState } from 'react'
import { storeNotificationsApi } from '../api/notificationsApi'

export function StoreOperatorLayout() {
  const { stores, token, logout } = useStoreOperatorAuth()
  const navigate = useNavigate(); const { storeId } = useParams()
  const selected = Number(storeId) || stores[0]?.id
  const selectedStore = stores.find((store) => store.id === selected)
  const [unread, setUnread] = useState(0); const location = useLocation()
  useEffect(() => {
    if (!selected || !token) return
    void storeNotificationsApi.unreadCount(token, selected).then((result) => setUnread(result.unreadCount)).catch(() => setUnread(0))
  }, [selected, token, location.pathname])
  const signOut = () => { logout(); navigate('/store-operator/login', { replace: true }) }
  return <div className="app-shell operator-shell">
    <aside className="sidebar"><div className="wordmark">FoodNest <span>Operator</span></div>
      <nav aria-label="Store Operator navigation">
        <NavLink to="/store-operator" end>Stores</NavLink>
        {selected && <><NavLink to={`/store-operator/stores/${selected}`}>My Store</NavLink><NavLink to={`/store-operator/stores/${selected}/availability`}>Business Hours</NavLink><NavLink to={`/store-operator/stores/${selected}/catalog`}>Catalog</NavLink><NavLink to={`/store-operator/stores/${selected}/promotions`}>Promotions</NavLink>{selectedStore?.role === 'STORE_MANAGER' && <><NavLink to={`/store-operator/stores/${selected}/settlements`}>Earnings / Settlements</NavLink><NavLink to={`/store-operator/stores/${selected}/statutory-withholding`}>Statutory Statement</NavLink><NavLink to={`/store-operator/stores/${selected}/issues`}>Issues / Support</NavLink></>}<NavLink to={`/store-operator/stores/${selected}/daily-update`}>Daily Update</NavLink><NavLink to={`/store-operator/stores/${selected}/orders`}>Orders</NavLink><NavLink to={`/store-operator/stores/${selected}/notifications`}>Notifications{unread > 0 ? ` (${unread})` : ''}</NavLink></>}
      </nav>
    </aside>
    <div className="main-column"><header><span className="admin-identity">Store Operator</span><button className="secondary" onClick={signOut}>Logout</button></header><main className="content"><Outlet /></main></div>
  </div>
}
