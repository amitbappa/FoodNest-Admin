import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { AdminLayout } from './layout/AdminLayout'
import { DashboardPage } from './pages/DashboardPage'
import { ForbiddenPage } from './pages/ForbiddenPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { StoresPage } from './pages/StoresPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { ProductsPage } from './pages/ProductsPage'
import { OrdersPage } from './pages/OrdersPage'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { StoreOperatorAuthProvider } from './auth/StoreOperatorAuthContext'
import { StoreOperatorProtectedRoute } from './routes/StoreOperatorProtectedRoute'
import { StoreOperatorLayout } from './layout/StoreOperatorLayout'
import { StoreOperatorLoginPage } from './pages/StoreOperatorLoginPage'
import { StoreOperatorNoAccessPage } from './pages/StoreOperatorNoAccessPage'
import { StoreOperatorStoresPage } from './pages/StoreOperatorStoresPage'
import { StoreOperatorOrdersPage } from './pages/StoreOperatorOrdersPage'
import { StoreOperatorOrderDetailPage } from './pages/StoreOperatorOrderDetailPage'

export function App() {
  return <BrowserRouter><AuthProvider><StoreOperatorAuthProvider><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/forbidden" element={<ForbiddenPage />} />
    <Route element={<ProtectedRoute />}><Route element={<AdminLayout />}>
      <Route index element={<DashboardPage />} />
      <Route path="stores" element={<StoresPage />} />
      <Route path="categories" element={<CategoriesPage />} />
      <Route path="products" element={<ProductsPage />} />
      <Route path="orders" element={<OrdersPage />} />
    </Route></Route>
    <Route path="/store-operator/login" element={<StoreOperatorLoginPage />} />
    <Route path="/store-operator/no-access" element={<StoreOperatorNoAccessPage />} />
    <Route element={<StoreOperatorProtectedRoute />}><Route path="/store-operator" element={<StoreOperatorLayout />}>
      <Route index element={<StoreOperatorStoresPage />} />
      <Route path="stores/:storeId/orders" element={<StoreOperatorOrdersPage />} />
      <Route path="stores/:storeId/orders/:orderId" element={<StoreOperatorOrderDetailPage />} />
    </Route></Route>
    <Route path="*" element={<NotFoundPage />} />
  </Routes></StoreOperatorAuthProvider></AuthProvider></BrowserRouter>
}
