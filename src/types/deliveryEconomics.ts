import type { RiderCurrencyTotals } from './riderFinancialStatement'
export type DeliveryMode='PLATFORM_DELIVERY'|'SELLER_DELIVERY'|'HYBRID'
export type DeliveryOwner='PLATFORM'|'SELLER'|'THIRD_PARTY'
export type ProviderType=DeliveryOwner
export type SettlementRecipientType='RIDER'|'DELIVERY_PROVIDER'|'SELLER'|'PLATFORM'
export type DeliverySettlementStatus='PENDING'|'APPROVED'|'PROCESSING'|'PAID'|'FAILED'|'REVERSED'
export interface DeliveryProvider{id:number;code:string;name:string;providerType:ProviderType;linkedStoreId:number|null;active:boolean;settlementRecipientType:SettlementRecipientType;paymentCollector:'BAZAARILLA'|'SELLER'|'DELIVERY_PROVIDER';deliveryFeeBeneficiary:'PLATFORM'|'SELLER'|'RIDER'|'DELIVERY_PROVIDER';platformServiceFeePayer:'RIDER'|'DELIVERY_PROVIDER'|'SELLER'|'PLATFORM'|'NONE';compensationResponsibility:'PLATFORM'|'SELLER'|'DELIVERY_PROVIDER';serviceFeeMode:'NONE'|'FIXED_PER_DELIVERY'|'PERCENTAGE_OF_DELIVERY_FEE';serviceFeeValue:number;baseDeliveryPay:number;currency:string;version:number}
export interface ProviderRequest extends Omit<DeliveryProvider,'id'|'version'>{expectedVersion?:number;reason:string}
export interface StoreDeliveryPolicy{storeId:number;storeName:string;deliveryMode:DeliveryMode;defaultDeliveryOwner:DeliveryOwner;defaultDeliveryProviderId:number|null;defaultDeliveryProviderName:string|null}
export interface DeliverySettlement{id:number;orderId:number;orderNumber:string;deliveryAssignmentId:number|null;recipientType:SettlementRecipientType;recipientId:number|null;recipientName:string;componentType:string;grossAmount:number;feeAmount:number;adjustmentAmount:number;netAmount:number;currency:string;status:DeliverySettlementStatus;description:string;createdAt:string;paidAt:string|null;version:number}
export interface DeliverySettlementSummary{recordedNetByStatus?: Record<string,number>;riderStatementTotals?: RiderCurrencyTotals | null;recipientType:SettlementRecipientType;recipientId:number|null;recipientName:string;completedDeliveries:number;grossAmount:number;feeAmount:number;adjustmentAmount:number;netAmount:number;currency:string;periodStart:string;periodEnd:string}
export interface PlatformRevenue{currency:string;customerPlatformFees:number;sellerCommissions:number;deliveryMargins:number;deliveryServiceFees:number;platformSubsidies:number;netPlatformRevenue:number}
