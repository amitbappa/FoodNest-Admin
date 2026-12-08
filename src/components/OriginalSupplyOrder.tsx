import {Link} from 'react-router-dom'
import { useEffect, useState } from 'react'
import { apiRequest, ApiError } from '../api/client'
import { money } from '../utils/format'

interface Components { base:number; cgst:number; sgst:number; utgst:number; igst:number; tax:number; gross:number }
interface Charge { amounts:Components; terms:{supplier:string; taxpayer:string; issuer:string; basis:string; rule:{revision:number; rate:number}} }
interface Line {
  productId:number; variantId:number; quantity:number; pricingBasis:string; classificationCode:string; treatment:string
  sellerDiscount:number; platformDiscount:number; customerMerchandise:number; original:number; amounts:Components
  supplierBusiness:number; taxpayer:string; invoiceIssuer:string; origin:string; place:string; policy:string; revision:number
}
interface OrderFinancials {
  payable:number
  financials:{merchandise:{lines:Line[]}; allocation:{
    platformFee:Charge|null; delivery:Charge|null; commission:Charge|null; sellerPayable:number
    riderPayable:number; providerPayable:number; platformDeliverySubsidy:number; sellerTax:number; ecoTax:number; platformServiceTax:number
  }}
  refundReview?:{status:string;gross:number}|null
}
interface Refunds {
  remainingAmount:number; confirmedByLifecycleAmount:number
  supplies:{orderItemId?:number;component:string;originalQuantity:number;remainingQuantity:number;remainingAmount:number}[]
  refunds:{id:string;status:string;gross:number;currency:string;customerObligationOutstanding:boolean;conflictingEvidence:boolean;fundingReason?:string
    allocation:{supplies:{orderItemId?:number;component:string;quantity:number;customer:{gross:number}}[]}}[]
}
const labels:Record<string,string>={FUNDING_REVIEW:'Funding review required — not submitted',APPROVED:'Approved — awaiting submission',
 SUBMITTING:'Provider submission pending',PROVIDER_PENDING:'Provider accepted — pending',UNKNOWN:'Provider outcome unknown — do not retry',
 CONFIRMED:'Confirmed and reconciled',NO_FUNDS_MOVED:'Definitive failure — no funds moved'}

