import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearCsrfToken } from '../api/client'
import { adminNotificationsApi, riderNotificationsApi, storeNotificationsApi } from '../api/notificationsApi'

const ok = (body: unknown = {}) => Promise.resolve(new Response(JSON.stringify(body), {
  status: 200, headers: { 'Content-Type': 'application/json' },
}))

beforeEach(() => {
  clearCsrfToken(); vi.restoreAllMocks()
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => String(input).endsWith('/csrf')
    ? ok({ headerName: 'X-XSRF-TOKEN', token: 'notification-csrf' }) : ok({}))
})

describe('notification API contracts', () => {
  it('keeps Admin inbox under cookie and CSRF protected Admin routes', async () => {
    await adminNotificationsApi.list(2)
    await adminNotificationsApi.markRead('event-id')
    await adminNotificationsApi.markAllRead()
    const calls = vi.mocked(fetch).mock.calls
    expect(String(calls[0][0])).toContain('/api/admin/notifications?page=2&size=20&sort=createdAt%2Cdesc')
    const read = calls.find(([url]) => String(url).includes('event-id'))
    expect(read?.[1]?.method).toBe('PATCH')
    expect(new Headers(read?.[1]?.headers).get('X-XSRF-TOKEN')).toBe('notification-csrf')
  })

  it('scopes Store inbox to store id with bearer authentication and no credentials cookie', async () => {
    await storeNotificationsApi.list('operator-token', 7, 1)
    await storeNotificationsApi.unreadCount('operator-token', 7)
    const [url, init] = vi.mocked(fetch).mock.calls[0]
    expect(String(url)).toContain('scope=STORE_OPERATOR&storeId=7&page=1')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer operator-token')
    expect(init?.credentials).toBe('omit')
  })

  it('uses dedicated Rider inbox endpoints with bearer authentication', async () => {
    await riderNotificationsApi.list('rider-token', 2)
    await riderNotificationsApi.markAllRead('rider-token')
    const calls = vi.mocked(fetch).mock.calls
    expect(String(calls[0][0])).toContain('/api/rider/notifications?page=2')
    expect(new Headers(calls[0][1]?.headers).get('Authorization')).toBe('Bearer rider-token')
    expect(calls.some(([url, init]) => String(url) === '/api/rider/notifications/read-all' && init?.method === 'PATCH')).toBe(true)
  })
})
