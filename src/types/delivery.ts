import type { Page } from './admin'
import type { OrderChannel } from './catalog'
import type { OrderAddress, OrderStatus, PaymentMethod, PaymentStatus } from './orders'

export type RiderDeliveryStatus = 'ASSIGNED' | 'ACCEPTED' | 'PICKED_UP' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED'
export type DeliveryActorType = 'ADMIN' | 'RIDER'

export interface RiderProfile {
  id: number
  userId: number
  displayName: string
  email: string
  active: boolean
  available: boolean
  version: number
  createdAt: string
  updatedAt: string
}

export interface DeliveryHistory {
  status: RiderDeliveryStatus
  actorType: DeliveryActorType
  note: string | null
  occurredAt: string
}

export interface DeliveryAssignment {
  id: number
  version: number
  active: boolean
  status: RiderDeliveryStatus
  orderId: number
  orderNumber: string
  orderStatus: OrderStatus
  orderChannel: OrderChannel
  storeId: number | null
  storeName: string | null
  riderId: number
  riderDisplayName: string
  customerName: string | null
  customerPhone: string | null
  deliveryAddress: OrderAddress | null
  deliveryInstructions: string | null
  paymentMethod: PaymentMethod | null
  paymentStatus: PaymentStatus | null
  paymentAmount: number | null
  currency: string
  assignedAt: string
  acceptedAt: string | null
  pickedUpAt: string | null
  outForDeliveryAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  cancellationReason: string | null
  history: DeliveryHistory[]
}

export interface StoreDeliveryStatus {
  assignmentId: number
  status: RiderDeliveryStatus
  riderDisplayName: string
  assignedAt: string
  pickedUpAt: string | null
  outForDeliveryAt: string | null
  deliveredAt: string | null
}

export type RiderPage = Page<RiderProfile>
export type DeliveryPage = Page<DeliveryAssignment>
