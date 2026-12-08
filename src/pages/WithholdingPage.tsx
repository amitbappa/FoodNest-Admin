import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { apiRequest, bearerApiRequest } from '../api/client'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'

type Row = Record<string, string | number | boolean | null>
const root = '/api/admin/withholding-console'
const views = [
  ['decisions', 'Withholding decisions'], ['policies', 'Statutory policies'], ['participants', 'Participant eligibility'],
  ['liabilities', 'Posted liabilities'], ['corrections', 'Correction review'], ['periods', 'Reporting periods'],
  ['audit', 'Settlement review history'],
] as const
const label = (v: string) => v.replaceAll('_', ' ')
const message = (e: unknown) => e instanceof Error ? e.message : 'Request failed'
const disabledMessage = 'Statutory processing is disabled. Authorized records are read-only. An empty register does not mean a verified zero deduction.'
const validRef = 'QA:[A-Z0-9_-]{1,64}'

function RowTable({rows, action}: {rows: Row[]; action?: (r:Row)=>React.ReactNode}) {
  if (!rows.length) return <p>No records match this view.</p>
  const columns = [...new Set(rows.flatMap(Object.keys))]
  return <div className="table-wrap"><table><thead><tr>{columns.map(name=><th key={name}>{label(name)}</th>)}{action&&<th>Actions</th>}</tr></thead>
    <tbody>{rows.map((row,i)=><tr key={String(row.version_id??row.id??i)+":"+i}>{columns.map(name=>
      <td key={name}>{row[name] == null ? '—' : ['control_totals','participant_totals'].includes(name) ? <pre>{String(row[name]).replaceAll(',',',\n')}</pre> : String(row[name])}</td>)}
      {action&&<td>{action(row)}</td>}</tr>)}</tbody></table></div>
}

const field=(f:FormData,key:string)=>String(f.get(key)??'')
const id=(f:FormData,key:string)=>Number(field(f,key))
const refs=<label>Reviewed evidence reference <input name="ref" required pattern={validRef} placeholder="QA:REFERENCE"/></label>

