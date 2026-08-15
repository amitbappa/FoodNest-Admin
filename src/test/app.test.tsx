import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { storesApi } from '../api/catalogApi'
import { clearCsrfToken } from '../api/client'

const dashboard = { totalOrders: 8, totalRevenue: 1000, pendingPayments: 1, createdOrders: 2, confirmedOrders: 1, shippedOrders: 1, deliveredOrders: 3, cancelledOrders: 1, activeStores: 4, unavailableProducts: 5, lowStockProducts: 6 }
const json = (value: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } }))

beforeEach(() => { window.history.replaceState({}, '', '/'); vi.restoreAllMocks(); clearCsrfToken() })

describe('FoodNest Admin foundation', () => {
  it('redirects an unauthenticated visitor to login', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json({ message: 'Unauthorized' }, 401))
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Operator sign in' })).toBeVisible()
  })

  it('validates and submits login without persisting credentials', async () => {
    let csrfCalls = 0
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url.endsWith('/me')) return json({ message: 'Unauthorized' }, 401)
      if (url.endsWith('/csrf')) {
        csrfCalls += 1
        return json({ headerName: 'X-CSRF-TOKEN', token: csrfCalls === 1 ? 'pre-login-csrf' : 'authenticated-csrf' })
      }
      if (url.endsWith('/login')) {
        expect(init?.credentials).toBe('include')
        expect(new Headers(init?.headers).get('X-CSRF-TOKEN')).toBe('pre-login-csrf')
        return json({ email: 'admin@example.com', role: 'ADMIN' })
      }
      if (url === '/api/admin/stores/7') {
        expect(new Headers(init?.headers).get('X-CSRF-TOKEN')).toBe('authenticated-csrf')
        return json({})
      }
      return json(dashboard)
    })
    render(<App />)
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'SecretPassword123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Created orders')).toBeVisible()
    await storesApi.update(7, { code: 'FOOD-1', name: 'Food One', type: 'RESTAURANT', description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 0, deliveryFee: 0, handlingFee: 0, estimatedPreparationMinutes: 10 })
    expect(csrfCalls).toBe(2)
    expect(fetchMock).toHaveBeenCalled()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('shows a generic login failure and clears password', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => String(input).endsWith('/csrf')
      ? json({ headerName: 'X-CSRF-TOKEN', token: 'csrf' }) : json({ message: 'Invalid email or password' }, 401))
    render(<App />)
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Email'), 'user@example.com')
    const password = screen.getByLabelText('Password')
    await user.type(password, 'WrongPassword123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to sign in')
    expect(password).toHaveValue('')
  })

  it('restores a session and renders dashboard values', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url.endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'restored-csrf' })
      if (url.endsWith('/dashboard')) return json(dashboard)
      if (url === '/api/admin/stores/7') {
        expect(new Headers(init?.headers).get('X-CSRF-TOKEN')).toBe('restored-csrf')
        return json({})
      }
      return json({ email: 'admin@example.com', role: 'ADMIN' })
    })
    render(<App />)
    expect(await screen.findByText('admin@example.com')).toBeVisible()
    expect(await screen.findByText('6')).toBeVisible()
    await storesApi.update(7, { code: 'FOOD-1', name: 'Food One', type: 'RESTAURANT', description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 0, deliveryFee: 0, handlingFee: 0, estimatedPreparationMinutes: 10 })
  })

  it('does not expose authenticated routes until restored CSRF initialization completes', async () => {
    let releaseCsrf!: () => void
    const csrfReady = new Promise<void>((resolve) => { releaseCsrf = resolve })
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/csrf')) {
        await csrfReady
        return json({ headerName: 'X-XSRF-TOKEN', token: 'restored-csrf' })
      }
      if (url.endsWith('/dashboard')) return json(dashboard)
      return json({ email: 'admin@example.com', role: 'ADMIN' })
    })

    render(<App />)
    expect(await screen.findByText('Restoring secure session…')).toBeVisible()
    expect(screen.queryByText('admin@example.com')).not.toBeInTheDocument()
    releaseCsrf()
    expect(await screen.findByText('admin@example.com')).toBeVisible()
  })

  it('logs out and returns to login', async () => {
    let csrfCalls = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url.endsWith('/dashboard')) return json(dashboard)
      if (url.endsWith('/csrf')) { csrfCalls += 1; return json({ headerName: 'X-CSRF-TOKEN', token: `csrf-${csrfCalls}` }) }
      if (url.endsWith('/logout')) return Promise.resolve(new Response(null, { status: 204 }))
      if (url.endsWith('/login')) return json({ email: 'admin@example.com', role: 'ADMIN' })
      return json({ email: 'admin@example.com', role: 'ADMIN' })
    })
    render(<App />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Logout' }))
    expect(await screen.findByRole('heading', { name: 'Operator sign in' })).toBeVisible()
    await user.type(screen.getByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'SecretPassword123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(csrfCalls).toBe(3))
  })

  it('refreshes CSRF once when logout rejects a stale token', async () => {
    let csrfCalls = 0
    let logoutCalls = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url.endsWith('/csrf')) {
        csrfCalls += 1
        return json({ headerName: 'X-XSRF-TOKEN', token: `csrf-${csrfCalls}` })
      }
      if (url.endsWith('/logout')) {
        logoutCalls += 1
        const token = new Headers(init?.headers).get('X-XSRF-TOKEN')
        if (logoutCalls === 1) {
          expect(token).toBe('csrf-1')
          return json({ message: 'Access Denied' }, 403)
        }
        expect(token).toBe('csrf-2')
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      if (url.endsWith('/dashboard')) return json(dashboard)
      return json({ email: 'admin@example.com', role: 'ADMIN' })
    })

    render(<App />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Logout' }))
    expect(await screen.findByRole('heading', { name: 'Operator sign in' })).toBeVisible()
    expect(logoutCalls).toBe(2)
    expect(csrfCalls).toBe(2)
  })

  it('keeps the authenticated UI when server logout fails after one retry', async () => {
    let logoutCalls = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url.endsWith('/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'current-csrf' })
      if (url.endsWith('/logout')) {
        logoutCalls += 1
        return json({ message: 'Access Denied' }, 403)
      }
      if (url.endsWith('/dashboard')) return json(dashboard)
      return json({ email: 'admin@example.com', role: 'ADMIN' })
    })

    render(<App />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Logout' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('session is still active')
    expect(screen.getByText('admin@example.com')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Operator sign in' })).not.toBeInTheDocument()
    expect(logoutCalls).toBe(2)
  })

  it('does not restore a server-expired session after logout and refresh', async () => {
    let authenticated = true
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url.endsWith('/csrf')) return json({ headerName: 'X-XSRF-TOKEN', token: 'current-csrf' })
      if (url.endsWith('/logout')) {
        authenticated = false
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      if (url.endsWith('/me') && !authenticated) return json({ message: 'Unauthorized' }, 401)
      if (url.endsWith('/dashboard')) return json(dashboard)
      return json({ email: 'admin@example.com', role: 'ADMIN' })
    })

    const first = render(<App />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Logout' }))
    expect(await screen.findByRole('heading', { name: 'Operator sign in' })).toBeVisible()
    first.unmount()
    window.history.replaceState({}, '', '/')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Operator sign in' })).toBeVisible()
  })

  it('routes a 403 response to Forbidden', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json({ message: 'Forbidden' }, 403))
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeVisible()
  })

  it('keeps an authenticated session on a mutation 403', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url.endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'current-csrf' })
      if (url.endsWith('/dashboard')) return json(dashboard)
      if (url === '/api/admin/stores/7') return json({ message: 'Operation was not accepted' }, 403)
      return json({ email: 'admin@example.com', role: 'ADMIN' })
    })
    render(<App />)
    expect(await screen.findByText('admin@example.com')).toBeVisible()
    await expect(storesApi.update(7, { code: 'FOOD-1', name: 'Food One', type: 'RESTAURANT', description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 0, deliveryFee: 0, handlingFee: 0, estimatedPreparationMinutes: 10 })).rejects.toMatchObject({ status: 403 })
    expect(screen.getByText('admin@example.com')).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Access denied' })).not.toBeInTheDocument()
  })

  it('clears session when a dashboard request returns 401', async () => {
    let calls = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      calls += 1
      return calls === 1 ? json({ email: 'admin@example.com', role: 'ADMIN' }) : json({ message: 'Unauthorized' }, 401)
    })
    render(<App />)
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Operator sign in' })).toBeVisible())
  })

  it('protects the Platform Admin Orders route', async () => {
    window.history.replaceState({}, '', '/orders')
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => json({ email: 'admin@example.com', role: 'ADMIN' }))
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Orders' })).toBeVisible()
    expect(screen.getByText(/platform-wide transaction and fulfillment oversight/i)).toBeVisible()
  })
})
