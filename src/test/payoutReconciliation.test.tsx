import { act,render,screen,waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach,describe,expect,it,vi } from 'vitest'
import { ApiError } from '../api/client'
import { PayoutReconciliationPanel } from '../components/PayoutReconciliationPanel'
import type { PayoutBatch,PayoutSafety,PayoutTransfer } from '../types/settlements'

const api=vi.hoisted(()=>({safety:vi.fn(),processing:vi.fn(),observe:vi.fn(),paid:vi.fn(),failed:vi.fn(),cancel:vi.fn()}))
vi.mock('../api/settlementsApi',()=>({adminSettlementsApi:api}))
const batch:PayoutBatch={id:8,payoutNumber:'FNP-8',storeId:1,storeName:'Synthetic seller',currency:'INR',amount:1500,status:'PROCESSING',provider:'MANUAL',externalReference:null,notes:null,failureReason:null,entryCount:2,createdAt:'2026-10-21T04:00:00',processingAt:'2026-10-21T04:00:00',paidAt:null,version:2}
const transfer:PayoutTransfer={instruction_id:'instruction-8',status:'UNKNOWN',amount:1500,currency:'INR',beneficiary_reference:'SYNTHETIC/PAYEE',bank_namespace:'SYNTHETIC/NO-BANK',payee_case_reference:'SYNTHETIC/PAYEE-CASE',observed_outcome:'SUCCESS',external_reference:'SYNTHETIC/REF',evidence_case_reference:'CASE/OLD',evidence_sha256:'a'.repeat(64),initiated_by_user_id:1,recorded_by_user_id:1,reviewed_by_user_id:null,created_at:'2026-10-21T04:00:00',closed_at:null}
const detail=(version=2,patch:Partial<PayoutTransfer>={}) : PayoutSafety=>({legacy:false,paused:true,pausedBy:[8],refundInvalidated:false,version,transfer:{...transfer,...patch},memberships:[],history:[]})
const verification=()=>screen.getByLabelText('I independently verified the final external evidence')
const confirm=()=>screen.getByRole('button',{name:/^Confirm (paid|definitive failure)$/})
const props=(payout=batch,actor='reviewer@test')=>({batch:payout,actor,onChanged:vi.fn()})
async function verify(){await screen.findByText(/Recorded case:/);const u=userEvent.setup();await u.type(screen.getByLabelText(/Review reason for/),'Independent synthetic evidence review');await u.click(verification());expect(verification()).toBeChecked();expect(confirm()).toBeEnabled()}
function deferred<T>(){let resolve!:(value:T)=>void;let reject!:(error:unknown)=>void;const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no});return {promise,resolve,reject}}
beforeEach(()=>{sessionStorage.clear();Object.values(api).forEach(fn=>fn.mockReset());api.safety.mockResolvedValue(detail());api.paid.mockResolvedValue({...batch,status:'PAID',version:3});api.failed.mockResolvedValue({...batch,status:'FAILED',version:3})})

