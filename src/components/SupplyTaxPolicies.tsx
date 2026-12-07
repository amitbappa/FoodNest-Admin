import { useState } from 'react'
import type { FormEvent } from 'react'
import { apiRequest, ApiError } from '../api/client'

interface Rule {
  id: number; version: number; revision: number; policy_code: string; status: string
  supply_kind: string; classification_code: string; origin_code: string; destination_code: string
  registration_category: string; classification_conditions: string; treatment: string; rate: number
  pricing_basis: string; valuation: string; effective_from: string; effective_until: string | null
  superseded_from: string | null; source_reference: string; conditions: string
  prepared_by: number; reviewed_by: number | null; replaces_id: number | null
}
interface View { rule: Rule; history: { version:number; actor_id:number; status:string; reason:string; recorded_at:string }[] }
const root = '/api/admin/supply-tax'
function effectiveLabel(rule: Pick<Rule,'status'|'effective_from'|'effective_until'>, today: string) {
  if (rule.status !== 'APPROVED') return rule.status === 'IN_REVIEW' ? 'Awaiting independent review' : rule.status
  if (rule.effective_from > today) return 'Approved · Future-dated'
  return rule.effective_until && rule.effective_until <= today ? 'Approved · Ended' : 'Approved · Effective'
}
const selects = {
  supplyKind:['RETAIL_GOODS','RESTAURANT_9_5','CUSTOMER_PLATFORM_FEE','SELLER_COMMISSION','DELIVERY'],
  treatment:['UNRESOLVED','TAXABLE','EXEMPT','NIL_RATED','OUTSIDE_SCOPE'],
  basis:['INCLUSIVE','EXCLUSIVE'],
  valuation:['SELLER_DISCOUNT_ONLY','ALL_ALLOCATED_DISCOUNTS'],
}
const labels={supplyKind:'Supply kind',treatment:'Treatment',basis:'Pricing basis',valuation:'Discount valuation'}
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
export function SupplyTaxPolicies(){
  const [view,setView]=useState<View|null>(null)
  const [versions,setVersions]=useState<Rule[]>([])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [stale,setStale]=useState(false)
  const [reason,setReason]=useState('')
  const run=async(action:()=>Promise<void>,transition=false)=>{
    setBusy(true);setError('')
    try {await action()}
    catch(e){if(transition && e instanceof ApiError && e.status===409) setStale(true)
      setError(e instanceof Error?e.message:'Tax policy action failed')}
    finally{setBusy(false)}
  }
  const read=async(id:number)=>{
    const next=await apiRequest<View>(root+'/rules/'+id)
    setView(next);setStale(false);setReason('')
    setVersions(await apiRequest<Rule[]>(root+'/policies/'+encodeURIComponent(next.rule.policy_code)))
  }
  const lookup=(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const code=String(new FormData(e.currentTarget).get('policy')).trim()
    void run(async()=>{setView(null);setVersions([]);setVersions(await apiRequest<Rule[]>(root+'/policies/'+encodeURIComponent(code)))})
  }
  const draft=(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    const value=(k:string)=>String(form.get(k)??'').trim()
    void run(async()=>{
      const next=await apiRequest<View>(root+'/rules',{method:'POST',body:JSON.stringify({
        policy:value('policy'),scope:{supplyKind:value('supplyKind'),code:value('code'),origin:value('origin'),
          destination:value('destination'),registration:value('registration'),classificationConditions:value('classificationConditions')},
        treatment:value('treatment'),basis:value('basis'),valuation:value('valuation'),rate:value('rate'),
        from:value('from'),until:value('until')||null,source:value('source'),conditions:value('conditions'),
        replaces:value('replaces')?Number(value('replaces')):null,reason:value('reason'),
      })})
      await read(next.rule.id)
    })
  }
  const transition=(action:string)=>{
    if(!view||stale||!reason.trim())return
    void run(async()=>{
      const next=await apiRequest<View>(root+'/rules/'+view.rule.id+'/transition',{method:'POST',
        body:JSON.stringify({version:view.rule.version,action,reason:reason.trim()})})
      setView(next);setReason('')
      setVersions(await apiRequest<Rule[]>(root+'/policies/'+encodeURIComponent(next.rule.policy_code)))
    },true)
  }
  const rule=view?.rule
  return <section className="section-card"><h2>Reviewed supply tax policies</h2>
    <p>Synthetic QA only. Missing or unresolved determinations are not zero-percent GST. These policies do not change catalog prices.</p>
    <form onSubmit={lookup}><label>Find policy by code <input name="policy" required maxLength={80}/></label> <button disabled={busy}>Find policy</button></form>
    {versions.length>0&&<ul>{versions.map(v=><li key={v.id}><button type="button" disabled={busy} onClick={()=>void run(()=>read(v.id))}>
      {v.policy_code} · revision {v.revision} · {effectiveLabel(v,today())}</button></li>)}</ul>}
    {rule&&<section><h3>{rule.policy_code} · Revision {rule.revision} · Version {rule.version}</h3>
      <p>{effectiveLabel(rule,today())} · {rule.supply_kind} · HSN/SAC {rule.classification_code} · {rule.origin_code} → {rule.destination_code} · {rule.registration_category}</p>
      <p>{rule.treatment} {rule.treatment==='TAXABLE'?rule.rate+'%':''} · {rule.pricing_basis} · {rule.valuation}</p>
      <p>Effective interval {rule.effective_from} to {rule.effective_until??'open'} (end exclusive).
        {rule.superseded_from&&' Superseded from '+rule.superseded_from}{rule.replaces_id&&' · Replaces rule '+rule.replaces_id}</p>
      <p>Source {rule.source_reference} · Scope {rule.classification_conditions} · Conditions {rule.conditions}</p>
      <p>Prepared by Admin {rule.prepared_by}. Reviewed by {rule.reviewed_by??'no reviewer'}.</p>
      <ol>{view.history.map(h=><li key={h.version}>{h.status} · Admin {h.actor_id} · {h.recorded_at} · {h.reason}</li>)}</ol>
      {stale&&<p role="status">Reload the reviewed rule before taking another action.</p>}
      <button disabled={busy} onClick={()=>void run(()=>read(rule.id))}>Reload rule</button>
      {['DRAFT','IN_REVIEW'].includes(rule.status)&&<div><label>Audit reason <input value={reason} maxLength={1000} onChange={e=>setReason(e.target.value)}/></label>
        {(rule.status==='DRAFT'?['SUBMIT']:['APPROVE','REJECT']).map(action=><button key={action} disabled={busy||stale||!reason.trim()} onClick={()=>transition(action)}>{action}</button>)}</div>}
      <p>Approval or rejection requires an independent Platform Admin. The server verifies the current version.</p>
    </section>}
    <details><summary>Prepare a synthetic draft</summary><form className="form-grid" onSubmit={draft}>
      <label>Policy code<input name="policy" required maxLength={80}/></label>
      <label>HSN/SAC reference<input name="code" required maxLength={12}/></label>
      <label>Origin jurisdiction code<input name="origin" required pattern="[0-9]{2}"/></label>
      <label>Destination jurisdiction code<input name="destination" required pattern="[0-9]{2}"/></label>
      <label>Supplier registration category<input name="registration" required maxLength={40}/></label>
      <label>Classification and contract scope<input name="classificationConditions" required maxLength={200}/></label>
      {Object.entries(selects).map(([key,values])=><label key={key}>{labels[key as keyof typeof labels]}<select name={key}>{values.map(v=><option key={v}>{v}</option>)}</select></label>)}
      <label>Reviewed synthetic rate (%)<input name="rate" type="number" min={0} max={100} step={0.0001} required/></label>
      <label>Effective from<input name="from" type="date" required/></label>
      <label>Effective until (exclusive)<input name="until" type="date"/></label>
      <label>Regulatory source reference<input name="source" required maxLength={1000}/></label>
      <label>Applicable conditions<input name="conditions" required maxLength={2000}/></label>
      <label>Replaces rule ID<input name="replaces" type="number" min={1}/></label>
      <label>Preparation reason<input name="reason" required maxLength={1000}/></label>
      <button disabled={busy}>Create draft</button>
    </form></details>
    {error&&<p role="alert">{error}</p>}
  </section>
}
