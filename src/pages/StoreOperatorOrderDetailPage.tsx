import {OrderBilling} from '../components/OrderBilling'
import {SellerRefundLedger} from '../components/SellerRefundLedger'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError, bearerApiRequest } from '../api/client'
import { storeOperatorApi } from '../api/storeOperatorApi'
import { storeSettlementsApi } from '../api/settlementsApi'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'
import { labelEnum, money, paymentMethodLabel, paymentStatusLabel } from '../utils/format'
import type { StoreFulfillmentStatus, StoreOperatorOrderDetail } from '../types/storeOperator'
import type { StoreDeliveryStatus } from '../types/delivery'
import type { OrderSettlementBreakdown, SettlementEntry } from '../types/settlements'

const dateTime = (value: string | null) => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const nextActions: Partial<Record<StoreFulfillmentStatus, Array<{ status: StoreFulfillmentStatus; label: string; danger?: boolean }>>> = {
  PENDING_ACCEPTANCE: [{ status: 'ACCEPTED', label: 'Accept order' }, { status: 'REJECTED', label: 'Reject order', danger: true }],
  ACCEPTED: [{ status: 'PREPARING', label: 'Start preparing' }],
  PREPARING: [{ status: 'READY_FOR_PICKUP', label: 'Mark ready for pickup', danger: true }],
}

