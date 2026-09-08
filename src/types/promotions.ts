import type { Page } from './admin'

export type PromotionScope = 'PLATFORM' | 'STORE'
export type PromotionDiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT'
export interface Promotion {
  id: number; code: string; name: string; description: string | null; scope: PromotionScope
  storeId: number | null; storeName: string | null; discountType: PromotionDiscountType
  percentageValue: number | null; fixedAmount: number | null; currency: string
  maximumDiscountAmount: number | null; minimumOrderAmount: number; startsAt: string; endsAt: string | null
  totalUsageLimit: number | null; perUserUsageLimit: number | null; enabled: boolean
  activeUsage: number; consumedUsage: number; releasedUsage: number; reversedUsage: number
  version: number; createdAt: string; updatedAt: string
}
export type PromotionPage = Page<Promotion>
export interface PromotionRedemption { id: number; orderId: number; status: 'RESERVED' | 'CONSUMED' | 'RELEASED' | 'REVERSED'; discountAmount: number; currency: string; consumedAt: string | null; releasedAt: string | null; reversedAt: string | null; createdAt: string }
export interface PromotionForm {
  code: string; name: string; description: string | null; scope?: PromotionScope; storeId?: number | null
  discountType: PromotionDiscountType; percentageValue: number | null; fixedAmount: number | null
  currency?: string; maximumDiscountAmount: number | null; minimumOrderAmount: number
  startsAt: string; endsAt: string | null; totalUsageLimit: number | null; perUserUsageLimit: number | null
  enabled: boolean; expectedVersion?: number | null
}
