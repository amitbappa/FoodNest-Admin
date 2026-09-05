import { apiRequest } from './client'
import type { DeliveryAssignment, RiderPage, RiderProfile } from '../types/delivery'

const riderQuery = (filters: { page?: number; size?: number; active?: boolean; available?: boolean; search?: string }) => {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value))
  })
  return params.size ? `?${params}` : ''
}

export const ridersApi = {
  list: (filters: { page?: number; size?: number; active?: boolean; available?: boolean; search?: string } = {}) =>
    apiRequest<RiderPage>(`/api/admin/riders${riderQuery({ size: 20, ...filters })}`),
  create: (userId: number, displayName: string) => apiRequest<RiderProfile>('/api/admin/riders', {
    method: 'POST', body: JSON.stringify({ userId, displayName }),
  }),
  update: (id: number, request: { displayName?: string; active?: boolean; available?: boolean; expectedVersion: number }) =>
    apiRequest<RiderProfile>(`/api/admin/riders/${id}`, { method: 'PATCH', body: JSON.stringify(request) }),
}

export const deliveryAssignmentsApi = {
  current: (orderId: number) => apiRequest<DeliveryAssignment>(`/api/admin/orders/${orderId}/delivery-assignment`),
  assign: (orderId: number, riderId: number) => apiRequest<DeliveryAssignment>(`/api/admin/orders/${orderId}/delivery-assignment`, {
    method: 'POST', body: JSON.stringify({ riderId }),
  }),
  reassign: (orderId: number, riderId: number, expectedVersion: number, reason?: string) =>
    apiRequest<DeliveryAssignment>(`/api/admin/orders/${orderId}/delivery-assignment/reassign`, {
      method: 'POST', body: JSON.stringify({ riderId, expectedVersion, reason: reason || undefined }),
    }),
  cancel: (orderId: number, expectedVersion: number, reason: string) =>
    apiRequest<void>(`/api/admin/orders/${orderId}/delivery-assignment/cancel`, {
      method: 'POST', body: JSON.stringify({ expectedVersion, reason }),
    }),
}
