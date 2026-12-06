import type { Page } from './admin'

export type SellerApplicationStatus = 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'
export type SellerStoreType = 'RESTAURANT' | 'MARKET' | 'GROCERY' | 'MEAT_SHOP' | 'FISH_MARKET'

export interface SellerApplicationHistory {
  id: number
  actorType: 'APPLICANT' | 'ADMIN'
  fromStatus: SellerApplicationStatus | null
  toStatus: SellerApplicationStatus
  reason: string | null
  createdAt: string
}

export interface SellerApplication {
  commercialBusinessId?: number | null
  id: number
  applicantId: number
  applicantName: string
  applicantEmail: string
  status: SellerApplicationStatus
  proposedStoreName: string | null
  proposedStoreType: SellerStoreType | null
  businessEmail: string | null
  businessPhone: string | null
  addressLine1: string | null
  addressLine2: string | null
  city: string | null
  state: string | null
  postalCode: string | null
  country: string | null
  description: string | null
  requestedCurrency: string
  submittedAt: string | null
  reviewedAt: string | null
  rejectionReason: string | null
  createdStoreId: number | null
  createdStoreCode: string | null
  createdStoreStatus: 'OPEN' | 'CLOSED' | 'TEMPORARILY_UNAVAILABLE' | null
  version: number
  createdAt: string
  updatedAt: string
  history: SellerApplicationHistory[]
}

export interface SellerApplicationDraft {
  proposedStoreName: string
  proposedStoreType: SellerStoreType
  businessEmail: string
  businessPhone: string
  addressLine1: string
  addressLine2: string | null
  city: string
  state: string
  postalCode: string
  country: string
  description: string | null
  requestedCurrency: 'INR'
  commercialBusinessId?: number | null
  expectedVersion?: number
}

export type SellerApplicationPage = Page<SellerApplication>
export interface SellerLoginResponse { token: string }
