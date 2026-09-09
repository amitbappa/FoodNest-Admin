import { render,screen,waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach,describe,expect,it,vi } from 'vitest'
import { SettlementsPage } from '../pages/SettlementsPage'

const mocks=vi.hoisted(()=>({stores:vi.fn(),summary:vi.fn(),configuration:vi.fn(),updateConfiguration:vi.fn(),ledger:vi.fn(),payouts:vi.fn(),createPayout:vi.fn(),processing:vi.fn(),paid:vi.fn(),failed:vi.fn(),cancel:vi.fn()}))
vi.mock('../api/settlementsApi',()=>({adminSettlementsApi:mocks,storeSettlementsApi:{}}))
const page=<T,>(content:T[])=>({content,number:0,size:50,totalElements:content.length,totalPages:1})
const balance={storeId:1,storeName:'Green Kitchen',currency:'INR',pendingBalance:100,availableBalance:750,inPayoutBalance:0,paidTotal:500,reversedTotal:0}
const config={storeId:1,storeName:'Green Kitchen',currency:'INR',commissionEnabled:true,commissionRatePercent:10,settlementHoldDays:3,payoutEnabled:true}
const payout={id:8,payoutNumber:'FNP-2026-8',storeId:1,storeName:'Green Kitchen',currency:'INR',amount:750,status:'READY',provider:'MANUAL',externalReference:null,notes:null,failureReason:null,entryCount:3,createdAt:'2026-09-09T10:00:00',processingAt:null,paidAt:null,version:0}

beforeEach(()=>{Object.values(mocks).forEach((mock)=>mock.mockReset());mocks.stores.mockResolvedValue(page([balance]));mocks.summary.mockResolvedValue(balance);mocks.configuration.mockResolvedValue(config);mocks.ledger.mockResolvedValue(page([{id:1,orderId:7,orderNumber:'ORD-7',entryType:'ORDER_MERCHANDISE_CREDIT',direction:'CREDIT',amount:750,currency:'INR',status:'AVAILABLE',availableAt:'2026-09-09T10:00:00',payoutBatchId:null,description:'Seller merchandise credit',createdAt:'2026-09-09T09:00:00'}]));mocks.payouts.mockResolvedValue(page([payout]));mocks.updateConfiguration.mockResolvedValue(config);mocks.createPayout.mockResolvedValue(payout);mocks.processing.mockResolvedValue({...payout,status:'PROCESSING'})})

describe('seller settlements admin UX',()=>{
  it('shows derived balances, ledger and manual payout actions',async()=>{render(<SettlementsPage/>);expect(await screen.findByRole('heading',{name:'Settlements / Payouts'})).toBeVisible();expect((await screen.findAllByText('₹750.00')).length).toBeGreaterThan(0);expect(await screen.findByText('ORD-7')).toBeVisible();await userEvent.click(screen.getByRole('button',{name:'Process'}));await waitFor(()=>expect(mocks.processing).toHaveBeenCalledWith(8))})
  it('saves commission and hold configuration for future orders',async()=>{render(<SettlementsPage/>);await screen.findByLabelText('Commission rate (%)');const user=userEvent.setup();await user.clear(screen.getByLabelText('Hold days'));await user.type(screen.getByLabelText('Hold days'),'7');await user.click(screen.getByRole('button',{name:'Save settlement policy'}));await waitFor(()=>expect(mocks.updateConfiguration).toHaveBeenCalledWith(1,expect.objectContaining({commissionEnabled:true,commissionRatePercent:10,settlementHoldDays:7,payoutEnabled:true})))})
})
