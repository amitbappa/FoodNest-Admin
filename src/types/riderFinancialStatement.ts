export const settlementStatusLabels = {
  PENDING: 'Pending internal approval', APPROVED: 'Approved internally', PROCESSING: 'Processing internally',
  PAID: 'Marked paid in Bazaarilla', FAILED: 'Failed / requiring review', REVERSED: 'Reversed',
} as const
export interface RiderCurrencyTotals {
  riderId: number; currency: string; grossDeliveryEarnings: number; capturedServiceFees: number;
  recordedNetDeliveryEarnings: number; netByStatus: Partial<Record<keyof typeof settlementStatusLabels, number>>; entryCount: number;
}
export interface RiderFinancialStatement {
  period: string; fromInclusive: string; toExclusive: string; currencies: RiderCurrencyTotals[];
  entries: { id: number; orderId: number; assignmentId: number; currency: string; gross: number; capturedFee: number; net: number; status: string; calculationVersion: string; reconciliation: string; recordedAt: string; internallyMarkedPaidAt: string | null }[];
  historyTruncated: boolean; exceptionCount: number;
  exceptions: { assignmentId: number | null; settlementId: number | null; reason: string }[];
  legacyPayouts: { id: number; amount: number; currency: string; status: string; reference: string | null; processedAt: string | null }[];
  cashCollections: { currency: string; status: string; recordedAmount: number; recordCount: number }[];
  unverifiedCashRecords: { id: number; status: string; recordedCollected: number; recordedRemitted: number; reference: string | null }[];
  cashReconciliation?: RiderCashReconciliation | null;
  warnings: string[];
}

export interface CashCurrencyStatus {
  currency: string; status: string; recordedAmount: number; consistentRecordedAmount: number;
  recordCount: number; inconsistentRecordCount: number;
}
export interface RiderCashReconciliation {
  periodCollections: CashCurrencyStatus[]; lifetimeCollections: CashCurrencyStatus[];
  collectionExceptionCount: number;
  collectionExceptions: { collectionId: number; orderId: number; reasons: string[] }[];
  remittanceRecordCount: number; overlappingRemittanceCount: number;
  remittanceRecords: { id: number; periodStart: string; periodEnd: string; status: string;
    recordedCollected: number; recordedRemitted: number; recordedDifference: number; warnings: string[] }[];
  collectionExceptionsTruncated: boolean; remittanceHistoryTruncated: boolean;
}
