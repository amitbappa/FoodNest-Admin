import { bearerApiRequest } from './client'
import type { StoreOperatorLoginResponse, StoreOperatorOrderDetail, StoreOperatorOrderPage, StoreOperatorStore, StoreOperatorTransitionResponse, StoreFulfillmentStatus } from '../types/storeOperator'

const query = (params: Record<string, string | number | undefined>) => {
  const value = new URLSearchParams()
  Object.entries(params).forEach(([key, item]) => { if (item !== undefined && item !== '') value.set(key, String(item)) })
  return value.size ? `?${value.toString()}` : ''
}

export const storeOperatorApi = {
  async login(email: string, password: string): Promise<StoreOperatorLoginResponse> {
    const response = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
      body: JSON.stringify({ email, password }),
    })
    if (!response.ok) throw new Error('Unable to sign in with those credentials')
    return response.json() as Promise<StoreOperatorLoginResponse>
  },
  stores: (token: string) => bearerApiRequest<StoreOperatorStore[]>('/api/store-operator/stores', token),
  orders: (token: string, storeId: number, page = 0) => bearerApiRequest<StoreOperatorOrderPage>(`/api/store-operator/stores/${storeId}/orders${query({ page, size: 20, sort: 'createdAt,desc' })}`, token),
  order: (token: string, storeId: number, orderId: number) => bearerApiRequest<StoreOperatorOrderDetail>(`/api/store-operator/stores/${storeId}/orders/${orderId}`, token),
  transition: (token: string, storeId: number, orderId: number, status: StoreFulfillmentStatus, reason?: string) => bearerApiRequest<StoreOperatorTransitionResponse>(`/api/store-operator/stores/${storeId}/orders/${orderId}/fulfillment-status`, token, { method: 'PATCH', body: JSON.stringify({ status, ...(reason ? { reason } : {}) }) }),
}
