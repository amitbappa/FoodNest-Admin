export interface AdminSession {
  email: string
  role: 'ADMIN'
}

export interface DashboardSummary {
  totalOrders: number
  totalRevenue: number
  pendingPayments: number
  createdOrders: number
  confirmedOrders: number
  shippedOrders: number
  deliveredOrders: number
  cancelledOrders: number
  activeStores: number
  unavailableProducts: number
  lowStockProducts: number
}

export type CatalogChangeType = 'PRICE_CHANGED' | 'STOCK_CHANGED' | 'AVAILABILITY_CHANGED' | 'CATEGORY_CREATED' | 'PRODUCT_CREATED' | 'PRODUCT_UPDATED' | 'PRODUCT_ACTIVATION_CHANGED' | 'VARIANT_CREATED' | 'VARIANT_UPDATED' | 'VARIANT_ACTIVATION_CHANGED' | 'STORE_UPDATED' | 'STORE_STATUS_CHANGED'
export interface CatalogChangeAudit {
  id: number; storeId: number; storeName: string; productId: number | null; productName: string | null
  variantId: number | null; variantName: string | null; actorUserId: number | null; actorName: string | null
  actorRole: 'STORE_MANAGER' | 'STORE_STAFF'; changeType: CatalogChangeType
  oldValue: string | null; newValue: string | null; createdAt: string
}

export interface Page<T> {
  content: T[]
  number: number
  size: number
  totalElements: number
  totalPages: number
}

export type StoreMembershipRole = 'STORE_MANAGER' | 'STORE_STAFF'

export interface StoreMembership {
  id: number
  storeId: number
  userId: number
  userEmail: string
  userName: string
  role: StoreMembershipRole
  createdAt: string
  updatedAt: string
}

export interface AdminUserLookup {
  id: number
  email: string
  name: string
}
