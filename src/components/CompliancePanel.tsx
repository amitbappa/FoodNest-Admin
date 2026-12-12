import {CatalogTaxScopes} from './CatalogTaxScopes'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { complianceApi } from '../api/complianceApi'
import type { Agreement, Business, Dossier, PickupAuditPoint, Submission, Subject } from '../api/complianceApi'
import { Feedback } from './Feedback'

const types:Record<Subject,string[]>={
 PLATFORM:['IDENTITY','PAN','GST','FSSAI','INCORPORATION'],
 BUSINESS:['IDENTITY','PAN','GST','FSSAI','INCORPORATION','BENEFICIARY'],
 STORE:['PREMISES','FSSAI','TRADE'],
 PRODUCT:['CLASSIFICATION'], VARIANT:['CLASSIFICATION'],
}
const fields:Record<string,string[]>={
 IDENTITY:['legalName','tradingName','entityType','address','state','country','postalCode','contact'],
 PAN:['identifier'], GST:['category','identifier','state'],
 FSSAI:['identifier','licenceType','holder','premises','activities','foodCategories','conditions','regulatoryStatus'],
 INCORPORATION:['identifier','authority'], TRADE:['identifier','authority','premises'],
 PREMISES:['address','pickupAddress','state','country','latitude','longitude','activities','foodBusiness','tradeLicenceRequired'],
 BENEFICIARY:['holder','bank','lastFour','ownership'],
 CLASSIFICATION:['kind','supply','packaging','pricingBasis','hsnSac','quantity','unit','disclosures','restricted','processing','manufacturer','ingredients','allergens','dietaryDeclaration','consumerCare'],
}
const choices:Record<string,string[]>={
 pricingBasis:['INCLUSIVE','EXCLUSIVE'],
 category:['REGULAR','COMPOSITION','UNREGISTERED','UNREGISTERED_GOODS_ENROLLED','UNRESOLVED'],
 licenceType:['REGISTRATION','STATE','CENTRAL'], regulatoryStatus:['ACTIVE','SUSPENDED','CANCELLED','SURRENDERED','UNRESOLVED'],
 foodBusiness:['true','false'], tradeLicenceRequired:['true','false','unresolved'],
 restaurantPremisesTaxStatus:['NON_SPECIFIED','SPECIFIED','UNRESOLVED'],
 catalogReuse:['true','false'],
 variantMode:['INHERIT_PRODUCT','INDIVIDUAL_REVIEW'], ownership:['EVIDENCE_ONLY'], kind:['FOOD','NON_FOOD'], supply:['GOODS','SERVICE'],
 packaging:['PACKAGED','UNPACKAGED','NOT_APPLICABLE'], restricted:['true','false'], processing:['FRESH','PROCESSED','OTHER','NOT_APPLICABLE'],
}
const msg=(e:unknown)=>e instanceof Error?e.message:'Compliance action could not be completed'
const caption=(v:string)=>v==='catalogReuse'?'Request reuse for matching items at this store':v.replace(/([A-Z])/g,' $1').replace(/^./,char=>char.toUpperCase())
const askReason=()=>window.prompt('Mandatory review reason. Do not include private identifiers.')?.trim()
const printPoint=(point:PickupAuditPoint)=>[point.label,point.latitude!=null&&point.longitude!=null
  ? `${point.latitude}, ${point.longitude}`:null].filter(Boolean).join(' · ')||'Not configured'

