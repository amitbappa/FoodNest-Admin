import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearCsrfToken } from '../api/client'
import { deliveryAssignmentsApi, riderArrivalSettingsApi, ridersApi } from '../api/deliveryApi'
import { riderApi } from '../api/riderApi'

const ok = (body: unknown = {}) => Promise.resolve(new Response(JSON.stringify(body), {
  status: 200, headers: { 'Content-Type': 'application/json' },
}))

beforeEach(() => {
  clearCsrfToken(); vi.restoreAllMocks()
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => String(input).endsWith('/csrf')
    ? ok({ headerName: 'X-XSRF-TOKEN', token: 'rider-csrf' }) : ok({}))
})

describe('Rider delivery API contracts', () => {
  it('uses scoped Admin profile and assignment operations with optimistic versions', async () => {
    await ridersApi.list({ active: true, available: true, search: 'Rider' })
    await ridersApi.create(9, 'Rider Nine')
    await ridersApi.startVerification(3, 0)
    await ridersApi.saveVerification(3, { expectedVersion: 1, physicallyPresent: true })
    await ridersApi.requestCorrection(3, 2, 'Bring original ID')
    await ridersApi.verifyOffice(3, 3, 'Checked in person')
    await ridersApi.failVerification(3, 4, 'Original could not be validated')
    await deliveryAssignmentsApi.assign(14, 3)
    await deliveryAssignmentsApi.eligibleRiders(14)
    await deliveryAssignmentsApi.reassign(14, 4, 2, 'Coverage')
    await deliveryAssignmentsApi.cancel(14, 3, 'Order held')
    const calls = vi.mocked(fetch).mock.calls
    expect(String(calls[0][0])).toContain('active=true&available=true&search=Rider')
    expect(calls.some(([url, init]) => String(url).endsWith('/api/admin/orders/14/delivery-assignment/eligible-riders') && !init?.method)).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/delivery-assignment/reassign') && init?.body === '{"riderId":4,"expectedVersion":2,"reason":"Coverage"}')).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/delivery-assignment/cancel') && init?.body === '{"expectedVersion":3,"reason":"Order held"}')).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/office-verification/start') && init?.body === '{"expectedVersion":0}')).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/office-verification/correction') && init?.body === '{"expectedVersion":2,"reason":"Bring original ID"}')).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/office-verification/verify') && init?.body === '{"expectedVersion":3,"remarks":"Checked in person"}')).toBe(true)
  })

  it('uses assignment-scoped Rider actions with bearer auth and no payment mutation endpoint', async () => {
    await riderApi.delivery('rider-token', 8)
    await riderApi.deliveryForOrder('rider-token', 14)
    await riderApi.action('rider-token', 8, 'pickup', 1, 'Collected from Store')
    const calls = vi.mocked(fetch).mock.calls
    expect(calls.some(([url]) => String(url).endsWith('/api/rider/deliveries/by-order/14'))).toBe(true)
    const pickup = calls.find(([url]) => String(url).endsWith('/api/rider/deliveries/8/pickup'))
    expect(pickup?.[1]?.method).toBe('POST')
    expect(pickup?.[1]?.body).toBe('{"expectedVersion":1,"note":"Collected from Store"}')
    expect(new Headers(pickup?.[1]?.headers).get('Authorization')).toBe('Bearer rider-token')
    expect(calls.some(([url]) => /payment|collect|paid/.test(String(url)))).toBe(false)
  })

  it('keeps arrival diagnostics read-only and requires an audited Admin override request', async () => {
    await deliveryAssignmentsApi.arrival(14)
    await deliveryAssignmentsApi.overrideArrival(14, 'PICKUP', 'Store GPS blocked by building', 3)
    await deliveryAssignmentsApi.overridePin(14, 'Customer cannot access PIN', 'pin-override-key', 4)
    await riderArrivalSettingsApi.update({ pickupRadiusMeters: 100, customerRadiusMeters: 150,
      maxAccuracyMeters: 100, maxLocationAgeSeconds: 120, dwellSeconds: 15 })
    const calls = vi.mocked(fetch).mock.calls
    expect(calls.some(([url, init]) => String(url).endsWith('/delivery-assignment/arrival-eligibility') && !init?.method)).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/delivery-assignment/arrival-override')
      && init?.body === '{"targetType":"PICKUP","reason":"Store GPS blocked by building","expectedVersion":3}')).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/delivery-assignment/pin-override')
      && init?.body === '{"reason":"Customer cannot access PIN","idempotencyKey":"pin-override-key","expectedVersion":4}')).toBe(true)
    expect(calls.some(([url, init]) => String(url).endsWith('/api/admin/rider-arrival-settings') && init?.method === 'PUT')).toBe(true)
  })
})
