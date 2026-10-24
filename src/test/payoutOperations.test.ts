import { beforeEach, describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { finishPayoutOperation, isDefinitivePayoutRejection, pendingPayoutOperation, preparePayoutOperation } from '../utils/payoutOperations'

beforeEach(()=>sessionStorage.clear())
describe('manual payout recovery keys',()=>{
  it('retains the exact version and payload across timeout and navigation',()=>{
    const original=preparePayoutOperation('maker@test','batch:8','processing',{expectedVersion:2,beneficiaryReference:'PAYEE/8'})
    expect(pendingPayoutOperation('maker@test','batch:8')).toEqual(original)
    expect(()=>preparePayoutOperation('maker@test','batch:8','processing',{expectedVersion:3})).toThrow(/Resolve the original/)
    expect(isDefinitivePayoutRejection(new Error('Network timeout'))).toBe(false)
    expect(pendingPayoutOperation('maker@test','batch:8')?.body.operationKey).toBe(original.body.operationKey)
  })
  it('isolates accounts and batches, and removes only a resolved operation',()=>{
    preparePayoutOperation('maker@test','batch:8','paid',{expectedVersion:4})
    expect(pendingPayoutOperation('checker@test','batch:8')).toBeNull()
    expect(pendingPayoutOperation('maker@test','batch:9')).toBeNull()
    finishPayoutOperation('maker@test','batch:8');expect(pendingPayoutOperation('maker@test','batch:8')).toBeNull()
  })
  it('keeps ambiguous failures but allows a new version after a definitive conflict',()=>{
    expect(isDefinitivePayoutRejection(new ApiError(500,'Unknown outcome'))).toBe(false)
    expect(isDefinitivePayoutRejection(new ApiError(409,'Stale version'))).toBe(true)
    expect(()=>preparePayoutOperation('','batch:8','paid',{})).toThrow(/authenticated/)
  })
})