export function StoreOperatorOrderDetailPage() {
  const { token, stores, refreshStores, logout } = useStoreOperatorAuth(); const { storeId, orderId } = useParams(); const navigate = useNavigate(); const sid = Number(storeId); const oid = Number(orderId); const currentStore = stores.find((store) => store.id === sid)
  const [order, setOrder] = useState<StoreOperatorOrderDetail | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [reason, setReason] = useState('')
  const [delivery, setDelivery] = useState<StoreDeliveryStatus | null>(null)
  const [commission,setCommission]=useState<{commissionBase:number;commissionTax:number;refundReviewOutstanding?:boolean}|null>(null)
  const [entries,setEntries]=useState<SettlementEntry[]>([])
  const [settlement, setSettlement] = useState<OrderSettlementBreakdown | null>(null)
  const load = useCallback(async () => {
    if (!token || !sid || !oid) return; setLoading(true); setError('')
    try {
      const currentOrder=await storeOperatorApi.order(token, sid, oid)
      setOrder(currentOrder)
      setSettlement(currentStore?.role === 'STORE_MANAGER' ? await storeSettlementsApi.order(token, sid, oid) : null)
      setCommission(null)
      setEntries(currentStore?.role==='STORE_MANAGER' ? (await storeSettlementsApi.ledger(token,sid,oid)).content : [])
      if(currentStore?.role==='STORE_MANAGER'&&currentOrder.taxName==='Supply tax'){
        try {
          setCommission(await bearerApiRequest<{commissionBase:number;commissionTax:number;refundReviewOutstanding?:boolean}>(
            `/api/store-operator/stores/${sid}/settlements/orders/${oid}/supply-tax`,token))
        } catch (failure) {
          if (!(failure instanceof ApiError && failure.status === 404)) throw failure
        }
      }
      try { setDelivery(await storeOperatorApi.delivery(token, sid, oid)) }
      catch (deliveryFailure) { if (deliveryFailure instanceof ApiError && deliveryFailure.status === 404) setDelivery(null); else throw deliveryFailure }
    }
    catch (failure) { if (failure instanceof ApiError && failure.status === 401) { logout(); navigate('/store-operator/login', { replace: true }); return } if (failure instanceof ApiError && failure.status === 404) { await refreshStores().catch(() => undefined); navigate('/store-operator', { replace: true, state: { message: 'Store or order is no longer available.' } }); return } setError(failure instanceof Error ? failure.message : 'Order could not be loaded') }
    finally { setLoading(false) }
  }, [token, sid, oid, currentStore?.role, refreshStores, navigate, logout])
  useEffect(() => { void load() }, [load])
  const canReject = order?.status === 'CREATED' || order?.status === 'CONFIRMED'
  const possibleActions = order ? nextActions[order.fulfillmentStatus] ?? [] : []
  const actions = possibleActions.filter(({ status }) =>
    status === 'REJECTED' ? canReject : order?.fulfillmentBlockReason === null)
  const blockReason = order && canReject && possibleActions.some(({ status }) => status !== 'REJECTED')
    ? order.fulfillmentBlockReason ?? (order.fulfillmentBlockReason === undefined ? 'Refresh to check fulfillment eligibility.' : '')
    : ''
  const transition = async (status: StoreFulfillmentStatus) => {
    if (!token || !order || busy) return
    const action = actions.find((item) => item.status === status); if (!action) return
    if (!window.confirm(`${action.label} for ${order.orderNumber}?`)) return
    setBusy(true); setError('')
    try { await storeOperatorApi.transition(token, sid, oid, status, status === 'REJECTED' ? reason.trim() || undefined : undefined); await load() }
    catch (failure) { await load(); setError(failure instanceof Error ? failure.message : 'Transition failed.') }
    finally { setBusy(false) }
  }
  if (loading) return <p>Loading order…</p>
  if (!order) return <div className="empty">Order unavailable.</div>
  const address = order.shippingAddress
  const currency = order.currency || order.paymentCurrency || 'INR'
  return <><div className="page-heading"><div><h1>Order {order.orderNumber}</h1><p><Link to={`/store-operator/stores/${sid}/orders`}>Back to orders</Link></p></div><button className="secondary" onClick={() => void load()}>Refresh</button></div>
    {error && <Feedback message={error} kind="error" />}
    {blockReason && <p role="status">{blockReason}</p>}
    <section className="operator-status-panel"><div><span>Fulfillment status</span><strong>{labelEnum(order.fulfillmentStatus)}</strong></div><div><span>Order status</span><strong>{labelEnum(order.status)}</strong></div>{actions.length > 0 && <div className="operator-actions">{actions.some((item) => item.status === 'REJECTED') && <textarea aria-label="Optional rejection reason" maxLength={1000} placeholder="Optional rejection reason" value={reason} onChange={(event) => setReason(event.target.value)} />}{actions.map((action) => <button key={action.status} className={action.danger ? 'danger' : ''} disabled={busy} onClick={() => void transition(action.status)}>{busy ? 'Updating…' : action.label}</button>)}</div>}</section>
    <section className="section-card" aria-label="Delivery partner status"><h2>Delivery partner — read only</h2>{delivery ? <dl><dt>Rider</dt><dd>{delivery.riderDisplayName}</dd><dt>Status</dt><dd>{labelEnum(delivery.status)}</dd><dt>Assigned</dt><dd>{dateTime(delivery.assignedAt)}</dd><dt>Picked up</dt><dd>{dateTime(delivery.pickedUpAt)}</dd><dt>Out for delivery</dt><dd>{dateTime(delivery.outForDeliveryAt)}</dd><dt>Delivered</dt><dd>{dateTime(delivery.deliveredAt)}</dd></dl> : <p>No Rider is currently recorded for this order.</p>}<p>Store Operators can view handoff progress but cannot assign Riders or collect COD.</p></section>
    <section className="detail-grid"><div><h2>Order</h2><dl><dt>ID</dt><dd>{order.id}</dd><dt>Created</dt><dd>{dateTime(order.createdAt)}</dd><dt>Updated</dt><dd>{dateTime(order.updatedAt)}</dd><dt>Channel</dt><dd>{order.channel}</dd><dt>Store</dt><dd>{order.storeName ?? '—'}</dd></dl></div><div><h2>Customer fulfillment</h2>{address ? <address>{address.fullName}<br />{address.phone}<br />{address.addressLine1}{address.addressLine2 && <><br />{address.addressLine2}</>}<br />{address.city}, {address.state} {address.postalCode}<br />{address.country}</address> : <p className="redacted">Fulfillment identity unavailable or redacted.</p>}<p><strong>Instructions:</strong> {order.deliveryInstructions ?? '—'}</p></div><div><h2>Payment — read only</h2><dl><dt>Provider</dt><dd>{order.paymentProvider ? labelEnum(order.paymentProvider) : 'None'}</dd><dt>Method</dt><dd>{paymentMethodLabel(order.paymentMethod)}</dd><dt>Status</dt><dd>{paymentStatusLabel(order.paymentMethod, order.paymentStatus, order.status)}</dd><dt>Amount</dt><dd>{order.paymentAmount == null ? '—' : money(order.paymentAmount, order.paymentCurrency)}</dd><dt>Provider payment</dt><dd>{order.providerPaymentReference ?? '—'}</dd><dt>Refund status</dt><dd>{labelEnum(order.refundStatus)}</dd><dt>Refunded amount</dt><dd>{order.refundedAmount == null ? '—' : money(order.refundedAmount, order.paymentCurrency)}</dd><dt>Refund reference</dt><dd>{order.refundReference ?? '—'}</dd></dl></div></section>
    <h2>Items</h2><div className="table-wrap"><table><thead><tr><th>Product</th><th>Variant</th><th>Quantity</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{order.items.map((item, index) => <tr key={`${item.productId ?? 'item'}-${item.variantId ?? index}`}><td>{item.productName}</td><td>{item.variantName ?? '—'}</td><td>{item.quantity}</td><td>{money(item.unitPrice, currency)}</td><td>{money(item.lineTotal, currency)}</td></tr>)}</tbody></table></div>
    <section className="totals"><h2>{order.receiptNumber ? `Receipt ${order.receiptNumber}` : 'Historical order breakdown'}</h2><dl><dt>Merchandise subtotal</dt><dd>{money(order.itemTotal + order.optionTotal, currency)}</dd><dt>Discount</dt><dd>−{money(order.discount, currency)}</dd><dt>Discounted subtotal</dt><dd>{money(order.discountedMerchandiseSubtotal ?? order.itemTotal + order.optionTotal - order.discount, currency)}</dd><dt>{order.taxName === 'Supply tax' ? 'Recorded supply tax' : order.taxName ?? 'Tax'}</dt><dd>{money(order.tax, currency)}</dd><dt>Delivery fee</dt><dd>{money(order.deliveryFee, currency)}</dd><dt>Platform fee</dt><dd>{money(order.platformFee ?? 0, currency)}</dd>{order.handlingFee > 0 && <><dt>Legacy handling fee</dt><dd>{money(order.handlingFee, currency)}</dd></>}<dt>Total paid/due</dt><dd><strong>{money(order.payableAmount, currency)}</strong></dd></dl></section>
    {settlement && <section className="totals" aria-label="Seller settlement breakdown"><h2>Seller earnings for this order</h2><dl><dt>Seller merchandise credit</dt><dd>{money(settlement.sellerMerchandiseCredit, settlement.currency)}</dd><dt>Promotion funding</dt><dd>{labelEnum(settlement.promotionFunding)}</dd><dt>Platform-funded promotion credit</dt><dd>{money(settlement.platformPromotionCredit, settlement.currency)}</dd><dt>Delivery credit</dt><dd>{money(settlement.sellerDeliveryCredit, settlement.currency)}</dd><dt>Tax credit</dt><dd>{money(settlement.sellerTaxCredit, settlement.currency)}</dd><dt>Commission ({settlement.commissionRatePercent}%)</dt><dd>−{money(settlement.platformCommission, settlement.currency)}</dd>{order.taxName==='Supply tax'&&<><dt>Commission excluding tax</dt><dd>{commission?money(commission.commissionBase,currency):'Unavailable'}</dd><dt>Commission tax</dt><dd>{commission?money(commission.commissionTax,currency):'Unavailable'}</dd></>}<dt>Original net entitlement before statutory withholding</dt><dd><strong>{money(settlement.netSellerPayable, settlement.currency)}</strong></dd><dt>Status</dt><dd>{labelEnum(settlement.settlementStatus)}</dd><dt>Payout batch</dt><dd>{settlement.payoutBatchId ?? '—'}</dd></dl></section>}
    {settlement&&<SellerRefundLedger entries={entries} reviewOutstanding={commission?.refundReviewOutstanding}/>}
    {token&&currentStore?.role==="STORE_MANAGER"&&<OrderBilling key={sid+"-"+oid} orderId={oid} storeId={sid} token={token}/>}
  </>
}
