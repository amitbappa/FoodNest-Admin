import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { deliveryAssignmentsApi, riderArrivalSettingsApi } from '../api/deliveryApi'
import type { ArrivalEligibility, DeliveryAssignment, EligibleRiders, RiderArrivalSettings } from '../types/delivery'
import { Feedback } from './Feedback'
import { labelEnum } from '../utils/format'

const dateTime = (value: string | null) => value ? new Date(value).toLocaleString() : '—'

export function DeliveryAssignmentPanel({ orderId, eligible }: { orderId: number; eligible: boolean }) {
  const [assignment, setAssignment] = useState<DeliveryAssignment | null>(null); const [eligibility, setEligibility] = useState<EligibleRiders | null>(null); const [riderId, setRiderId] = useState(0)
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [reason, setReason] = useState('')
  const load = useCallback(async (selectSingle = true) => {
    setLoading(true); setError(''); setEligibility(null); setRiderId(0)
    let currentRiderId: number | undefined
    try { const value = await deliveryAssignmentsApi.current(orderId); setAssignment(value); currentRiderId = value.active ? value.riderId : undefined }
    catch (failure) { if (failure instanceof ApiError && failure.status === 404) { setAssignment(null) } else setError(failure instanceof Error ? failure.message : 'Delivery assignment could not be loaded') }
    try {
      const value = await deliveryAssignmentsApi.eligibleRiders(orderId)
      const options = value.riders.filter(rider => rider.deliveryProviderId === value.deliveryProviderId && rider.id !== currentRiderId)
      setEligibility({ ...value, riders: options })
      if (selectSingle && options.length === 1) setRiderId(options[0].id)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Available Riders could not be loaded')
    }
    finally { setLoading(false) }
  }, [orderId])
  useEffect(() => { void load() }, [load])
  const riders = (eligibility?.riders ?? []).filter(rider => !assignment?.active || rider.id !== assignment.riderId)
  const selectedRider = riders.find(rider => rider.id === riderId)
  const assign = async () => {
    if (!selectedRider || busy) return
    setBusy(true); setError('')
    try {
      const value = assignment?.active
        ? await deliveryAssignmentsApi.reassign(orderId, selectedRider.id, assignment.version, reason.trim() || undefined)
        : await deliveryAssignmentsApi.assign(orderId, selectedRider.id)
      setAssignment(value); setReason('')
      await load()
    } catch (failure) {
      await load(false)
      setError(failure instanceof Error ? failure.message : 'Assignment failed')
    } finally { setBusy(false) }
  }
  const cancel = async () => { if (!assignment?.active || !reason.trim() || busy || !window.confirm(`Cancel the Rider assignment for ${assignment.orderNumber}?`)) return; setBusy(true); setError(''); try { await deliveryAssignmentsApi.cancel(orderId, assignment.version, reason.trim()); setReason(''); await load() } catch (failure) { await load(false); setError(failure instanceof Error ? failure.message : 'Assignment cancellation failed') } finally { setBusy(false) } }
  if (loading) return <section className="section-card"><h3>Rider delivery</h3><p>Loading assignment…</p></section>
  return <section className="section-card" aria-label="Rider delivery assignment"><div className="section-heading"><div><h3>Rider delivery</h3><p>Only Admin operations can assign or reassign delivery partners.</p></div><button className="secondary" onClick={() => void load()}>Refresh</button></div>
    {error && <Feedback kind="error" message={error} />}
    {assignment && <div className="detail-grid"><div><dl><dt>Rider</dt><dd>{assignment.riderDisplayName}</dd><dt>Status</dt><dd>{labelEnum(assignment.status)}</dd><dt>Assigned</dt><dd>{dateTime(assignment.assignedAt)}</dd><dt>Active</dt><dd>{assignment.active ? 'Yes' : 'No'}</dd></dl></div><div><h4>Delivery timeline</h4><ol className="timeline">{assignment.history.map((entry, index) => <li key={`${entry.status}-${entry.occurredAt}-${index}`}><strong>{labelEnum(entry.status)}</strong><span>{entry.actorType === 'ADMIN' ? 'Operations' : 'Rider'}{entry.note ? ` · ${entry.note}` : ''}</span><time>{dateTime(entry.occurredAt)}</time></li>)}</ol></div></div>}
    {assignment?.active && <ArrivalOperations orderId={orderId} assignment={assignment} onUpdated={(updated) => { setAssignment(updated); void load() }} />}
    {assignment?.active && <PinOverrideOperations orderId={orderId} assignment={assignment} onUpdated={(updated) => { setAssignment(updated); void load() }} />}
    {!assignment && !eligible && <p>Assignment becomes available when the Store marks this confirmed order Ready for Pickup.</p>}
    {eligibility && <dl><dt>Delivery owner</dt><dd>{labelEnum(eligibility.deliveryOwner)}</dd><dt>Provider</dt><dd>{eligibility.deliveryProviderName}</dd></dl>}
    {(eligible || assignment?.active) && eligibility && <div className="operator-actions"><h4>Available Riders</h4>
      {riders.length > 0 ? <><label htmlFor={`rider-${orderId}`}>{assignment?.active ? 'Replacement Rider' : 'Available Rider'}</label><select id={`rider-${orderId}`} value={riderId || ''} onChange={(event) => setRiderId(Number(event.target.value))}><option value="">Choose a Rider</option>{riders.map((rider) => <option key={rider.id} value={rider.id}>{rider.displayName}</option>)}</select>
        <button disabled={busy || !selectedRider} onClick={() => void assign()}>{busy ? 'Updating…' : assignment?.active ? 'Reassign Rider' : 'Assign Rider'}</button></> : <div><p className="empty">No eligible Riders for {eligibility.deliveryProviderName}.</p><small>No eligible Riders are currently linked to this delivery provider.</small></div>}
      {assignment?.active && <><textarea aria-label="Assignment reason" maxLength={500} placeholder="Reason for reassignment or cancellation" value={reason} onChange={(event) => setReason(event.target.value)} /><button className="danger" disabled={busy || !reason.trim()} onClick={() => void cancel()}>Cancel assignment</button></>}
    </div>}
  </section>
}

