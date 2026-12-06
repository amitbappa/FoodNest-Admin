import { useCallback, useEffect, useState } from 'react'
import { financialControlsApi as api } from '../api/financialControlsApi'
import type { Batch, Collection, Payee, Remittance, Source } from '../api/financialControlsApi'
import { money, dateTime } from '../utils/format'
import { Feedback } from './Feedback'

const ask=(label:string)=>window.prompt(label)?.trim() || null
const message=(error:unknown)=>error instanceof Error?error.message:'Operation could not be completed'

export function DeliveryPayoutControls({type}:{type:Payee}) {
  const [sources,setSources]=useState<Source[]>([])
  const [batches,setBatches]=useState<Batch[]>([])
  const [selected,setSelected]=useState<number[]>([])
  const [key,setKey]=useState(()=>crypto.randomUUID())
  const [detail,setDetail]=useState<Batch|null>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const load=useCallback(async()=>{
    const [s,b]=await Promise.all([api.sources(type),api.list(type)])
    setSources(s);setBatches(b)
  },[type])
  useEffect(()=>{void load().catch(e=>setError(message(e)))},[load])

  const run=async(action:()=>Promise<Batch>, id?:number)=>{
    setBusy(true);setError('')
    try {
      const result=await action()
      setDetail(result)
      if (id===undefined) { setSelected([]);setKey(crypto.randomUUID()) }
      await load()
    } catch(e) {
      setError(message(e))
      await load().catch(()=>undefined)
      if (id!==undefined) await api.detail(id).then(setDetail).catch(()=>undefined)
    } finally { setBusy(false) }
  }

  const prepare=()=>{
    const beneficiaryReference=ask('Approved beneficiary case reference (no bank account details)')
    const fundingReference=beneficiaryReference&&ask('Full-principal funding authorization reference')
    const bankNamespace=fundingReference&&ask('Bank or payment rail namespace')
    const reason=bankNamespace&&ask('Audit reason')
    if (!beneficiaryReference||!fundingReference||!bankNamespace||!reason) return
    void run(()=>api.prepare({preparationKey:key,settlementIds:selected,beneficiaryReference,fundingReference,bankNamespace,reason}))
  }

  const transition=(b:Batch, action:'approve'|'evidence'|'review')=>{
    const reason=ask('Audit reason'); if (!reason) return
    const common={expectedVersion:b.version,reason}
    if (action==='approve') {
      void run(()=>api.act(b.id,action,common),b.id)
    } else if(action==='review') {
      if (!b.evidence_sha256 || !window.confirm('Independently verify this evidence and recorded external outcome? This does not contact a bank.')) return
      void run(()=>api.act(b.id,action,{...common,evidenceSha256:b.evidence_sha256}),b.id)
    } else {
      const outcome=ask('External outcome (SUCCESS, NOT_SUBMITTED, FAILURE, RETURNED, or UNKNOWN)')
      if (!outcome || !['SUCCESS','NOT_SUBMITTED','FAILURE','RETURNED','UNKNOWN'].includes(outcome)) return
      const externalReference=ask('External transfer reference (leave blank if no reference exists)')
      const evidenceReference=ask('Protected evidence case reference')
      const evidenceSha256=evidenceReference&&ask('Evidence SHA-256 (64 lowercase hexadecimal characters)')
      const observed=evidenceSha256&&ask('Observed INR amount (0 if no funds transferred)')
      const beneficiaryReference=observed&&ask('Observed beneficiary reference')
      const bankNamespace=beneficiaryReference&&ask('Observed bank or payment rail namespace')
      const amount=Number(observed)
      if (!evidenceReference||!evidenceSha256||!observed||!beneficiaryReference||!bankNamespace||!Number.isFinite(amount)) return
      void run(()=>api.act(b.id,action,{...common,outcome,externalReference,evidenceReference,evidenceSha256,
        amount,currency:b.currency,beneficiaryReference,bankNamespace}),b.id)
    }
  }
  const selectedSources=sources.filter(s=>selected.includes(s.id))
  const sameRecipient=new Set(selectedSources.map(s=>s.recipient_id)).size===1
  return <section className="section-card">
    <h2>Manual payout evidence and review</h2>
    <p>Reserve existing eligible payables, approve the frozen principal, record protected external evidence, and review it independently. This does not execute a transfer or confirm bank settlement.</p>
    <p>Historical or unsupported payables stay in recorded totals for review. Uncertain transfers and unresolved financial exceptions stay reserved. Only reviewed definitive outcomes can be considered for release.</p>
    {error&&<Feedback kind="error" message={error}/>}
    <h3>Eligible unreserved payables</h3>
    {sources.length===0?<p>No eligible source rows.</p>:<ul>{sources.map(s=><li key={s.id}><label>
      <input type="checkbox" disabled={busy} checked={selected.includes(s.id)} onChange={e=>{
        setSelected(xs=>e.target.checked?[...xs,s.id]:xs.filter(x=>x!==s.id));setKey(crypto.randomUUID())
      }}/> Beneficiary #{s.recipient_id} · order #{s.order_id} · settlement #{s.id} · {money(s.net_amount,s.currency)}
    </label></li>)}</ul>}
    <button disabled={busy||!sameRecipient||selectedSources.length!==selected.length} onClick={prepare}>Prepare payout</button>
    <h3>Recorded payouts</h3>
    {!batches.length&&<p>No reviewed-workflow batches.</p>}
    <ul>{batches.map(b=><li key={b.id}><button className="link-button" disabled={busy} onClick={()=>void api.detail(b.id).then(setDetail).catch(e=>setError(message(e)))}>
      Payout #{b.id} · beneficiary #{b.recipient_id} · {money(b.amount,b.currency)} · {b.status}</button></li>)}</ul>
    {detail&&<section>
      <h3>Payout #{detail.id} · {detail.status}</h3>
      <dl>
        <dt>Beneficiary</dt><dd>#{detail.recipient_id} · {detail.beneficiary_reference}</dd>
        <dt>Reserved principal</dt><dd>{money(detail.recovered_at||detail.status==='PAID'?0:detail.amount,detail.currency)}</dd>
        <dt>Recoverable amount</dt><dd>{money(detail.recoverable_amount??0,detail.currency)}</dd>
        <dt>Original frozen principal</dt><dd>{money(detail.amount,detail.currency)}</dd>
        <dt>Funding authorization</dt><dd>{detail.funding_reference}</dd>
        <dt>Recorded transfer</dt><dd>{detail.external_reference??'Not recorded'}</dd>
        <dt>External outcome</dt><dd>{detail.outcome??'Not recorded'}</dd>
        <dt>Evidence case</dt><dd>{detail.evidence_reference??'Not recorded'}</dd>
        <dt>Amount discrepancy</dt><dd>{detail.observed_amount==null?'No observed amount':money(detail.observed_amount-detail.amount,detail.currency)}</dd>
        <dt>Review</dt><dd>{detail.reviewed_by? `Independently reviewed by Admin #${detail.reviewed_by}; not bank-confirmed`:'Not independently reviewed'}</dd>
      </dl>
      {detail.status==='PENDING'&&<button disabled={busy} onClick={()=>transition(detail,'approve')}>Approve payout</button>}
      {['APPROVED','PROCESSING'].includes(detail.status)&&<button disabled={busy} onClick={()=>transition(detail,'evidence')}>Record transfer evidence</button>}
      {detail.status==='PROCESSING'&&<button disabled={busy||detail.outcome==='UNKNOWN'} onClick={()=>transition(detail,'review')}>Independently review evidence</button>}
      {detail.recovered_at&&<p>Reservation released {dateTime(detail.recovered_at)}. The failed payout remains in history.</p>}
      {!!detail.prior_recovered_payouts?.length&&<p>Replaces released allocations from payout {detail.prior_recovered_payouts.map(id=>`#${id}`).join(', ')}.</p>}
      {!detail.recovery_eligible&&detail.recovery_blocker&&!detail.recovered_at&&detail.status!=='PAID'&&<p>{detail.recovery_blocker}</p>}
      {detail.recovery_eligible&&detail.recovery_authorized===false&&<p>An independent Admin must authorize reservation recovery.</p>}
      {detail.recovery_eligible&&detail.recovery_authorized===true&&detail.evidence_sha256&&<button disabled={busy} onClick={()=>{
        const reason=ask('Mandatory recovery audit reason')
        if (!reason || !window.confirm(`Release ${money(detail.amount,detail.currency)} for beneficiary ${detail.beneficiary_reference} using reviewed evidence? This does not send another transfer.`)) return
        void run(()=>api.recover(detail,reason),detail.id)
      }}>Release verified reservation</button>}
      <h4>Allocated orders</h4><ul>{detail.allocations?.map(x=><li key={x.settlement_id}>Order #{x.order_id} · {money(x.amount,detail.currency)}{x.released_at&&" · Released"}</li>)}</ul>
      <h4>Audit history</h4><ul>{detail.history?.map(h=><li key={h.version}>{dateTime(h.occurred_at)} · {h.action} · Admin #{h.actor_id} · {h.reason}</li>)}</ul>
    </section>}
  </section>
}

export function CashRemittanceControls() {
  const [rows,setRows]=useState<Collection[]>([])
  const [selected,setSelected]=useState<Collection|null>(null)
  const [items,setItems]=useState<Remittance[]>([])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const load=useCallback(async(id?:number)=>{
    const all=await api.collections();setRows(all)
    if (id!==undefined) {
      setSelected(all.find(c=>c.id===id)??null)
      setItems(await api.remittances(id))
    }
  },[])
  useEffect(()=>{void load().catch(e=>setError(message(e)))},[load])
  const run=async(operation:()=>Promise<Remittance>)=>{
    setError('');setBusy(true)
    try {await operation()} catch(e){setError(message(e))}
    finally {await load(selected?.id).catch(e=>setError(message(e)));setBusy(false)}
  }
  const record=()=>{
    if(!selected)return
    const amount=Number(ask(`Amount received (${selected.currency})`))
    const reference=amount>0&&ask('Unique remittance reference')
    const evidenceReference=reference&&ask('Protected supporting evidence reference')
    const reason=evidenceReference&&ask('Audit reason')
    if(!reference||!evidenceReference||!reason)return
    void run(()=>api.remit({collectionId:selected.id,amount,currency:selected.currency,reference,evidenceReference,reason}))
  }
  return <section className="section-card">
    <h2>COD cash reconciliation</h2>
    <p>Match received cash to an original custody collection. Verified remittances reduce recorded custody only. They never offset Rider earnings or payouts.</p>
    {error&&<Feedback kind="error" message={error}/>}
    {!rows.length&&<p>No COD collections recorded.</p>}
    <ul>{rows.map(c=><li key={c.id}><button className="link-button" disabled={busy} onClick={()=>void load(c.id).catch(e=>setError(message(e)))}>
      Order #{c.order_id} · Rider #{c.rider_id} · {money(c.outstanding,c.currency)} remaining · {money(c.pending_review,c.currency)} pending review
    </button>{c.exception&&<span> · {c.exception} (investigate before recording)</span>}</li>)}</ul>
    {selected&&<>
      <h3>Custody collection #{selected.id}</h3>
      <p>{money(selected.collected_amount,selected.currency)} collected · {money(selected.available_to_record,selected.currency)} available to record</p>
      <button disabled={busy||!!selected.exception||selected.available_to_record<=0} onClick={record}>Record cash remittance</button>
      <ul>{items.map(r=><li key={r.id}>
        {r.reference} · {money(r.amount,r.currency)} · {r.status} · Evidence {r.evidence_reference} · Admin #{r.recorded_by} · {dateTime(r.recorded_at)} · {r.reason}
        {r.reviewed_by&&<span> · Reviewed by Admin #{r.reviewed_by} · {dateTime(r.reviewed_at??null)} · {r.review_reason}</span>}
        {r.status==='PENDING'&&[true,false].map(verify=><button key={String(verify)} disabled={busy} onClick={()=>{
          const reason=ask('Independent review reason')
          if(reason)void run(()=>api.reviewRemit(r.id,verify,reason))
        }}>{verify?'Verify remittance':'Reject remittance'}</button>)}
      </li>)}</ul>
    </>}
  </section>
}
