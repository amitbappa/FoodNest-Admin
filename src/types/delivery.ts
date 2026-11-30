import type { RiderFinancialStatement } from './riderFinancialStatement'
import type { Page } from './admin'
import type { OrderChannel } from './catalog'
import type { OrderAddress, OrderStatus, PaymentMethod, PaymentStatus } from './orders'

export type RiderDeliveryStatus = 'ASSIGNED' | 'ACCEPTED' | 'TO_RESTAURANT' | 'ARRIVED_RESTAURANT' | 'WAITING_FOR_ORDER' | 'PICKED_UP' | 'TO_CUSTOMER' | 'OUT_FOR_DELIVERY' | 'ARRIVED_CUSTOMER' | 'PAYMENT_PENDING' | 'DELIVERY_CONFIRMATION' | 'DELIVERED' | 'REJECTED' | 'CANCELLED' | 'FAILED' | 'RETURN_REQUIRED' | 'RETURNED'
export type RiderAccountStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'REJECTED'
export type RiderAvailabilityStatus = 'OFFLINE' | 'ONLINE' | 'BUSY' | 'ON_DELIVERY'
export type RiderOfficeVerificationStatus = 'NOT_STARTED' | 'WAITING_FOR_RIDER' | 'IN_PROGRESS' | 'VERIFIED' | 'NEEDS_CORRECTION' | 'FAILED'
export type DeliveryActorType = 'ADMIN' | 'RIDER'

export interface RiderProfile {
  id: number
  userId: number
  displayName: string
  email: string
  active: boolean
  available: boolean
  version: number
  createdAt: string
  updatedAt: string
  mobile: string | null
  riderCode: string
  accountStatus: RiderAccountStatus
  availabilityStatus: RiderAvailabilityStatus
  vehicleType: string | null
  vehicleNumber: string | null
  kycStatus: string
  profileImageUrl: string | null
  rejectionReason: string | null
  officeVerification?: RiderVerificationSummary | null
  reviewedByUserId?: number | null
  reviewedAt?: string | null
  residentialAddress?: string | null
  emergencyContact?: string | null
  drivingLicenceNumber?: string | null
  identityDocumentType?: string | null
  identityDocumentLastFour?: string | null
  deliveryProviderId: number
  deliveryProviderName: string
  deliveryProviderType: 'PLATFORM' | 'SELLER' | 'THIRD_PARTY'
}

export interface EligibleRiders {
  orderId: number
  deliveryOwner: 'PLATFORM' | 'SELLER' | 'THIRD_PARTY'
  deliveryProviderId: number
  deliveryProviderName: string
  deliveryProviderType: 'PLATFORM' | 'SELLER' | 'THIRD_PARTY'
  riders: RiderProfile[]
}

export interface RiderVerificationSummary {
  status: RiderOfficeVerificationStatus
  version: number
  correctionReason: string | null
  failureReason: string | null
  updatedAt: string
}

export interface RiderOfficeVerification extends RiderVerificationSummary {
  id: number
  riderId: number
  physicallyPresent: boolean
  identityVerified: boolean
  photoMatched: boolean
  mobileVerified: boolean
  addressVerified: boolean
  vehicleVerified: boolean
  vehicleNumberVerified: boolean
  licenceVerified: boolean
  vehicleDocumentVerified: boolean
  emergencyContactVerified: boolean
  startedByUserId: number | null
  startedByEmail: string | null
  startedAt: string | null
  completedByUserId: number | null
  completedByEmail: string | null
  completedAt: string | null
  remarks: string | null
  createdAt: string
}

export interface DeliveryHistory {
  status: RiderDeliveryStatus
  actorType: DeliveryActorType
  note: string | null
  occurredAt: string
}

export interface DeliveryAssignment {
  id: number
  version: number
  active: boolean
  status: RiderDeliveryStatus
  orderId: number
  orderNumber: string
  orderStatus: OrderStatus
  orderChannel: OrderChannel
  storeId: number | null
  storeName: string | null
  deliveryOwner: 'PLATFORM' | 'SELLER' | 'THIRD_PARTY'
  deliveryProviderId: number | null
  deliveryProviderName: string | null
  deliveryProviderType: 'PLATFORM' | 'SELLER' | 'THIRD_PARTY'
  riderId: number
  riderDisplayName: string
  customerName: string | null
  customerPhone: string | null
  deliveryAddress: OrderAddress | null
  deliveryInstructions: string | null
  paymentMethod: PaymentMethod | null
  paymentStatus: PaymentStatus | null
  paymentAmount: number | null
  currency: string
  assignedAt: string
  acceptedAt: string | null
  pickedUpAt: string | null
  outForDeliveryAt: string | null
  deliveredAt: string | null
  cancelledAt: string | null
  cancellationReason: string | null
  proofRequired: boolean
  failedPinAttempts: number
  pinLockedUntil: string | null
  history: DeliveryHistory[]
}

export interface ArrivalEligibility {
  eligible: boolean
  targetType: 'PICKUP' | 'CUSTOMER' | null
  distanceMeters: number | null
  radiusMeters: number
  accuracyMeters: number | null
  locationAgeSeconds: number | null
  dwellSatisfied: boolean
  reasonCode: string
}

export interface RiderArrivalSettings {
  pickupRadiusMeters: number
  customerRadiusMeters: number
  maxAccuracyMeters: number
  maxLocationAgeSeconds: number
  dwellSeconds: number
}

export interface StoreDeliveryStatus {
  assignmentId: number
  status: RiderDeliveryStatus
  riderDisplayName: string
  assignedAt: string
  pickedUpAt: string | null
  outForDeliveryAt: string | null
  deliveredAt: string | null
}

export type RiderPage = Page<RiderProfile>
export type DeliveryPage = Page<DeliveryAssignment>

export interface RiderLocation {
  deliveryId: number
  latitude: number
  longitude: number
  accuracy: number
  speed: number | null
  bearing: number | null
  capturedAt: string
  receivedAt: string
  stale: boolean
}

export interface RiderMoneySummary {
  statement?: RiderFinancialStatement | null;
  deliveryEarnings: number
  incentives: number
  adjustments: number
  totalEarnings: number
  cashCollected: number
  cashSettled: number
  cashOutstanding: number
  payoutStatus: string | null
  payoutReference: string | null
}

export interface AdminRiderDetail {
  profile: RiderProfile
  activeDelivery: DeliveryAssignment | null
  recentDeliveries: DeliveryAssignment[]
  money: RiderMoneySummary
  settlements: Record<string, unknown>[]
  payouts: Record<string, unknown>[]
  issues: Record<string, unknown>[]
  latestLocation: RiderLocation | null
}
