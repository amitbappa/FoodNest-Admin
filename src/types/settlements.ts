import type { Page } from './admin'

export type SettlementStatus = 'PENDING' | 'AVAILABLE' | 'IN_PAYOUT' | 'PAID' | 'REVERSED'
export type PayoutStatus = 'READY' | 'PROCESSING' | 'PAID' | 'FAILED' | 'CANCELLED'
export interface SettlementBalance { storeId:number; storeName:string; currency:string; pendingBalance:number; availableBalance:number; inPayoutBalance:number; paidTotal:number; reversedTotal:number }
export interface SettlementConfiguration { storeId:number; storeName:string; currency:string; commissionEnabled:boolean; commissionRatePercent:number; settlementHoldDays:number; payoutEnabled:boolean }
export interface SettlementEntry { id:number; orderId:number|null; orderNumber:string|null; entryType:string; direction:'CREDIT'|'DEBIT'; amount:number; currency:string; status:SettlementStatus; availableAt:string|null; payoutBatchId:number|null; description:string; createdAt:string }
export interface PayoutBatch { id:number; payoutNumber:string; storeId:number; storeName:string; currency:string; amount:number; status:PayoutStatus; provider:'MANUAL'; externalReference:string|null; notes:string|null; failureReason:string|null; entryCount:number; createdAt:string; processingAt:string|null; paidAt:string|null; version:number }
export interface OrderSettlementBreakdown { orderId:number; orderNumber:string; currency:string; customerPayableTotal:number; sellerMerchandiseCredit:number; platformPromotionCredit:number; promotionFunding:'NONE'|'SELLER'|'PLATFORM'; sellerDeliveryCredit:number; sellerTaxCredit:number; commissionRatePercent:number; platformCommission:number; netSellerPayable:number; settlementStatus:string; payoutBatchId:number|null }
export type SettlementPage<T> = Page<T>


// Evidence is returned only by protected Admin operations, never Store Operator payout DTOs.
export interface PayoutStart { expectedVersion:number; operationKey:string; beneficiaryReference:string; bankNamespace:string; payeeCaseReference:string }
export type TransferOutcome = 'UNKNOWN' | 'SUCCESS' | 'FAILURE' | 'NOT_SUBMITTED' | 'RETURNED'
export interface PayoutObservation extends Omit<PayoutStart, 'payeeCaseReference'> { instructionId:string; outcome:TransferOutcome; externalReference:string|null; amount:number; currency:string; evidenceCaseReference:string; evidenceSha256:string; observedAt:string; reason:string }
export interface PayoutDecision { expectedVersion:number; operationKey:string; instructionId:string; evidenceCaseReference:string; evidenceSha256:string; evidenceVerified:boolean; reason:string }
export interface PayoutCancel { expectedVersion:number; operationKey:string; notSubmittedVerified:boolean; reason:string }
export interface PayoutTransfer { instruction_id:string; status:'UNKNOWN'|'SUCCEEDED'|'FAILED'; amount:number; currency:string; beneficiary_reference:string; bank_namespace:string; payee_case_reference:string; observed_outcome:TransferOutcome; external_reference:string|null; evidence_case_reference:string|null; evidence_sha256:string|null; initiated_by_user_id:number; recorded_by_user_id:number|null; reviewed_by_user_id:number|null; created_at:string; closed_at:string|null }
export interface PayoutSafety { legacy:boolean; paused:boolean; pausedBy:number[]; refundInvalidated:boolean; version:number; transfer:PayoutTransfer|null; memberships:{id:number;settlement_entry_id:number;direction:string;amount:number;active:boolean}[]; history:{id:number;from_status:string|null;to_status:string;actor_user_id:number;reviewer_user_id:number|null;reason:string;action:string|null;operation_key:string|null;created_at:string;evidence_context:string|null}[] }
