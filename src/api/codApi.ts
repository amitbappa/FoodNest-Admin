import { apiRequest, bearerApiRequest } from './client'

export interface CodOption {
  providerId: number
  radiusMeters: number
  deliveryFee: number
}
export interface CodChange {
  id: number
  actorId: number
  changedAt: string
  previousEnabled: boolean
  newEnabled: boolean
  previousOption: string | null
  newOption: string | null
  reason: string
}
export interface CodGlobal {
  enabled: boolean
  version: number
  history: CodChange[]
}
export interface CodStore extends CodGlobal {
  globalEnabled: boolean
  deliveryMode: string
  defaultOwner: string
  eligibilityReason: string
  option: CodOption | null
}
const global = '/api/admin/payment-methods/cod'
const store = (id: number) => `/api/admin/stores/${id}/payment-methods/cod`
const put = (data: object) => ({ method: 'PUT', body: JSON.stringify(data) })

export const codApi = {
  global: () => apiRequest<CodGlobal>(global),
  store: (id: number) => apiRequest<CodStore>(store(id)),
  operator: (id: number, token: string) =>
    bearerApiRequest<CodStore>(`/api/store-operator/stores/${id}/payment-methods/cod`, token),
  updateGlobal: (data: { enabled: boolean; expectedVersion: number; reason: string }) =>
    apiRequest<CodGlobal>(global, put(data)),
  updateStore: (id: number, data: { enabled: boolean; expectedVersion: number; reason: string; option: CodOption | null }) =>
    apiRequest<CodStore>(store(id), put(data)),
}
