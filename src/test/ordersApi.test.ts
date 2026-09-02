import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearCsrfToken } from '../api/client'
import { ordersApi } from '../api/ordersApi'

const ok = (body: unknown = {}) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }))

beforeEach(() => {
  clearCsrfToken(); vi.restoreAllMocks()
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => String(input).endsWith('/csrf') ? ok({ headerName: 'X-XSRF-TOKEN', token: 'order-csrf' }) : ok({}))
})

describe('Admin order API contracts', () => {
  it('sends bounded newest-first filters', async () => {
    await ordersApi.list({ page: 2, status: 'SHIPPED', channel: 'MARKET', storeId: 4, orderNumber: 'ORD-4', createdFrom: '2026-08-01T00:00', createdTo: '2026-08-15T23:59' })
    const url = String(vi.mocked(fetch).mock.calls.at(-1)?.[0])
    for (const expected of ['page=2', 'size=20', 'sort=createdAt%2Cdesc', 'status=SHIPPED', 'channel=MARKET', 'storeId=4', 'orderNumber=ORD-4', 'createdFrom=2026-08-01T00%3A00']) expect(url).toContain(expected)
  })

  it('uses only explicit lifecycle endpoints with CSRF', async () => {
    await ordersApi.cancel(8); await ordersApi.ship(8, 'FoodNest Delivery'); await ordersApi.collectCod(8); await ordersApi.deliver(8)
    const calls = vi.mocked(fetch).mock.calls
    expect(calls.some(([url, init]) => String(url) === '/api/admin/orders/8/cancel' && init?.method === 'POST')).toBe(true)
    expect(calls.some(([url, init]) => String(url) === '/api/admin/orders/8/ship' && init?.method === 'POST' && init.body === '{"carrier":"FoodNest Delivery"}')).toBe(true)
    expect(calls.some(([url, init]) => String(url) === '/api/admin/orders/8/deliver' && init?.method === 'PUT')).toBe(true)
    expect(calls.some(([url, init]) => String(url) === '/api/admin/orders/8/payments/cash-on-delivery/collect' && init?.method === 'POST')).toBe(true)
    expect(calls.some(([url]) => String(url).endsWith('/status'))).toBe(false)
    expect(new Headers(calls.find(([url]) => String(url).endsWith('/cancel'))?.[1]?.headers).get('X-XSRF-TOKEN')).toBe('order-csrf')
  })
})
