import {render,screen,waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {beforeEach,describe,expect,it,vi} from 'vitest'
import {DeliverySettlementsPage} from '../pages/DeliverySettlementsPage'
import {PlatformRevenuePage} from '../pages/PlatformRevenuePage'
const mocks=vi.hoisted(()=>({settlements:vi.fn(),settlementSummaries:vi.fn(),transition:vi.fn(),revenue:vi.fn(),financialReport:vi.fn()}))
vi.mock('../api/deliveryEconomicsApi',()=>({deliveryEconomicsApi:mocks}))
const row={id:1,orderId:9,orderNumber:'ORD-9',deliveryAssignmentId:4,recipientType:'RIDER',recipientId:7,recipientName:'Demo Rider',componentType:'DELIVERY_PAYABLE',grossAmount:65,feeAmount:5,adjustmentAmount:0,netAmount:60,currency:'INR',status:'PENDING',description:'Completed delivery payable',createdAt:'2026-10-05T10:00:00',paidAt:null,version:0}
beforeEach(()=>{mocks.settlements.mockReset().mockResolvedValue([row]);mocks.settlementSummaries.mockReset().mockResolvedValue([{recipientType:'RIDER',recipientId:7,recipientName:'Demo Rider',completedDeliveries:1,grossAmount:65,feeAmount:5,adjustmentAmount:0,netAmount:60,currency:'INR',periodStart:'2026-10-05T10:00:00',periodEnd:'2026-10-05T10:00:00'}]);mocks.transition.mockReset().mockResolvedValue({...row,status:'APPROVED',version:1});mocks.financialReport.mockReset().mockResolvedValue({scope:'ALL',recognition:'NOT_ESTABLISHED',snapshots:[],payments:[],sellerLedger:[],deliveryLedger:[],refunds:[],exceptions:[],warnings:[]});mocks.revenue.mockReset().mockResolvedValue({currency:'INR',customerPlatformFees:10,sellerCommissions:25,deliveryMargins:15,deliveryServiceFees:5,platformSubsidies:20,netPlatformRevenue:30})})
describe('delivery economics admin',()=>{
 it('keeps gross earning, fee and net payable separate and requires a transition reason',async()=>{vi.spyOn(window,'prompt').mockReturnValue('Reviewed delivery evidence');render(<DeliverySettlementsPage recipientType="RIDER" title="Rider Settlements"/>);expect((await screen.findAllByText('Demo Rider')).length).toBeGreaterThan(0);expect((await screen.findAllByText('₹65.00')).length).toBeGreaterThan(0);expect((await screen.findAllByText('₹5.00')).length).toBeGreaterThan(0);expect((await screen.findAllByText('₹60.00')).length).toBeGreaterThan(0);await userEvent.click(screen.getByRole('button',{name:'Approve'}));await waitFor(()=>expect(mocks.transition).toHaveBeenCalledWith(1,'APPROVED',0,'Reviewed delivery evidence'));expect(screen.getByText(/COD custody is excluded/)).toBeVisible()})
 it('reports only platform components and explicit subsidy',async()=>{render(<PlatformRevenuePage/>);expect(await screen.findByRole('heading',{name:'Platform Revenue'})).toBeVisible();expect(await screen.findByText('No recorded snapshots.')).toBeVisible();expect(screen.getByText(/Revenue recognition is not established/)).toBeVisible();expect(mocks.revenue).not.toHaveBeenCalled();expect(screen.getByText(/pass-through money is excluded/i)).toBeVisible()})
})

it('maps currency-aware status partitions and canonical totals without changing transition controls',async()=>{
 const statusNet={PENDING:10,APPROVED:20,PROCESSING:30,PAID:40,FAILED:50,REVERSED:60}
 const summary={recipientType:'RIDER',recipientId:7,recipientName:'Same Rider',completedDeliveries:5,grossAmount:150,feeAmount:0,adjustmentAmount:0,netAmount:150,currency:'INR',periodStart:'2026-10-05T10:00:00',periodEnd:'2026-10-05T10:00:00',recordedNetByStatus:statusNet,riderStatementTotals:{riderId:7,currency:'INR',grossDeliveryEarnings:210,capturedServiceFees:0,recordedNetDeliveryEarnings:210,netByStatus:statusNet,entryCount:6}}
 mocks.settlementSummaries.mockResolvedValue([summary,{...summary,currency:'USD',riderStatementTotals:{...summary.riderStatementTotals,currency:'USD'}}])
 render(<DeliverySettlementsPage recipientType="RIDER" title="Rider Settlements"/>);
 expect(await screen.findByRole('region',{name:'INR recorded delivery statement'})).toBeVisible()
 expect(await screen.findByRole('region',{name:'USD recorded delivery statement'})).toBeVisible()
 expect(screen.getByRole('heading',{name:'Same Rider · INR'})).toBeVisible()
 expect(screen.getByRole('heading',{name:'Same Rider · USD'})).toBeVisible()
 expect(screen.getAllByText('Marked paid in Bazaarilla').length).toBeGreaterThan(1)
 expect(screen.getAllByText('Failed / requiring review').length).toBeGreaterThan(1)
 expect(screen.getByText(/lack F3-C external-evidence safeguards/)).toBeVisible()
 expect(screen.getByRole('button',{name:'Approve'})).toBeEnabled()
 expect(screen.queryByRole('button',{name:/bank|withdraw|request payout/i})).not.toBeInTheDocument()
})
