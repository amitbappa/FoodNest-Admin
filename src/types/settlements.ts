import type { Page } from './admin'

export type SettlementStatus = 'PENDING' | 'AVAILABLE' | 'IN_PAYOUT' | 'PAID' | 'REVERSED'
export type PayoutStatus = 'READY' | 'PROCESSING' | 'PAID' | 'FAILED' | 'CANCELLED'
export interface SettlementBalance { storeId:number; storeName:string; currency:string; pendingBalance:number; availableBalance:number; inPayoutBalance:number; paidTotal:number; reversedTotal:number }
export interface SettlementConfiguration { storeId:number; storeName:string; currency:string; commissionEnabled:boolean; commissionRatePercent:number; settlementHoldDays:number; payoutEnabled:boolean }
export interface SettlementEntry { id:number; orderId:number|null; orderNumber:string|null; entryType:string; direction:'CREDIT'|'DEBIT'; amount:number; currency:string; status:SettlementStatus; availableAt:string|null; payoutBatchId:number|null; description:string; createdAt:string }
export interface PayoutBatch { id:number; payoutNumber:string; storeId:number; storeName:string; currency:string; amount:number; status:PayoutStatus; provider:'MANUAL'; externalReference:string|null; notes:string|null; failureReason:string|null; entryCount:number; createdAt:string; processingAt:string|null; paidAt:string|null; version:number }
export interface OrderSettlementBreakdown { orderId:number; orderNumber:string; currency:string; customerPayableTotal:number; sellerMerchandiseCredit:number; platformPromotionCredit:number; promotionFunding:'NONE'|'SELLER'|'PLATFORM'; sellerDeliveryCredit:number; sellerTaxCredit:number; commissionRatePercent:number; platformCommission:number; netSellerPayable:number; settlementStatus:string; payoutBatchId:number|null }
export type SettlementPage<T> = Page<T>
