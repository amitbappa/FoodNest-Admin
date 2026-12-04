import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeliveryAssignmentPanel } from '../components/DeliveryAssignmentPanel'
import { RiderDeliveryDetailPage } from '../pages/RiderDeliveryDetailPage'
import { ApiError } from '../api/client'

const mocks = vi.hoisted(() => ({ current: vi.fn(), eligible: vi.fn(), assign: vi.fn(), reassign: vi.fn(), cancel: vi.fn(), settings: vi.fn(), updateSettings: vi.fn(), detail: vi.fn(), action: vi.fn(), logout: vi.fn() }))
vi.mock('../api/deliveryApi', () => ({
  deliveryAssignmentsApi: { current: mocks.current, eligibleRiders: mocks.eligible, assign: mocks.assign, reassign: mocks.reassign, cancel: mocks.cancel },
  riderArrivalSettingsApi: { get: mocks.settings, update: mocks.updateSettings },
}))
vi.mock('../api/riderApi', () => ({ riderApi: { delivery: mocks.detail, action: mocks.action } }))
vi.mock('../auth/RiderAuthContext', () => ({ useRiderAuth: () => ({ token: 'rider-token', logout: mocks.logout }) }))

const address = { fullName: 'Delivery Customer', phone: '9000000000', addressLine1: '1 Safe Street', addressLine2: null, city: 'Kolkata', state: 'WB', postalCode: '700001', country: 'India' }
const assignment = { id: 5, version: 0, active: true, status: 'ASSIGNED', orderId: 14, orderNumber: 'ORD-14', orderStatus: 'CONFIRMED', orderChannel: 'FOOD', storeId: 3, storeName: 'Green Kitchen', riderId: 2, riderDisplayName: 'Rider Two', customerName: 'Delivery Customer', customerPhone: '9000000000', deliveryAddress: address, deliveryInstructions: 'Ring bell', paymentMethod: 'RAZORPAY', paymentStatus: 'SUCCESS', paymentAmount: 220, currency: 'INR', assignedAt: '2026-09-05T10:00:00', acceptedAt: null, pickedUpAt: null, outForDeliveryAt: null, deliveredAt: null, cancelledAt: null, cancellationReason: null, history: [{ status: 'ASSIGNED', actorType: 'ADMIN', note: null, occurredAt: '2026-09-05T10:00:00' }] } as const

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.eligible.mockResolvedValue({ orderId: 14, deliveryOwner: 'SELLER', deliveryProviderId: 7,
    deliveryProviderName: 'Green Kitchen Delivery', deliveryProviderType: 'SELLER',
    riders: [{ id: 2, displayName: 'Rider Two', active: true, available: true, deliveryProviderId: 7 }] })
  mocks.settings.mockResolvedValue({ pickupRadiusMeters: 100, customerRadiusMeters: 150,
    maxAccuracyMeters: 100, maxLocationAgeSeconds: 120, dwellSeconds: 15 })
  mocks.assign.mockResolvedValue(assignment); mocks.detail.mockResolvedValue(assignment); mocks.action.mockResolvedValue({ ...assignment, version: 1, status: 'ACCEPTED' })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

