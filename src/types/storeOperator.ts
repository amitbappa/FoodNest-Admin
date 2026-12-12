import type { AdminOrderDetail, AdminOrderItem, OrderStatus, PaymentMethod, PaymentStatus } from './orders'
import type { Category, OrderChannel, Product, ProductType, ProductVariant, StoreOperationalStatus, StoreType, UnitType } from './catalog'
import type { Page } from './admin'

export type StoreFulfillmentStatus = 'LEGACY_UNTRACKED' | 'PENDING_ACCEPTANCE' | 'ACCEPTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'REJECTED'
export type StoreOperatorRole = 'STORE_MANAGER' | 'STORE_STAFF'

export interface StoreOperatorStore {
  id: number; code: string; name: string; type: StoreType; channel: OrderChannel
  active: boolean; acceptingOrders: boolean
  currency: string; description: string | null; imageUrl: string | null
  operationalStatus: StoreOperationalStatus; role: StoreOperatorRole
  deliveryFee?: number; freeDeliveryThreshold?: number | null
  pickupAddress?: string | null; pickupLatitude?: string | null; pickupLongitude?: string | null
}

export interface StoreOperatorStoreUpdate {
  name: string; description: string | null; imageUrl: string | null
  operationalStatus: StoreOperationalStatus
  pickupAddress?: string | null; pickupLatitude?: string | null; pickupLongitude?: string | null
}

export interface StoreOperatorProductCreate {
  name: string; description: string | null; price: string; stock: number
  categoryId: number; productType: ProductType; imageUrl: string | null
  available: boolean; customizable: boolean
  classificationProductId?: number
  classificationEvidenceId?: number
  classificationConfirmed?: boolean
}

export type StoreOperatorProductUpdate = Omit<StoreOperatorProductCreate,
  'price' | 'stock' | 'classificationProductId' | 'classificationEvidenceId' | 'classificationConfirmed'>

export interface StoreOperatorVariantRequest {
  name: string; sku: string; quantityValue: string; unitType: UnitType; price: string
  stock: number; defaultVariant: boolean; active: boolean; available: boolean
  expectedVersion?: number
}

export interface DailyCatalogUpdate {
  variantId: number; price?: string; stock?: number; available?: boolean; expectedVersion: number
}

export type StoreOperatorProductPage = Page<Product>
export type { Category, Product, ProductVariant }

export interface StoreOperatorOrderSummary {
  id: number; orderNumber: string; status: OrderStatus; fulfillmentStatus: StoreFulfillmentStatus
  channel: OrderChannel; storeId: number | null; storeName: string | null
  customerName: string | null; createdAt: string; totalAmount: number; payableAmount: number; currency: string
  paymentMethod: PaymentMethod | null; paymentStatus: PaymentStatus | null
  paymentCurrency: string | null; paymentAmount: number | null
}

export type StoreOperatorOrderDetail = AdminOrderDetail & { fulfillmentStatus: StoreFulfillmentStatus }
export type StoreOperatorOrderPage = Page<StoreOperatorOrderSummary>

export interface StoreOperatorLoginResponse { token: string }
export interface StoreOperatorTransitionResponse {
  orderId: number; storeId: number; previousStatus: StoreFulfillmentStatus; status: StoreFulfillmentStatus
  actorRole: StoreOperatorRole; source: string; reason: string | null; createdAt: string
}

export type { AdminOrderItem }