function ValidatedEvidenceForm({type,category,expected,existing,save,upload,restaurant}:{type:Subject;category:string;expected:number;existing?:Dossier["evidence"];save:(r:Submission)=>Promise<void>;upload?:(f:File)=>Promise<{evidenceReference:string;evidenceSha256:string}>;restaurant?:boolean}) {
  const [busy,setBusy]=useState(false); const [error,setError]=useState('')
  const prior = category === 'PREMISES' ? existing?.find(e=>e.category===category&&!e.jurisdiction)?.details : undefined
  const keys=[...fields[category],...(category==='PREMISES'&&(restaurant||prior?.restaurantPremisesTaxStatus)?['restaurantPremisesTaxStatus']:[]),...(type==='PRODUCT'&&category==='CLASSIFICATION'?['variantMode','catalogReuse']:[]),...(category==='IDENTITY'?(type==='PLATFORM'?['customerCare','grievanceOfficer','grievanceContact']:['representative']):[])]
  const submit=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault(); setError(''); setBusy(true)
    const form=e.currentTarget; const values=new FormData(form)
    const text=(k:string)=>String(values.get(k)??'').trim()
    try {
      const file=values.get('file');const attached=upload&&file instanceof File&&file.size?await upload(file):undefined
      const jurisdiction=text('jurisdiction').replace(/\s+/g,' ').toUpperCase()
      const revision=jurisdiction?existing?.find(row=>row.category===category&&row.jurisdiction===jurisdiction)?.revision??0:expected
      await save({expectedRevision:revision,jurisdiction:jurisdiction||undefined,details:Object.fromEntries(keys.map(k=>[k,text(k)]).filter(([,v])=>v)),
        evidenceReference:attached?.evidenceReference??text('reference'),evidenceSha256:attached?.evidenceSha256??text('digest'),effectiveFrom:text('effective'),
        validUntil:text('valid')||undefined,nextReview:text('next')||undefined})
      form.reset()
    } catch (failure) {setError(msg(failure))}finally {setBusy(false)}
  }
  return <form className="form-grid" onSubmit={e=>void submit(e)}>
    <p>Use a protected case reference and its SHA-256 digest. Do not enter full bank details. Optional local attachments are restricted to plain UTF-8 text for manual review.</p>
    {(['BUSINESS','PLATFORM'].includes(type)&&['GST','FSSAI','INCORPORATION'].includes(category))&&<label>Registration jurisdiction (state or territory, optional)<input name="jurisdiction" maxLength={100}/></label>}
    {keys.map(k=><label key={k}>{caption(k)} {choices[k]?<select name={k} defaultValue={prior?.[k]??''} required={k==='restaurantPremisesTaxStatus'}><option value="">Select</option>{choices[k].map(v=><option key={v}>{v}</option>)}</select>:<input name={k} defaultValue={prior?.[k]??''} maxLength={500}/>}</label>)}
    {upload&&<label>Optional protected attachment<input type="file" name="file" accept="application/pdf,image/jpeg,image/png,text/plain,.pdf,.jpg,.jpeg,.png,.txt"/></label>}
    <label>Protected case reference<input required={!upload} name="reference" placeholder="vault:case_reference" pattern="vault:[A-Za-z0-9_\-]{8,120}"/></label>
    <label>Evidence SHA-256<input required={!upload} name="digest" pattern="[0-9a-f]{64}"/></label>
    <label>Effective date<input required type="date" name="effective"/></label>
    <label>Statutory validity end (if applicable)<input type="date" name="valid"/></label>
    <label>Next review (optional)<input type="date" name="next"/></label>
    {error&&<Feedback kind="error" message={error}/>}
    <button disabled={busy}>Submit evidence</button>
  </form>
}

