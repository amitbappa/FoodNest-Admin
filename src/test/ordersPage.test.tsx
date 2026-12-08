import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OrdersPage } from '../pages/OrdersPage'
import type { AdminOrderDetail, AdminOrderSummary } from '../types/orders'
import { ApiError } from '../api/client'

const mocks = vi.hoisted(() => ({ list: vi.fn(), detail: vi.fn(), settlement: vi.fn(), cancel: vi.fn(), collectCod: vi.fn(), stores: vi.fn() }))
const deliveryMocks = vi.hoisted(() => ({ current: vi.fn(), eligible: vi.fn(), assign: vi.fn(), reassign: vi.fn(), cancel: vi.fn(), arrival: vi.fn(), overrideArrival: vi.fn(), overridePin: vi.fn(), settings: vi.fn(), updateSettings: vi.fn() }))
vi.mock('../api/ordersApi', () => ({ ordersApi: { list: mocks.list, detail: mocks.detail, cancel: mocks.cancel, collectCod: mocks.collectCod } }))
vi.mock('../api/catalogApi', () => ({ storesApi: { list: mocks.stores } }))
vi.mock('../api/settlementsApi', () => ({ adminSettlementsApi: { order: mocks.settlement } }))
vi.mock('../api/deliveryApi', () => ({
  deliveryAssignmentsApi: { current: deliveryMocks.current, eligibleRiders: deliveryMocks.eligible, assign: deliveryMocks.assign, reassign: deliveryMocks.reassign, cancel: deliveryMocks.cancel, arrival: deliveryMocks.arrival, overrideArrival: deliveryMocks.overrideArrival, overridePin: deliveryMocks.overridePin },
  riderArrivalSettingsApi: { get: deliveryMocks.settings, update: deliveryMocks.updateSettings },
}))

const summary: AdminOrderSummary = { id: 7, orderNumber: 'ORD-700', status: 'CREATED', channel: 'FOOD', storeId: 3, storeName: 'Green Kitchen', storeType: 'RESTAURANT', customerName: 'QA Customer', createdAt: '2026-08-15T10:00:00', totalAmount: 210, payableAmount: 210, currency: 'INR', paymentMethod: 'SANDBOX', paymentStatus: 'PENDING', paymentCurrency: 'INR', paymentAmount: 210 }
const detail: AdminOrderDetail = { ...summary, orderType: 'FOOD_ORDER', updatedAt: '2026-08-15T10:05:00', itemTotal: 180, optionTotal: 10, deliveryFee: 10, handlingFee: 5, tax: 5, discount: 0, shippingAddress: { fullName: 'QA Customer', phone: '9000000000', addressLine1: 'QA Street', addressLine2: null, city: 'Mumbai', state: 'MH', postalCode: '400001', country: 'India' }, deliveryInstructions: 'Ring bell', estimatedPreparationMinutes: 25, items: [{ productId: 2, variantId: 4, productName: 'Paneer Meal', variantName: 'Regular', imageUrl: null, quantity: 1, quantityValue: 1, unitType: 'PORTION', unitPrice: 180, optionTotal: 10, lineTotal: 190, selectedOptionsSnapshot: '["Spicy"]' }], statusHistory: [{ status: 'CREATED', createdAt: '2026-08-15T10:00:00' }], shipmentId: null, shipmentCarrier: null, shipmentTrackingNumber: null, shippedAt: null, deliveredAt: null, paymentId: 5, paymentProvider: 'RAZORPAY', providerOrderReference: 'order_safe_700', providerPaymentReference: 'pay_safe_700', refundStatus: 'PENDING', refundedAmount: null, refundReference: 'rfnd_safe_700', paymentCreatedAt: '2026-08-15T10:00:00', paymentUpdatedAt: '2026-08-15T10:05:00' }
const page = (content: AdminOrderSummary[], totalPages = 1) => ({ content, number: 0, size: 20, totalElements: content.length, totalPages })
const store = { id: 3, name: 'Green Kitchen', code: 'GREEN', type: 'RESTAURANT', orderChannel: 'FOOD', description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 0, deliveryFee: 0, handlingFee: 0, estimatedPreparationMinutes: 20, createdAt: '', updatedAt: '' }
const settlement = { orderId: 7, orderNumber: 'ORD-700', currency: 'INR', customerPayableTotal: 210, sellerMerchandiseCredit: 190, platformPromotionCredit: 0, promotionFunding: 'NONE', sellerDeliveryCredit: 10, sellerTaxCredit: 0, commissionRatePercent: 10, platformCommission: 19, netSellerPayable: 181, settlementStatus: 'PENDING', payoutBatchId: null }

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  Object.values(deliveryMocks).forEach((mock) => mock.mockReset())
  deliveryMocks.settings.mockResolvedValue({ pickupRadiusMeters: 100, customerRadiusMeters: 150, maxAccuracyMeters: 100, maxLocationAgeSeconds: 120, dwellSeconds: 15 })
  deliveryMocks.arrival.mockResolvedValue({ eligible: false, targetType: null, distanceMeters: null, radiusMeters: 0, accuracyMeters: null, locationAgeSeconds: null, dwellSatisfied: false, reasonCode: 'WRONG_STATE' })
  mocks.list.mockResolvedValue(page([summary])); mocks.detail.mockResolvedValue(detail); mocks.settlement.mockResolvedValue(settlement); mocks.stores.mockResolvedValue({ ...page([]), content: [store] })
  mocks.cancel.mockResolvedValue(undefined); mocks.collectCod.mockResolvedValue(undefined)
  deliveryMocks.current.mockRejectedValue(new ApiError(404, 'Delivery assignment not found'))
  deliveryMocks.eligible.mockResolvedValue({ orderId: 7, deliveryOwner: 'PLATFORM', deliveryProviderId: 1,
    deliveryProviderName: 'Bazaarilla', deliveryProviderType: 'PLATFORM', riders: [] })
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => String(input).endsWith("/billing") ? Response.json([]) : Response.json({}, {status:404}))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

