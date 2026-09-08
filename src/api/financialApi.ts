import { apiRequest, bearerApiRequest } from './client'
import type { PlatformFinancialConfig, PlatformFinancialConfigRequest, StoreDeliverySettings } from '../types/financial'

export const financialApi = {
  get: () => apiRequest<PlatformFinancialConfig>('/api/admin/financial-config'),
  update: (request: PlatformFinancialConfigRequest) => apiRequest<PlatformFinancialConfig>(
    '/api/admin/financial-config',
    { method: 'PUT', body: JSON.stringify(request) },
  ),
}

export const storeFinancialApi = {
  get: (token: string, storeId: number) => bearerApiRequest<StoreDeliverySettings>(
    `/api/store-operator/stores/${storeId}/financial-settings`, token,
  ),
  update: (token: string, storeId: number, request: Pick<StoreDeliverySettings, 'deliveryFee' | 'freeDeliveryThreshold'>) =>
    bearerApiRequest<StoreDeliverySettings>(
      `/api/store-operator/stores/${storeId}/financial-settings`, token,
      { method: 'PUT', body: JSON.stringify(request) },
    ),
}
