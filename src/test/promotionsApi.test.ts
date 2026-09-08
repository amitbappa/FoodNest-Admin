import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminPromotionsApi, storePromotionsApi } from '../api/promotionsApi'
import { clearCsrfToken } from '../api/client'
import type { Promotion, PromotionForm } from '../types/promotions'

const page = { content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 }
const ok = (body: unknown = page) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }))
const request: PromotionForm = { code: 'food10', name: 'Food ten', description: null, scope: 'PLATFORM',
  discountType: 'PERCENTAGE', percentageValue: 10, fixedAmount: null, currency: 'INR', maximumDiscountAmount: 100,
  minimumOrderAmount: 500, startsAt: '2026-09-07T10:00', endsAt: null, totalUsageLimit: 100,
  perUserUsageLimit: 1, enabled: true }
const promotion = { id: 8, version: 3, enabled: true } as Promotion

beforeEach(() => {
  clearCsrfToken(); vi.restoreAllMocks()
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => String(input).endsWith('/csrf')
    ? ok({ headerName: 'X-CSRF-TOKEN', token: 'promo-csrf' }) : ok())
})

describe('promotion API contracts', () => {
  it('uses Admin CSRF APIs for platform management and optimistic updates', async () => {
    await adminPromotionsApi.list(1, 'PLATFORM', 'FOOD')
    await adminPromotionsApi.create(request)
    await adminPromotionsApi.update(promotion, request)
    await adminPromotionsApi.enabled(promotion, false)
    const calls = vi.mocked(fetch).mock.calls
    expect(calls.some(([url]) => String(url).includes('/api/admin/promotions?page=1') && String(url).includes('scope=PLATFORM'))).toBe(true)
    expect(calls.find(([url]) => String(url) === '/api/admin/promotions')?.[1]?.body).not.toContain('discountAmount')
    expect(calls.find(([url]) => String(url) === '/api/admin/promotions/8')?.[1]?.body).toContain('"expectedVersion":3')
    expect(new Headers(calls.find(([url]) => String(url) === '/api/admin/promotions/8/enabled')?.[1]?.headers).get('X-CSRF-TOKEN')).toBe('promo-csrf')
  })

  it('scopes Store Manager calls to URL Store and bearer identity', async () => {
    await storePromotionsApi.list('operator-token', 12)
    await storePromotionsApi.create('operator-token', 12, { ...request, scope: undefined, storeId: undefined, currency: undefined })
    await storePromotionsApi.enabled('operator-token', 12, promotion, false)
    const calls = vi.mocked(fetch).mock.calls
    expect(calls.every(([url]) => !String(url).includes('/stores/99/'))).toBe(true)
    expect(calls.some(([url]) => String(url).startsWith('/api/store-operator/stores/12/promotions'))).toBe(true)
    const create = calls.find(([url, init]) => String(url) === '/api/store-operator/stores/12/promotions' && init?.method === 'POST')
    expect(new Headers(create?.[1]?.headers).get('Authorization')).toBe('Bearer operator-token')
    expect(create?.[1]?.body).not.toContain('storeId')
  })
})
