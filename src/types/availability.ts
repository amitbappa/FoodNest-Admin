export type AvailabilityReason = 'AVAILABLE' | 'OUTSIDE_BUSINESS_HOURS' | 'TEMPORARILY_UNAVAILABLE' | 'MANUALLY_CLOSED' | 'SPECIAL_CLOSURE' | 'NOT_ACCEPTING_ORDERS' | 'INVALID_SCHEDULE'
export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY'

export interface BusinessHourInterval { openTime: string; closeTime: string; overnight: boolean }
export interface DayBusinessHours { dayOfWeek: Weekday; intervals: BusinessHourInterval[] }
export interface SpecialClosure { id: number; date: string; allDay: boolean; startTime: string | null; endTime: string | null; reason: string | null; createdAt: string }
export interface StoreAvailability {
  available: boolean; reason: AvailabilityReason; timeZone: string; currentLocalDateTime: string
  currentDayHours: BusinessHourInterval[]; closesAt: string | null; nextOpenAt: string | null
  temporaryUnavailableUntil: string | null; customerMessage: string
}
export interface StoreBusinessHours {
  storeId: number; timeZone: string; version: number; configured: boolean
  weeklyHours: DayBusinessHours[]; specialClosures: SpecialClosure[]; availability: StoreAvailability
}
export interface WeeklyBusinessHoursInput { timeZone: string; expectedVersion: number; days: Array<{dayOfWeek: Weekday; intervals: Array<{openTime: string; closeTime: string}>}> }
export interface SpecialClosureInput { date: string; allDay: boolean; startTime: string | null; endTime: string | null; reason: string | null; expectedVersion: number }