function PinOverrideOperations({ orderId, assignment, onUpdated }: { orderId: number; assignment: DeliveryAssignment; onUpdated(value: DeliveryAssignment): void }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  const eligible = ['ARRIVED_CUSTOMER', 'PAYMENT_PENDING', 'DELIVERY_CONFIRMATION'].includes(assignment.status)
  if (!eligible) return null
  const override = async () => {
    if (!assignment.proofRequired || !reason.trim() || busy || !window.confirm('Override the Customer delivery PIN requirement? This exceptional action is audited.')) return
    setBusy(true); setError('')
    try {
      const updated = await deliveryAssignmentsApi.overridePin(orderId, reason.trim(), idempotencyKey, assignment.version)
      setReason(''); setIdempotencyKey(crypto.randomUUID()); onUpdated(updated)
    } catch (failure) {
      setError(`${failure instanceof Error ? failure.message : 'PIN override failed'}. Refresh the assignment and try again.`)
    } finally { setBusy(false) }
  }
  return <section aria-label="Delivery PIN override"><h4>Delivery PIN proof</h4>
    {error && <Feedback kind="error" message={error} />}
    <dl><dt>Required</dt><dd>{assignment.proofRequired ? 'Yes' : 'No — Admin override recorded'}</dd>
      <dt>Failed attempts</dt><dd>{assignment.failedPinAttempts}</dd>
      <dt>Temporary lock</dt><dd>{dateTime(assignment.pinLockedUntil)}</dd></dl>
    {assignment.proofRequired && <div className="operator-actions">
      <textarea aria-label="Delivery PIN override reason" maxLength={500} placeholder="Mandatory exceptional override reason" value={reason} onChange={(event) => setReason(event.target.value)} />
      <button className="danger" disabled={busy || !reason.trim()} onClick={() => void override()}>Override delivery PIN requirement</button>
      <small>This does not confirm Cash on Delivery payment and does not change arrival history.</small>
    </div>}
  </section>
}