describe('payout evidence attestation safety',()=>{
  it('loads evidence unchecked and disables confirmation until explicitly verified',async()=>{
    render(<PayoutReconciliationPanel {...props()}/>);await screen.findByText(/CASE\/OLD/);expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();await verify()
  })
  it.each(['SUCCESS','FAILURE','RETURNED','NOT_SUBMITTED'] as const)('enables only the appropriate %s review and sends no reviewer identity',async outcome=>{
    api.safety.mockResolvedValue(detail(2,{observed_outcome:outcome}));render(<PayoutReconciliationPanel {...props()}/>);await verify();expect(confirm()).toHaveTextContent(outcome==='SUCCESS'?'Confirm paid':'Confirm definitive failure');await userEvent.click(confirm())
    await waitFor(()=>expect(outcome==='SUCCESS'?api.paid:api.failed).toHaveBeenCalledTimes(1));const body=(outcome==='SUCCESS'?api.paid:api.failed).mock.calls[0][1];expect(body).toEqual({expectedVersion:2,operationKey:expect.any(String),instructionId:'instruction-8',evidenceCaseReference:'CASE/OLD',evidenceSha256:'a'.repeat(64),evidenceVerified:true,reason:'Independent synthetic evidence review'});expect(outcome==='SUCCESS'?api.failed:api.paid).not.toHaveBeenCalled()
  })
  it('clears OLD attestation before a 409 refresh and requires explicit verification of NEW',async()=>{
    const refresh=deferred<PayoutSafety>();api.safety.mockResolvedValueOnce(detail()).mockImplementationOnce(()=>refresh.promise);api.paid.mockRejectedValueOnce(new ApiError(409,'Payout changed; refresh'))
    render(<PayoutReconciliationPanel {...props()}/>);await verify();await userEvent.click(confirm());await screen.findByText('Payout changed; refresh');expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled()
    await act(async()=>refresh.resolve(detail(3,{evidence_case_reference:'CASE/NEW',evidence_sha256:'b'.repeat(64)})));expect(await screen.findByText(/CASE\/NEW/)).toBeVisible();expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();await userEvent.click(verification());expect(confirm()).toBeEnabled()
  })
  it('clears verification even when the conflict refresh fails',async()=>{
    api.safety.mockResolvedValueOnce(detail()).mockRejectedValueOnce(new Error('Network down'));api.paid.mockRejectedValueOnce(new ApiError(409,'Payout changed'))
    render(<PayoutReconciliationPanel {...props()}/>);await verify();await userEvent.click(confirm());await screen.findByText('Payout changed');await waitFor(()=>expect(api.safety).toHaveBeenCalledTimes(2));expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled()
  })
  const changes:[string,Partial<PayoutTransfer>][]=[
    ['case',{evidence_case_reference:'CASE/NEW'}],['digest',{evidence_sha256:'b'.repeat(64)}],['outcome',{observed_outcome:'FAILURE'}],['reference',{external_reference:'REF/NEW'}],['instruction',{instruction_id:'instruction-new'}],['principal',{amount:1300}],['currency',{currency:'USD'}],['beneficiary',{beneficiary_reference:'PAYEE/NEW'}],['namespace',{bank_namespace:'BANK/NEW'}],['payee case',{payee_case_reference:'PAYEE/CASE/NEW'}],['evidence recorder',{recorded_by_user_id:7}],['status',{status:'FAILED'}],
  ]
  it.each(changes)('requires new verification when refreshed %s changes',async(_name,patch)=>{
    const view=render(<PayoutReconciliationPanel {...props()}/>);await verify();api.safety.mockResolvedValue(detail(3,patch));view.rerender(<PayoutReconciliationPanel {...props({...batch,version:3})}/>);expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();await waitFor(()=>expect(api.safety).toHaveBeenCalledTimes(2));await waitFor(()=>expect(verification()).not.toBeChecked());expect(confirm()).toBeDisabled()
  })
  it('invalidates verification immediately when payout version changes while metadata is loading',async()=>{
    const pending=deferred<PayoutSafety>();const view=render(<PayoutReconciliationPanel {...props()}/>);await verify();api.safety.mockReturnValue(pending.promise);view.rerender(<PayoutReconciliationPanel {...props({...batch,version:3})}/>);expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();expect(verification()).toBeDisabled();await act(async()=>pending.resolve(detail(3)));expect(confirm()).toBeDisabled()
  })
  it('does not carry attestation or local reason to another payout or Admin',async()=>{
    const view=render(<PayoutReconciliationPanel {...props()}/>);await verify();view.rerender(<PayoutReconciliationPanel {...props({...batch,id:9,payoutNumber:'FNP-9'})}/>);await screen.findByLabelText('Review reason for FNP-9');expect(verification()).not.toBeChecked();expect(screen.getByLabelText('Review reason for FNP-9')).toHaveValue('');await verify();view.rerender(<PayoutReconciliationPanel {...props({...batch,id:9,payoutNumber:'FNP-9'},'different-admin@test')}/>);await screen.findByLabelText('Review reason for FNP-9');expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled()
  })
  it('requires fresh verification after navigation/remount',async()=>{
    const view=render(<PayoutReconciliationPanel {...props()}/>);await verify();view.unmount();render(<PayoutReconciliationPanel {...props()}/>);await screen.findByText(/CASE\/OLD/);expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();expect(sessionStorage.length).toBe(0)
  })
  it('ignores out-of-order refresh data and cannot resurrect OLD verification',async()=>{
    const older=deferred<PayoutSafety>();api.safety.mockResolvedValueOnce(detail()).mockReturnValueOnce(older.promise).mockResolvedValue(detail(3,{evidence_case_reference:'CASE/NEW'}));api.paid.mockRejectedValueOnce(new ApiError(409,'Payout changed'))
    const view=render(<PayoutReconciliationPanel {...props()}/>);await verify();await userEvent.click(confirm());await screen.findByText('Payout changed');view.rerender(<PayoutReconciliationPanel {...props({...batch,version:3})}/>);await screen.findByText(/CASE\/NEW/);expect(verification()).not.toBeChecked();expect(verification()).toBeDisabled();await act(async()=>older.resolve(detail()));expect(screen.getByText(/CASE\/NEW/)).toBeVisible();expect(screen.queryByText(/Recorded case: CASE\/OLD/)).not.toBeInTheDocument();expect(verification()).not.toBeChecked();await userEvent.click(verification());expect(verification()).toBeChecked()
  })
  it('rejects a lower-version snapshot even when it is the latest request',async()=>{
    api.safety.mockResolvedValueOnce(detail(3)).mockResolvedValueOnce(detail(2,{evidence_case_reference:'OBSOLETE'}));api.paid.mockRejectedValueOnce(new ApiError(409,'Refresh conflict'));render(<PayoutReconciliationPanel {...props({...batch,version:3})}/>);await verify();await userEvent.click(confirm());await screen.findByText('Refresh conflict');expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();expect(screen.queryByText(/OBSOLETE/)).not.toBeInTheDocument()
  })
  it('ignores stale failures after a newer successful refresh',async()=>{
    const older=deferred<PayoutSafety>();api.safety.mockReturnValueOnce(older.promise).mockResolvedValue(detail(3,{evidence_case_reference:'CASE/NEW'}));const view=render(<PayoutReconciliationPanel {...props()}/>);view.rerender(<PayoutReconciliationPanel {...props({...batch,version:3})}/>);await screen.findByText(/CASE\/NEW/);await act(async()=>older.reject(new Error('Obsolete failure')));expect(screen.queryByText('Obsolete failure')).not.toBeInTheDocument();expect(verification()).not.toBeChecked()
  })
  it('retains the frozen original decision/key through response loss and reload, but never persists the checkbox',async()=>{
    api.paid.mockRejectedValueOnce(new Error('Response lost')).mockResolvedValue({...batch,status:'PAID'});const view=render(<PayoutReconciliationPanel {...props()}/>);await verify();await userEvent.click(confirm());await screen.findByText('Response lost');const original=api.paid.mock.calls[0];expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();view.unmount();render(<PayoutReconciliationPanel {...props()}/>);await screen.findByRole('button',{name:'Retry original operation'});await screen.findByText(/CASE\/OLD/);expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();await userEvent.click(screen.getByRole('button',{name:'Retry original operation'}));await waitFor(()=>expect(api.paid).toHaveBeenCalledTimes(2));expect(api.paid.mock.calls[1]).toEqual(original);await waitFor(()=>expect(sessionStorage.length).toBe(0))
  })
  it('keeps a pending operation scoped to its payout and authenticated Admin',async()=>{
    api.paid.mockRejectedValueOnce(new Error('Response lost'));const view=render(<PayoutReconciliationPanel {...props()}/>);await verify();await userEvent.click(confirm());await screen.findByText('Response lost');view.rerender(<PayoutReconciliationPanel {...props(batch,'other@test')}/>);await screen.findByText(/CASE\/OLD/);expect(screen.queryByRole('button',{name:'Retry original operation'})).not.toBeInTheDocument();expect(verification()).not.toBeChecked();view.rerender(<PayoutReconciliationPanel {...props()}/>);expect(await screen.findByRole('button',{name:'Retry original operation'})).toBeVisible();expect(verification()).not.toBeChecked()
  })
  it('preserves Backend self-review rejection and requires re-verification after denial',async()=>{
    api.paid.mockRejectedValueOnce(new ApiError(409,'Independent authenticated Admin reviewer required'));render(<PayoutReconciliationPanel {...props()}/>);await verify();await userEvent.click(confirm());await screen.findByText('Independent authenticated Admin reviewer required');expect(verification()).not.toBeChecked();expect(confirm()).toBeDisabled();expect(api.paid.mock.calls[0][1]).not.toHaveProperty('reviewerUserId');expect(sessionStorage.length).toBe(0)
  })
})
