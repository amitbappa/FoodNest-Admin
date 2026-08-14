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

export interface Page<T> {
  content: T[]
  number: number
  size: number
  totalElements: number
  totalPages: number
}
