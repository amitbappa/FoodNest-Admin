import { StoreWithholdingPage, WithholdingPage } from "./pages/WithholdingPage"
import {BillingDocumentsPage} from './pages/BillingDocumentsPage'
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
import { StoreOperatorStorePage } from './pages/StoreOperatorStorePage'
import { StoreOperatorCatalogPage } from './pages/StoreOperatorCatalogPage'
import { StoreOperatorDailyUpdatePage } from './pages/StoreOperatorDailyUpdatePage'
import { CatalogAuditPage } from './pages/CatalogAuditPage'
import { StoreDetailPage } from './pages/StoreDetailPage'
import { AdminNotificationsPage } from './pages/AdminNotificationsPage'
import { StoreOperatorNotificationsPage } from './pages/StoreOperatorNotificationsPage'
import { RidersPage } from './pages/RidersPage'
import { RiderAuthProvider } from './auth/RiderAuthContext'
import { RiderProtectedRoute } from './routes/RiderProtectedRoute'
import { RiderLayout } from './layout/RiderLayout'
import { RiderLoginPage } from './pages/RiderLoginPage'
import { RiderDeliveriesPage } from './pages/RiderDeliveriesPage'
import { RiderDeliveryDetailPage } from './pages/RiderDeliveryDetailPage'
import { RiderNotificationsPage } from './pages/RiderNotificationsPage'
import { SellerAuthProvider } from './auth/SellerAuthContext'
import { SellerProtectedRoute } from './routes/SellerProtectedRoute'
import { SellerLayout } from './layout/SellerLayout'
import { SellerLoginPage } from './pages/SellerLoginPage'
import { SellerApplicationPage } from './pages/SellerApplicationPage'
import { SellerApplicationsPage } from './pages/SellerApplicationsPage'
import { SellerApplicationDetailPage } from './pages/SellerApplicationDetailPage'
import { PromotionsPage } from './pages/PromotionsPage'
import { FinancialSettingsPage } from './pages/FinancialSettingsPage'
import { SettlementsPage } from './pages/SettlementsPage'
import { DeliveryPartnersPage } from './pages/DeliveryPartnersPage'
import { DeliverySettlementsPage } from './pages/DeliverySettlementsPage'
import { PlatformRevenuePage } from './pages/PlatformRevenuePage'
import { PaymentReconciliationPage } from './pages/PaymentReconciliationPage'
import { StoreOperatorSettlementsPage } from './pages/StoreOperatorSettlementsPage'
import { SupportIssuesPage } from './pages/SupportIssuesPage'
import { StoreOperatorIssuesPage } from './pages/StoreOperatorIssuesPage'
import { StoreAvailabilityPage } from './pages/StoreAvailabilityPage'

export function App() {
  return <BrowserRouter><AuthProvider><StoreOperatorAuthProvider><RiderAuthProvider><SellerAuthProvider><Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/forbidden" element={<ForbiddenPage />} />
    <Route element={<ProtectedRoute />}><Route element={<AdminLayout />}>
      <Route index element={<DashboardPage />} />
      <Route path="stores" element={<StoresPage />} />
      <Route path="stores/:storeId" element={<StoreDetailPage />} />
      <Route path="stores/:storeId/availability" element={<StoreAvailabilityPage admin />} />
      <Route path="categories" element={<CategoriesPage />} />
      <Route path="products" element={<ProductsPage />} />
      <Route path="orders" element={<OrdersPage />} />
      <Route path="notifications" element={<AdminNotificationsPage />} />
      <Route path="riders" element={<RidersPage />} />
      <Route path="seller-applications" element={<SellerApplicationsPage />} />
      <Route path="seller-applications/:applicationId" element={<SellerApplicationDetailPage />} />
      <Route path="promotions" element={<PromotionsPage admin />} />
      <Route path="financial-settings" element={<FinancialSettingsPage />} />
      <Route path="settlements" element={<SettlementsPage />} />
      <Route path="statutory-withholding" element={<WithholdingPage />} />
      <Route path="delivery-partners" element={<DeliveryPartnersPage />} />
      <Route path="rider-settlements" element={<DeliverySettlementsPage recipientType="RIDER" title="Rider Settlements" />} />
      <Route path="provider-settlements" element={<DeliverySettlementsPage recipientType="DELIVERY_PROVIDER" title="Delivery Provider Settlements" />} />
      <Route path="platform-revenue" element={<PlatformRevenuePage />} />
      <Route path="billing-documents" element={<BillingDocumentsPage />} />
      <Route path="payment-reconciliation" element={<PaymentReconciliationPage />} />
      <Route path="support" element={<SupportIssuesPage />} />
      <Route path="catalog-audit" element={<CatalogAuditPage />} />
    </Route></Route>
    <Route path="/store-operator/login" element={<StoreOperatorLoginPage />} />
    <Route path="/store-operator/no-access" element={<StoreOperatorNoAccessPage />} />
    <Route element={<StoreOperatorProtectedRoute />}><Route path="/store-operator" element={<StoreOperatorLayout />}>
      <Route index element={<StoreOperatorStoresPage />} />
      <Route path="stores/:storeId" element={<StoreOperatorStorePage />} />
      <Route path="stores/:storeId/catalog" element={<StoreOperatorCatalogPage />} />
      <Route path="stores/:storeId/products/new" element={<StoreOperatorCatalogPage />} />
      <Route path="stores/:storeId/products/:productId" element={<StoreOperatorCatalogPage />} />
      <Route path="stores/:storeId/daily-update" element={<StoreOperatorDailyUpdatePage />} />
      <Route path="stores/:storeId/orders" element={<StoreOperatorOrdersPage />} />
      <Route path="stores/:storeId/orders/:orderId" element={<StoreOperatorOrderDetailPage />} />
      <Route path="stores/:storeId/notifications" element={<StoreOperatorNotificationsPage />} />
      <Route path="stores/:storeId/promotions" element={<PromotionsPage />} />
      <Route path="stores/:storeId/settlements" element={<StoreOperatorSettlementsPage />} />
      <Route path="stores/:storeId/statutory-withholding" element={<StoreWithholdingPage />} />
      <Route path="stores/:storeId/issues" element={<StoreOperatorIssuesPage />} />
      <Route path="stores/:storeId/availability" element={<StoreAvailabilityPage />} />
    </Route></Route>
    <Route path="/rider/login" element={<RiderLoginPage />} />
    <Route element={<RiderProtectedRoute />}><Route path="/rider" element={<RiderLayout />}>
      <Route index element={<RiderDeliveriesPage />} />
      <Route path="deliveries/:deliveryId" element={<RiderDeliveryDetailPage />} />
      <Route path="notifications" element={<RiderNotificationsPage />} />
    </Route></Route>
    <Route path="/seller/login" element={<SellerLoginPage />} />
    <Route element={<SellerProtectedRoute />}><Route path="/seller" element={<SellerLayout />}>
      <Route index element={<SellerApplicationPage />} />
      <Route path="apply" element={<SellerApplicationPage />} />
      <Route path="application" element={<SellerApplicationPage />} />
      <Route path="application/:applicationId" element={<SellerApplicationPage />} />
    </Route></Route>
    <Route path="*" element={<NotFoundPage />} />
  </Routes></SellerAuthProvider></RiderAuthProvider></StoreOperatorAuthProvider></AuthProvider></BrowserRouter>
}
