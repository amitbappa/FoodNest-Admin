import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest } from '../api/client'
import { parsePickupLocation } from '../utils/pickupLocation'
import { Feedback } from './Feedback'
import { PickupLocationFields } from './PickupLocationFields'

type Point = { label: string | null; latitude: string | null; longitude: string | null }
type Mode = 'SAME_PREMISES' | 'APPLY_VERIFIED_PREMISES'
const reasons = {
  INCORRECT_ORIGINAL_GPS: 'Incorrect original GPS coordinates',
  MAP_LOCATION_CORRECTION: 'Map location correction',
  ALTERNATIVE_PICKUP_ENTRANCE: 'Alternative pickup entrance',
  RIDER_ACCESSIBILITY: 'Rider accessibility improvement',
  ACTUAL_BUSINESS_RELOCATION: 'Actual business relocation',
  OTHER: 'Other reason requiring explanation',
}
type Reason = keyof typeof reasons
type PickupState = {
  operationalPickup: Point
  pickupRevision: number
  premises: null | { id: number; revision: number; status: string; address: string
    evidenceReference: string; evidenceSha256: string; verifiedPickup: Point }
  active: boolean
  acceptingOrders: boolean
  commercialStatus: string
  approvedAndCurrent: boolean
  customerVisible: boolean
  blocker: string | null
  samePremisesAllowed: boolean
  applyVerifiedPremisesAllowed: boolean
  uncollectedAtCurrentPickup: number
  uncollectedAtPreviousPickup?: number | null
}

const path = (id: number) => `/api/admin/stores/${id}/pickup-point`
const format = (point: Point) => [point.label, point.latitude != null && point.longitude != null
  ? `${point.latitude}, ${point.longitude}` : null].filter(Boolean).join(' · ') || 'Not configured'
const formFrom = (point: Point) => ({
  address: point.label ?? '', latitude: point.latitude ?? '', longitude: point.longitude ?? '',
})

