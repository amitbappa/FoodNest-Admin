import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export function ProtectedRoute() {
  const { session, restoring, forbidden } = useAuth()
  if (restoring) return <main className="center" aria-live="polite">Restoring secure session…</main>
  if (forbidden) return <Navigate to="/forbidden" replace />
  if (!session) return <Navigate to="/login" replace />
  return <Outlet />
}
