import type { Page } from './admin'
import type { OrderChannel } from './catalog'

export type NotificationType =
  | 'CUSTOMER_ORDER_CONFIRMED' | 'CUSTOMER_ORDER_ACCEPTED' | 'CUSTOMER_ORDER_PREPARING'
  | 'CUSTOMER_ORDER_READY' | 'CUSTOMER_ORDER_SHIPPED' | 'CUSTOMER_ORDER_DELIVERED'
  | 'CUSTOMER_ORDER_CANCELLED' | 'CUSTOMER_ORDER_REJECTED' | 'CUSTOMER_PAYMENT_SUCCESS'
  | 'CUSTOMER_PAYMENT_FAILED' | 'CUSTOMER_REFUND_PROCESSED' | 'CUSTOMER_COD_DUE'
  | 'CUSTOMER_COD_COLLECTED' | 'STORE_NEW_ORDER' | 'STORE_ORDER_CANCELLED'
  | 'STORE_PAYMENT_RELEVANT_UPDATE' | 'ADMIN_OPERATIONAL_ALERT'
  | 'CUSTOMER_RIDER_ASSIGNED' | 'CUSTOMER_ORDER_PICKED_UP' | 'CUSTOMER_ORDER_OUT_FOR_DELIVERY'
  | 'STORE_RIDER_ASSIGNED' | 'STORE_ORDER_PICKED_UP'
  | 'RIDER_ASSIGNMENT_CREATED' | 'RIDER_ASSIGNMENT_CANCELLED'
  | 'SELLER_APPLICATION_SUBMITTED' | 'SELLER_APPLICATION_UNDER_REVIEW'
  | 'SELLER_APPLICATION_APPROVED' | 'SELLER_APPLICATION_REJECTED'
  | 'ADMIN_NEW_SELLER_APPLICATION'

export interface FoodNestNotification {
  id: string
  type: NotificationType
  title: string
  body: string
  orderId: number | null
  orderChannel: OrderChannel | null
  aggregateType: 'ORDER' | 'SELLER_APPLICATION' | string
  aggregateId: number
  read: boolean
  createdAt: string
}

export type NotificationPage = Page<FoodNestNotification> & { last?: boolean }
export interface NotificationUnreadCount { unreadCount: number }
export interface NotificationReadAll { markedRead: number }
