import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RidersPage } from '../pages/RidersPage'
import { clearCsrfToken } from '../api/client'

const mocks = vi.hoisted(() => ({ list: vi.fn(), detail: vi.fn(), verification: vi.fn() }))
vi.mock('../api/deliveryApi', () => ({ ridersApi: mocks }))

const profile = { id: 1, displayName: 'Demo Rider', active: true, available: true,
  accountStatus: 'ACTIVE', availabilityStatus: 'ONLINE', deliveryProviderId: 1,
  deliveryProviderName: 'Bazaarilla', deliveryProviderType: 'PLATFORM', officeVerification: null }
const detail = { profile, activeDelivery: null, recentDeliveries: [], latestLocation: null,
  money: { totalEarnings: 0, cashCollected: 0, cashSettled: 0, cashOutstanding: 0 },
  settlements: [], payouts: [], issues: [] }
const providers = [{ id: 1, name: 'Bazaarilla', providerType: 'PLATFORM', active: true },
  { id: 11, name: 'QA Fish Market Delivery', providerType: 'SELLER', active: true }]
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
})

beforeEach(() => {
  vi.restoreAllMocks(); clearCsrfToken()
  mocks.list.mockReset().mockResolvedValue({ content: [profile], number: 0, totalPages: 1 })
  mocks.detail.mockReset().mockResolvedValue(detail)
  mocks.verification.mockReset().mockResolvedValue({ status: 'WAITING_FOR_RIDER' })
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    if (String(input).endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'qa-csrf' })
    if (String(input).endsWith('/providers')) return json(providers)
    return new Response(null, { status: 204 })
  })
})

async function openChange() {
  render(<RidersPage />)
  await userEvent.click(await screen.findByRole('button', { name: 'Inspect' }))
  await userEvent.selectOptions(await screen.findByLabelText('Authorized provider'), '11')
  await userEvent.type(screen.getByLabelText('Mandatory audit reason'), 'QA provider verification')
}

describe('Rider provider change response and read-back', () => {
  it('handles an empty 204 and refreshes the displayed provider and selector from Backend truth', async () => {
    mocks.detail.mockResolvedValueOnce(detail).mockResolvedValueOnce({ ...detail,
      profile: { ...profile, deliveryProviderId: 11, deliveryProviderName: 'QA Fish Market Delivery', deliveryProviderType: 'SELLER' } })
    await openChange()
    await userEvent.click(screen.getByRole('button', { name: 'Change Rider provider' }))
    await waitFor(() => expect(screen.getByText('QA Fish Market Delivery', { selector: 'strong' })).toBeVisible())
    expect(mocks.detail).toHaveBeenCalledTimes(2)
    expect(screen.getByLabelText('Authorized provider')).toHaveValue('11')
    expect(screen.getByLabelText('Mandatory audit reason')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Change Rider provider' })).toBeDisabled()
    expect(screen.queryByText(/JSON.parse|unexpected end/i)).not.toBeInTheDocument()
    expect(vi.mocked(fetch).mock.calls.some(([url, init]) =>
      String(url).endsWith('/api/admin/delivery-economics/riders/1/provider') && init?.method === 'PUT'
      && init?.body === '{"providerId":11,"reason":"QA provider verification"}')).toBe(true)
  })

  it('displays a Backend JSON rejection and retains the current provider without a success refresh', async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'qa-csrf' })
      if (String(input).endsWith('/providers')) return json(providers)
      return json({ message: 'Provider cannot be changed while this Rider has an active delivery.' }, 409)
    })
    await openChange()
    await userEvent.click(screen.getByRole('button', { name: 'Change Rider provider' }))
    expect(await screen.findByText('Provider cannot be changed while this Rider has an active delivery.')).toBeVisible()
    expect(screen.getByText('Bazaarilla', { selector: 'strong' })).toBeVisible()
    expect(mocks.detail).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Mandatory audit reason')).toHaveValue('QA provider verification')
  })

  it('requires an audit reason before sending a provider change', async () => {
    render(<RidersPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Inspect' }))
    await userEvent.selectOptions(await screen.findByLabelText('Authorized provider'), '11')
    expect(screen.getByRole('button', { name: 'Change Rider provider' })).toBeDisabled()
    expect(vi.mocked(fetch).mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('clears a prior rejection after a successful retry and persisted detail refresh', async () => {
    mocks.detail.mockResolvedValueOnce(detail).mockResolvedValueOnce({ ...detail,
      profile: { ...profile, deliveryProviderId: 11, deliveryProviderName: 'QA Fish Market Delivery', deliveryProviderType: 'SELLER' } })
    let attempts = 0
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).endsWith('/csrf')) return json({ headerName: 'X-CSRF-TOKEN', token: 'qa-csrf' })
      if (String(input).endsWith('/providers')) return json(providers)
      return ++attempts === 1 ? json({ message: 'Provider cannot be changed while this Rider has an active delivery.' }, 409)
        : new Response(null, { status: 204 })
    })
    await openChange()
    await userEvent.click(screen.getByRole('button', { name: 'Change Rider provider' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Provider cannot be changed while this Rider has an active delivery.')
    await userEvent.click(screen.getByRole('button', { name: 'Change Rider provider' }))
    expect(await screen.findByText('QA Fish Market Delivery', { selector: 'strong' })).toBeVisible()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
