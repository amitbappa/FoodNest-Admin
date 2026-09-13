import { apiRequest, bearerApiRequest } from './client'
import type { SpecialClosureInput, StoreBusinessHours, WeeklyBusinessHoursInput } from '../types/availability'

const adminBase = (storeId: number) => `/api/admin/stores/${storeId}`
const operatorBase = (storeId: number) => `/api/store-operator/stores/${storeId}`

export const adminAvailabilityApi = {
  get: (storeId: number) => apiRequest<StoreBusinessHours>(`${adminBase(storeId)}/business-hours`),
  update: (storeId: number, input: WeeklyBusinessHoursInput) => apiRequest<StoreBusinessHours>(`${adminBase(storeId)}/business-hours`, { method: 'PUT', body: JSON.stringify(input) }),
  addClosure: (storeId: number, input: SpecialClosureInput) => apiRequest<StoreBusinessHours>(`${adminBase(storeId)}/closures`, { method: 'POST', body: JSON.stringify(input) }),
  deleteClosure: (storeId: number, closureId: number, expectedVersion: number) => apiRequest<StoreBusinessHours>(`${adminBase(storeId)}/closures/${closureId}`, { method: 'DELETE', body: JSON.stringify({ expectedVersion }) }),
  pause: (storeId: number, until: string | null, reason: string | null, expectedVersion: number) => apiRequest<StoreBusinessHours>(`${adminBase(storeId)}/availability/pause`, { method: 'POST', body: JSON.stringify({ until, reason, expectedVersion }) }),
  resume: (storeId: number, expectedVersion: number) => apiRequest<StoreBusinessHours>(`${adminBase(storeId)}/availability/resume`, { method: 'POST', body: JSON.stringify({ expectedVersion }) }),
}

export const storeAvailabilityApi = {
  get: (token: string, storeId: number) => bearerApiRequest<StoreBusinessHours>(`${operatorBase(storeId)}/business-hours`, token),
  update: (token: string, storeId: number, input: WeeklyBusinessHoursInput) => bearerApiRequest<StoreBusinessHours>(`${operatorBase(storeId)}/business-hours`, token, { method: 'PUT', body: JSON.stringify(input) }),
  addClosure: (token: string, storeId: number, input: SpecialClosureInput) => bearerApiRequest<StoreBusinessHours>(`${operatorBase(storeId)}/closures`, token, { method: 'POST', body: JSON.stringify(input) }),
  deleteClosure: (token: string, storeId: number, closureId: number, expectedVersion: number) => bearerApiRequest<StoreBusinessHours>(`${operatorBase(storeId)}/closures/${closureId}`, token, { method: 'DELETE', body: JSON.stringify({ expectedVersion }) }),
  pause: (token: string, storeId: number, until: string | null, reason: string | null, expectedVersion: number) => bearerApiRequest<StoreBusinessHours>(`${operatorBase(storeId)}/availability/pause`, token, { method: 'POST', body: JSON.stringify({ until, reason, expectedVersion }) }),
  resume: (token: string, storeId: number, expectedVersion: number) => bearerApiRequest<StoreBusinessHours>(`${operatorBase(storeId)}/availability/resume`, token, { method: 'POST', body: JSON.stringify({ expectedVersion }) }),
}
