import type { PlatformFinancialReport } from '../types/platformFinancialReport'
import {apiRequest} from './client'
import type {DeliveryMode,DeliveryOwner,DeliveryProvider,DeliverySettlement,DeliverySettlementSummary,PlatformRevenue,ProviderRequest,StoreDeliveryPolicy} from '../types/deliveryEconomics'
const root='/api/admin/delivery-economics'
export const deliveryEconomicsApi={
 providers:()=>apiRequest<DeliveryProvider[]>(`${root}/providers`),
 createProvider:(body:ProviderRequest)=>apiRequest<DeliveryProvider>(`${root}/providers`,{method:'POST',body:JSON.stringify(body)}),
 updateProvider:(id:number,body:ProviderRequest)=>apiRequest<DeliveryProvider>(`${root}/providers/${id}`,{method:'PUT',body:JSON.stringify(body)}),
 storePolicy:(id:number)=>apiRequest<StoreDeliveryPolicy>(`${root}/stores/${id}`),
 updateStorePolicy:(id:number,body:{deliveryMode:DeliveryMode;defaultDeliveryOwner:DeliveryOwner;defaultDeliveryProviderId:number|null;reason:string})=>apiRequest<StoreDeliveryPolicy>(`${root}/stores/${id}`,{method:'PUT',body:JSON.stringify(body)}),
 assignRiderProvider:(riderId:number,providerId:number,reason:string)=>apiRequest<void>(`${root}/riders/${riderId}/provider`,{method:'PUT',body:JSON.stringify({providerId,reason})}),
 settlements:(recipientType?:string)=>apiRequest<DeliverySettlement[]>(`${root}/settlements${recipientType?`?recipientType=${recipientType}`:''}`),
 settlementSummaries:(recipientType:string)=>apiRequest<DeliverySettlementSummary[]>(`${root}/settlement-summaries?recipientType=${recipientType}`),
 transition:(id:number,status:string,expectedVersion:number,reason:string)=>apiRequest<DeliverySettlement>(`${root}/settlements/${id}/status`,{method:'POST',body:JSON.stringify({status,expectedVersion,reason})}),
 financialReport:()=>apiRequest<PlatformFinancialReport>(`${root}/platform-financial-report`),
 revenue:()=>apiRequest<PlatformRevenue>(`${root}/platform-revenue`),
 order:(id:number)=>apiRequest<Record<string,unknown>>(`${root}/orders/${id}`),
}
