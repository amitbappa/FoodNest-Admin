import {useState} from 'react'
import type {FormEvent} from 'react'
import {apiRequest} from '../api/client'
import {Feedback} from './Feedback'
type Entry={obligationId:number;type:string;status:string;documentId:number|null;number:string|null}

export function BillingReview({root,entries,onChanged,refund}:{root:string;entries:Entry[];onChanged():void;refund?:string}){
 const [mode,setMode]=useState(refund?'credit':'prepare')
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const action=(path:string,body:object={})=>apiRequest<Record<string,number>|undefined>(path,{method:'POST',body:JSON.stringify(body)},!path.endsWith('/review')&&!path.endsWith('/event'))
 const billing='/api/admin/billing/'
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const f=new FormData(e.currentTarget)
  const s=(k:string)=>String(f.get(k)??'').trim()
  const id=Number(s('obligation'))
  setBusy(true);setError('');setNotice('')
  try{
   let result
   if(mode==='prepare')result=await action(root+'/prepare')
   if(mode==='scope')result=await action(billing+'obligations/'+id+'/scope',{registrationLabel:s('registration'),series:s('series'),eventType:s('eventType'),effectiveFrom:s('from'),effectiveUntil:s('until'),irnStatus:s('irn'),reason:s('reason')})
   if(mode==='review')result=await action(billing+'scopes/'+Number(s('scope'))+'/review',{approved:s('decision')==='approve',reason:s('reason')})
   if(mode==='event')result=await action(billing+'obligations/'+id+'/event',{scopeId:Number(s('scope')),eventType:s('eventType'),supplyDate:s('date'),evidenceRef:s('reference'),reason:s('reason')})
   if(mode==='issue')result=await action(billing+'obligations/'+id+'/issue')
   if(mode==='credit')result=await action(root+'/'+Number(s('original'))+'/credit',{refundId:s('refund'),adjustmentReason:s('category'),reviewReason:s('reason')})
   setNotice(result&& !Array.isArray(result)?'Recorded by Backend · '+Object.entries(result).map(([k,v])=>k+' '+v).join(' · '):'Recorded by Backend.')
   onChanged()
  }catch(failure){setError(failure instanceof Error?failure.message:'Billing action failed')}finally{setBusy(false)}
 }
 const status=mode==='issue'?['READY','RECOVERY_REQUIRED']:['AWAITING_EVENT','READY','RECOVERY_REQUIRED']
 return <details open={refund?true:undefined}><summary>Reviewed synthetic issuance actions</summary>
  <p>Authorized disposable QA only. Actual statutory issuance is disabled. A refund outcome does not approve a credit note.</p>
  <form onSubmit={e=>void submit(e)}><fieldset disabled={busy}>
   <label>Action <select value={mode} onChange={e=>{setMode(e.target.value);setNotice('');setError('')}}>
    <option value="prepare">Prepare original obligations</option><option value="scope">Propose reviewed numbering scope</option><option value="review">Independent scope decision</option><option value="event">Record issuance event</option><option value="issue">Issue reviewed test document</option><option value="credit">Review refund for a credit note</option>
   </select></label>
   {['scope','event','issue'].includes(mode)&&<label>Obligation <select name="obligation" required><option value="">Choose</option>{entries.filter(e=>status.includes(e.status)).map(e=><option value={e.obligationId} key={e.obligationId}>{e.obligationId} · {e.type}</option>)}</select></label>}
   {['review','event'].includes(mode)&&<label>Reviewed scope ID <input name="scope" type="number" min="1" required/></label>}
   {['scope','event'].includes(mode)&&<label>Event <select name="eventType"><option>GOODS_REMOVED</option><option>GOODS_MADE_AVAILABLE</option><option>SERVICE_SUPPLIED</option><option>CREDIT_REVIEWED</option></select></label>}
   {mode==='scope'&&<><label>Synthetic registration label <input name="registration" required pattern="QA-[A-Z0-9-]{3,28}"/></label><label>Series <input name="series" required pattern="[A-Z][A-Z0-9]{0,6}"/></label><label>Effective from <input name="from" type="date" required/></label><label>Effective until <input name="until" type="date" required/></label><label>IRN applicability <select name="irn"><option>UNRESOLVED</option><option>REQUIRED</option><option>SYNTHETIC_NOT_REQUIRED</option></select></label></>}
   {mode==='review'&&<label>Decision <select name="decision"><option value="reject">Reject</option><option value="approve">Approve synthetic scope</option></select></label>}
   {mode==='event'&&<><label>Event date <input type="date" name="date" required/></label><label>Synthetic evidence reference <input name="reference" required pattern="QA:.+"/></label></>}
   {mode==='credit'&&<><label>Original invoice <select name="original" required><option value="">Choose</option>{entries.filter(e=>e.documentId&&e.type!=='CREDIT_NOTE').map(e=><option value={e.documentId!} key={e.obligationId}>{e.number} · {e.type}</option>)}</select></label><label>Refund intent ID <input name="refund" defaultValue={refund} required/></label><label>Adjustment category <select name="category"><option>COMMERCIAL_ONLY</option><option>GOODS_RETURNED</option><option>SUPPLY_DEFICIENT</option><option>EXCESS_CHARGE</option></select></label></>}
   {!['prepare','issue'].includes(mode)&&<label>Review reason <textarea name="reason" required maxLength={500}/></label>}
   <button type="submit">Submit billing action</button>
  </fieldset></form>
  {error&&<Feedback kind="error" message={error}/>}
  {notice&&<p role="status">{notice}</p>}
 </details>
}