export function CompliancePanel({type,id,token,title='Commercial compliance',restaurant,refreshKey,onChanged}:{type:Subject;id:number;token?:string;title?:string;restaurant?:boolean;refreshKey?:number;onChanged?:()=>void}) {
  const [open,setOpen]=useState(false); const [data,setData]=useState<Dossier>(); const [error,setError]=useState('')
  const [category,setCategory]=useState(types[type][0]); const [busy,setBusy]=useState(false)
  const load=useCallback(()=>complianceApi.view(type,id,token).then(setData),[type,id,token])
  useEffect(()=>{if(open)void load().catch(e=>setError(msg(e)))},[open,load,refreshKey])
  const act=async(fn:()=>Promise<unknown>)=>{
    if(busy)return
    setBusy(true);setError('')
    try{await fn();await load();onChanged?.()}catch(e){setError(msg(e));await load().catch(()=>undefined)}finally{setBusy(false)}
  }
  const downloadEvidence=(reference:string)=>{
    const root=token?'/api/seller/compliance':'/api/admin/compliance'
    void fetch(`${root}/${type}/${id}/documents/${encodeURIComponent(reference)}`,
      token?{headers:{Authorization:`Bearer ${token}`},credentials:'omit'}:{credentials:'include'})
      .then(async res=>{if(!res.ok)throw new Error('Protected evidence is not accessible')
        const url=URL.createObjectURL(await res.blob()); const a=document.createElement('a')
        a.href=url;a.download='protected-evidence.'+({'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'}[res.headers.get('Content-Type')?.split(';')[0]??'']??'txt');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
      }).catch(err=>setError(msg(err)))
  }
  return <details className="section-card" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{title}</summary>
    {error&&<Feedback kind="error" message={error}/>}
    {data&&<>
      {(type==='PRODUCT'||type==='VARIANT')&&<CatalogTaxScopes tax={data.catalogTax}/>}
      {data.commercialEligibility && <p role="status">
        <strong>{data.commercialEligibility.eligible ? 'Commercially eligible' : 'Review required'}</strong>
        {data.commercialEligibility.blocker && <> · {data.commercialEligibility.blocker}</>}
      </p>}
      {token && data.commercialEligibility?.eligible===false && data.approval.status==='PENDING' &&
        !data.evidence.length && <p>Submit the item’s classification evidence below for review.</p>}
      {(type==='STORE'||(!token&&(type==='PRODUCT'||type==='VARIANT')))&&<><p>Decision: {data.approval.status}</p>
        {data.prerequisiteBlocker && !data.commercialEligibility?.eligible && data.prerequisiteBlocker!==data.commercialEligibility?.blocker
          && <p role="status">{data.prerequisiteBlocker}</p>}</>}
      <ul>{data.evidence.map(e=><li key={e.id}>
        <strong>{e.category}{e.jurisdiction?' · '+e.jurisdiction:''} · revision {e.revision} · {e.beneficiary_review_phase==='AWAITING_REVIEW'?'Bank information submitted · evidence received, awaiting review':
          e.beneficiary_review_phase==='IN_REVIEW'?'Bank evidence review in progress':
          e.beneficiary_review_phase==='REVIEW_COMPLETED'?'Bank evidence review completed':
          e.beneficiary_review_phase==='SUPERSEDED'?'Superseded':e.status}</strong>
        <dl>{Object.entries(e.details).map(([k,v])=><div key={k}><dt>{caption(k)}</dt><dd>{v}</dd></div>)}
          <dt>Protected evidence</dt><dd>{e.evidence_reference}</dd><dt>SHA-256</dt><dd>{e.evidence_sha256}</dd>
          {e.evidence_reference.startsWith('vault:local_')&&<dt><button type="button" onClick={()=>downloadEvidence(e.evidence_reference)}>Download protected evidence</button></dt>}
          {e.review_started_at&&<><dt>Review opened</dt><dd>{e.review_started_at} · reviewer #{e.review_started_by}</dd></>}
          {e.ownership_outcome&&<><dt>Bank ownership outcome</dt><dd>{e.ownership_outcome} · {e.ownership_verification_method}</dd></>}
          {e.review_reason&&<><dt>Review reason</dt><dd>{e.review_reason}</dd></>}</dl>
        {!token && e.details.catalogReuse==='true' && e.status==='PENDING' &&
          <p>Verify these facts for reuse by matching items at this store.</p>}
        {!token&&data.evidence.find(row=>row.category===e.category&&row.jurisdiction===e.jurisdiction)?.id===e.id&&
          (e.beneficiary_review_phase==='AWAITING_REVIEW'?['START_REVIEW']:e.status==='PENDING'?['VERIFIED','REJECTED']:e.status==='VERIFIED'?['INVALID']:[]).map(decision=>
            <button type="button" key={decision} disabled={busy} onClick={()=>{const why=askReason();if (!why) return
              const confirmOwnership=e.category==='BENEFICIARY'&&decision==='VERIFIED'&&
                window.confirm('Confirm ownership only if the linked document is an authoritative bank record you independently checked. Cancel records ownership not established.')
              void act(()=>complianceApi.review(type,id,e,decision,why,
                confirmOwnership?'CONFIRMED':undefined,confirmOwnership?'MANUAL_AUTHORITATIVE_BANK_RECORD':undefined))}}>{decision==='START_REVIEW'?'Start beneficiary review':decision}</button>)}
      </li>)}</ul>
      {(token||type==='PLATFORM')&&<>
        <label>Evidence category <select value={category} onChange={e=>setCategory(e.target.value)}>{types[type].map(k=><option key={k}>{k}</option>)}</select></label>
        <ValidatedEvidenceForm key={category} type={type} category={category} restaurant={restaurant} expected={data.evidence.find(e=>e.category===category&&!e.jurisdiction)?.revision??0} existing={data.evidence}
          upload={file=>complianceApi.upload(type,id,file,token)} save={async r=>{try{await complianceApi.submit(type,id,category,r,token)}finally{await load().catch(()=>undefined)}}}/>
      </>}
      {!token&&(type==='STORE'||type==='PRODUCT'||type==='VARIANT')&&['APPROVED','REJECTED','SUSPENDED'].map(decision=>
        <button type="button" key={decision} disabled={busy||(decision==='APPROVED'&&(!!data.prerequisiteBlocker||data.commercialEligibility?.eligible))}
          onClick={()=>{const why=askReason(); if(why)void act(()=>complianceApi.decision(type,id,data.approval.version,decision,why))}}>
          {decision==='APPROVED'?'Approve / reinstate trading':decision==='SUSPENDED'?'Suspend new sales':'Reject trading'}
        </button>)}
      {type==='STORE'&&(data.businessId?<CompliancePanel type="BUSINESS" id={data.businessId} token={token} title="Linked legal business"/>:
        !token&&<button type="button" disabled={busy} onClick={()=>{
          const idInput=Number(window.prompt('Verified legal business ID'))
          const why=Number.isSafeInteger(idInput)&&idInput>0?askReason():undefined
          if(why)void act(()=>complianceApi.link(id,idInput,why))
        }}>Link legal business</button>)}
      {!!data.beneficiaryReservationReview?.length&&<section>
        <h3>Financial review required for beneficiary replacement</h3>
        <p>These payouts retain their existing instructions and reservations. Review them in Settlements before acting.</p>
        <ul>{data.beneficiaryReservationReview.map(row=><li key={row.id}>
          Payout #{row.id} · store #{row.store_id} · {row.status} · {row.amount} {row.currency}
        </li>)}</ul>
      </section>}
      {type==='BUSINESS'&&!!data.acceptances?.length&&<p>Accepted agreements: {data.acceptances.map(a=>a.version).join(', ')}</p>}
      <h3>Compliance audit history</h3><ul>{data.audit.map(r=><li key={r.id}>{r.action} · {r.details
        ? `${printPoint(r.details.previous)} → ${printPoint(r.details.approved)}`
        : `${r.old_state??'—'} → ${r.new_state??'—'}`} · {r.reason} · actor #{r.actor_id} · {r.occurred_at}
        {r.details&&<p>Premises revision {r.details.premisesRevision} · {r.details.premisesEvidenceReference}
          {' · '}Supporting evidence {r.details.supportingEvidenceReference}
          {' · '}SHA-256 {r.details.supportingEvidenceSha256}
          {r.details.supportingEvidenceReference.startsWith('vault:local_')&&<button type="button"
            onClick={()=>downloadEvidence(r.details!.supportingEvidenceReference)}>Download supporting evidence</button>}</p>}
      </li>)}</ul>
    </>}
  </details>
}

export function SellerBusinessIntake({token,choose}:{token:string;choose:(id:number|null)=>void}) {
  const [open,setOpen]=useState(false);const [businesses,setBusinesses]=useState<Business[]>([]);const [selected,setSelected]=useState<number|null>(null)
  const [agreement,setAgreement]=useState<Agreement>();const [error,setError]=useState('');const [message,setMessage]=useState('')
  const load=useCallback(()=>Promise.all([complianceApi.businesses(token),complianceApi.agreement(token)]).then(([b,a])=>{setBusinesses(b);setAgreement(a)}),[token])
  useEffect(()=>{if(open)void load().catch(e=>setError(msg(e)))},[open,load])
  return <details className="section-card" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Legal business and Seller agreement</summary>
    {error&&<Feedback kind="error" message={error}/>}
    {message&&<Feedback message={message}/>}
    <label>Legal business for a new establishment application <select value={selected??''} onChange={e=>{
      const id=e.target.value?Number(e.target.value):null;setSelected(id);choose(id)
    }}><option value="">No existing business selected</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.legal_name} ({b.status})</option>)}</select></label>
    {selected&&<>
      <CompliancePanel type="BUSINESS" id={selected} token={token}/>
      {agreement?.id&&agreement.content_sha256&&<>
        <pre>{agreement.content_text}</pre><p>{agreement.synthetic?'Synthetic QA agreement':'Seller agreement'} {agreement.version} · {agreement.content_reference} · {agreement.content_sha256}</p>
        <button type="button" onClick={()=>{
          if(!agreement.id||!agreement.content_sha256||!window.confirm('I am authorized for this legal business and accept this exact displayed agreement version.'))return
          void complianceApi.accept(token,selected,agreement.id,agreement.content_sha256).then(()=>setMessage('Agreement version accepted')).catch(e=>setError(msg(e)))
        }}>Accept this agreement version</button>
      </>}
    </>}
    <details><summary>Create legal business</summary><ValidatedEvidenceForm type="BUSINESS" category="IDENTITY" expected={0} save={async r=>{
      const b=await complianceApi.create(token,r);setSelected(b.id);choose(b.id);await load()
    }}/></details>
  </details>
}

