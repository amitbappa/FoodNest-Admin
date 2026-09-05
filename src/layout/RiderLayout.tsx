import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { riderNotificationsApi } from '../api/notificationsApi'
import { useRiderAuth } from '../auth/RiderAuthContext'

export function RiderLayout() {
  const { token, profile, logout } = useRiderAuth(); const navigate = useNavigate(); const location = useLocation()
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    if (!token) return
    void riderNotificationsApi.unreadCount(token).then((value) => setUnread(value.unreadCount)).catch(() => setUnread(0))
  }, [token, location.pathname])
  return <div className="app-shell rider-shell"><aside className="sidebar"><div className="wordmark">FoodNest <span>Rider</span></div>
    <nav aria-label="Rider navigation"><NavLink to="/rider" end>Deliveries</NavLink><NavLink to="/rider/notifications">Notifications{unread > 0 ? ` (${unread})` : ''}</NavLink></nav>
  </aside><div className="main-column"><header><span className="admin-identity">{profile?.displayName}</span><button className="secondary" onClick={() => { logout(); navigate('/rider/login', { replace: true }) }}>Logout</button></header><main className="content"><Outlet /></main></div></div>
}
