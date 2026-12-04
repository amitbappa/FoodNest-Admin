import type { OrderChannel, StoreType, UnitType } from './catalog'

export type OrderStatus = 'CREATED' | 'CONFIRMED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
export type PaymentMethod = 'SANDBOX' | 'RAZORPAY' | 'CASH_ON_DELIVERY'
export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUND_PENDING' | 'REFUNDED' | 'REFUND_FAILED'
export type RefundStatus = 'NONE' | 'PENDING' | 'REFUNDED' | 'FAILED'

export interface AdminOrderSummary {
  id: number; orderNumber: string; status: OrderStatus; channel: OrderChannel
  storeId: number | null; storeName: string | null; storeType: StoreType | null
  customerName: string | null; createdAt: string; totalAmount: number; payableAmount: number; currency: string
  paymentMethod: PaymentMethod | null; paymentStatus: PaymentStatus | null
  paymentCurrency: string | null; paymentAmount: number | null
}

export interface OrderAddress {
  fullName: string; phone: string; addressLine1: string; addressLine2: string | null
  city: string; state: string; postalCode: string; country: string
}

export interface AdminOrderItem {
  productId: number | null; variantId: number | null; productName: string
  variantName: string | null; imageUrl: string | null; quantity: number
  quantityValue: number | null; unitType: UnitType | null; unitPrice: number
  optionTotal: number; lineTotal: number; selectedOptionsSnapshot: string
}

export interface AdminOrderHistory { status: OrderStatus; createdAt: string }

export interface AdminOrderDetail {
  id: number; orderNumber: string; status: OrderStatus; channel: OrderChannel
  orderType: 'FOOD_ORDER' | 'MARKET_ORDER'; storeId: number | null
  storeName: string | null; storeType: StoreType | null; createdAt: string; updatedAt: string
  totalAmount: number; itemTotal: number; optionTotal: number; deliveryFee: number
  handlingFee: number; tax: number; discount: number; payableAmount: number; currency: string
  discountedMerchandiseSubtotal?: number; taxName?: string; taxRate?: number
  platformFee?: number; receiptNumber?: string
  shippingAddress: OrderAddress | null; deliveryInstructions: string | null
  estimatedPreparationMinutes: number; items: AdminOrderItem[]; statusHistory: AdminOrderHistory[]
  shipmentId: number | null; shipmentCarrier: string | null; shipmentTrackingNumber: string | null
  shippedAt: string | null; deliveredAt: string | null; paymentId: number | null
  paymentMethod: PaymentMethod | null; paymentStatus: PaymentStatus | null
  paymentCurrency: string | null; paymentAmount: number | null
  paymentProvider: string | null; providerOrderReference: string | null; providerPaymentReference: string | null
  refundStatus: RefundStatus; refundedAmount: number | null; refundReference: string | null
  paymentCreatedAt: string | null; paymentUpdatedAt: string | null
  fulfillmentStatus?: string
  fulfillmentBlockReason?: string | null
}

export interface OrderFilters {
  page?: number; size?: number; sort?: string; status?: OrderStatus; channel?: OrderChannel
  storeId?: number; orderNumber?: string; createdFrom?: string; createdTo?: string
}
