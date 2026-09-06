import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSellerAuth } from '../auth/SellerAuthContext'

export function SellerProtectedRoute() {
  const { token } = useSellerAuth(); const location = useLocation()
  return token ? <Outlet /> : <Navigate to="/seller/login" replace state={{ from: location.pathname }} />
}