export function OriginalSupplyOrder({orderId,currency}:{orderId:number;currency:string}){
 const [data,setData]=useState<OrderFinancials|null>(null)
 const [refunds,setRefunds]=useState<Refunds|null>(null)
 const [missing,setMissing]=useState(false)
 const [error,setError]=useState('')
 const [reload,setReload]=useState(0)
 const [line,setLine]=useState('')
 const [units,setUnits]=useState('1')
 const [reason,setReason]=useState('')
 const [busy,setBusy]=useState(false)
 const [quote,setQuote]=useState<{amount:number;currency:string;version:number;key:string}|null>(null)
 const [review,setReview]=useState('')
 const [reviewReason,setReviewReason]=useState('')
 const root='/api/admin/orders/'+orderId+'/supply-refunds'
 const selected=refunds?.supplies.find(s=>String(s.orderItemId)===line)
 const quantity=Number(units)
 const validQuantity=!!selected&&Number.isInteger(quantity)&&quantity>=1&&quantity<=selected.remainingQuantity
 const unresolved=refunds?.refunds.some(r=>r.conflictingEvidence||!['CONFIRMED','NO_FUNDS_MOVED'].includes(r.status))
 const operation=async (action:()=>Promise<void>)=>{
   setBusy(true);setError('')
   try {await action()}catch(e){setError(e instanceof Error?e.message:'Refund action failed')}
   finally{setBusy(false)}
 }
 const preview=()=>void operation(async()=>{
   setQuote(null)
   const q=await apiRequest<{amount:number;currency:string;version:number}>(root+'/partial-quote?'+new URLSearchParams({orderItemId:line,quantity:units}))
   if(!Number.isSafeInteger(q.version))throw new Error('Invalid quote version')
   setQuote({...q,key:crypto.randomUUID()})
 })
 const submit=()=>void operation(async()=>{
   if(!quote||!validQuantity||!reason.trim())return
   try{
     await apiRequest(root,{method:'POST',body:JSON.stringify({key:quote.key,orderItemId:Number(line),quantity,
       expectedAmount:quote.amount,quoteVersion:quote.version,reason:reason.trim()})})
     setQuote(null);setReason('');setReload(v=>v+1)
   }catch(e){
     if(e instanceof ApiError&&[400,409].includes(e.status)){setQuote(null);setReload(v=>v+1)}
     throw e
   }
 })
 useEffect(()=>{
   const abort=new AbortController()
   const root='/api/admin/orders/'+orderId
   void apiRequest<OrderFinancials>(root+'/supply-financials',{signal:abort.signal}).then(async v=>{
     if(abort.signal.aborted)return
     setData(v)
     const r=await apiRequest<Refunds>(root+'/supply-refunds',{signal:abort.signal})
     if(!abort.signal.aborted)setRefunds(r)
   }).catch((e:unknown)=>{
     if(abort.signal.aborted)return
     if(e instanceof ApiError&&e.status===404)setMissing(true)
     else setError(e instanceof Error?e.message:'Original supply records could not be loaded')
   })
   return ()=>abort.abort()
 },[orderId,reload])
 const m=(n:number)=>money(n,currency)
 const a=data?.financials.allocation
 return <section aria-label="Original supply financials"><h3>Original supply financials</h3>
  {missing&&!data&&<p>Legacy receipt or unavailable original supply snapshot. No historical tax split is inferred.</p>}
  {error&&<p role="alert">{error}</p>}
  {!data&&!missing&&!error&&<p role="status">Loading original supply snapshot…</p>}
  {data&&a&&<>
   <p>Frozen at order placement. This receipt is not a statutory GST invoice.</p>
   <ul>{data.financials.merchandise.lines.map(l=><li key={l.variantId}>
    Product {l.productId} / variant {l.variantId}, {l.quantity} units · {l.pricingBasis} · {l.treatment} · HSN/SAC {l.classificationCode}.
    Original merchandise {m(l.original)} · Seller discount {m(l.sellerDiscount)} · Platform discount {m(l.platformDiscount)}.
    Taxable value {m(l.amounts.base)} · CGST {m(l.amounts.cgst)} · SGST {m(l.amounts.sgst)} · UTGST {m(l.amounts.utgst)} · IGST {m(l.amounts.igst)}.
    Customer merchandise {m(l.customerMerchandise)} · Recorded supply gross {m(l.amounts.gross)}.
    Supplier business {l.supplierBusiness} · taxpayer {l.taxpayer} · intended issuer {l.invoiceIssuer} · {l.origin} → {l.place} · {l.policy} revision {l.revision}.
   </li>)}</ul>
   {([['Customer platform fee',a.platformFee],['Delivery charge',a.delivery],['Seller commission',a.commission]] as const).map(([name,c])=>c&&<p key={name}>
    {name}: base {m(c.amounts.base)} · tax {m(c.amounts.tax)} · gross {m(c.amounts.gross)}. {c.terms.basis} · supplier {c.terms.supplier} · taxpayer {c.terms.taxpayer} · issuer {c.terms.issuer} · rule revision {c.terms.rule.revision}.
   </p>)}
   <p>Customer payable {m(data.payable)} · Seller payable {m(a.sellerPayable)} · Rider compensation {m(a.riderPayable)} · Agency payable {m(a.providerPayable)} · Platform subsidy {m(a.platformDeliverySubsidy)}.</p>
   <p>Seller tax {m(a.sellerTax)} · ECO tax {m(a.ecoTax)} · Platform service tax {m(a.platformServiceTax)}.</p>
   {data.refundReview&&<p>Recorded funding review: {data.refundReview.status} · {m(data.refundReview.gross)}</p>}
  </>}
  {refunds&&<section><h4>Original-supply refunds</h4>
   <p>Confirmed by the refund lifecycle {m(refunds.confirmedByLifecycleAmount)} · Unallocated {m(refunds.remainingAmount)}.</p>
   <ul>{refunds.supplies.map(s=><li key={s.orderItemId??s.component}>{s.orderItemId?'Order line '+s.orderItemId:s.component} · {s.remainingQuantity} of {s.originalQuantity} units unallocated · {m(s.remainingAmount)}</li>)}</ul>
   {refunds.refunds.map(r=><section key={r.id}><p>{labels[r.status]??r.status} · {money(r.gross,r.currency)}
     {r.customerObligationOutstanding&&' · Customer obligation outstanding'}{r.conflictingEvidence&&' · Conflicting evidence requires investigation'}
     {r.fundingReason&&' · '+r.fundingReason}</p>
     {r.status==='CONFIRMED'&&!r.conflictingEvidence
       ? <p>Refund confirmed. Statutory credit-note eligibility requires separate review. <Link to={`/billing-documents?order=${orderId}&refund=${encodeURIComponent(r.id)}`}>Review credit-note eligibility</Link></p>
       : <p>No statutory credit note is implied by this refund status.</p>}
     {r.status==='FUNDING_REVIEW'&&<div>
       <button type="button" disabled={busy} onClick={()=>{setReview(r.id);setReviewReason('')}}>Review synthetic funding</button>
       {review===r.id&&<>
         <label>Funding decision reason<input value={reviewReason} maxLength={500} onChange={e=>setReviewReason(e.target.value)}/></label>
         <button type="button" disabled={busy||!reviewReason.trim()} onClick={()=>void operation(async()=>{
           await apiRequest(root+'/'+r.id+'/synthetic-funding-approval',{method:'POST',body:JSON.stringify({reason:reviewReason.trim()})})
           setReview('');setReviewReason('');setReload(v=>v+1)
         })}>Approve synthetic Platform funding</button>
       </>}
     </div>}
     <ul>{r.allocation.supplies.map(s=><li key={s.orderItemId??s.component}>{s.orderItemId?'Order line '+s.orderItemId:s.component} · {s.quantity} units · {money(s.customer.gross,r.currency)}</li>)}</ul>
   </section>)}
   {!unresolved&&refunds.supplies.some(s=>s.orderItemId&&s.remainingQuantity>0)&&<fieldset disabled={busy}>
     <legend>Request a partial original-supply refund (synthetic QA)</legend>
     <label>Original order line <select value={line} onChange={e=>{setLine(e.target.value);setQuote(null)}}>
       <option value="">Select a line</option>
       {refunds.supplies.filter(s=>s.orderItemId&&s.remainingQuantity>0).map(s=><option key={s.orderItemId} value={s.orderItemId}>Line {s.orderItemId} ({s.remainingQuantity} units available)</option>)}
     </select></label>
     <label>Quantity<input type="number" value={units} min={1} max={selected?.remainingQuantity} onChange={e=>{setUnits(e.target.value);setQuote(null)}}/></label>
     <button type="button" disabled={!validQuantity} onClick={preview}>Get Backend refund quote</button>
     {quote&&<>
       <p>Quoted refund {money(quote.amount,quote.currency)}. Funding review is not a refund confirmation.</p>
       <label>Refund request reason<input value={reason} maxLength={500} onChange={e=>setReason(e.target.value)}/></label>
       <button type="button" disabled={!reason.trim()} onClick={submit}>Reserve quoted refund</button>
     </>}
   </fieldset>}
  </section>}
  <button disabled={busy} onClick={()=>{setError('');setMissing(false);setQuote(null);setReload(v=>v+1)}}>Refresh original supply records</button>
 </section>
}
