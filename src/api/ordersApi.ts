import { apiRequest } from './client'
import type { Page } from '../types/admin'
import type { AdminOrderDetail, AdminOrderSummary, OrderFilters } from '../types/orders'

function query(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  return search.size ? `?${search.toString()}` : ''
}

export const ordersApi = {
  list: (filters: OrderFilters = {}) => apiRequest<Page<AdminOrderSummary>>(`/api/admin/orders${query({ size: 20, sort: 'createdAt,desc', ...filters })}`),
  detail: (id: number) => apiRequest<AdminOrderDetail>(`/api/admin/orders/${id}`),
  cancel: (id: number) => apiRequest<void>(`/api/admin/orders/${id}/cancel`, { method: 'POST' }),
  ship: (id: number, carrier: string) => apiRequest<void>(`/api/admin/orders/${id}/ship`, { method: 'POST', body: JSON.stringify({ carrier }) }),
  deliver: (id: number) => apiRequest<void>(`/api/admin/orders/${id}/deliver`, { method: 'PUT' }),
  collectCod: (id: number) => apiRequest<void>(`/api/admin/orders/${id}/payments/cash-on-delivery/collect`, { method: 'POST' }),
}
