import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { adminSettlementsApi, storeSettlementsApi } from '../api/settlementsApi'
import { clearCsrfToken } from '../api/client'

const requests:{path:string;init:RequestInit}[]=[]
beforeEach(()=>{
  clearCsrfToken();requests.length=0
  vi.stubGlobal('fetch',vi.fn(async(path:string,init:RequestInit={})=>{
    requests.push({path,init})
    return new Response(JSON.stringify(path.endsWith('/csrf')?{headerName:'X-CSRF-TOKEN',token:'unit-test-csrf'}:{}),{status:200,headers:{'Content-Type':'application/json'}})
  }))
})
afterEach(()=>vi.unstubAllGlobals())
describe('protected payout API contracts',()=>{
  it('preserves the caller creation key instead of generating a new key per retry',async()=>{
    await adminSettlementsApi.createPayout(2,'Review','stable-create')
    await adminSettlementsApi.createPayout(2,'Review','stable-create')
    const posts=requests.filter(r=>r.path.endsWith('/stores/2/payouts'))
    expect(posts).toHaveLength(2);expect(posts[0].init.body).toEqual(posts[1].init.body)
    expect(JSON.parse(String(posts[0].init.body))).toEqual({notes:'Review',idempotencyKey:'stable-create'})
  })
  it('sends structured versioned intent, evidence, review and no-submission contracts under Admin CSRF',async()=>{
    const start={expectedVersion:1,operationKey:'intent',beneficiaryReference:'PAYEE/2',bankNamespace:'BANK/A',payeeCaseReference:'CASE/PAYEE'}
    const observation={expectedVersion:2,operationKey:'observation',beneficiaryReference:'PAYEE/2',bankNamespace:'BANK/A',instructionId:'instruction',outcome:'SUCCESS' as const,externalReference:'REF',amount:1500,currency:'INR',evidenceCaseReference:'CASE/FINAL',evidenceSha256:'a'.repeat(64),observedAt:'2026-10-20T10:00:00',reason:'Final bank evidence'}
    const decision={expectedVersion:3,operationKey:'review',instructionId:'instruction',evidenceCaseReference:'CASE/FINAL',evidenceSha256:'a'.repeat(64),evidenceVerified:true,reason:'Independent review'}
    const cancel={expectedVersion:1,operationKey:'cancel',notSubmittedVerified:true,reason:'Independent not-sent review'}
    await adminSettlementsApi.processing(8,start);await adminSettlementsApi.observe(8,observation);await adminSettlementsApi.paid(8,decision);await adminSettlementsApi.failed(8,decision);await adminSettlementsApi.cancel(8,cancel)
    const actions=requests.filter(r=>r.path.includes('/payouts/8/'))
    expect(actions.map(r=>r.path.split('/').pop())).toEqual(['processing','transfer-observations','paid','failed','cancel'])
    expect(actions.map(r=>JSON.parse(String(r.init.body)))).toEqual([start,observation,decision,decision,cancel])
    for(const action of actions){expect(action.init.method).toBe('POST');expect(action.init.credentials).toBe('include');expect(new Headers(action.init.headers).get('X-CSRF-TOKEN')).toBe('unit-test-csrf');expect(JSON.parse(String(action.init.body))).not.toHaveProperty('reviewerUserId')}
  })
  it('keeps evidence in Admin endpoints and preserves the Store Operator read route',async()=>{
    await adminSettlementsApi.safety(8);await adminSettlementsApi.pause(2);await storeSettlementsApi.payouts('unit-test-bearer',2)
    expect(requests.map(r=>r.path)).toEqual(['/api/admin/settlements/payouts/8/safety','/api/admin/settlements/stores/2/payout-safety','/api/store-operator/stores/2/settlements/payouts?size=100&sort=createdAt,desc'])
    expect(requests[2].init.credentials).toBe('omit')
  })
})
