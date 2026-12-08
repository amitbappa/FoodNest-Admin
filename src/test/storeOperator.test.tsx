import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'

const store = { id: 1, code: 'FOOD-1', name: 'Green Kitchen', type: 'RESTAURANT', channel: 'FOOD', active: true, acceptingOrders: true, currency: 'INR', description: 'Fresh meals', imageUrl: null, operationalStatus: 'OPEN', role: 'STORE_MANAGER' }
const summary = { id: 2, orderNumber: 'FN-2', status: 'CONFIRMED', fulfillmentStatus: 'PENDING_ACCEPTANCE', channel: 'FOOD', storeId: 1, storeName: 'Green Kitchen', customerName: 'Customer', createdAt: '2026-01-01T10:00:00', totalAmount: 100, payableAmount: 100, currency: 'INR', paymentMethod: 'RAZORPAY', paymentStatus: 'SUCCESS', paymentCurrency: 'INR', paymentAmount: 100 }
const detail = { ...summary, fulfillmentBlockReason: null, orderType: 'FOOD_ORDER', updatedAt: summary.createdAt, storeType: 'RESTAURANT', itemTotal: 100, optionTotal: 0, deliveryFee: 0, handlingFee: 0, tax: 0, discount: 0, shippingAddress: null, deliveryInstructions: null, estimatedPreparationMinutes: 20, items: [{ productId: 1, variantId: 1, productName: 'Meal', variantName: 'Regular', imageUrl: null, quantity: 1, quantityValue: null, unitType: null, unitPrice: 100, optionTotal: 0, lineTotal: 100, selectedOptionsSnapshot: '[]' }], statusHistory: [], shipmentId: null, shipmentCarrier: null, shipmentTrackingNumber: null, shippedAt: null, deliveredAt: null, paymentId: 1, paymentProvider: 'RAZORPAY', providerOrderReference: 'order_safe_2', providerPaymentReference: 'pay_safe_2', refundStatus: 'NONE', refundedAmount: null, refundReference: null, paymentCreatedAt: summary.createdAt, paymentUpdatedAt: summary.createdAt }
const settlement = { orderId: 2, orderNumber: 'FN-2', currency: 'INR', customerPayableTotal: 100, sellerMerchandiseCredit: 100, platformPromotionCredit: 0, promotionFunding: 'NONE', sellerDeliveryCredit: 0, sellerTaxCredit: 0, commissionRatePercent: 10, platformCommission: 10, netSellerPayable: 90, settlementStatus: 'PENDING', payoutBatchId: null }
const json = (value: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } }))

beforeEach(() => { sessionStorage.clear(); window.history.replaceState({}, '', '/store-operator'); vi.restoreAllMocks() })

function mockOperatorFetch(readDetail: () => unknown = () => detail, transition?: () => Promise<Response>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = String(input)
    if (url === '/api/admin/session/me') return json({}, 401)
    if (url === '/api/store-operator/stores') return json([store])
    if (url.includes('/settlements/ledger?') && url.endsWith('orderId=2')) return json({content:[]})
      if (url.endsWith('/settlements/orders/2')) return json(settlement)
    if (url.includes('/orders/2/fulfillment-status')) {
      expect(init?.method).toBe('PATCH')
      expect(JSON.parse(String(init?.body))).toEqual({ status: 'ACCEPTED' })
      if (transition) return transition()
      return json({ orderId: 2, storeId: 1, previousStatus: 'PENDING_ACCEPTANCE', status: 'ACCEPTED', actorRole: 'STORE_MANAGER', source: 'STORE_OPERATOR', reason: null, createdAt: detail.createdAt })
    }
    if (url.endsWith("/orders/2/billing")) return json([])
    if (url.endsWith('/orders/2/delivery')) return json({ message: 'Delivery assignment not found' }, 404)
    if (url.endsWith('/orders/2')) return json(readDetail())
    if (url.includes('/orders?')) return json({ content: [summary], number: 0, size: 20, totalElements: 1, totalPages: 1 })
    return json({}, 401)
  })
}

