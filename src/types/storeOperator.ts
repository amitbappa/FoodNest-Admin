import type { AdminOrderDetail, AdminOrderItem, OrderStatus, PaymentMethod, PaymentStatus } from './orders'
import type { OrderChannel, StoreType } from './catalog'
import type { Page } from './admin'

export type StoreFulfillmentStatus = 'LEGACY_UNTRACKED' | 'PENDING_ACCEPTANCE' | 'ACCEPTED' | 'PREPARING' | 'READY_FOR_PICKUP' | 'REJECTED'
export type StoreOperatorRole = 'STORE_MANAGER' | 'STORE_STAFF'

export interface StoreOperatorStore {
  id: number; code: string; name: string; type: StoreType; channel: OrderChannel
  active: boolean; acceptingOrders: boolean
}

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
