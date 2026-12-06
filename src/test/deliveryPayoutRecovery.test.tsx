import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DeliveryPayoutControls } from '../components/DeliveryFinancialControls'
import type { Batch, Payee } from '../api/financialControlsApi'

const api=vi.hoisted(()=>({sources:vi.fn(),list:vi.fn(),detail:vi.fn(),recover:vi.fn(),prepare:vi.fn()}))
vi.mock('../api/financialControlsApi',()=>({financialControlsApi:api}))

const reviewed:Batch={id:8,recipient_id:7,amount:50,currency:'INR',status:'FAILED',version:3,
  beneficiary_reference:'PAYEE-7',bank_namespace:'BANK',funding_reference:'FUND',observed_amount:0,
  evidence_reference:'CASE',evidence_sha256:'a'.repeat(64),outcome:'NOT_SUBMITTED',reviewed_by:2,
  recovery_eligible:true,recovery_authorized:true,recoverable_amount:50}
const released={...reviewed,version:4,recovery_eligible:false,recovered_at:'2026-12-06T12:00:00Z',
  history:[{version:4,action:'RESERVATION_RECOVERED',actor_id:2,occurred_at:'2026-12-06T12:00:00Z',reason:'Confirmed no funds moved'}]}
const open=async(type:Payee='RIDER')=>{
  render(<DeliveryPayoutControls type={type}/>)
  fireEvent.click(await screen.findByRole('button',{name:/Payout #8/}))
}
beforeEach(()=>{
  vi.resetAllMocks()
  api.list.mockResolvedValue([reviewed]);api.sources.mockResolvedValue([]);api.detail.mockResolvedValue(reviewed)
  vi.spyOn(window,'confirm').mockReturnValue(true)
  vi.spyOn(window,'prompt').mockReturnValue('Confirmed no funds moved')
})
afterEach(()=>vi.restoreAllMocks())

it.each<Payee>(['RIDER','DELIVERY_PROVIDER'])('recovers a reviewed %s payout and offers released sources for a replacement',async type=>{
  api.sources.mockResolvedValueOnce([]).mockResolvedValue([{id:44,order_id:3,recipient_id:7,net_amount:50,currency:'INR'}])
  api.recover.mockResolvedValue(released)
  api.prepare.mockResolvedValue({...reviewed,id:9,status:'PENDING',prior_recovered_payouts:[8]})
  await open(type)
  fireEvent.click(await screen.findByRole('button',{name:'Release verified reservation'}))
  expect(await screen.findByText(/failed payout remains in history/)).toBeVisible()
  expect(screen.getByText(/RESERVATION_RECOVERED/)).toBeVisible()
  expect(api.recover).toHaveBeenCalledWith(reviewed,'Confirmed no funds moved')
  expect(api.sources).toHaveBeenCalledTimes(2)
  fireEvent.click(await screen.findByRole('checkbox',{name:/settlement #44/}))
  fireEvent.click(screen.getByRole('button',{name:'Prepare payout'}))
  expect(await screen.findByText(/Replaces released allocations from payout #8/)).toBeVisible()
  expect(api.prepare).toHaveBeenCalledWith(expect.objectContaining({settlementIds:[44]}))
})
it.each(['UNKNOWN','PENDING','REFUND'])('shows the authoritative %s blocker without a release button',async outcome=>{
  api.detail.mockResolvedValue({...reviewed,status:outcome==='UNKNOWN'?'PROCESSING':'PENDING',outcome,
    recovery_eligible:false,recovery_blocker:'Financial reconciliation required'})
  await open()
  expect(await screen.findByText('Financial reconciliation required')).toBeVisible()
  expect(screen.queryByRole('button',{name:'Release verified reservation'})).not.toBeInTheDocument()
})
it('does not submit without a nonblank reason',async()=>{
  vi.mocked(window.prompt).mockReturnValue(' ')
  await open()
  fireEvent.click(await screen.findByRole('button',{name:'Release verified reservation'}))
  expect(api.recover).not.toHaveBeenCalled()
})
it.each(['Payout changed; reload before proceeding','Reservation already recovered','An independent Admin must authorize reservation recovery'])(
  'refreshes the authoritative detail after %s without retrying',async message=>{
    api.detail.mockResolvedValueOnce(reviewed).mockResolvedValue(released)
    api.recover.mockRejectedValue(new Error(message))
    await open()
    fireEvent.click(await screen.findByRole('button',{name:'Release verified reservation'}))
    expect(await screen.findByText(message)).toBeVisible()
    expect(await screen.findByText(/failed payout remains in history/)).toBeVisible()
    await waitFor(()=>expect(api.recover).toHaveBeenCalledTimes(1))
    expect(api.detail).toHaveBeenCalledTimes(2)
  })

it('does not offer release to a preparer or recorder',async()=>{
  api.detail.mockResolvedValue({...reviewed,recovery_authorized:false})
  await open()
  expect(await screen.findByText('An independent Admin must authorize reservation recovery.')).toBeVisible()
  expect(screen.queryByRole('button',{name:'Release verified reservation'})).not.toBeInTheDocument()
})