describe('Platform Admin Orders', () => {
  it('renders bounded order summaries, retained customer, payment and no unsafe controls', async () => {
    render(<MemoryRouter><OrdersPage /></MemoryRouter>)
    expect(await screen.findByText('ORD-700')).toBeVisible(); expect(screen.getByText('QA Customer')).toBeVisible(); expect(screen.getByText('Pending')).toBeVisible(); expect(screen.getByText(/Sandbox/)).toBeVisible()
    expect(screen.queryByRole('combobox', { name: /change status/i })).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: /confirm order/i })).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: /payment success/i })).not.toBeInTheDocument()
  })

  it('applies status, channel, Store, search and pagination filters', async () => {
    mocks.list.mockResolvedValue(page([summary], 2)); render(<MemoryRouter><OrdersPage /></MemoryRouter>); const user = userEvent.setup(); await screen.findByText('ORD-700')
    await user.selectOptions(screen.getByLabelText('Order status'), 'CREATED'); await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'CREATED' })))
    await user.selectOptions(screen.getByLabelText('Order channel'), 'FOOD'); await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ channel: 'FOOD' })))
    await user.selectOptions(screen.getByLabelText('Order store'), '3'); await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ storeId: 3 })))
    await user.type(screen.getByLabelText('Order number'), 'GREEN'); await user.click(screen.getByRole('button', { name: 'Search' })); await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ orderNumber: 'GREEN' })))
    await user.click(screen.getByRole('button', { name: 'Next' })); await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 })))
  })

  it('converts date-only filters to complete backend timestamps and resets them', async () => {
    render(<MemoryRouter><OrdersPage /></MemoryRouter>); const user = userEvent.setup(); await screen.findByText('ORD-700')
    await user.clear(screen.getByLabelText('Created from')); await user.type(screen.getByLabelText('Created from'), '2026-08-01')
    await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ createdFrom: '2026-08-01T00:00:00', createdTo: undefined })))
    await user.clear(screen.getByLabelText('Created to')); await user.type(screen.getByLabelText('Created to'), '2026-08-15')
    await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ createdFrom: '2026-08-01T00:00:00', createdTo: '2026-08-15T23:59:59.999999999' })))
    await user.click(screen.getByRole('button', { name: 'Reset filters' }))
    await waitFor(() => expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ createdFrom: undefined, createdTo: undefined })))
    expect(screen.getByLabelText('Created from')).toHaveValue(''); expect(screen.getByLabelText('Created to')).toHaveValue('')
  })

  it('shows empty and API error states', async () => {
    mocks.list.mockResolvedValueOnce(page([])); const rendered = render(<MemoryRouter><OrdersPage /></MemoryRouter>); expect(await screen.findByText('No orders match these filters.')).toBeVisible(); rendered.unmount()
    mocks.list.mockRejectedValueOnce(new Error('Orders unavailable')); render(<MemoryRouter><OrdersPage /></MemoryRouter>); expect(await screen.findByRole('alert')).toHaveTextContent('Orders unavailable')
  })

  it('renders detail, items, authoritative totals, payment, shipment and history', async () => {
    render(<MemoryRouter><OrdersPage /></MemoryRouter>); await userEvent.click(await screen.findByRole('button', { name: 'View' })); const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Paneer Meal')).toBeVisible(); expect(within(dialog).getByText('Ring bell')).toBeVisible(); expect(within(dialog).getByText('Payment')).toBeVisible(); expect(within(dialog).getByText('Refund — read only')).toBeVisible(); expect(within(dialog).getByText('order_safe_700')).toBeVisible(); expect(within(dialog).getByText('pay_safe_700')).toBeVisible(); expect(within(dialog).getByText('rfnd_safe_700')).toBeVisible(); expect(within(dialog).getByText('Status history')).toBeVisible(); expect(within(dialog).getByRole('region', { name: 'Order financial breakdown' })).toBeVisible(); expect(within(dialog).getByRole('region', { name: 'Seller settlement breakdown' })).toBeVisible(); expect(within(dialog).getByText('₹181.00')).toBeVisible(); expect(within(dialog).getAllByText('₹210.00')).toHaveLength(2); expect(within(dialog).queryByText('No payment record')).not.toBeInTheDocument(); expect(within(dialog).queryByRole('button', { name: /mark paid|mark refunded/i })).not.toBeInTheDocument()
  })

  it('confirms safe cancellation, reports backend failure, and disables duplicate submission', async () => {
    let resolve!: () => void; mocks.cancel.mockReturnValueOnce(new Promise<void>((done) => { resolve = done }))
    render(<MemoryRouter><OrdersPage /></MemoryRouter>); const user = userEvent.setup(); await user.click(await screen.findByRole('button', { name: 'View' })); const cancel = await screen.findByRole('button', { name: 'Cancel Order' }); await user.click(cancel)
    expect(window.confirm).toHaveBeenCalled(); expect(screen.getByRole('button', { name: 'Cancelling…' })).toBeDisabled(); expect(mocks.cancel).toHaveBeenCalledTimes(1); resolve(); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    mocks.detail.mockResolvedValue(detail); mocks.cancel.mockRejectedValueOnce(new Error('Paid orders cannot be cancelled')); await user.click(await screen.findByRole('button', { name: 'View' })); await user.click(await screen.findByRole('button', { name: 'Cancel Order' })); expect(await screen.findByRole('alert')).toHaveTextContent('Paid orders cannot be cancelled')
  })

  it('refreshes payment eligibility and enables Rider assignment only after capture', async () => {
    const paymentBlock = 'Awaiting online payment confirmation. Order preparation is not yet available.'
    mocks.detail.mockResolvedValueOnce({ ...detail, fulfillmentStatus: 'READY_FOR_PICKUP', fulfillmentBlockReason: paymentBlock })
    mocks.detail.mockResolvedValue({ ...detail, status: 'CONFIRMED', paymentStatus: 'SUCCESS', fulfillmentStatus: 'READY_FOR_PICKUP', fulfillmentBlockReason: null })
    deliveryMocks.eligible.mockResolvedValue({ orderId: 7, deliveryOwner: 'PLATFORM', deliveryProviderId: 1,
      deliveryProviderName: 'Bazaarilla', deliveryProviderType: 'PLATFORM', riders: [{ id: 4, displayName: 'Rider Four', deliveryProviderId: 1 }] })
    render(<MemoryRouter><OrdersPage /></MemoryRouter>)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'View' }))
    expect(await screen.findByText(paymentBlock)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Assign Rider' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ship Order' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Refresh order' }))
    expect(await screen.findByRole('button', { name: 'Assign Rider' })).toBeEnabled()
    expect(screen.queryByText(paymentBlock)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ship Order' })).not.toBeInTheDocument()
  })

  it('shows active Rider assignment and removes conflicting legacy shipment actions', async () => {
    mocks.detail.mockResolvedValue({ ...detail, status: 'CONFIRMED', fulfillmentStatus: 'READY_FOR_PICKUP' })
    deliveryMocks.current.mockResolvedValue({ id: 12, version: 1, active: true, status: 'ACCEPTED', orderId: 7, orderNumber: 'ORD-700', riderId: 4, riderDisplayName: 'Rider Four', assignedAt: '2026-09-05T10:00:00', history: [{ status: 'ASSIGNED', actorType: 'ADMIN', note: null, occurredAt: '2026-09-05T10:00:00' }] })
    render(<MemoryRouter><OrdersPage /></MemoryRouter>); await userEvent.click(await screen.findByRole('button', { name: 'View' }))
    expect(await screen.findByText('Rider Four')).toBeVisible(); expect(screen.getByText('Accepted')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Ship Order' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel assignment' })).toBeDisabled()
  })

  it('shows arrival diagnostics and requires a reason before Admin override', async () => {
    mocks.detail.mockResolvedValue({ ...detail, status: 'CONFIRMED', fulfillmentStatus: 'READY_FOR_PICKUP' })
    const assignment = { id: 12, version: 3, active: true, status: 'TO_RESTAURANT', orderId: 7,
      orderNumber: 'ORD-700', riderId: 4, riderDisplayName: 'Rider Four', assignedAt: '2026-09-05T10:00:00', history: [] }
    deliveryMocks.current.mockResolvedValue(assignment)
    deliveryMocks.arrival.mockResolvedValue({ eligible: false, targetType: 'PICKUP', distanceMeters: 180,
      radiusMeters: 100, accuracyMeters: 15, locationAgeSeconds: 12, dwellSatisfied: false, reasonCode: 'TOO_FAR' })
    deliveryMocks.overrideArrival.mockResolvedValue({ ...assignment, version: 4, status: 'ARRIVED_RESTAURANT' })
    render(<MemoryRouter><OrdersPage /></MemoryRouter>)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'View' }))
    expect(await screen.findByText('180 m')).toBeVisible()
    expect(screen.getByText('TOO FAR')).toBeVisible()
    const override = screen.getByRole('button', { name: 'Override arrival' })
    expect(override).toBeDisabled()
    await user.type(screen.getByLabelText('Arrival override reason'), 'Verified by operations phone call')
    expect(override).toBeEnabled()
    await user.click(override)
    await waitFor(() => expect(deliveryMocks.overrideArrival).toHaveBeenCalledWith(7, 'PICKUP', 'Verified by operations phone call', 3))
  })

  it('requires a reason for audited PIN override and keeps COD authority separate', async () => {
    mocks.detail.mockResolvedValue({ ...detail, status: 'SHIPPED', paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'PENDING' })
    const assignment = { id: 12, version: 5, active: true, status: 'ARRIVED_CUSTOMER', orderId: 7,
      orderNumber: 'ORD-700', riderId: 4, riderDisplayName: 'Rider Four', assignedAt: '2026-09-05T10:00:00',
      proofRequired: true, failedPinAttempts: 2, pinLockedUntil: null, history: [] }
    deliveryMocks.current.mockResolvedValue(assignment)
    deliveryMocks.overridePin.mockResolvedValue({ ...assignment, version: 6, proofRequired: false })
    render(<MemoryRouter><OrdersPage /></MemoryRouter>)
    const user = userEvent.setup(); await user.click(await screen.findByRole('button', { name: 'View' }))
    const override = await screen.findByRole('button', { name: 'Override delivery PIN requirement' })
    expect(override).toBeDisabled()
    await user.type(screen.getByLabelText('Delivery PIN override reason'), 'Customer phone is unavailable')
    expect(override).toBeEnabled(); await user.click(override)
    await waitFor(() => expect(deliveryMocks.overridePin).toHaveBeenCalledWith(7, 'Customer phone is unavailable', expect.any(String), 5))
    expect(mocks.collectCod).not.toHaveBeenCalled()
  })

  it('shows historical tracking for an unassigned shipment without allowing Admin delivery completion', async () => {
    mocks.detail.mockResolvedValue({ ...detail, status: 'SHIPPED', shipmentId: 9, shipmentCarrier: 'Historical carrier',
      shipmentTrackingNumber: 'TRK-9', shippedAt: '2026-08-15T11:00:00', paymentStatus: 'SUCCESS' })
    render(<MemoryRouter><OrdersPage /></MemoryRouter>)
    await userEvent.click(await screen.findByRole('button', { name: 'View' }))
    expect(await screen.findByText('TRK-9')).toBeVisible()
    expect(await screen.findByText('Historical carrier')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Mark Delivered' })).not.toBeInTheDocument()
  })

  it('offers collection only for shipped pending COD and refreshes after success', async () => {
    mocks.detail.mockResolvedValue({ ...detail, status: 'SHIPPED', shipmentId: 9, shipmentCarrier: 'FoodNest Delivery', shipmentTrackingNumber: 'TRK-9', shippedAt: '2026-08-15T11:00:00', paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'PENDING', paymentProvider: null, providerOrderReference: null, providerPaymentReference: null })
    render(<MemoryRouter><OrdersPage /></MemoryRouter>); const user = userEvent.setup(); await user.click(await screen.findByRole('button', { name: 'View' }))
    expect(screen.getByText('Cash on Delivery')).toBeVisible(); expect(screen.getByText('Payment due')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Mark Delivered' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Collect COD' }))
    await waitFor(() => expect(mocks.collectCod).toHaveBeenCalledWith(7))
    expect(window.confirm).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('keeps stale COD detail open and reports a collection authorization error', async () => {
    mocks.detail.mockResolvedValue({ ...detail, status: 'SHIPPED', shipmentId: 9, paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'PENDING', paymentProvider: null })
    mocks.collectCod.mockRejectedValue(new Error('Admin authority is required'))
    render(<MemoryRouter><OrdersPage /></MemoryRouter>); const user = userEvent.setup(); await user.click(await screen.findByRole('button', { name: 'View' }))
    await user.click(screen.getByRole('button', { name: 'Collect COD' }))
    expect(await screen.findByText('Admin authority is required')).toBeVisible()
    expect(screen.getByRole('dialog')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Collect COD' })).toBeEnabled()
  })

  it('never offers COD collection for Razorpay or already collected COD', async () => {
    mocks.detail.mockResolvedValue({ ...detail, status: 'SHIPPED', shipmentId: 9, paymentMethod: 'RAZORPAY', paymentStatus: 'SUCCESS' })
    const rendered = render(<MemoryRouter><OrdersPage /></MemoryRouter>); await userEvent.click(await screen.findByRole('button', { name: 'View' }))
    expect(screen.queryByRole('button', { name: 'Collect COD' })).not.toBeInTheDocument(); rendered.unmount()
    mocks.detail.mockResolvedValue({ ...detail, status: 'SHIPPED', shipmentId: 9, paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'SUCCESS', paymentProvider: null })
    render(<MemoryRouter><OrdersPage /></MemoryRouter>); await userEvent.click(await screen.findByRole('button', { name: 'View' }))
    expect(screen.getByText('Collected / Paid')).toBeVisible(); expect(screen.queryByRole('button', { name: 'Collect COD' })).not.toBeInTheDocument()
  })

  it('gracefully presents detached/redacted fulfillment identity', async () => {
    mocks.list.mockResolvedValue(page([{ ...summary, customerName: null, status: 'DELIVERED' }])); mocks.detail.mockResolvedValue({ ...detail, status: 'DELIVERED', customerName: null, shippingAddress: null, deliveryInstructions: null }); render(<MemoryRouter><OrdersPage /></MemoryRouter>); expect(await screen.findByText('Redacted')).toBeVisible(); await userEvent.click(screen.getByRole('button', { name: 'View' })); expect(await screen.findByText('Customer fulfillment identity redacted or unavailable.')).toBeVisible()
  })
})
