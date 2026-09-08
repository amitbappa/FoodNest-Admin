export type PlatformFeeType = 'FIXED_AMOUNT' | 'PERCENTAGE'

export interface PlatformFinancialConfig {
  taxEnabled: boolean
  taxName: string
  taxRatePercent: number
  platformFeeEnabled: boolean
  platformFeeType: PlatformFeeType | null
  platformFeeValue: number
  platformFeeCurrency: string | null
  version: number
  updatedAt: string
}

export type PlatformFinancialConfigRequest = Omit<PlatformFinancialConfig, 'updatedAt' | 'version'> & {
  expectedVersion: number
}

export interface StoreDeliverySettings {
  storeId: number
  currency: string
  deliveryFee: number
  freeDeliveryThreshold: number | null
}
