import { apiRequest, bearerApiRequest } from './client'
import type { Promotion, PromotionForm, PromotionPage, PromotionRedemption, PromotionScope } from '../types/promotions'
import type { Page } from '../types/admin'

const qs = (params: Record<string, unknown>) => {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => { if (value !== undefined && value !== '') query.set(key, String(value)) })
  return query.size ? `?${query}` : ''
}

export const adminPromotionsApi = {
  list: (page = 0, scope?: PromotionScope, search?: string) => apiRequest<PromotionPage>(`/api/admin/promotions${qs({ page, size: 20, sort: 'createdAt,desc', scope, search })}`),
  create: (request: PromotionForm) => apiRequest<Promotion>('/api/admin/promotions', { method: 'POST', body: JSON.stringify(request) }),
  update: (promotion: Promotion, request: PromotionForm) => apiRequest<Promotion>(`/api/admin/promotions/${promotion.id}`, { method: 'PUT', body: JSON.stringify({ ...request, expectedVersion: promotion.version }) }),
  enabled: (promotion: Promotion, enabled: boolean) => apiRequest<Promotion>(`/api/admin/promotions/${promotion.id}/enabled`, { method: 'PATCH', body: JSON.stringify({ enabled, expectedVersion: promotion.version }) }),
  redemptions: (promotionId: number) => apiRequest<Page<PromotionRedemption>>(`/api/admin/promotions/${promotionId}/redemptions?page=0&size=50`),
}

export const storePromotionsApi = {
  list: (token: string, storeId: number, page = 0) => bearerApiRequest<PromotionPage>(`/api/store-operator/stores/${storeId}/promotions${qs({ page, size: 20, sort: 'createdAt,desc' })}`, token),
  create: (token: string, storeId: number, request: PromotionForm) => bearerApiRequest<Promotion>(`/api/store-operator/stores/${storeId}/promotions`, token, { method: 'POST', body: JSON.stringify(request) }),
  update: (token: string, storeId: number, promotion: Promotion, request: PromotionForm) => bearerApiRequest<Promotion>(`/api/store-operator/stores/${storeId}/promotions/${promotion.id}`, token, { method: 'PUT', body: JSON.stringify({ ...request, expectedVersion: promotion.version }) }),
  enabled: (token: string, storeId: number, promotion: Promotion, enabled: boolean) => bearerApiRequest<Promotion>(`/api/store-operator/stores/${storeId}/promotions/${promotion.id}/enabled`, token, { method: 'PATCH', body: JSON.stringify({ enabled, expectedVersion: promotion.version }) }),
}