type Workflow={path:string; body:(f:FormData)=>object; title:string; done?:boolean; funding?:boolean}
export function WithholdingPage() {
  const [view,setView]=useState<typeof views[number][0]>('decisions')
  const [filter,setFilter]=useState('')
  const [revision,setRevision]=useState(0)
  const [data,setData]=useState<{key:string; rows:Row[]; error:string}>()
  const [workflow,setWorkflow]=useState<Workflow>()
  const [error,setError]=useState('')
  const [sending,setSending]=useState(false)
  const [capability,setCapability]=useState<{preparation:boolean;policyChanges:boolean}>()
  const [capabilityError,setCapabilityError]=useState('')
  useEffect(()=>{
    const abort=new AbortController()
    apiRequest<{preparation:boolean;policyChanges:boolean}>(root+'/capabilities',{signal:abort.signal})
      .then(value=>{if(!abort.signal.aborted)setCapability(value)})
      .catch((e:unknown)=>{if(!abort.signal.aborted)setCapabilityError(message(e))})
    return ()=>abort.abort()
  },[])
  const key = view+filter+revision
  useEffect(()=>{
    const abort=new AbortController()
    apiRequest<Row[]>(root+'/'+view+filter,{signal:abort.signal}).then(rows=>{
      if(!abort.signal.aborted)setData({key,rows,error:''})
    }).catch((e:unknown)=>{if(!abort.signal.aborted)setData({key,rows:[],error:message(e)})})
    return ()=>abort.abort()
  },[key,view,filter])
  const rows=data?.key===key?data.rows:[]
  async function send(path:string,body:object,done=false) {
    setSending(true);setError('')
    try {
      await apiRequest(root+path,{method:'POST',body:JSON.stringify(body)},!done)
      setWorkflow(undefined);setRevision(n=>n+1)
    } catch(e){setError(message(e))}
    finally {setSending(false)}
  }
  const selectAction=(title:string,path:string,extra:object={},done=false,funding=false)=>
    setWorkflow({title,path,body:f=>({...extra,ref:field(f,'ref')}),done,funding})
  const filterRows=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    const values=new FormData(event.currentTarget)
    const query=new URLSearchParams()
    for(const [k,v] of values)if(v)query.set(k,String(v))
    if(field(values,'result')==='UNRESOLVED')setView('decisions')
    setFilter('?'+query.toString())
  }
  const action=(row:Row)=>{
    if(!capability?.preparation || (view==='policies' && !capability.policyChanges))return null
    if(view==='policies'&&row.status==='DRAFT')return <>
      <button onClick={()=>selectAction('Approve policy','/policies/'+row.id+'/review',{approve:true},true)}>Approve</button>
      <button onClick={()=>selectAction('Reject policy','/policies/'+row.id+'/review',{approve:false},true)}>Reject</button>
    </>
    if(view==='corrections'&&row.result==null)return <button onClick={()=>selectAction('Independently review','/corrections/'+row.id+'/review',{},true)}>Review</button>
    if(view==='corrections'&&row.result==='APPROVED'&&Number(row.posted_amount)===0)
      return <button onClick={()=>selectAction('Post supported correction','/corrections/'+row.id+'/post',{},false,true)}>Post supported correction</button>
    if(view==='periods'){
      const stage=(title:string,action:string)=>selectAction(title,'/versions/'+row.version_id+'/stage',{action},true)
      return <>
        {row.status==='OPEN'&&<button onClick={()=>selectAction('Prepare internal report','/periods/'+row.id+'/prepare')}>Prepare</button>}
        {row.status==='PREPARED'&&<button onClick={()=>stage('Submit for review','SUBMITTED')}>Submit</button>}
        {row.status==='UNDER_REVIEW'&&<button onClick={()=>stage('Independently lock','LOCKED')}>Lock</button>}
        {row.status==='LOCKED'&&<button onClick={()=>stage('Flag correction required','CORRECTION_REQUIRED')}>Flag correction</button>}
        {row.status==='CORRECTION_REQUIRED'&&<button onClick={()=>selectAction('Prepare successor','/periods/'+row.id+'/prepare')}>Prepare successor</button>}
        {['LOCKED','SUPERSEDED','CORRECTION_REQUIRED'].includes(String(row.status))&&
          <a href={'/api/admin/withholding-preparation/'+row.version_id+'/csv'}>Download private CSV</a>}
      </>
    }
  }
  return <><h1>Statutory Withholding</h1>
    <p>INTERNAL PREPARATION ONLY — NOT A GOVERNMENT FILING</p>
    <p>Supported synthetic scope only. An unresolved decision is not a verified zero. No government filing, remittance or commercial activation is available.</p>
    {capabilityError&&<Feedback kind="error" message={capabilityError}/>}
    {capability&&!capability.preparation&&<p role="status">{disabledMessage}</p>}
    <label>Register <select value={view} onChange={e=>{setView(e.target.value as typeof view);setFilter('');setWorkflow(undefined);setError('')}}>
      {views.map(([value,title])=><option key={value} value={value}>{title}</option>)}
    </select></label>
    {['decisions','liabilities','audit','corrections'].includes(view)&&<form onSubmit={filterRows}>
      <label>Order ID <input name="order" type="number" min="1"/></label>
      {['decisions','liabilities'].includes(view)&&<label>Category <select name="category"><option value="">All</option><option>GST_TCS</option><option>INCOME_TDS</option></select></label>}
      {view==='decisions'&&<label>Decision <select name="result"><option value="">All</option><option>UNRESOLVED</option><option>NOT_APPLICABLE</option><option>VERIFIED_ZERO</option><option>DEDUCTION_CALCULATED</option></select></label>}
      <button>Filter</button>
    </form>}
    {capability?.policyChanges&&view==='policies'&&<details><summary>Draft a synthetic policy</summary><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send('/policies',{
      category:field(f,'category'),lane:field(f,'lane'),kind:field(f,'kind'),law:field(f,'law'),from:field(f,'from'),until:field(f,'until')||null,
      rate:id(f,'rate'),stateRate:id(f,'stateRate'),threshold:id(f,'threshold'),ref:field(f,'ref'),
    })}}>
      <label>Category <select name="category"><option>GST_TCS</option><option>INCOME_TDS</option></select></label>
      <label>Lane <select name="lane"><option>REGISTERED_MARKET</option><option>FACILITATED</option></select></label>
      <label>Participant <select name="kind"><option>OTHER_RESIDENT</option><option>INDIVIDUAL</option><option>HUF</option></select></label>
      <label>Legal provision <input name="law" maxLength={200} required/></label>
      <label>Effective from <input name="from" type="date" required/></label><label>Effective until (exclusive) <input name="until" type="date"/></label>
      <label>Central or income-tax rate (decimal) <input name="rate" type="number" min="0" max="1" step="any" required/></label>
      <label>State rate (decimal) <input name="stateRate" type="number" min="0" max="1" step="any" required/></label>
      <label>Threshold <input name="threshold" type="number" min="0" step=".01" required/></label>
      {refs}<button disabled={sending}>Save draft</button>
    </form></details>}
    {capability?.preparation&&view==='corrections'&&<details><summary>Record supported line-specific return candidate</summary><form onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);void send('/corrections',{
        decision:id(f,'decision'),item:id(f,'item'),refund:field(f,'refund'),disposition:'RETURNED',returned:field(f,'returned'),ref:field(f,'ref'),
      })
    }}>
      <label>Decision ID <input name="decision" type="number" min="1" required/></label>
      <label>Original item ID <input name="item" type="number" min="1" required/></label>
      <label>Confirmed refund ID <input name="refund" required/></label>
      <label>Attested return date <input name="returned" type="date" required/></label>
      {refs}<button disabled={sending}>Record candidate</button>
    </form></details>}
    {capability?.preparation&&view==='periods'&&<details><summary>Open reporting period</summary><form onSubmit={e=>{
      e.preventDefault();const f=new FormData(e.currentTarget);void send('/periods',{kind:field(f,'kind'),deductor:id(f,'deductor'),start:field(f,'start')})
    }}>
      <label>Period type <select name="kind"><option>GST_MONTH</option><option>INCOME_QUARTER</option><option>INCOME_TAX_YEAR</option></select></label>
      <label>Deductor evidence ID <input name="deductor" type="number" min="1" required/></label>
      <label>Period start <input name="start" type="date" required/></label><button disabled={sending}>Open period</button>
    </form></details>}
    {capability?.preparation&&workflow&&<form key={workflow.path+workflow.title} onSubmit={e=>{e.preventDefault();void send(workflow.path,workflow.body(new FormData(e.currentTarget)),workflow.done)}}>
      <h2>{workflow.title}</h2>{workflow.funding?<label>Reviewed funding reference <input name="ref" required pattern="QA:RETURN_FUNDING_[A-Z0-9_-]+"/></label>:refs}
      <button disabled={sending}>Confirm</button><button type="button" onClick={()=>setWorkflow(undefined)}>Cancel</button>
    </form>}
    {error&&<Feedback kind="error" message={error}/>}
    {data?.key!==key?<p>Loading register…</p>:data.error?<Feedback kind="error" message={data.error}/>:<RowTable rows={rows} action={action}/>}
  </>
}

