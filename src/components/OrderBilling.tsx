import {useEffect, useState} from 'react'
import {ApiError, apiRequest, bearerApiRequest} from '../api/client'
import {Feedback} from './Feedback'
import {BillingReview} from './BillingReview'

type Entry = {obligationId:number;type:string;status:string;issuer:string;documentId:number|null;number:string|null;synthetic:boolean}
type Party = {name?:string;legalName?:string}
type Document = {metadata:Entry;issuedOn:string;suppliedOn:string;frozen:{legal:{issuer:Party;recipient:Party;currency:string;originalDocumentId?:number;originalDocumentNumber?:string;originalIssuedOn?:string};totals:Record<string,number>;registrationLabel:string;notice:string;basis:string};lines:{sourceKey:string;description:string;classification:string;treatment:string;quantity:number;unit:string;amounts:Record<string,number>}[]}
type Event = {id:number;event_type:string;reason:string;evidence:string;actor_id:number|null;scope_id:number|null;created_at:string}
const labels:Record<string,string>={MERCHANDISE_INVOICE:'Merchandise tax invoice',BILL_OF_SUPPLY:'Bill of supply',PLATFORM_SERVICE_INVOICE:'Platform service invoice',DELIVERY_SERVICE_INVOICE:'Delivery service invoice',SELLER_COMMISSION_INVOICE:'Seller commission invoice',CREDIT_NOTE:'Credit note',AWAITING_EVENT:'Awaiting issuance event',AWAITING_PARTICULARS:'Missing legal particulars',UNSUPPORTED:'Unsupported issuance or adjustment',READY:'Ready for authorized issuance',ISSUED:'Issued',RECOVERY_REQUIRED:'Issuance recovery required'}
const label=(key:string)=>labels[key]??key.toLowerCase().replaceAll('_',' ')
const party=(p:Party)=>p.name??p.legalName??'Unavailable'
function message(error:unknown){return error instanceof ApiError && error.status===503?'PDF temporarily unavailable. Retry without reissuing the document.':error instanceof Error?error.message:'Billing request failed'}