describe('Store Operator frontend', () => {
  it('restores an authorized Store and renders its orders', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    mockOperatorFetch(); render(<App />)
    expect(await screen.findByRole('heading', { name: 'Assigned Stores' })).toBeVisible()
    await userEvent.click(screen.getAllByRole('link', { name: 'Orders' }).at(-1)!)
    expect(await screen.findByRole('heading', { name: /Green Kitchen orders/ })).toBeVisible()
    expect(screen.getByText('Pending Acceptance')).toBeVisible()
  })

  it('shows only valid actions and sends the backend transition', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    const fetchMock = mockOperatorFetch(); window.history.replaceState({}, '', '/store-operator/stores/1/orders/2'); window.confirm = vi.fn(() => true)
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Order FN-2' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Accept order' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reject order' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Start preparing' })).not.toBeInTheDocument()
    expect(screen.getByText('pay_safe_2')).toBeVisible()
    expect(screen.queryByRole('button', { name: /mark paid|mark refunded/i })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Accept order' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/store-operator/stores/1/orders/2/fulfillment-status', expect.objectContaining({ method: 'PATCH' })))
  })

  it('shows pending COD truthfully without exposing a collection action', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    const codDetail = { ...detail, paymentMethod: 'CASH_ON_DELIVERY', paymentStatus: 'PENDING', paymentProvider: null, providerOrderReference: null, providerPaymentReference: null }
    window.history.replaceState({}, '', '/store-operator/stores/1/orders/2')
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([store])
      if (url.includes('/settlements/ledger?') && url.endsWith('orderId=2')) return json({content:[]})
      if (url.endsWith('/settlements/orders/2')) return json(settlement)
      if (url.endsWith('/orders/2')) return json(codDetail)
    if (url.endsWith("/orders/2/billing")) return json([])
      if (url.endsWith('/orders/2/delivery')) return json({ message: 'Delivery assignment not found' }, 404)
      return json({}, 401)
    })

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Order FN-2' })).toBeVisible()
    expect(screen.getByText('Cash on Delivery')).toBeVisible()
    expect(screen.getByText('Payment due')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Accept order' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: /collect|mark paid/i })).not.toBeInTheDocument()
  })

  it.each([
    ['PENDING', 'PENDING_ACCEPTANCE', 'Awaiting online payment confirmation. Order preparation is not yet available.', 'Accept order'],
    ['FAILED', 'ACCEPTED', 'Online payment failed. Order preparation is not yet available.', 'Start preparing'],
    ['PENDING', 'PREPARING', 'Awaiting online payment confirmation. Order preparation is not yet available.', 'Mark ready for pickup'],
  ])('blocks %s payment at %s from the backend decision', async (status, step, reason, action) => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    window.history.replaceState({}, '', '/store-operator/stores/1/orders/2')
    mockOperatorFetch(() => ({ ...detail, status: 'CREATED', paymentStatus: status, fulfillmentStatus: step, fulfillmentBlockReason: reason }))
    render(<App />)
    expect(await screen.findByText(reason)).toBeVisible()
    expect(screen.queryByRole('button', { name: action })).not.toBeInTheDocument()
    if (step === 'PENDING_ACCEPTANCE') expect(screen.getByRole('button', { name: 'Reject order' })).toBeEnabled()
  })

  it('loads verified payment on refresh and shows the next valid action after acceptance', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    window.history.replaceState({}, '', '/store-operator/stores/1/orders/2')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const reason = 'Awaiting online payment confirmation. Order preparation is not yet available.'
    let current = { ...detail, status: 'CREATED', paymentStatus: 'PENDING', fulfillmentBlockReason: reason as string | null }
    mockOperatorFetch(() => current, () => {
      current = { ...detail, fulfillmentStatus: 'ACCEPTED' }
      return json({ status: 'ACCEPTED' })
    })
    render(<App />)
    expect(await screen.findByText(reason)).toBeVisible()
    current = detail
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Accept order' }))
    expect(await screen.findByRole('button', { name: 'Start preparing' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Accept order' })).not.toBeInTheDocument()
  })

  it('keeps the backend rejection visible after refreshing a stale order', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    window.history.replaceState({}, '', '/store-operator/stores/1/orders/2')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const reason = 'Payment verification was reversed.'
    let current = { ...detail, fulfillmentBlockReason: null as string | null }
    mockOperatorFetch(() => current, () => {
      current = { ...detail, fulfillmentBlockReason: reason }
      return json({ message: reason }, 409)
    })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Accept order' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(reason)
    expect(screen.queryByRole('button', { name: 'Accept order' })).not.toBeInTheDocument()
  })

  it('keeps promotion writes unavailable to Store Staff', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    window.history.replaceState({}, '', '/store-operator/stores/1/promotions')
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([{ ...store, role: 'STORE_STAFF' }])
      if (url.includes('/stores/1/promotions')) return json({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 })
      return json({}, 401)
    })
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Promotions' })).toBeVisible()
    expect(screen.getByText(/Store Staff cannot change them/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Create coupon' })).not.toBeInTheDocument()
  })

  it('shows earnings only to Store Managers and renders read-only balances', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    window.history.replaceState({}, '', '/store-operator/stores/1/settlements')
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url=String(input); if(url==='/api/admin/session/me')return json({},401);if(url==='/api/store-operator/stores')return json([store])
      if(url.endsWith('/settlements/summary'))return json({storeId:1,storeName:'Green Kitchen',currency:'INR',pendingBalance:100,availableBalance:750,inPayoutBalance:0,paidTotal:500,reversedTotal:0})
      if(url.includes('/settlements/ledger'))return json({content:[],number:0,size:100,totalElements:0,totalPages:0})
      if(url.includes('/settlements/payouts'))return json({content:[],number:0,size:100,totalElements:0,totalPages:0})
      return json({},401)
    })
    render(<App/>);expect(await screen.findByRole('heading',{name:'Earnings / Settlements'})).toBeVisible();expect(screen.getByText('₹750.00')).toBeVisible();expect(screen.queryByRole('button',{name:/create payout|mark paid/i})).not.toBeInTheDocument()
  })

  it('shows Rider handoff read only without assignment or collection controls', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token'); window.history.replaceState({}, '', '/store-operator/stores/1/orders/2')
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([store])
      if (url.includes('/settlements/ledger?') && url.endsWith('orderId=2')) return json({content:[]})
      if (url.endsWith('/settlements/orders/2')) return json(settlement)
    if (url.endsWith("/orders/2/billing")) return json([])
      if (url.endsWith('/orders/2/delivery')) return json({ assignmentId: 8, status: 'PICKED_UP', riderDisplayName: 'Rider Eight', assignedAt: detail.createdAt, pickedUpAt: detail.updatedAt, outForDeliveryAt: null, deliveredAt: null })
      if (url.endsWith('/orders/2')) return json({ ...detail, fulfillmentStatus: 'READY_FOR_PICKUP' })
      return json({}, 401)
    })
    render(<App />)
    expect(await screen.findByText('Rider Eight')).toBeVisible(); expect(screen.getByText('Picked Up')).toBeVisible()
    expect(screen.queryByRole('button', { name: /assign rider|collect cod/i })).not.toBeInTheDocument()
  })

  it('shows the immutable order settlement breakdown to Store Managers', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token'); window.history.replaceState({}, '', '/store-operator/stores/1/orders/2')
    mockOperatorFetch(); render(<App />)
    expect(await screen.findByRole('region', { name: 'Seller settlement breakdown' })).toBeVisible()
    expect(screen.getByText('₹90.00')).toBeVisible()
  })

  it('handles inaccessible Store URLs without exposing data', async () => {
    sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
    window.history.replaceState({}, '', '/store-operator/stores/99/orders')
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input); if (url === '/api/admin/session/me') return json({}, 401); if (url === '/api/store-operator/stores') return json([store]); return json({ message: 'Not found' }, 404)
    })
    render(<App />)
    expect(await screen.findByText('Store unavailable')).toBeVisible()
  })
})