interface Statement {balance:Row; deductions:Row[]; monthly:Row[]; financialYear:Row[]; holds:Row[]; preparation:boolean}
export function StoreWithholdingPage() {
  const {storeId}=useParams()
  const {token}=useStoreOperatorAuth()
  const path='/api/store-operator/stores/'+Number(storeId)+'/withholding'
  const [data,setData]=useState<{key:string; statement?:Statement; error?:string}>()
  const [downloadError,setDownloadError]=useState('')
  useEffect(()=>{
    if(!token)return
    const abort=new AbortController()
    bearerApiRequest<Statement>(path,token,{signal:abort.signal}).then(statement=>{
      if(!abort.signal.aborted)setData({key:path,statement})
    }).catch((e:unknown)=>{if(!abort.signal.aborted)setData({key:path,error:message(e)})})
    return ()=>abort.abort()
  },[path,token])
  async function download(){
    if(!token)return
    try {
      const response=await fetch(path+'/csv',{headers:{Authorization:'Bearer '+token},credentials:'omit'})
      if(!response.ok)throw new Error('Statement download not available')
      const href=URL.createObjectURL(await response.blob())
      const link=document.createElement('a');link.href=href;link.download='store-statutory-statement.csv';link.click()
      setTimeout(()=>URL.revokeObjectURL(href),1000)
    } catch(e){setDownloadError(message(e))}
  }
  const current=data?.key===path?data:undefined
  return <><h1>Store Statutory Statement</h1>
    <p>INTERNAL PREPARATION ONLY — NOT A GOVERNMENT FILING</p>
    <p>Only this store’s statutory deductions, related credits and withheld settlement orders are shown. Platform commission is separate. No legal-participant consolidated statement is available.</p>
    {!current?<p>Loading own-store statement…</p>:current.error?<Feedback kind="error" message={current.error}/>:current.statement&&<>
      {current.statement.preparation?<button onClick={()=>void download()}>Download own-store CSV</button>:<p role="status">{disabledMessage}</p>}
      {downloadError&&<Feedback kind="error" message={downloadError}/>}
      <h2>Balances</h2><RowTable rows={[current.statement.balance]}/>
      <h2>Posted deductions and corrections</h2><RowTable rows={current.statement.deductions}/>
      <h2>Monthly totals</h2><RowTable rows={current.statement.monthly}/>
      <h2>Financial-year totals for this store</h2><RowTable rows={current.statement.financialYear}/>
      <h2>Outstanding withholding holds</h2><RowTable rows={current.statement.holds}/>
    </>}
  </>
}
