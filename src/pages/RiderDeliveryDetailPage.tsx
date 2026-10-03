import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { riderApi } from '../api/riderApi'
import { useRiderAuth } from '../auth/RiderAuthContext'
import { Feedback } from '../components/Feedback'
import type { DeliveryAssignment, RiderDeliveryStatus } from '../types/delivery'
import { labelEnum, money, paymentMethodLabel, paymentStatusLabel } from '../utils/format'

const actions: Partial<Record<RiderDeliveryStatus, { action: 'accept' | 'pickup' | 'out-for-delivery' | 'deliver'; label: string; confirm: string }>> = {
  ASSIGNED: { action: 'accept', label: 'Accept delivery', confirm: 'Accept this delivery assignment?' },
  ACCEPTED: { action: 'pickup', label: 'Confirm pickup', confirm: 'Confirm that the order was collected from the store?' },
  ARRIVED_RESTAURANT: { action: 'pickup', label: 'Confirm pickup', confirm: 'Confirm that the order was collected from the store?' },
  PICKED_UP: { action: 'out-for-delivery', label: 'Start delivery', confirm: 'Mark this order out for delivery?' },
  OUT_FOR_DELIVERY: { action: 'deliver', label: 'Confirm delivery', confirm: 'Confirm that this order was delivered?' },
  ARRIVED_CUSTOMER: { action: 'deliver', label: 'Confirm delivery', confirm: 'Confirm that this order was delivered?' },
}

export function RiderDeliveryDetailPage() {
  const { token, logout } = useRiderAuth(); const id = Number(useParams().deliveryId); const navigate = useNavigate()
  const [delivery, setDelivery] = useState<DeliveryAssignment | null>(null); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [note, setNote] = useState('')
  const load = useCallback(async () => {
    if (!token || !id) return; setLoading(true); setError('')
    try { setDelivery(await riderApi.delivery(token, id)) }
    catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) { logout(); navigate('/rider/login', { replace: true }); return }
      if (failure instanceof ApiError && failure.status === 404) { navigate('/rider', { replace: true }); return }
      setError(failure instanceof Error ? failure.message : 'Delivery could not be loaded')
    } finally { setLoading(false) }
  }, [token, id, logout, navigate])
  useEffect(() => { void load() }, [load])
  const advance = async () => {
    if (!token || !delivery || busy) return; const next = actions[delivery.status]; if (!next || !window.confirm(next.confirm)) return
    setBusy(true); setError('')
    try { setDelivery(await riderApi.action(token, delivery.id, next.action, delivery.version, note.trim() || undefined)); setNote('') }
    catch (failure) { setError(`${failure instanceof Error ? failure.message : 'Delivery update failed'}. The delivery was refreshed.`); await load() }
    finally { setBusy(false) }
  }
  if (loading) return <p>Loading delivery…</p>
  if (!delivery) return <div className="empty">Delivery unavailable.</div>
  const next = actions[delivery.status]; const address = delivery.deliveryAddress
  const codDue = delivery.paymentMethod === 'CASH_ON_DELIVERY' && delivery.paymentStatus !== 'SUCCESS'
  return <><div className="page-heading"><div><h1>Delivery {delivery.orderNumber}</h1><p><Link to="/rider">Back to assigned deliveries</Link></p></div><button className="secondary" onClick={() => void load()}>Refresh</button></div>
    {error && <Feedback kind="error" message={error} />}
    <section className="operator-status-panel"><div><span>Delivery status</span><strong>{labelEnum(delivery.status)}</strong></div><div><span>Order status</span><strong>{labelEnum(delivery.orderStatus)}</strong></div>
      {next && <div className="operator-actions"><textarea aria-label="Optional delivery note" maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional operational note" /><button disabled={busy || (next.action === 'deliver' && codDue)} onClick={() => void advance()}>{busy ? 'Updating…' : next.label}</button></div>}
    </section>
    {codDue && <Feedback kind="error" message="Cash on Delivery is still due. FoodNest Admin must record collection before delivery can be confirmed; Riders cannot mark payment paid." />}
    <section className="detail-grid"><div><h2>Store handoff</h2><dl><dt>Store</dt><dd>{delivery.storeName ?? '—'}</dd><dt>Channel</dt><dd>{delivery.orderChannel}</dd><dt>Instructions</dt><dd>{delivery.deliveryInstructions ?? '—'}</dd></dl></div>
      <div><h2>Customer delivery</h2>{address ? <address>{address.fullName}<br />{address.phone}<br />{address.addressLine1}{address.addressLine2 && <><br />{address.addressLine2}</>}<br />{address.city}, {address.state} {address.postalCode}<br />{address.country}</address> : <p className="redacted">Delivery address unavailable.</p>}</div>
      <div><h2>Payment — read only</h2><dl><dt>Method</dt><dd>{delivery.paymentMethod ? paymentMethodLabel(delivery.paymentMethod) : '—'}</dd><dt>Status</dt><dd>{paymentStatusLabel(delivery.paymentMethod, delivery.paymentStatus, delivery.orderStatus)}</dd><dt>Amount</dt><dd>{delivery.paymentAmount == null ? '—' : money(delivery.paymentAmount, delivery.currency)}</dd></dl></div></section>
    <h2>Delivery timeline</h2><ol className="timeline">{delivery.history.map((entry, index) => <li key={`${entry.status}-${entry.occurredAt}-${index}`}><strong>{labelEnum(entry.status)}</strong><span>{entry.actorType === 'ADMIN' ? 'Operations' : 'Rider'}{entry.note ? ` · ${entry.note}` : ''}</span><time>{new Date(entry.occurredAt).toLocaleString()}</time></li>)}</ol>
  </>
}