export function PickupPointPanel({ storeId, refreshKey, onChanged }: {
  storeId: number; refreshKey: number; onChanged: () => void
}) {
  const [data, setData] = useState<PickupState | null>(null)
  const [pickup, setPickup] = useState(formFrom({ label: null, latitude: null, longitude: null }))
  const [reason, setReason] = useState('')
  const [reasonCode, setReasonCode] = useState<Reason | ''>('')
  const [attachment, setAttachment] = useState<File>()
  const [confirmed, setConfirmed] = useState(false)
  const [mode, setMode] = useState<Mode>('SAME_PREMISES')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const setLatest = (state: PickupState) => {
    setData(state); setPickup(formFrom(state.operationalPickup)); setConfirmed(false); setMode('SAME_PREMISES')
    setReasonCode(''); setAttachment(undefined)
  }
  const load = useCallback(async () => {
    try { setLatest(await apiRequest<PickupState>(path(storeId))) }
    catch (e) { setError(e instanceof Error ? e.message : 'Pickup approval could not be loaded.') }
  }, [storeId])
  useEffect(() => { void load() }, [load, refreshKey])
  const selectReason = (code: Reason | '') => {
    if (!data) return
    const next = code === 'ACTUAL_BUSINESS_RELOCATION' ? 'APPLY_VERIFIED_PREMISES' : 'SAME_PREMISES'
    setReasonCode(code)
    if (next !== mode) setPickup(formFrom(next === 'APPLY_VERIFIED_PREMISES' && data.premises
      ? data.premises.verifiedPickup : data.operationalPickup))
    setMode(next); setConfirmed(false); setError('')
  }
  const permitted = mode === 'SAME_PREMISES' ? data?.samePremisesAllowed : data?.applyVerifiedPremisesAllowed
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!data?.premises || !confirmed || !permitted || !reasonCode || busy) return
    const parsed = parsePickupLocation(pickup)
    if ('error' in parsed) { setError(parsed.error); return }
    const { pickupAddress, pickupLatitude, pickupLongitude } = parsed.value
    if (!pickupAddress || !pickupLatitude || !pickupLongitude || (reasonCode === 'OTHER' && !reason.trim())) {
      setError('Enter a pickup label and both coordinates. Explain the change if you selected Other.'); return
    }
    setBusy(true); setError(''); setMessage('')
    try {
      const payload = JSON.stringify({
        premisesId: data.premises.id, expectedPickupRevision: data.pickupRevision,
        evidenceSha256: data.premises.evidenceSha256, mode, reasonCode, reason: reason.trim(), confirmsEvidence: confirmed,
        proposed: { label: pickupAddress, latitude: pickupLatitude, longitude: pickupLongitude },
      })
      let body: string | FormData = payload
      if (attachment) {
        body = new FormData()
        body.set('change', new Blob([payload], { type: 'application/json' }))
        body.set('evidence', attachment)
      }
      const next = await apiRequest<PickupState>(path(storeId), { method: 'POST', body })
      const count = next.uncollectedAtPreviousPickup ?? 0
      setMessage((mode === 'SAME_PREMISES' ? 'Pickup point approved.' : 'Verified pickup applied. Complete commercial reapproval if the store is not current.')
        + (count > 0 ? ` ${count} uncollected order(s) still use the previous pickup. Their snapshots were not changed.` : ''))
      setReason(''); setLatest(next); onChanged()
    } catch (e) {
      setConfirmed(false)
      setError(e instanceof Error ? e.message : 'Pickup point could not be saved.')
    } finally { setBusy(false) }
  }
  return <section className="section-card" id="pickup-point">
    <div className="section-heading"><div><h2>Pickup point approval</h2></div>
      <button type="button" className="secondary" disabled={busy} onClick={() => { setError(''); void load() }}>Refresh pickup status</button></div>
    {error && <Feedback kind="error" message={error}/>}
    {message && <Feedback message={message}/>}
    {data && <>
      <dl>
        <dt>Operational status</dt><dd>{data.active ? 'Active' : 'Inactive'} · {data.acceptingOrders ? 'Accepting orders' : 'Not accepting orders'}</dd>
        <dt>Commercial eligibility</dt><dd>{data.commercialStatus} · {data.approvedAndCurrent ? 'Current' : 'Not current'}</dd>
        <dt>Customer visibility</dt><dd>{data.customerVisible ? 'Visible' : 'Not visible'}</dd>
        <dt>Current operational pickup</dt><dd>{format(data.operationalPickup)}</dd>
        <dt>Latest premises evidence</dt><dd>{data.premises
          ? `${data.premises.address} · Revision ${data.premises.revision} · ${data.premises.status}` : 'No premises evidence'}</dd>
        {data.premises && <><dt>Pickup in premises evidence</dt><dd>{format(data.premises.verifiedPickup)}</dd>
          <dt>Protected evidence reference</dt><dd>{data.premises.evidenceReference} (open under Commercial compliance)</dd></>}
      </dl>
      {data.blocker && <p role="status">{data.blocker}</p>}
      <p>This point is used for Rider collection and COD coverage. For a correction, establish that the proposed point belongs to the same verified establishment. Distance alone is not evidence. If you cannot establish that, leave the approved point in place.</p>
      {data.uncollectedAtCurrentPickup > 0 && <p role="alert">{data.uncollectedAtCurrentPickup} uncollected order(s) use the current pickup. They will keep that pickup if you make a change.</p>}
      <div className="field"><label htmlFor="pickup-reason-code">Reason for change</label>
        <select id="pickup-reason-code" value={reasonCode} disabled={busy} onChange={e => selectReason(e.target.value as Reason | '')}>
          <option value="">Select a reason</option>{Object.entries(reasons).map(([code, label]) =>
            <option key={code} value={code}>{label}</option>)}
        </select></div>
      {mode === 'APPLY_VERIFIED_PREMISES' && <p role="alert">An actual relocation requires independently verified new premises and commercial reapproval. If the store has already moved, suspend new sales. Only the exact point in the verified premises evidence can be applied here, and this will not reinstate trading.</p>}
      {permitted && reasonCode && <form onSubmit={save}>
        {mode === 'SAME_PREMISES' ? <><h3>Proposed pickup</h3><div className="form-grid">
          <PickupLocationFields value={pickup} onChange={value => { setPickup(value); setConfirmed(false) }} prefix="approved-pickup"/>
        </div></> : <p>Apply {format(data.premises!.verifiedPickup)}. This action does not grant commercial approval.</p>}
        <div className="field"><label htmlFor="pickup-approval-reason">{reasonCode === 'OTHER' ? 'Explanation (required)' : 'Explanation (optional)'}</label>
          <textarea id="pickup-approval-reason" value={reason} onChange={e => setReason(e.target.value)} required={reasonCode === 'OTHER'} maxLength={350}/></div>
        <div className="field"><label htmlFor="pickup-support">Protected supporting evidence (optional attachment)</label>
          <input id="pickup-support" type="file" accept="application/pdf,image/jpeg,image/png,text/plain,.pdf,.jpeg,.jpg,.png,.txt"
            onChange={e => { setAttachment(e.target.files?.[0]); setConfirmed(false) }}/></div>
        <label className="checkbox"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>
          {mode === 'SAME_PREMISES' ? 'I reviewed the verified premises and the supporting evidence and confirm that this pickup is for the same establishment.'
            : 'I confirm this is the exact pickup in the independently verified premises evidence.'}</label>
        <div className="form-actions"><button disabled={!confirmed || (reasonCode === 'OTHER' && !reason.trim()) || busy}>
          {mode === 'SAME_PREMISES' ? 'Save and approve pickup point' : 'Apply verified pickup'}</button></div>
      </form>}
    </>}
  </section>
}
