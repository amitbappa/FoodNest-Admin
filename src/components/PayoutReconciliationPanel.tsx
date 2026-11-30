import { useCallback, useEffect, useRef, useState } from 'react'
import { adminSettlementsApi as api } from '../api/settlementsApi'
import type { PayoutBatch, PayoutCancel, PayoutDecision, PayoutObservation, PayoutSafety, PayoutStart, TransferOutcome } from '../types/settlements'
import { finishPayoutOperation, isDefinitivePayoutRejection, pendingPayoutOperation, preparePayoutOperation } from '../utils/payoutOperations'
import type { PayoutOperation } from '../utils/payoutOperations'
import { money } from '../utils/format'

export function PayoutReconciliationPanel({ batch, actor, onChanged }: { batch:PayoutBatch; actor:string; onChanged:()=>void }) {
  // A different payout or authenticated reviewer starts with fresh local attestation.
  // Pending operations remain in their existing actor/payout-scoped recovery storage.
  return <ReconciliationPanel key={JSON.stringify([actor,batch.id])} batch={batch} actor={actor} onChanged={onChanged}/>
}

function ReconciliationPanel({ batch, actor, onChanged }: { batch:PayoutBatch; actor:string; onChanged:()=>void }) {
  const scope = `batch:${batch.id}`
  const [detail, setDetail] = useState<PayoutSafety|null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState(() => pendingPayoutOperation(actor, scope))
  const [beneficiary, setBeneficiary] = useState('')
  const [namespace, setNamespace] = useState('')
  const [payeeCase, setPayeeCase] = useState('')
  const [outcome, setOutcome] = useState<TransferOutcome>('UNKNOWN')
  const [reference, setReference] = useState('')
  const [caseRef, setCaseRef] = useState('')
  const [digest, setDigest] = useState('')
  const [observedAt, setObservedAt] = useState('')
  const [reason, setReason] = useState('')
  const [verifiedEvidence, setVerifiedEvidence] = useState<string|null>(null)
  const requestSequence = useRef(0)
  const acceptedVersion = useRef(-1)
  const mounted = useRef(false)
  const [notSent, setNotSent] = useState(false)
  const refresh = useCallback(async () => {
    if (!mounted.current) return
    const sequence = ++requestSequence.current
    try {
      const value = await api.safety(batch.id)
      // Ignore superseded requests and snapshots older than the displayed payout.
      if (!mounted.current || sequence !== requestSequence.current || value.version < Math.max(batch.version,acceptedVersion.current)) return
      acceptedVersion.current = value.version
      setVerifiedEvidence(null)
      setDetail(value)
    } catch (e) {
      if (mounted.current && sequence === requestSequence.current) throw e
    }
  }, [batch.id,batch.version])
  useEffect(() => {
    mounted.current = true
    void refresh().catch((e:unknown) => { setError(e instanceof Error ? e.message : 'Reconciliation detail unavailable') })
    return () => { mounted.current = false }
  }, [refresh])

  const execute = async (operation:PayoutOperation) => {
    setBusy(true); setError(''); setVerifiedEvidence(null)
    try {
      const body = operation.body
      switch (operation.action) {
        case 'processing': await api.processing(batch.id, body as unknown as PayoutStart); break
        case 'observe': await api.observe(batch.id, body as unknown as PayoutObservation); break
        case 'paid': await api.paid(batch.id, body as unknown as PayoutDecision); break
        case 'failed': await api.failed(batch.id, body as unknown as PayoutDecision); break
        case 'cancel': await api.cancel(batch.id, body as unknown as PayoutCancel); break
        default: throw new Error('Unsupported pending operation; reconcile before continuing')
      }
      finishPayoutOperation(actor, scope); setPending(null); setVerifiedEvidence(null); setNotSent(false)
      await refresh(); if (mounted.current) onChanged()
    } catch (e) {
      // Invalidate before a conflict refresh, including when that refresh fails.
      setVerifiedEvidence(null)
      if (isDefinitivePayoutRejection(e)) { finishPayoutOperation(actor, scope); setPending(null) }
      setError(e instanceof Error ? e.message : 'Outcome unknown; reconcile the original instruction')
      try { await refresh(); if (mounted.current) onChanged() } catch { /* Keep the last known data and original request on network failure. */ }
    } finally { if (mounted.current) setBusy(false) }
  }
  const start = (action:string, body:Record<string,unknown>) => {
    try { const operation = preparePayoutOperation(actor, scope, action, body); setPending(operation); void execute(operation) }
    catch (e) { setError(e instanceof Error ? e.message : 'Cannot persist recovery request') }
  }
  const currentDetail = detail !== null && detail.version >= batch.version
  const disabled = busy || !!pending || !currentDetail
  const transfer = detail?.transfer
  // Include every returned transfer field (also material fields added to the API),
  // using stable key order. An old boolean can never attest a different snapshot.
  const evidenceIdentity = currentDetail && transfer ? JSON.stringify([
    actor,batch.id,batch.version,batch.status,detail.version,detail.legacy,
    Object.entries(transfer).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0),
  ]) : null
  const verified = evidenceIdentity !== null && verifiedEvidence === evidenceIdentity
  const finalObservation = transfer && ['SUCCESS','FAILURE','NOT_SUBMITTED','RETURNED'].includes(transfer.observed_outcome)
  const field = (label:string, value:string, change:(v:string)=>void, props:{type?:string;maxLength?:number}={}) => <label className="field">{label}<input aria-label={`${label} for ${batch.payoutNumber}`} value={value} disabled={disabled} onChange={e=>change(e.target.value)} {...props}/></label>
  return <div aria-label={`Reconciliation for ${batch.payoutNumber}`}>
    {error && <p role="alert">{error}</p>}
    {pending && <p role="status">An operation has an unresolved response. Retry only this original request; never resend a bank transfer. <button disabled={busy} onClick={()=>void execute(pending)}>Retry original operation</button></p>}
    {!detail ? <p>Loading reconciliation…</p> : <>
      {detail.legacy && <p role="alert">Historical payout is unverified. Separate Finance reconciliation is required; no outcome is inferred.</p>}
      {detail.paused && <p>Payouts paused for this Store/currency by batches {detail.pausedBy.join(', ')}.</p>}
      {detail.refundInvalidated && batch.status==='READY' && <p role="alert">Refund adjustments changed this READY quote. Independent cancellation and rebuild are required.</p>}
      {!detail.legacy && batch.status==='READY' && <>
        {field('Approved beneficiary reference',beneficiary,setBeneficiary,{maxLength:160})}
        {field('Bank/source namespace',namespace,setNamespace,{maxLength:160})}
        {field('Protected payee case',payeeCase,setPayeeCase,{maxLength:300})}
        <button disabled={disabled || detail.paused || detail.refundInvalidated || !beneficiary.trim() || !namespace.trim() || !payeeCase.trim()} onClick={()=>start('processing',{expectedVersion:detail.version,beneficiaryReference:beneficiary.trim(),bankNamespace:namespace.trim(),payeeCaseReference:payeeCase.trim()})}>Record transfer intent</button>
        {field('Review reason',reason,setReason,{maxLength:500})}
        <label><input type="checkbox" checked={notSent} disabled={disabled} onChange={e=>setNotSent(e.target.checked)}/> I independently verified no transfer was submitted</label>
        <button disabled={disabled || !notSent || !reason.trim()} onClick={()=>start('cancel',{expectedVersion:detail.version,notSubmittedVerified:notSent,reason:reason.trim()})}>Cancel unsent payout</button>
      </>}
      {!detail.legacy && transfer && <>
        <p>Instruction {transfer.instruction_id}: {money(transfer.amount,transfer.currency)} to {transfer.beneficiary_reference} via {transfer.bank_namespace}. External status: {transfer.status}; observed: {transfer.observed_outcome??'UNKNOWN'}.</p>
        <p>Initiating Admin #{transfer.initiated_by_user_id}; evidence recorder #{transfer.recorded_by_user_id ?? '—'}; reviewer #{transfer.reviewed_by_user_id ?? '—'}. The backend requires an independently authenticated reviewer.</p>
        {batch.status==='PROCESSING' && <>
          <p>Potentially sent. A timeout or refund never permits release or another transfer.</p>
          <label>External observation<select aria-label={`External observation for ${batch.payoutNumber}`} disabled={disabled} value={outcome} onChange={e=>setOutcome(e.target.value as TransferOutcome)}>{['UNKNOWN','SUCCESS','FAILURE','NOT_SUBMITTED','RETURNED'].map(v=><option key={v}>{v}</option>)}</select></label>
          {field('Bank/provider reference',reference,setReference,{maxLength:120})}
          {field('Protected evidence case',caseRef,setCaseRef,{maxLength:300})}
          {field('Evidence SHA-256',digest,setDigest,{maxLength:64})}
          {field('Evidence observation time',observedAt,setObservedAt,{type:'datetime-local'})}
          {field('Review reason',reason,setReason,{maxLength:500})}
          <button disabled={disabled || !caseRef.trim() || !/^[0-9a-f]{64}$/.test(digest) || !observedAt || !reason.trim() || (!['UNKNOWN','NOT_SUBMITTED'].includes(outcome) && !reference.trim())} onClick={()=>start('observe',{expectedVersion:detail.version,instructionId:transfer.instruction_id,outcome,externalReference:reference.trim()||null,amount:transfer.amount,currency:transfer.currency,beneficiaryReference:transfer.beneficiary_reference,bankNamespace:transfer.bank_namespace,evidenceCaseReference:caseRef.trim(),evidenceSha256:digest,observedAt:observedAt.length===16?`${observedAt}:00`:observedAt,reason:reason.trim()})}>Record external evidence</button>
          {finalObservation && <>
            <p>Recorded case: {transfer.evidence_case_reference}; digest: {transfer.evidence_sha256}. Verify the authoritative final record against the frozen amount, currency, beneficiary and bank namespace.</p>
            <label><input type="checkbox" disabled={disabled} checked={verified} onChange={e=>setVerifiedEvidence(e.target.checked?evidenceIdentity:null)}/> I independently verified the final external evidence</label>
            <button disabled={disabled || !verified || !reason.trim()} onClick={()=>start(transfer.observed_outcome==='SUCCESS'?'paid':'failed',{expectedVersion:detail.version,instructionId:transfer.instruction_id,evidenceCaseReference:transfer.evidence_case_reference,evidenceSha256:transfer.evidence_sha256,evidenceVerified:verified,reason:reason.trim()})}>{transfer.observed_outcome==='SUCCESS'?'Confirm paid':'Confirm definitive failure'}</button>
          </>}
        </>}
      </>}
      <details><summary>Membership and decision history</summary>
        <ul>{detail.memberships.map(m=><li key={m.id}>Ledger #{m.settlement_entry_id}: {m.direction} {money(m.amount,batch.currency)} · {m.active?'active':'inactive'}</li>)}</ul>
        <ul>{detail.history.map(h=><li key={h.id}>{h.action||'Legacy event'} · {h.from_status||'new'} → {h.to_status} · Admin #{h.actor_user_id} · reviewer #{h.reviewer_user_id??'—'} · {h.reason}<pre>{h.evidence_context}</pre></li>)}</ul>
      </details>
    </>}
  </div>
}
