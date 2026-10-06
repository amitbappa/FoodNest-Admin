import { apiRequest } from './client'
import type { AdminRiderDetail, ArrivalEligibility, DeliveryAssignment, EligibleRiders, RiderAccountStatus, RiderArrivalSettings, RiderOfficeVerification, RiderPage, RiderProfile } from '../types/delivery'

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
  review: (id: number, status: RiderAccountStatus, expectedVersion: number, reason?: string) =>
    apiRequest<RiderProfile>(`/api/admin/riders/${id}/review`, {
      method: 'POST', body: JSON.stringify({ status, expectedVersion, reason: reason || undefined }),
    }),
  detail: (id: number) => apiRequest<AdminRiderDetail>(`/api/admin/riders/${id}/operations`),
  verification: (id: number) => apiRequest<RiderOfficeVerification>(`/api/admin/riders/${id}/office-verification`),
  startVerification: (id: number, expectedVersion: number) => apiRequest<RiderOfficeVerification>(`/api/admin/riders/${id}/office-verification/start`, {
    method: 'POST', body: JSON.stringify({ expectedVersion }),
  }),
  saveVerification: (id: number, request: Partial<RiderOfficeVerification> & { expectedVersion: number }) =>
    apiRequest<RiderOfficeVerification>(`/api/admin/riders/${id}/office-verification`, { method: 'PUT', body: JSON.stringify(request) }),
  requestCorrection: (id: number, expectedVersion: number, reason: string, remarks?: string) =>
    apiRequest<RiderOfficeVerification>(`/api/admin/riders/${id}/office-verification/correction`, { method: 'POST', body: JSON.stringify({ expectedVersion, reason, remarks }) }),
  verifyOffice: (id: number, expectedVersion: number, remarks?: string) =>
    apiRequest<RiderOfficeVerification>(`/api/admin/riders/${id}/office-verification/verify`, { method: 'POST', body: JSON.stringify({ expectedVersion, remarks }) }),
  failVerification: (id: number, expectedVersion: number, reason: string, remarks?: string) =>
    apiRequest<RiderOfficeVerification>(`/api/admin/riders/${id}/office-verification/fail`, { method: 'POST', body: JSON.stringify({ expectedVersion, reason, remarks }) }),
}

export const deliveryAssignmentsApi = {
  current: (orderId: number) => apiRequest<DeliveryAssignment>(`/api/admin/orders/${orderId}/delivery-assignment`),
  eligibleRiders: (orderId: number) => apiRequest<EligibleRiders>(`/api/admin/orders/${orderId}/delivery-assignment/eligible-riders`),
  arrival: (orderId: number) => apiRequest<ArrivalEligibility>(`/api/admin/orders/${orderId}/delivery-assignment/arrival-eligibility`),
  overrideArrival: (orderId: number, targetType: 'PICKUP' | 'CUSTOMER', reason: string, expectedVersion: number) =>
    apiRequest<DeliveryAssignment>(`/api/admin/orders/${orderId}/delivery-assignment/arrival-override`, {
      method: 'POST', body: JSON.stringify({ targetType, reason, expectedVersion }),
    }),
  overridePin: (orderId: number, reason: string, idempotencyKey: string, expectedVersion: number) =>
    apiRequest<DeliveryAssignment>(`/api/admin/orders/${orderId}/delivery-assignment/pin-override`, {
      method: 'POST', body: JSON.stringify({ reason, idempotencyKey, expectedVersion }),
    }),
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

export const riderArrivalSettingsApi = {
  get: () => apiRequest<RiderArrivalSettings>('/api/admin/rider-arrival-settings'),
  update: (settings: RiderArrivalSettings) => apiRequest<RiderArrivalSettings>('/api/admin/rider-arrival-settings', {
    method: 'PUT', body: JSON.stringify(settings),
  }),
}
