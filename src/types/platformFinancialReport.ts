export interface PlatformFinancialReport {
 scope: string; recognition: string; supplySnapshots?: SupplySnapshot[];
 snapshots: {currency:string;orderStatus:string;paymentStatus:string;paymentMethod:string;calculationVersion:string;deliveryOwner:string;recipient:string;paymentCollector:string;compensationResponsibility:string;orders:number;customerDeliveryFees:number;sellerMerchandise:number;sellerDelivery:number;sellerCommission:number;sellerNet:number;customerPlatformFees:number;deliveryGrossMargins:number;capturedServiceFees:number;subsidies:number;quotedContributionEstimate:number}[];
 payments: {currency:string;method:string;status:string;orderStatus:string;count:number;recordedAmount:number;recordedRefundAmount:number}[];
 sellerLedger: LedgerBucket[]; deliveryLedger: LedgerBucket[];
 refunds: {currency:string;status:string;provider:string;count:number;customerTotal:number;sellerDebit:number;platformAttribution:number;deliveryComponent:number;platformPromotionReversal:number}[];
 exceptions: {reason:string;count:number}[]; warnings:string[]; controls?: {currency:string;component:string;status:string;amount:number}[];
}
interface LedgerBucket {currency:string;recipient:string;component:string;status:string;count:number;gross:number|null;fee:number|null;signedAmount:number;net:number|null}

export interface SupplySnapshot {
 currency: string; orderStatus: string; paymentStatus: string; paymentMethod: string; deliveryOwner: string; orders: number
 customerPayable: number; platformFeeRevenue: number; commissionRevenue: number; deliveryRevenue: number
 ecoTax: number; platformTax: number; sellerTax: number; providerTax: number; sellerPayable: number
 riderPayable: number; agencyPayable: number; deliveryCompensation: number; platformPromotion: number
 subsidy: number; platformContribution: number
}
