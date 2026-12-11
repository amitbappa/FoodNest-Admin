import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoreDetailPage } from '../pages/StoreDetailPage'

const mocks = vi.hoisted(() => ({
  storeGet: vi.fn(), membersList: vi.fn(), memberAdd: vi.fn(),
  memberChangeRole: vi.fn(), memberRemove: vi.fn(), userSearch: vi.fn(),
}))

vi.mock('../api/catalogApi', () => ({
  storesApi: { get: mocks.storeGet },
  storeMembershipsApi: {
    list: mocks.membersList, add: mocks.memberAdd, changeRole: mocks.memberChangeRole,
    remove: mocks.memberRemove, searchUsers: mocks.userSearch,
  },
}))

vi.mock('../api/codApi', () => ({
  codApi: {
    store: async () => ({ enabled: false, globalEnabled: false, version: 0, deliveryMode: 'PLATFORM_DELIVERY',
      defaultOwner: 'PLATFORM', eligibilityReason: 'GLOBAL_DISABLED', option: null, history: [] }),
  },
}))
vi.mock('../api/deliveryEconomicsApi', () => ({ deliveryEconomicsApi: { providers: async () => [] } }))
vi.mock('../components/PickupPointPanel', () => ({ PickupPointPanel: () => null }))

const store = { id: 7, code: 'FISH-7', name: 'Morning Fish Market', type: 'FISH_MARKET', orderChannel: 'MARKET', description: '', imageUrl: null, active: true, acceptingOrders: true, minimumOrderAmount: 0, deliveryFee: 0, handlingFee: 0, estimatedPreparationMinutes: 10, createdAt: '', updatedAt: '', currency: 'INR', operationalStatus: 'OPEN' } as const
const membership = { id: 31, storeId: 7, userId: 18, userEmail: 'seller@example.com', userName: 'Seller Eighteen', role: 'STORE_MANAGER', createdAt: '2026-08-23T08:00:00', updatedAt: '2026-08-23T08:00:00' } as const

function renderPage() {
  return render(<MemoryRouter initialEntries={['/stores/7']}><Routes><Route path="/stores/:storeId" element={<StoreDetailPage />} /></Routes></MemoryRouter>)
}

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.storeGet.mockResolvedValue(store); mocks.membersList.mockResolvedValue([membership])
  mocks.memberAdd.mockResolvedValue(membership); mocks.memberChangeRole.mockResolvedValue({ ...membership, role: 'STORE_STAFF' })
  mocks.memberRemove.mockResolvedValue(undefined); mocks.userSearch.mockResolvedValue([{ id: 18, email: 'seller@example.com', name: 'Seller Eighteen' }])
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

describe('Admin Store membership management', () => {
  it('shows a loading state and then the active member list', async () => {
    let resolveMembers!: (value: typeof membership[]) => void
    mocks.membersList.mockReturnValue(new Promise((resolve) => { resolveMembers = resolve }))
    renderPage()
    expect(screen.getByText('Loading Store members…')).toBeVisible()
    resolveMembers([membership])
    expect(await screen.findByText('Seller Eighteen')).toBeVisible()
    expect(screen.getByText('seller@example.com')).toBeVisible()
    expect(screen.getByRole('combobox', { name: 'Role for seller@example.com' })).toHaveValue('STORE_MANAGER')
  })

  it('searches by user ID and adds the selected manager', async () => {
    renderPage(); const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Add Member' }))
    await user.type(screen.getByLabelText('User ID, email, or name'), '18')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    expect(await screen.findByText('User 18 · seller@example.com')).toBeVisible()
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add Member' }))
    await waitFor(() => expect(mocks.userSearch).toHaveBeenCalledWith('18'))
    await waitFor(() => expect(mocks.memberAdd).toHaveBeenCalledWith(7, 18, 'STORE_MANAGER'))
    expect(await screen.findByText('Store member added.')).toBeVisible()
    expect(mocks.membersList).toHaveBeenCalledTimes(2)
  })

  it('changes role and removes membership after confirmation', async () => {
    renderPage(); const user = userEvent.setup()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Role for seller@example.com' }), 'STORE_STAFF')
    await user.click(screen.getByRole('button', { name: 'Change Role' }))
    await waitFor(() => expect(mocks.memberChangeRole).toHaveBeenCalledWith(7, 31, 'STORE_STAFF'))
    expect(await screen.findByText('Membership role updated.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(window.confirm).toHaveBeenCalledWith('Remove seller@example.com from this Store?')
    await waitFor(() => expect(mocks.memberRemove).toHaveBeenCalledWith(7, 31))
    expect(await screen.findByText('Store membership removed.')).toBeVisible()
  })

  it('shows safe API errors for list and add failures', async () => {
    mocks.membersList.mockRejectedValueOnce(new Error('Store members unavailable'))
    const first = renderPage()
    expect(await screen.findByRole('alert')).toHaveTextContent('Store members unavailable')
    first.unmount()

    mocks.membersList.mockResolvedValue([membership]); mocks.memberAdd.mockRejectedValueOnce(new Error('User already has an active membership for this Store'))
    renderPage(); const user = userEvent.setup()
    await user.click((await screen.findAllByRole('button', { name: 'Add Member' })).at(-1)!)
    await user.type(screen.getByLabelText('User ID, email, or name'), 'seller@example.com')
    await user.click(screen.getByRole('button', { name: 'Search' }))
    await screen.findByText('User 18 · seller@example.com')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add Member' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('User already has an active membership')
  })
})
