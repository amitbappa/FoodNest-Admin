import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'

export function StoreOperatorProtectedRoute() {
  const { token, restoring, stores, noAccess } = useStoreOperatorAuth()
  const location = useLocation()
  if (restoring) return <main className="center" aria-live="polite">Restoring Store Operator session…</main>
  if (!token) return <Navigate to="/store-operator/login" replace state={{ from: location.pathname }} />
  if (noAccess || stores.length === 0) return <Navigate to="/store-operator/no-access" replace />
  return <Outlet />
}
