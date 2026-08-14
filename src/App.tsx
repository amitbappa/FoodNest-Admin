import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { AdminLayout } from './layout/AdminLayout'
import { DashboardPage } from './pages/DashboardPage'
import { ForbiddenPage } from './pages/ForbiddenPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { ProtectedRoute } from './routes/ProtectedRoute'

export function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/forbidden" element={<ForbiddenPage />} />
    <Route element={<ProtectedRoute />}><Route element={<AdminLayout />}>
      <Route index element={<DashboardPage />} />
      <Route path="stores" element={<PlaceholderPage title="Stores" phase="E2C" />} />
      <Route path="categories" element={<PlaceholderPage title="Categories" phase="E2C" />} />
      <Route path="products" element={<PlaceholderPage title="Products" phase="E2C" />} />
      <Route path="orders" element={<PlaceholderPage title="Orders" phase="E2E" />} />
    </Route></Route>
    <Route path="*" element={<NotFoundPage />} />
  </Routes></AuthProvider></BrowserRouter>
}
