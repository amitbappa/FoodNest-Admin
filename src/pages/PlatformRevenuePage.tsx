import {useEffect,useState} from 'react'
import {deliveryEconomicsApi} from '../api/deliveryEconomicsApi'
import {Feedback} from '../components/Feedback'
import {statementMoney} from '../utils/statementMoney'
import type {PlatformFinancialReport, SupplySnapshot} from '../types/platformFinancialReport'

const supplyMetrics: [keyof SupplySnapshot, string][] = [
 ['customerPayable','Customer transaction value'],['platformFeeRevenue','Platform fee excluding tax'],
 ['commissionRevenue','Commission excluding tax'],['deliveryRevenue','Platform delivery revenue excluding tax'],
 ['ecoTax','ECO tax liability'],['platformTax','Platform service tax liability'],['sellerTax','Seller tax liability'],
 ['providerTax','Delivery provider tax liability'],['sellerPayable','Seller payable'],['riderPayable','Rider payable'],
 ['agencyPayable','Agency payable'],['deliveryCompensation','Delivery compensation'],['platformPromotion','Platform-funded promotions'],
 ['subsidy','Platform delivery subsidy (included in economics)'],['platformContribution','Platform contribution before other expenses'],
]
export function SupplySnapshotReport({snapshots}:{snapshots:SupplySnapshot[]}){
 return <section>
  <h2>Supply-tax snapshots</h2><p>Recorded allocations are not recognized revenue. Taxes are not revenue. Do not deduct the subsidy again.</p>
  {!snapshots.length&&<p>No supply-tax snapshots available.</p>}
  {snapshots.map(s=><section key={[s.currency,s.orderStatus,s.paymentStatus,s.paymentMethod,s.deliveryOwner].join('|')}>
   <h3>{s.currency} · {s.orderStatus} · {s.paymentMethod} {s.paymentStatus} · {s.deliveryOwner} ({s.orders})</h3>
   <dl>{supplyMetrics.map(([field,label])=><div key={field}><dt>{label}</dt><dd>{typeof s[field]==='number'?statementMoney(s[field],s.currency):'Unavailable'}</dd></div>)}</dl>
  </section>)}
 </section>
}

export function PlatformRevenuePage(){
 const [value,setValue]=useState<PlatformFinancialReport|null>(null),[error,setError]=useState('')
 useEffect(()=>{let active=true;void deliveryEconomicsApi.financialReport().then(v=>{if(active)setValue(v)}).catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:'Financial report could not be loaded')});return()=>{active=false}},[])
 return <><div className="page-heading"><div><h1>Platform Revenue</h1><p>Recorded financial components — all recorded history, separated by currency and state.</p></div></div>
  <p role="note">Revenue recognition is not established. Quotes, collected-payment records, internal liabilities and refund details are separate representations. No bank-reconciled net revenue is calculated; pass-through money is excluded from any revenue claim.</p>
  {error&&<Feedback kind="error" message={error}/>}
  {!value&&!error&&<p role="status">Loading recorded financial components…</p>}
  {value&&<>
   <SupplySnapshotReport snapshots={value.supplySnapshots??[]}/>
   <h2>Operational snapshots (includes unpaid/cancelled buckets; not revenue)</h2>
   <p>Legacy order tax-party splits are unavailable. Operational snapshots can overlap the supply-tax view and must not be added to it.</p>
   {!value.snapshots.length&&<p>No recorded snapshots.</p>}
   {value.snapshots.map(s=><section key={[s.currency,s.orderStatus,s.paymentStatus,s.paymentMethod,s.calculationVersion,s.deliveryOwner,s.recipient,s.paymentCollector,s.compensationResponsibility].join('|')} aria-label={`${s.currency} ${s.orderStatus} ${s.paymentStatus} snapshot`}>
    <h3>{s.currency} · {s.orderStatus} / {s.paymentMethod} {s.paymentStatus} · {s.calculationVersion} ({s.orders} orders)</h3><p>Captured {s.deliveryOwner} / recipient {s.recipient}; collector {s.paymentCollector}; compensation {s.compensationResponsibility} (contractual payer not established by these attributes).</p>
    <p>Customer delivery fee {statementMoney(s.customerDeliveryFees,s.currency)}; seller merchandise {statementMoney(s.sellerMerchandise,s.currency)}; seller delivery entitlement {statementMoney(s.sellerDelivery,s.currency)}; seller net snapshot {statementMoney(s.sellerNet,s.currency)}.</p>
    <p>Quoted platform fee {statementMoney(s.customerPlatformFees,s.currency)}; commission {statementMoney(s.sellerCommission,s.currency)}; delivery gross margin {statementMoney(s.deliveryGrossMargins,s.currency)}; captured service fees {statementMoney(s.capturedServiceFees,s.currency)}; subsidy {statementMoney(s.subsidies,s.currency)}.</p>
    <p>Quoted contribution estimate: {statementMoney(s.quotedContributionEstimate,s.currency)}. Not recognized revenue.</p>
   </section>)}
   <h2>Payment records (not final bank settlement)</h2>
   {value.payments.map(p=><p key={[p.currency,p.method,p.status,p.orderStatus].join('|')}>{p.currency} · {p.method} {p.status} / order {p.orderStatus}: {statementMoney(p.recordedAmount,p.currency)} recorded; refund field {statementMoney(p.recordedRefundAmount,p.currency)}. {p.count} records; pending/failed amounts are not confirmed collection.</p>)}
   <h2>Internal seller and delivery ledger records</h2>
   <p>PAID means internally recorded, not verified bank payment. Rider BASE gross is not added to net payables.</p>
   {[...value.sellerLedger,...value.deliveryLedger].map(l=><p key={[l.currency,l.recipient,l.component,l.status].join('|')}>{l.currency} · {l.recipient} / {l.component} / {l.status}: signed component {statementMoney(l.signedAmount,l.currency)}{l.net===null?'':`; recorded net ${statementMoney(l.net,l.currency)}`} ({l.count} records).</p>)}
   <h2>Support refund allocations</h2>
   <p>Only SUCCEEDED records represent completed allocations. Delivery responsibility is detail of the same refund, not an extra obligation. Payment refund fields overlap this history; do not add them.</p>
   {value.refunds.map(r=><p key={[r.currency,r.provider,r.status].join('|')}>{r.currency} · {r.provider} {r.status}: customer {statementMoney(r.customerTotal,r.currency)}; seller debit {statementMoney(r.sellerDebit,r.currency)}; platform attribution {statementMoney(r.platformAttribution,r.currency)}; included delivery component {statementMoney(r.deliveryComponent,r.currency)} ; recorded platform promotion reversal {statementMoney(r.platformPromotionReversal,r.currency)} (detail, not an additional customer refund) ({r.count} records).</p>)}
   <h2>Compensation, payout evidence and custody records</h2>
   <p>These are separately grouped records, not amounts to add to revenue. Manual payout evidence is not bank settlement. A subsidy is one order component, not the order’s complete loss.</p>
   {value.controls?.map(c=><p key={[c.currency,c.component,c.status].join('|')}>{c.currency} · {c.component.replaceAll('_',' ')} · {c.status}: {statementMoney(c.amount,c.currency)}</p>)}
   <h2>Reconciliation exceptions</h2>
   {value.exceptions.length?value.exceptions.map(e=><p role="alert" key={e.reason}>{e.reason.replaceAll('_',' ')}: {e.count}</p>):<p>No exceptions detected by these checks. This is not bank reconciliation.</p>}
   {value.warnings.map(w=><p key={w}><small>{w}</small></p>)}
  </>}
 </>
}
