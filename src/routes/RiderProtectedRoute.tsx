import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useRiderAuth } from '../auth/RiderAuthContext'

export function RiderProtectedRoute() {
  const { token, profile, restoring } = useRiderAuth(); const location = useLocation()
  if (restoring) return <main className="center" aria-live="polite">Restoring Rider session…</main>
  if (!token || !profile?.active) return <Navigate to="/rider/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}
