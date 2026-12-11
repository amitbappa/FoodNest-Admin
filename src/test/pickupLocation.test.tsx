import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoresPage } from '../pages/StoresPage'
import { clearCsrfToken } from '../api/client'
import { parsePickupLocation } from '../utils/pickupLocation'

const latitude = '22.474831809468068'
const longitude = '88.34373218907582'
const json = (value: unknown) => Promise.resolve(new Response(JSON.stringify(value), { status: 200, headers: { 'Content-Type': 'application/json' } }))

beforeEach(() => { vi.restoreAllMocks(); clearCsrfToken() })

describe('pickup coordinate validation', () => {
  it.each([
    [latitude, longitude], ['-90', '-180'], ['90', '180'], ['-90', '180'], ['90', '-180'],
  ])('accepts latitude %s and longitude %s unchanged', (lat, lon) => {
    expect(parsePickupLocation({ address: ' Test pickup ', latitude: lat, longitude: lon })).toEqual({
      value: { pickupAddress: 'Test pickup', pickupLatitude: lat, pickupLongitude: lon },
    })
  })

  it.each([
    ['90.0001', '0', 'Latitude must be between -90 and 90.'],
    ['-90.0001', '0', 'Latitude must be between -90 and 90.'],
    ['0', '180.0001', 'Longitude must be between -180 and 180.'],
    ['0', '-180.0001', 'Longitude must be between -180 and 180.'],
  ])('rejects latitude %s and longitude %s', (lat, lon, error) => {
    expect(parsePickupLocation({ address: '', latitude: lat, longitude: lon })).toEqual({ error })
  })

  it('reports format and precision errors separately from range errors', () => {
    expect(parsePickupLocation({ address: '', latitude: '22x', longitude: '88' })).toEqual({ error: 'Enter a valid latitude.' })
    expect(parsePickupLocation({ address: '', latitude: '22.123456789012345678901', longitude: '88' }))
      .toEqual({ error: 'Latitude supports up to 20 decimal places.' })
  })

  it('sends the exact initial coordinates typed into the Admin Add Store form', async () => {
    const store = { id: 1, code: 'TEST-STORE', name: 'Test Store', type: 'RESTAURANT', orderChannel: 'FOOD',
      description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 0,
      deliveryFee: 0, freeDeliveryThreshold: null, handlingFee: 0, estimatedPreparationMinutes: 10,
      pickupAddress: null, pickupLatitude: null, pickupLongitude: null, createdAt: '', updatedAt: '' }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url.startsWith('/api/admin/stores?')) return json({ content: [store], number: 0, size: 20, totalElements: 1, totalPages: 1 })
      if (url.endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf' })
      if (url === '/api/admin/stores' && init?.method === 'POST') return json(store)
      return json({ message: 'Unexpected request' })
    })
    render(<MemoryRouter><StoresPage /></MemoryRouter>)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Add Store' }))
    await user.type(screen.getByLabelText('Code *'), 'TEST-NEW')
    await user.type(screen.getByLabelText('Name *'), 'New store')
    await user.type(screen.getByLabelText('Latitude'), latitude)
    await user.type(screen.getByLabelText('Longitude'), longitude)
    expect(screen.getByLabelText('Latitude')).toHaveValue(latitude)
    expect(screen.getByLabelText('Longitude')).toHaveValue(longitude)
    await user.click(screen.getByRole('button', { name: 'Save Store' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url) === '/api/admin/stores' && init?.method === 'POST')).toBe(true))
    const sent = fetchMock.mock.calls.find(([url, init]) => String(url) === '/api/admin/stores' && init?.method === 'POST')?.[1]
    expect(JSON.parse(String(sent?.body))).toMatchObject({ pickupLatitude: latitude, pickupLongitude: longitude })
    expect(String(sent?.body)).toContain(`"pickupLatitude":"${latitude}"`)
    expect(String(sent?.body)).toContain(`"pickupLongitude":"${longitude}"`)
  })
})