function ArrivalOperations({ orderId, assignment, onUpdated }: { orderId: number; assignment: DeliveryAssignment; onUpdated(value: DeliveryAssignment): void }) {
  const [diagnostic, setDiagnostic] = useState<ArrivalEligibility | null>(null)
  const [settings, setSettings] = useState<RiderArrivalSettings | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const targetType = assignment.status === 'TO_RESTAURANT' ? 'PICKUP' : assignment.status === 'TO_CUSTOMER' ? 'CUSTOMER' : null
  const refresh = useCallback(async () => {
    if (!targetType) { setDiagnostic(null); return }
    try { setDiagnostic(await deliveryAssignmentsApi.arrival(orderId)); setError('') }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Arrival diagnostics unavailable') }
  }, [orderId, targetType])
  useEffect(() => { void refresh() }, [refresh, assignment.version])
  useEffect(() => { void riderArrivalSettingsApi.get().then(setSettings).catch(() => setError('Arrival settings unavailable')) }, [])
  const override = async () => {
    if (!targetType || !reason.trim() || busy || !window.confirm(`Override ${targetType.toLowerCase()} arrival? This is audited.`)) return
    setBusy(true)
    try { const updated = await deliveryAssignmentsApi.overrideArrival(orderId, targetType, reason.trim(), assignment.version); setReason(''); onUpdated(updated) }
    catch (failure) { setError(`${failure instanceof Error ? failure.message : 'Override failed'}. Refresh the assignment and try again.`); await refresh() }
    finally { setBusy(false) }
  }
  const saveSettings = async () => {
    if (!settings || busy) return
    setBusy(true)
    try { setSettings(await riderArrivalSettingsApi.update(settings)); setError(''); await refresh() }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Arrival settings were not saved') }
    finally { setBusy(false) }
  }
  return <section aria-label="Rider arrival operations"><h4>Arrival validation</h4>
    {error && <Feedback kind="error" message={error} />}
    {targetType && <><dl><dt>Target</dt><dd>{targetType === 'PICKUP' ? 'Store pickup' : 'Customer dropoff'}</dd>
      <dt>Eligibility</dt><dd>{diagnostic?.eligible ? 'Eligible' : 'Not eligible'}</dd>
      <dt>Distance</dt><dd>{diagnostic?.distanceMeters == null ? '—' : `${Math.round(diagnostic.distanceMeters)} m`}</dd>
      <dt>Radius</dt><dd>{diagnostic?.radiusMeters ?? '—'} m</dd>
      <dt>GPS accuracy</dt><dd>{diagnostic?.accuracyMeters == null ? '—' : `±${Math.round(diagnostic.accuracyMeters)} m`}</dd>
      <dt>Location age</dt><dd>{diagnostic?.locationAgeSeconds == null ? '—' : `${diagnostic.locationAgeSeconds} s`}</dd>
      <dt>Reason</dt><dd>{diagnostic?.reasonCode?.replaceAll('_', ' ') ?? 'Loading'}</dd></dl>
      <button className="secondary" onClick={() => void refresh()}>Refresh arrival status</button>
      {diagnostic && !diagnostic.eligible && <div className="operator-actions"><textarea aria-label="Arrival override reason" maxLength={500} placeholder="Mandatory reason for Admin override" value={reason} onChange={(event) => setReason(event.target.value)} />
        <button disabled={busy || !reason.trim()} onClick={() => void override()}>Override arrival</button></div>}
    </>}
    {settings && <details><summary>Arrival policy settings</summary><div className="operator-actions">
      {([['pickupRadiusMeters', 'Pickup radius (25–500 m)', 25, 500], ['customerRadiusMeters', 'Customer radius (25–500 m)', 25, 500], ['maxAccuracyMeters', 'Maximum GPS accuracy (10–500 m)', 10, 500], ['maxLocationAgeSeconds', 'Maximum location age (15–600 s)', 15, 600], ['dwellSeconds', 'Dwell (0–120 s)', 0, 120]] as const).map(([key, label, min, max]) =>
        <label key={key}>{label}<input type="number" min={min} max={max} value={settings[key]} onChange={(event) => setSettings({ ...settings, [key]: Number(event.target.value) })} /></label>)}
      <button disabled={busy} onClick={() => void saveSettings()}>Save arrival policy</button>
    </div></details>}
  </section>
}
