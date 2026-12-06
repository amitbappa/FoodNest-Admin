import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../api/client'

type Row = {version: number; active: boolean; reason: string; incident_type: string; actor_id: number; occurred_at: string; affected_order_item_id?: number}
type Incident = {state: {active: boolean; version: number}; history: Row[]; orderItems?: {id:number;product_id:number;variant_id?:number}[]}

export function OrderComplianceIncident({orderId}: {orderId: number}) {
  const [open,setOpen]=useState(false)
  const [data,setData]=useState<Incident>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const path=`/api/admin/compliance/orders/${orderId}/incident`
  const load=useCallback(()=>apiRequest<Incident>(path).then(setData),[path])
  useEffect(()=>{if(open)void load().catch((e: Error)=>setError(e.message))},[open,load])
  return <details onToggle={e=>setOpen(e.currentTarget.open)} className="section-card">
    <summary>Order compliance incident</summary>
    <p>This order-level hold is independent of new-sale suspension. It does not cancel the order or start a refund.</p>
    {error&&<p role="alert">{error}</p>}
    {data&&<>
      <p>{data.state.active?'Fulfilment paused pending review':'No active fulfilment hold'}</p>
      <form onSubmit={event=>{
        event.preventDefault()
        const form=new FormData(event.currentTarget)
        setBusy(true);setError('')
        void apiRequest<unknown>(path,{method:'POST',body:JSON.stringify({
          version:data.state.version,active:!data.state.active,incidentType:form.get('type'),
          reason:form.get('reason'),evidenceReference:form.get('reference'),
          affectedOrderItemId:form.get('item')?Number(form.get('item')):undefined,
        })}).then(load).catch((e: Error)=>{setError(e.message);return load().catch(()=>undefined)}).finally(()=>setBusy(false))
      }}>
        {!data.state.active&&<label>Affected scope <select name="item">
          <option value="">Entire order</option>
          {data.orderItems?.map(item=><option key={item.id} value={item.id}>Order line #{item.id} · product #{item.product_id}{item.variant_id? ` · variant #${item.variant_id}`:''}</option>)}
        </select></label>}
        <label>Incident or resolution code <input name="type" required pattern="[A-Z][A-Z_]{2,59}"/></label>
        <label>Reason <input name="reason" required maxLength={500}/></label>
        <label>Protected evidence reference <input name="reference" required maxLength={160}/></label>
        <button disabled={busy}>{data.state.active?'Resolve hold':'Place fulfilment hold'}</button>
      </form>
      <ul>{data.history.map(row=><li key={row.version}>{row.active?'Hold placed':'Hold resolved'} · {row.incident_type}{row.affected_order_item_id?` · order line #${row.affected_order_item_id}`: ' · entire order'} · {row.reason} · reviewer #{row.actor_id} · {row.occurred_at}</li>)}</ul>
    </>}
  </details>
}