export function SyntheticAgreementSetup() {
  const [message,setMessage]=useState('');const [error,setError]=useState('')
  return <details className="section-card"><summary>Isolated QA agreement setup</summary>
    <p>Only an isolated synthetic QA database can publish a test agreement. This does not publish production terms.</p>
    <form onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);setError('')
      void complianceApi.publish({version:f.get('version'),reference:f.get('reference'),sha256:f.get('digest'),
        content:f.get('content'),effectiveFrom:f.get('effective'),synthetic:true,reason:f.get('reason')}).then(()=>setMessage('Synthetic QA agreement published')).catch(e=>setError(msg(e)))
    }}>
      {['version','reference','digest','reason'].map(name=><label key={name}>{caption(name)}<input name={name} required/></label>)}
      <label>Synthetic agreement text<textarea name="content" required placeholder="SYNTHETIC QA …"/></label>
      <label>Effective date<input type="date" name="effective" required/></label>
      <button>Publish synthetic agreement</button>
    </form>
    {message&&<Feedback message={message}/>}
    {error&&<Feedback kind="error" message={error}/>}
  </details>
}

export function StoreOperatorCompliance({id,token,restaurant}:{id:number;token:string;restaurant?:boolean}) {
  const [open,setOpen]=useState(false);const [state,setState]=useState<Awaited<ReturnType<typeof complianceApi.staff>>>();const [error,setError]=useState('')
  useEffect(()=>{if(open)void complianceApi.staff(token,id).then(setState).catch(e=>setError(msg(e)))},[open,id,token])
  return <details className="section-card" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>Marketplace eligibility</summary>
    {error&&<Feedback kind="error" message={error}/>}
    {state&&<><p>{state.status} · {state.approvedAndCurrent?'Verification current':'Not approved for new sales'}</p>
      {state.canSubmitRestrictedEvidence&&<CompliancePanel type="STORE" id={id} token={token} restaurant={restaurant} title="Submit premises evidence"/>}</>}
  </details>
}
