import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { storeSettlementsApi } from '../api/settlementsApi'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'
import type { PayoutBatch, SettlementBalance, SettlementEntry } from '../types/settlements'
import { dateTime, labelEnum, money } from '../utils/format'

export function StoreOperatorSettlementsPage(){
  const {storeId}=useParams();const id=Number(storeId);const {token,stores}=useStoreOperatorAuth();const store=stores.find((s)=>s.id===id)
  const [summary,setSummary]=useState<SettlementBalance|null>(null);const [ledger,setLedger]=useState<SettlementEntry[]>([]);const [payouts,setPayouts]=useState<PayoutBatch[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('')
  const load=useCallback(()=>{if(!token||!id)return;setLoading(true);setError('');void Promise.all([storeSettlementsApi.summary(token,id),storeSettlementsApi.ledger(token,id),storeSettlementsApi.payouts(token,id)]).then(([s,l,p])=>{setSummary(s);setLedger(l.content);setPayouts(p.content)}).catch((e:unknown)=>setError(e instanceof Error?e.message:'Earnings could not be loaded')).finally(()=>setLoading(false))},[token,id])
  // The route change intentionally starts a fresh authoritative request.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load,[load]);
  if(store?.role!=='STORE_MANAGER')return <Feedback kind="error" message="Seller settlements are available only to Store Managers."/>;if(loading)return <p>Loading earnings…</p>
  return <><div className="page-heading"><div><h1>Earnings / Settlements</h1><p>Read-only seller ledger and manual payout history for {store.name}.</p></div></div>{error&&<Feedback kind="error" message={error}/>} {summary&&<section className="metric-grid"><article className="metric-card"><span>Pending</span><strong>{money(summary.pendingBalance,summary.currency)}</strong></article><article className="metric-card"><span>Available for payout</span><strong>{money(summary.availableBalance,summary.currency)}</strong></article><article className="metric-card"><span>In payout</span><strong>{money(summary.inPayoutBalance,summary.currency)}</strong></article><article className="metric-card"><span>Total paid</span><strong>{money(summary.paidTotal,summary.currency)}</strong></article></section>}
    <section className="section-card"><h2>Ledger</h2><p>Pending refund entries are not final debits. Customer refunds may be funded separately and do not always create Seller ledger entries.</p>{ledger.length?<div className="table-wrap"><table><thead><tr><th>Order</th><th>Type</th><th>Amount</th><th>Status</th><th>Available</th></tr></thead><tbody>{ledger.map((e)=><tr key={e.id}><td>{e.orderNumber||'Adjustment'}</td><td>{labelEnum(e.entryType)}</td><td>{e.direction==='DEBIT'?'-':'+'}{money(e.amount,e.currency)}</td><td>{labelEnum(e.status)}</td><td>{dateTime(e.availableAt)}</td></tr>)}</tbody></table></div>:<div className="empty">No earnings recorded.</div>}</section>
    <section className="section-card"><h2>Payout history</h2>{payouts.length?<div className="table-wrap"><table><thead><tr><th>Payout</th><th>Amount</th><th>Status</th><th>Paid</th><th>Reference</th></tr></thead><tbody>{payouts.map((p)=><tr key={p.id}><td>{p.payoutNumber}</td><td>{money(p.amount,p.currency)}</td><td>{labelEnum(p.status)}</td><td>{dateTime(p.paidAt)}</td><td>{p.externalReference||'—'}</td></tr>)}</tbody></table></div>:<div className="empty">No payouts recorded.</div>}</section></>
}