export function OrderBilling({orderId,storeId,token,showReview=false,refund}:{orderId:number;storeId?:number;token?:string;showReview?:boolean;refund?:string}){
 const admin=storeId===undefined
 const root=admin?'/api/admin/orders/'+orderId+'/billing':'/api/store-operator/stores/'+storeId+'/orders/'+orderId+'/billing'
 const [items,setItems]=useState<Entry[]|null>(null)
 const [doc,setDoc]=useState<Document|null>(null)
 const [events,setEvents]=useState<Event[]|null>(null)
 const [type,setType]=useState('')
 const [query,setQuery]=useState('')
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const [refresh,setRefresh]=useState(0)
 const [pdf,setPdf]=useState<{url:string;id:number}|null>(null)
 useEffect(()=>{
   const abort=new AbortController()
   const request=admin?apiRequest<Entry[]>(root,{signal:abort.signal}):bearerApiRequest<Entry[]>(root,token??'',{signal:abort.signal})
   void request.then(setItems).catch((e:unknown)=>{if(!abort.signal.aborted)setError(message(e))})
   return ()=>abort.abort()
 },[root,admin,token,refresh])
 useEffect(()=>()=>{if(pdf)URL.revokeObjectURL(pdf.url)},[pdf])
 const get=<T,>(path:string)=>admin?apiRequest<T>(path):bearerApiRequest<T>(path,token??'')
 async function action(run:()=>Promise<void>){
   setError('');setBusy(true)
   try{await run()}catch(e){setError(message(e))}finally{setBusy(false)}
 }
 async function openPdf(id:number){
   const res=await fetch(root+'/'+id+'/pdf',{credentials:admin?'include':'omit',headers:admin?{}:{Authorization:'Bearer '+token}})
   if(!res.ok)throw new ApiError(res.status,res.status===401?'Session expired. Sign in again.':res.status===403||res.status===404?'Billing document is unavailable to this account.':'PDF request failed.')
   if(res.headers.get('Content-Type')?.split(';')[0]!=='application/pdf')throw new Error('The server did not return a PDF.')
   setPdf({id,url:URL.createObjectURL(await res.blob())})
 }
 const matches=items?.filter(x=>(!type||x.type===type)&&[x.type,label(x.type),x.number,x.issuer,label(x.status)].some(v=>v?.toLowerCase().includes(query.trim().toLowerCase())))
 return <section><h3>Billing documents</h3>
   <p>Separate from the operational receipt, refund status and settlement ledger. Seller commission is not part of customer payable.</p>
   {error&&<Feedback kind="error" message={error}/>}
   <button type="button" disabled={busy} onClick={()=>{setError('');setRefresh(v=>v+1)}}>Refresh documents</button>
   {admin&&<button type="button" disabled={busy} onClick={()=>void action(async()=>setEvents(await get<Event[]>(root+'/events')))}>Show billing audit</button>}
   {items===null&&!error&&<p role="status">Loading billing documents…</p>}
   {items?.length===0&&<p>No statutory billing records for this order. The operational receipt is separate.</p>}
   {!!items?.length&&<><label>Search documents <input value={query} onChange={e=>setQuery(e.target.value)}/></label>
     <label>Document type <select value={type} onChange={e=>setType(e.target.value)}><option value="">All</option>{[...new Set(items.map(x=>x.type))].map(x=><option key={x} value={x}>{label(x)}</option>)}</select></label>
     <ul>{matches?.map(x=><li key={x.obligationId}><strong>{label(x.type)}</strong> · {label(x.status)} · {x.issuer}{x.number&&' · '+x.number}
     {x.documentId&&x.synthetic&&' · Synthetic test document'}
     {x.documentId&&<button type="button" disabled={busy} onClick={()=>void action(async()=>{setPdf(null);setDoc(await get<Document>(root+'/'+x.documentId))})}>View document {x.number}</button>}</li>)}</ul>
     {matches?.length===0&&<p>No matching documents.</p>}
   </>}
   {doc&&<section><h4>{label(doc.metadata.type)} {doc.metadata.number}</h4><p>{doc.frozen.notice}</p>
     <p>Issuer {party(doc.frozen.legal.issuer)} · Recipient {party(doc.frozen.legal.recipient)} · Issued {doc.issuedOn}</p>
     <p>Registration scope {doc.frozen.registrationLabel}</p>
     {doc.frozen.legal.originalDocumentNumber&&<p>Original invoice {doc.frozen.legal.originalDocumentNumber} issued {doc.frozen.legal.originalIssuedOn}</p>}
     <dl>{Object.entries(doc.frozen.totals).map(([k,v])=><div key={k}><dt>{k==='base'?(doc.metadata.type==='BILL_OF_SUPPLY'?'Exempt supply value':'Taxable value'):k}</dt><dd>{doc.frozen.legal.currency} {v}</dd></div>)}</dl>
     <ul>{doc.lines.map(x=><li key={x.sourceKey}>{x.description} · {x.sourceKey} · HSN/SAC {x.classification} · {x.treatment} · {x.quantity} {x.unit} · gross {x.amounts.gross}</li>)}</ul>
     <button type="button" disabled={busy} onClick={()=>void action(()=>openPdf(doc.metadata.documentId!))}>{pdf?'Retry PDF':'Retrieve PDF'}</button>
     {pdf&&<><a href={pdf.url} download={'billing-'+pdf.id+'.pdf'}>Download PDF</a><object data={pdf.url} type="application/pdf" width="100%" height="560" aria-label="Billing PDF preview"><p>PDF preview unavailable. Use the download link.</p></object></>}
   </section>}
   {events&&<details open><summary>Billing audit history</summary><ol>{events.map(e=><li key={e.id}>{label(e.event_type)} · {e.reason} · {e.created_at}{e.scope_id&&' · scope '+e.scope_id}<details><summary>Recorded evidence</summary><pre>{e.evidence}</pre></details></li>)}</ol></details>}
   {admin&&showReview&&<BillingReview key={refund??root} refund={refund} root={root} entries={items??[]} onChanged={()=>{setRefresh(n=>n+1);setEvents(null)}}/>}
 </section>
}
