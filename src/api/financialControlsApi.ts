import { apiRequest } from './client'

const root='/api/admin/delivery-economics'
export type Payee='RIDER'|'DELIVERY_PROVIDER'
export type Source={id:number; order_id:number; recipient_id:number; net_amount:number; currency:string}
export type Change={version:number; action:string; actor_id:number; occurred_at:string; reason:string}
export type Batch={id:number; recipient_id:number; amount:number; currency:string; status:string; version:number;
  beneficiary_reference:string; bank_namespace:string; funding_reference:string; external_reference?:string;
  observed_amount?:number; evidence_reference?:string; evidence_sha256?:string; outcome?:string; reviewed_by?:number;
  recovery_eligible?:boolean; recovery_authorized?:boolean; recovery_blocker?:string; recoverable_amount?:number; recovered_at?:string;
  prior_recovered_payouts?:number[];
  history?:Change[]; allocations?:{settlement_id:number;order_id:number;amount:number;released_at?:string}[]}
export type Collection={id:number;order_id:number;rider_id:number;currency:string;collected_amount:number;outstanding:number;
  available_to_record:number;pending_review:number;exception?:string}
export type Remittance={id:number;amount:number;currency:string;reference:string;evidence_reference:string;status:string;
  reason:string;review_reason?:string;recorded_by:number;recorded_at:string;reviewed_by?:number;reviewed_at?:string}
const post=<T>(path:string,body:object)=>apiRequest<T>(root+path,{method:'POST',body:JSON.stringify(body)})
export const financialControlsApi={
  sources:(type:Payee)=>apiRequest<Source[]>(`${root}/payouts/eligible?recipientType=${type}`),
  list:(type:Payee)=>apiRequest<Batch[]>(`${root}/payouts?recipientType=${type}`),
  detail:(id:number)=>apiRequest<Batch>(`${root}/payouts/${id}`),
  prepare:(body:object)=>post<Batch>('/payouts',body),
  act:(id:number,action:string,body:object)=>post<Batch>(`/payouts/${id}/${action}`,body),
  recover:(b:Batch,reason:string)=>post<Batch>(`/payouts/${b.id}/recover`,{
    expectedVersion:b.version,evidenceSha256:b.evidence_sha256,beneficiaryReference:b.beneficiary_reference,
    amount:b.amount,currency:b.currency,reason,
  }),
  collections:()=>apiRequest<Collection[]>(root+'/cash/collections'),
  remittances:(id:number)=>apiRequest<Remittance[]>(`${root}/cash/collections/${id}/remittances`),
  remit:(body:object)=>post<Remittance>('/cash/remittances',body),
  reviewRemit:(id:number,verify:boolean,reason:string)=>post<Remittance>(`/cash/remittances/${id}/review`,{verify,reason}),
}
