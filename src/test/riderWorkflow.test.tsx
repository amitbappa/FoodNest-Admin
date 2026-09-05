import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DeliveryAssignmentPanel } from '../components/DeliveryAssignmentPanel'
import { RiderDeliveryDetailPage } from '../pages/RiderDeliveryDetailPage'
import { ApiError } from '../api/client'

const mocks = vi.hoisted(() => ({ current: vi.fn(), assign: vi.fn(), reassign: vi.fn(), cancel: vi.fn(), riders: vi.fn(), detail: vi.fn(), action: vi.fn(), logout: vi.fn() }))
vi.mock('../api/deliveryApi', () => ({ deliveryAssignmentsApi: { current: mocks.current, assign: mocks.assign, reassign: mocks.reassign, cancel: mocks.cancel }, ridersApi: { list: mocks.riders } }))
vi.mock('../api/riderApi', () => ({ riderApi: { delivery: mocks.detail, action: mocks.action } }))
vi.mock('../auth/RiderAuthContext', () => ({ useRiderAuth: () => ({ token: 'rider-token', logout: mocks.logout }) }))

const address = { fullName: 'Delivery Customer', phone: '9000000000', addressLine1: '1 Safe Street', addressLine2: null, city: 'Kolkata', state: 'WB', postalCode: '700001', country: 'India' }
const assignment = { id: 5, version: 0, active: true, status: 'ASSIGNED', orderId: 14, orderNumber: 'ORD-14', orderStatus: 'CONFIRMED', orderChannel: 'FOOD', storeId: 3, storeName: 'Green Kitchen', riderId: 2, riderDisplayName: 'Rider Two', customerName: 'Delivery Customer', customerPhone: '9000000000', deliveryAddress: address, deliveryInstructions: 'Ring bell', paymentMethod: 'RAZORPAY', paymentStatus: 'SUCCESS', paymentAmount: 220, currency: 'INR', assignedAt: '2026-09-05T10:00:00', acceptedAt: null, pickedUpAt: null, outForDeliveryAt: null, deliveredAt: null, cancelledAt: null, cancellationReason: null, history: [{ status: 'ASSIGNED', actorType: 'ADMIN', note: null, occurredAt: '2026-09-05T10:00:00' }] } as const

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.riders.mockResolvedValue({ content: [{ id: 2, displayName: 'Rider Two', active: true, available: true }], number: 0, totalPages: 1 })
  mocks.assign.mockResolvedValue(assignment); mocks.detail.mockResolvedValue(assignment); mocks.action.mockResolvedValue({ ...assignment, version: 1, status: 'ACCEPTED' })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

describe('Rider delivery workflow UI', () => {
  it('lets Admin assign only a concrete available Rider when the Store handoff is ready', async () => {
    mocks.current.mockRejectedValue(new ApiError(404, 'Delivery assignment not found')); const active = vi.fn()
    render(<MemoryRouter><DeliveryAssignmentPanel orderId={14} eligible onActiveChange={active} /></MemoryRouter>)
    await userEvent.selectOptions(await screen.findByLabelText('Available Rider'), '2')
    await userEvent.click(screen.getByRole('button', { name: 'Assign Rider' }))
    await waitFor(() => expect(mocks.assign).toHaveBeenCalledWith(14, 2))
    expect(active).toHaveBeenCalledWith(true)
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
