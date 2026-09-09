import { useCallback, useState } from 'react'
import { ordersApi } from '../api/ordersApi'
import type { AdminOrderDetail as OrderDetailType } from '../types/orders'
import type { OrderSettlementBreakdown } from '../types/settlements'
import { labelEnum, money, paymentMethodLabel, paymentStatusLabel } from '../utils/format'
import { Feedback } from './Feedback'
import { Modal } from './Modal'
import { DeliveryAssignmentPanel } from './DeliveryAssignmentPanel'

function dateTime(value: string | null) {
  return value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
}

function ShipForm({ orderId, onClose, onDone }: { orderId: number; onClose(): void; onDone(): void }) {
  const [carrier, setCarrier] = useState(''); const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  return <Modal title="Ship order" onClose={onClose}><form onSubmit={(event) => { event.preventDefault(); if (saving || !carrier.trim()) return; setSaving(true); setError(''); void ordersApi.ship(orderId, carrier.trim()).then(onDone).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Order could not be shipped')).finally(() => setSaving(false)) }}>
    <div className="field"><label htmlFor="shipment-carrier">Carrier *</label><input id="shipment-carrier" required maxLength={255} value={carrier} onChange={(event) => setCarrier(event.target.value)} /></div>
    <p className="optional">FoodNest generates the tracking number on the backend.</p>
    {error && <Feedback message={error} kind="error" />}
    <div className="form-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={saving || !carrier.trim()}>{saving ? 'Shipping…' : 'Ship Order'}</button></div>
  </form></Modal>
}

export function OrderDetail({ order, settlement, onClose, onChanged }: { order: OrderDetailType; settlement: OrderSettlementBreakdown | null; onClose(): void; onChanged(message: string): void }) {
  const [submitting, setSubmitting] = useState<'cancel' | 'collect' | 'deliver' | null>(null); const [shipping, setShipping] = useState(false); const [error, setError] = useState('')
  const [hasActiveAssignment, setHasActiveAssignment] = useState<boolean | null>(null)
  const assignmentChanged = useCallback((active: boolean) => setHasActiveAssignment(active), [])
  const canCancel = order.status === 'CREATED' || order.status === 'CONFIRMED'
  const currency = order.currency || order.paymentCurrency || 'INR'
  const canShip = order.status === 'CONFIRMED' && order.shipmentId == null && hasActiveAssignment === false
  const isCod = order.paymentMethod === 'CASH_ON_DELIVERY'
  const canCollectCod = isCod && order.paymentStatus === 'PENDING' && order.status === 'SHIPPED' && order.shipmentId != null
  const canDeliver = order.status === 'SHIPPED' && order.shipmentId != null && (!isCod || order.paymentStatus === 'SUCCESS') && hasActiveAssignment === false
  const act = async (action: 'cancel' | 'collect' | 'deliver') => {
    if (submitting) return
    const prompt = action === 'cancel'
      ? `Cancel order ${order.orderNumber}? Inventory will be restored.`
      : action === 'collect'
        ? `Confirm that ${money(order.paymentAmount ?? order.payableAmount, order.paymentCurrency || currency)} cash was collected for ${order.orderNumber}?`
        : `Mark order ${order.orderNumber} delivered? This is terminal.`
    if (!window.confirm(prompt)) return
    setSubmitting(action); setError('')
    try {
      if (action === 'cancel') await ordersApi.cancel(order.id)
      else if (action === 'collect') await ordersApi.collectCod(order.id)
      else await ordersApi.deliver(order.id)
      onChanged(action === 'cancel' ? 'Order cancelled.' : action === 'collect' ? 'Cash on Delivery payment collected.' : 'Order delivered.')
    }
    catch (failure) { setError(failure instanceof Error ? failure.message : `Order ${action} failed`) }
    finally { setSubmitting(null) }
  }
  const address = order.shippingAddress
  return <Modal title={`Order ${order.orderNumber}`} onClose={onClose}>
    {error && <Feedback message={error} kind="error" />}
    <div className="order-actions" aria-label="Order actions">
      {canCancel && <button className="danger" disabled={submitting != null} onClick={() => void act('cancel')}>{submitting === 'cancel' ? 'Cancelling…' : 'Cancel Order'}</button>}
      {canShip && <button disabled={submitting != null} onClick={() => setShipping(true)}>Ship Order</button>}
      {canCollectCod && <button disabled={submitting != null} onClick={() => void act('collect')}>{submitting === 'collect' ? 'Collecting…' : 'Collect COD'}</button>}
      {canDeliver && <button disabled={submitting != null} onClick={() => void act('deliver')}>{submitting === 'deliver' ? 'Delivering…' : 'Mark Delivered'}</button>}
      {isCod && order.status === 'SHIPPED' && order.paymentStatus !== 'SUCCESS' && <p>Collect Cash on Delivery before marking this order delivered.</p>}
    </div>

    <section className="detail-grid">
      <div><h3>Order</h3><dl><dt>ID</dt><dd>{order.id}</dd><dt>Status</dt><dd>{labelEnum(order.status)}</dd><dt>Channel</dt><dd>{order.channel}</dd><dt>Created</dt><dd>{dateTime(order.createdAt)}</dd><dt>Updated</dt><dd>{dateTime(order.updatedAt)}</dd><dt>Preparation</dt><dd>{order.estimatedPreparationMinutes} minutes</dd></dl></div>
      <div><h3>Store</h3><dl><dt>Name</dt><dd>{order.storeName ?? 'Retained store snapshot unavailable'}</dd><dt>Store ID</dt><dd>{order.storeId ?? '—'}</dd><dt>Type</dt><dd>{order.storeType ? labelEnum(order.storeType) : '—'}</dd></dl></div>
      <div><h3>Fulfillment customer</h3>{address ? <address>{address.fullName}<br />{address.phone}<br />{address.addressLine1}{address.addressLine2 && <><br />{address.addressLine2}</>}<br />{address.city}, {address.state} {address.postalCode}<br />{address.country}</address> : <p className="redacted">Customer fulfillment identity redacted or unavailable.</p>}<p><strong>Instructions:</strong> {order.deliveryInstructions ?? '—'}</p></div>
      <div><h3>Payment</h3><dl><dt>Provider</dt><dd>{order.paymentProvider ? labelEnum(order.paymentProvider) : 'None'}</dd><dt>Method</dt><dd>{order.paymentMethod ? paymentMethodLabel(order.paymentMethod) : 'No payment record'}</dd><dt>Status</dt><dd>{paymentStatusLabel(order.paymentMethod, order.paymentStatus, order.status)}</dd><dt>Amount</dt><dd>{order.paymentAmount == null ? '—' : money(order.paymentAmount, order.paymentCurrency)}</dd><dt>Currency</dt><dd>{order.paymentCurrency ?? '—'}</dd><dt>Provider order</dt><dd>{order.providerOrderReference ?? '—'}</dd><dt>Provider payment</dt><dd>{order.providerPaymentReference ?? '—'}</dd><dt>Created</dt><dd>{dateTime(order.paymentCreatedAt)}</dd><dt>Updated</dt><dd>{dateTime(order.paymentUpdatedAt)}</dd></dl></div>
      <div><h3>Refund — read only</h3><dl><dt>Status</dt><dd>{labelEnum(order.refundStatus)}</dd><dt>Amount</dt><dd>{order.refundedAmount == null ? '—' : money(order.refundedAmount, order.paymentCurrency)}</dd><dt>Reference</dt><dd>{order.refundReference ?? '—'}</dd></dl></div>
      <div><h3>Shipment</h3><dl><dt>Carrier</dt><dd>{order.shipmentCarrier ?? '—'}</dd><dt>Tracking</dt><dd>{order.shipmentTrackingNumber ?? '—'}</dd><dt>Shipped</dt><dd>{dateTime(order.shippedAt)}</dd><dt>Delivered</dt><dd>{dateTime(order.deliveredAt)}</dd></dl></div>
    </section>

    <DeliveryAssignmentPanel
      orderId={order.id}
      eligible={(order.status === 'CONFIRMED' && order.fulfillmentStatus === 'READY_FOR_PICKUP' && order.shipmentId == null) || (order.status === 'SHIPPED' && order.shipmentId != null)}
      onActiveChange={assignmentChanged}
    />

    <h3>Items</h3><div className="table-wrap"><table><thead><tr><th>Product</th><th>Variant</th><th>Quantity</th><th>Unit price</th><th>Options</th><th>Line total</th></tr></thead><tbody>{order.items.map((item, index) => <tr key={`${item.productId ?? 'snapshot'}-${item.variantId ?? index}`}><td>{item.productName}</td><td>{item.variantName ?? '—'}</td><td>{item.quantity}{item.quantityValue != null && item.unitType ? <small>{item.quantityValue} {labelEnum(item.unitType)}</small> : null}</td><td>{money(item.unitPrice, currency)}</td><td>{item.optionTotal ? money(item.optionTotal, currency) : '—'}<small>{item.selectedOptionsSnapshot && item.selectedOptionsSnapshot !== '[]' ? item.selectedOptionsSnapshot : 'No selected options'}</small></td><td>{money(item.lineTotal, currency)}</td></tr>)}</tbody></table></div>

    <section className="totals" aria-label="Order financial breakdown"><h3>{order.receiptNumber ? `Receipt ${order.receiptNumber}` : 'Historical order breakdown'}</h3><dl><dt>Merchandise subtotal</dt><dd>{money(order.itemTotal + order.optionTotal, currency)}</dd><dt>Discount</dt><dd>−{money(order.discount, currency)}</dd><dt>Discounted subtotal</dt><dd>{money(order.discountedMerchandiseSubtotal ?? order.itemTotal + order.optionTotal - order.discount, currency)}</dd><dt>{order.taxName ?? 'Tax'} ({order.taxRate ?? 0}%)</dt><dd>{money(order.tax, currency)}</dd><dt>Delivery fee</dt><dd>{money(order.deliveryFee, currency)}</dd><dt>Platform fee</dt><dd>{money(order.platformFee ?? 0, currency)}</dd>{order.handlingFee > 0 && <><dt>Legacy handling fee</dt><dd>{money(order.handlingFee, currency)}</dd></>}<dt>Total paid/due</dt><dd><strong>{money(order.payableAmount, currency)}</strong></dd></dl></section>

    {settlement && <section className="totals" aria-label="Seller settlement breakdown"><h3>Seller settlement</h3><dl><dt>Seller merchandise credit</dt><dd>{money(settlement.sellerMerchandiseCredit, settlement.currency)}</dd><dt>Promotion funding</dt><dd>{labelEnum(settlement.promotionFunding)}</dd><dt>Platform-funded promotion credit</dt><dd>{money(settlement.platformPromotionCredit, settlement.currency)}</dd><dt>Seller delivery credit</dt><dd>{money(settlement.sellerDeliveryCredit, settlement.currency)}</dd><dt>Seller tax credit</dt><dd>{money(settlement.sellerTaxCredit, settlement.currency)}</dd><dt>Commission ({settlement.commissionRatePercent}%)</dt><dd>−{money(settlement.platformCommission, settlement.currency)}</dd><dt>Net seller earning</dt><dd><strong>{money(settlement.netSellerPayable, settlement.currency)}</strong></dd><dt>Settlement status</dt><dd>{labelEnum(settlement.settlementStatus)}</dd><dt>Payout batch</dt><dd>{settlement.payoutBatchId ?? '—'}</dd></dl></section>}

    <h3>Status history</h3>{order.statusHistory.length ? <ol className="timeline">{order.statusHistory.map((entry, index) => <li key={`${entry.status}-${entry.createdAt}-${index}`}><strong>{labelEnum(entry.status)}</strong><time>{dateTime(entry.createdAt)}</time></li>)}</ol> : <p className="empty">No status history recorded.</p>}
    {shipping && <ShipForm orderId={order.id} onClose={() => setShipping(false)} onDone={() => { setShipping(false); onChanged('Order shipped.') }} />}
  </Modal>
}