describe('Rider delivery workflow UI', () => {
  it('lets Admin assign only a concrete available Rider when the Store handoff is ready', async () => {
    mocks.current.mockRejectedValueOnce(new ApiError(404, 'Delivery assignment not found')).mockResolvedValue(assignment)
    render(<MemoryRouter><DeliveryAssignmentPanel orderId={14} eligible /></MemoryRouter>)
    await userEvent.selectOptions(await screen.findByLabelText('Available Rider'), '2')
    await userEvent.click(screen.getByRole('button', { name: 'Assign Rider' }))
    expect(mocks.eligible).toHaveBeenCalledWith(14)
    await waitFor(() => expect(mocks.assign).toHaveBeenCalledWith(14, 2))
    expect(await screen.findByRole('heading', { name: 'Delivery timeline' })).toBeVisible()
  })

  it('shows only order-provider Riders and explains an empty eligible set', async () => {
    mocks.current.mockRejectedValue(new ApiError(404, 'Delivery assignment not found'))
    mocks.eligible.mockResolvedValueOnce({ orderId: 14, deliveryOwner: 'SELLER', deliveryProviderId: 11,
      deliveryProviderName: 'QA Fish Market Delivery', deliveryProviderType: 'SELLER', riders: [] })
    const rendered = render(<MemoryRouter><DeliveryAssignmentPanel orderId={14} eligible /></MemoryRouter>)
    expect(await screen.findByText('QA Fish Market Delivery')).toBeVisible()
    expect(screen.getByText('Seller')).toBeVisible()
    expect(screen.getByText('No eligible Riders for QA Fish Market Delivery.')).toBeVisible()
    expect(screen.queryByText('Demo Rider')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Available Rider')).not.toBeInTheDocument()
    rendered.unmount()

    mocks.eligible.mockResolvedValueOnce({ orderId: 14, deliveryOwner: 'SELLER', deliveryProviderId: 11,
      deliveryProviderName: 'QA Fish Market Delivery', deliveryProviderType: 'SELLER',
      riders: [{ id: 8, displayName: 'Fish Market Rider', active: true, available: true, deliveryProviderId: 11 }] })
    render(<MemoryRouter><DeliveryAssignmentPanel orderId={14} eligible /></MemoryRouter>)
    expect(await screen.findByRole('option', { name: 'Fish Market Rider' })).toBeVisible()
    expect(screen.queryByRole('option', { name: 'Demo Rider' })).not.toBeInTheDocument()
  })

  it('uses the same order-scoped eligible Riders for reassignment', async () => {
    mocks.current.mockResolvedValue(assignment)
    mocks.eligible.mockResolvedValue({ orderId: 14, deliveryOwner: 'SELLER', deliveryProviderId: 7,
      deliveryProviderName: 'Green Kitchen Delivery', deliveryProviderType: 'SELLER',
      riders: [{ id: 9, displayName: 'Replacement Seller Rider', active: true, available: true, deliveryProviderId: 7 }] })
    mocks.reassign.mockResolvedValue({ ...assignment, riderId: 9, riderDisplayName: 'Replacement Seller Rider' })
    render(<MemoryRouter><DeliveryAssignmentPanel orderId={14} eligible /></MemoryRouter>)
    await userEvent.selectOptions(await screen.findByLabelText('Replacement Rider'), '9')
    await userEvent.click(screen.getByRole('button', { name: 'Reassign Rider' }))
    await waitFor(() => expect(mocks.reassign).toHaveBeenCalledWith(14, 9, 0, undefined))
  })

  it('refreshes a stale Rider selection and keeps the active assignment and Backend conflict', async () => {
    const stale = { id: 9, displayName: 'Stale Seller Rider', active: true, available: true, deliveryProviderId: 7 }
    const otherProvider = { ...stale, id: 10, displayName: 'Other Seller Rider', deliveryProviderId: 99 }
    const valid = { ...stale, id: 12, displayName: 'Available Seller Rider' }
    const eligible = { orderId: 14, deliveryOwner: 'SELLER', deliveryProviderId: 7,
      deliveryProviderName: 'Green Kitchen Delivery', deliveryProviderType: 'SELLER' }
    mocks.current.mockResolvedValue(assignment)
    mocks.eligible.mockResolvedValueOnce({ ...eligible, riders: [stale, otherProvider] })
      .mockResolvedValueOnce({ ...eligible, riders: [valid] })
    mocks.reassign.mockRejectedValueOnce(new ApiError(409, 'Rider is not authorized for this delivery provider'))
    render(<MemoryRouter><DeliveryAssignmentPanel orderId={14} eligible /></MemoryRouter>)

    await userEvent.selectOptions(await screen.findByLabelText('Replacement Rider'), '9')
    expect(screen.queryByRole('option', { name: 'Other Seller Rider' })).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Assignment reason'), 'Change delivery cover')
    await userEvent.click(screen.getByRole('button', { name: 'Reassign Rider' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Rider is not authorized for this delivery provider')
    expect(screen.getByText('Rider Two')).toBeVisible()
    expect(screen.getByLabelText('Assignment reason')).toHaveValue('Change delivery cover')
    expect(screen.queryByRole('option', { name: 'Stale Seller Rider' })).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Available Seller Rider' })).toBeVisible()
    expect(screen.getByLabelText('Replacement Rider')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Reassign Rider' })).toBeDisabled()
    expect(mocks.eligible).toHaveBeenCalledTimes(2)
    expect(mocks.reassign).toHaveBeenCalledTimes(1)
  })

  it('shows Rider-safe delivery data and advances only the current assignment version', async () => {
    render(<MemoryRouter initialEntries={['/rider/deliveries/5']}><Routes><Route path="/rider/deliveries/:deliveryId" element={<RiderDeliveryDetailPage />} /></Routes></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Delivery ORD-14' })).toBeVisible()
    expect(screen.getByText((_, node) => node?.tagName === 'ADDRESS' && Boolean(node.textContent?.includes('1 Safe Street')))).toBeVisible(); expect(screen.queryByText(/provider|signature/i)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Accept delivery' }))
    await waitFor(() => expect(mocks.action).toHaveBeenCalledWith('rider-token', 5, 'accept', 0, undefined))
  })

  it('blocks Rider delivery UI while COD is unpaid and provides no collection action', async () => {
    mocks.detail.mockResolvedValue({ ...assignment, status: 'OUT_FOR_DELIVERY', version: 3, orderStatus: 'SHIPPED', paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'PENDING' })
    render(<MemoryRouter initialEntries={['/rider/deliveries/5']}><Routes><Route path="/rider/deliveries/:deliveryId" element={<RiderDeliveryDetailPage />} /></Routes></MemoryRouter>)
    expect(await screen.findByText(/Admin must record collection/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Confirm delivery' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /collect|paid/i })).not.toBeInTheDocument()
  })
})
