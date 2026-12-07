import { apiRequest, bearerApiRequest } from './client'
import type { SettlementBalance, SettlementConfiguration, SettlementEntry, PayoutBatch, SettlementPage, OrderSettlementBreakdown, PayoutStart, PayoutObservation, PayoutDecision, PayoutCancel, PayoutSafety } from '../types/settlements'

export const adminSettlementsApi = {
  stores: (page=0) => apiRequest<SettlementPage<SettlementBalance>>(`/api/admin/settlements/stores?page=${page}&size=50&sort=name,asc`),
  summary: (storeId:number) => apiRequest<SettlementBalance>(`/api/admin/settlements/stores/${storeId}/summary`),
  configuration: (storeId:number) => apiRequest<SettlementConfiguration>(`/api/admin/settlements/stores/${storeId}/configuration`),
  updateConfiguration: (storeId:number, body:Pick<SettlementConfiguration,'commissionEnabled'|'commissionRatePercent'|'settlementHoldDays'|'payoutEnabled'>) => apiRequest<SettlementConfiguration>(`/api/admin/settlements/stores/${storeId}/configuration`,{method:'PUT',body:JSON.stringify(body)}),
  ledger: (storeId:number,status?:string,orderId?:number) => { const search=new URLSearchParams({size:'100',sort:'createdAt,desc'});if(status)search.set('status',status);if(orderId)search.set('orderId',String(orderId));return apiRequest<SettlementPage<SettlementEntry>>(`/api/admin/settlements/stores/${storeId}/ledger?${search}`) },
  payouts: (storeId:number) => apiRequest<SettlementPage<PayoutBatch>>(`/api/admin/settlements/stores/${storeId}/payouts?size=100&sort=createdAt,desc`),
  order: (orderId:number) => apiRequest<OrderSettlementBreakdown>(`/api/admin/settlements/orders/${orderId}`),
  createPayout: (storeId:number, notes:string, idempotencyKey:string) => apiRequest<PayoutBatch>(`/api/admin/settlements/stores/${storeId}/payouts`,{method:'POST',body:JSON.stringify({idempotencyKey,notes:notes||null})}),
  pause: (storeId:number) => apiRequest<number[]>(`/api/admin/settlements/stores/${storeId}/payout-safety`),
  safety: (id:number) => apiRequest<PayoutSafety>(`/api/admin/settlements/payouts/${id}/safety`),
  processing: (id:number, body:PayoutStart) => apiRequest<PayoutBatch>(`/api/admin/settlements/payouts/${id}/processing`,{method:'POST',body:JSON.stringify(body)}),
  observe: (id:number, body:PayoutObservation) => apiRequest<PayoutBatch>(`/api/admin/settlements/payouts/${id}/transfer-observations`,{method:'POST',body:JSON.stringify(body)}),
  paid: (id:number, body:PayoutDecision) => apiRequest<PayoutBatch>(`/api/admin/settlements/payouts/${id}/paid`,{method:'POST',body:JSON.stringify(body)}),
  failed: (id:number, body:PayoutDecision) => apiRequest<PayoutBatch>(`/api/admin/settlements/payouts/${id}/failed`,{method:'POST',body:JSON.stringify(body)}),
  cancel: (id:number, body:PayoutCancel) => apiRequest<PayoutBatch>(`/api/admin/settlements/payouts/${id}/cancel`,{method:'POST',body:JSON.stringify(body)}),
}

export const storeSettlementsApi = {
  summary: (token:string,storeId:number) => bearerApiRequest<SettlementBalance>(`/api/store-operator/stores/${storeId}/settlements/summary`,token),
  ledger: (token:string,storeId:number,orderId?:number) => bearerApiRequest<SettlementPage<SettlementEntry>>(`/api/store-operator/stores/${storeId}/settlements/ledger?size=100&sort=createdAt,desc${orderId?'&orderId='+orderId:''}`,token),
  payouts: (token:string,storeId:number) => bearerApiRequest<SettlementPage<PayoutBatch>>(`/api/store-operator/stores/${storeId}/settlements/payouts?size=100&sort=createdAt,desc`,token),
  order: (token:string,storeId:number,orderId:number) => bearerApiRequest<OrderSettlementBreakdown>(`/api/store-operator/stores/${storeId}/settlements/orders/${orderId}`,token),
}
