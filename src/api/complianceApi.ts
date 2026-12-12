import { apiRequest, bearerApiRequest } from './client'

export type Subject = 'PLATFORM' | 'BUSINESS' | 'STORE' | 'PRODUCT' | 'VARIANT'
export type Evidence = {
  id: number; category: string; jurisdiction?: string; revision: number; status: string; details: Record<string,string>
  evidence_reference: string; evidence_sha256: string; reviewed_by?: number; submitted_by: number; review_reason?: string; beneficiary_review_phase?: string; review_started_at?: string; review_started_by?: number; ownership_outcome?: string; ownership_verification_method?: string
}
export type CatalogTax = {
 status:string; classificationLevel?:string; classificationRevision?:number; classification?:string; classificationCode?:string; pricingBasis?:string
 scopes?: {policy_code:string; revision:number; version:number; treatment:string; pricing_basis:string; effective_from:string;
 effective_until?:string; superseded_from?:string; origin_code:string; destination_code:string; registration_category:string;
 classification_conditions:string; conditions:string}[]
}
export type Dossier = {
 catalogTax?: CatalogTax
  commercialEligibility?: {eligible: boolean; blocker: string | null}
  evidence: Evidence[]; approval: {status: string; version: number}; prerequisiteBlocker?: string | null
  beneficiaryReservationReview?: {id:number;store_id:number;status:string;amount:number;currency:string}[]
  businessId?: number; audit: {id:number; action:string; actor_id:number; reason:string; occurred_at:string; old_state?:string; new_state?:string
    details?: {previous: PickupAuditPoint; approved: PickupAuditPoint; premisesRevision: number
      premisesEvidenceReference: string; supportingEvidenceReference: string; supportingEvidenceSha256: string} }[]
  acceptances?: {agreement_id:number; version:string; accepted_at:string}[]
}
export type PickupAuditPoint = { label: string | null; latitude: string | null; longitude: string | null }
export type Agreement = { id?:number; version?:string; content_reference?:string;content_sha256?:string;synthetic?:boolean; content_text?:string }
export type Business = {id:number;legal_name:string;status:string}
export type CatalogScope = {
  productId: number; evidenceId: number; name: string; productType: string
  packaging: string; processing: string
  manufacturer: string | null; dietaryDeclaration: string | null; consumerCare: string | null
  ingredients: string | null; allergens: string; disclosures: string; pricingBasis: string
}
export type Submission = {expectedRevision:number; jurisdiction?:string; details:Record<string,string>;evidenceReference:string;evidenceSha256:string;effectiveFrom:string; validUntil?:string;nextReview?:string}

const post=(body:object): RequestInit=>({method:'POST',body:JSON.stringify(body)})
const address=(type:Subject,id:number)=>`${type}/${id}`
export const complianceApi={
  catalogScopes: (token: string, storeId: number) =>
    bearerApiRequest<CatalogScope[]>(`/api/seller/compliance/stores/${storeId}/catalog-scopes`, token),
  view: (type:Subject,id:number,token?:string)=>token?
    bearerApiRequest<Dossier>(`/api/seller/compliance/${address(type,id)}`,token):
    apiRequest<Dossier>(`/api/admin/compliance/${address(type,id)}`),
  submit:(type:Subject,id:number,category:string,request:Submission,token?:string)=>
    token?bearerApiRequest<Evidence>(`/api/seller/compliance/${address(type,id)}/evidence/${category}`,token,post(request)):
    apiRequest<Evidence>(`/api/admin/compliance/platform/evidence/${category}`,post(request)),
  review:(type:Subject,id:number,e:Evidence,decision:string,reason:string,ownershipOutcome?:string,verificationMethod?:string)=>
    apiRequest<unknown>(`/api/admin/compliance/${address(type,id)}/evidence/${e.category}/review`,post({revision:e.revision,expectedStatus:e.beneficiary_review_phase??e.status,jurisdiction:e.jurisdiction,evidenceSha256:e.evidence_sha256,decision,reason,ownershipOutcome,verificationMethod})),
  decision:(type:Subject,id:number,version:number,decision:string,reason:string)=>
    apiRequest<unknown>(`/api/admin/compliance/${address(type,id)}/decision`,post({version,decision,reason})),
  link:(storeId:number,businessId:number,reason:string)=>apiRequest<unknown>(`/api/admin/compliance/stores/${storeId}/business`,post({businessId,reason})),
  businesses:(token:string)=>bearerApiRequest<Business[]>('/api/seller/compliance/businesses',token),
  create:(token:string,identity:Submission)=>bearerApiRequest<{id:number}>('/api/seller/compliance/businesses',token,post({identity})),
  agreement:(token:string)=>bearerApiRequest<Agreement>('/api/seller/compliance/agreements/current',token),
  accept:(token:string,businessId:number,agreementId:number,sha256:string)=>
    bearerApiRequest<unknown>(`/api/seller/compliance/businesses/${businessId}/acceptance`,token,post({agreementId,sha256})),
  publish:(body:object)=>apiRequest<unknown>('/api/admin/compliance/agreements',post(body)),
  upload:(type:Subject,id:number,file:File,token?:string)=>{
    const data=new FormData();data.set('file',file)
    return token?bearerApiRequest<{evidenceReference:string;evidenceSha256:string}>(`/api/seller/compliance/${address(type,id)}/documents`,token,{method:'POST',body:data}):
      apiRequest<{evidenceReference:string;evidenceSha256:string}>('/api/admin/compliance/platform/documents',{method:'POST',body:data})
  },
  staff:(token:string,id:number)=>bearerApiRequest<{status:string;approvedAndCurrent:boolean;canSubmitRestrictedEvidence:boolean}>(`/api/seller/compliance/store-status/${id}`,token),
}
