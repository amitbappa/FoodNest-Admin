import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { deliveryAssignmentsApi, ridersApi } from '../api/deliveryApi'
import type { DeliveryAssignment, RiderProfile } from '../types/delivery'
import { Feedback } from './Feedback'
import { labelEnum } from '../utils/format'

const dateTime = (value: string | null) => value ? new Date(value).toLocaleString() : '—'

export function DeliveryAssignmentPanel({ orderId, eligible, onActiveChange }: { orderId: number; eligible: boolean; onActiveChange(active: boolean): void }) {
  const [assignment, setAssignment] = useState<DeliveryAssignment | null>(null); const [riders, setRiders] = useState<RiderProfile[]>([]); const [riderId, setRiderId] = useState(0)
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [reason, setReason] = useState('')
  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { const value = await deliveryAssignmentsApi.current(orderId); setAssignment(value); onActiveChange(value.active) }
    catch (failure) { if (failure instanceof ApiError && failure.status === 404) { setAssignment(null); onActiveChange(false) } else setError(failure instanceof Error ? failure.message : 'Delivery assignment could not be loaded') }
    try { const page = await ridersApi.list({ active: true, available: true, size: 100 }); setRiders(page.content); if (page.content.length === 1) setRiderId(page.content[0].id) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Available Riders could not be loaded') }
    finally { setLoading(false) }
  }, [orderId, onActiveChange])
  useEffect(() => { void load() }, [load])
  const assign = async () => { if (!riderId || busy) return; setBusy(true); setError(''); try { const value = assignment?.active ? await deliveryAssignmentsApi.reassign(orderId, riderId, assignment.version, reason.trim() || undefined) : await deliveryAssignmentsApi.assign(orderId, riderId); setAssignment(value); onActiveChange(value.active); setReason(''); await load() } catch (failure) { setError(`${failure instanceof Error ? failure.message : 'Assignment failed'}. Current state was refreshed.`); await load() } finally { setBusy(false) } }
  const cancel = async () => { if (!assignment?.active || !reason.trim() || busy || !window.confirm(`Cancel the Rider assignment for ${assignment.orderNumber}?`)) return; setBusy(true); setError(''); try { await deliveryAssignmentsApi.cancel(orderId, assignment.version, reason.trim()); setReason(''); await load() } catch (failure) { setError(`${failure instanceof Error ? failure.message : 'Assignment cancellation failed'}. Current state was refreshed.`); await load() } finally { setBusy(false) } }
  if (loading) return <section className="section-card"><h3>Rider delivery</h3><p>Loading assignment…</p></section>
  return <section className="section-card" aria-label="Rider delivery assignment"><div className="section-heading"><div><h3>Rider delivery</h3><p>Only Admin operations can assign or reassign delivery partners.</p></div><button className="secondary" onClick={() => void load()}>Refresh</button></div>
    {error && <Feedback kind="error" message={error} />}
    {assignment && <div className="detail-grid"><div><dl><dt>Rider</dt><dd>{assignment.riderDisplayName}</dd><dt>Status</dt><dd>{labelEnum(assignment.status)}</dd><dt>Assigned</dt><dd>{dateTime(assignment.assignedAt)}</dd><dt>Active</dt><dd>{assignment.active ? 'Yes' : 'No'}</dd></dl></div><div><h4>Delivery timeline</h4><ol className="timeline">{assignment.history.map((entry, index) => <li key={`${entry.status}-${entry.occurredAt}-${index}`}><strong>{labelEnum(entry.status)}</strong><span>{entry.actorType === 'ADMIN' ? 'Operations' : 'Rider'}{entry.note ? ` · ${entry.note}` : ''}</span><time>{dateTime(entry.occurredAt)}</time></li>)}</ol></div></div>}
    {!assignment && !eligible && <p>Assignment becomes available when the Store marks this confirmed order Ready for Pickup.</p>}
    {(eligible || assignment?.active) && <div className="operator-actions"><label htmlFor={`rider-${orderId}`}>{assignment?.active ? 'Replacement Rider' : 'Available Rider'}</label><select id={`rider-${orderId}`} value={riderId || ''} onChange={(event) => setRiderId(Number(event.target.value))}><option value="">Choose a Rider</option>{riders.filter((rider) => rider.id !== assignment?.riderId).map((rider) => <option key={rider.id} value={rider.id}>{rider.displayName}</option>)}</select>
      {assignment?.active && <textarea aria-label="Assignment reason" maxLength={500} placeholder="Reason for reassignment or cancellation" value={reason} onChange={(event) => setReason(event.target.value)} />}
      <button disabled={busy || !riderId} onClick={() => void assign()}>{busy ? 'Updating…' : assignment?.active ? 'Reassign Rider' : 'Assign Rider'}</button>
      {assignment?.active && <button className="danger" disabled={busy || !reason.trim()} onClick={() => void cancel()}>Cancel assignment</button>}
    </div>}
  </section>
}
