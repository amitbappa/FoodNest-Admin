import {render,screen,waitFor} from '@testing-library/react'
import {describe,it,expect,vi,beforeEach} from 'vitest'
import {PlatformRevenuePage} from '../pages/PlatformRevenuePage'
const mock=vi.hoisted(()=>({financialReport:vi.fn()}))
vi.mock('../api/deliveryEconomicsApi',()=>({deliveryEconomicsApi:mock}))
const snapshot={currency:'INR',orderStatus:'CREATED',paymentStatus:'PENDING',paymentMethod:'RAZORPAY',calculationVersion:'E2F_U1_V1',deliveryOwner:'PLATFORM',recipient:'RIDER',paymentCollector:'BAZAARILLA',compensationResponsibility:'PLATFORM',orders:1,customerDeliveryFees:40,sellerMerchandise:500,sellerDelivery:0,sellerCommission:50,sellerNet:450,customerPlatformFees:10,deliveryGrossMargins:0,capturedServiceFees:10,subsidies:20,quotedContributionEstimate:50}
const report={scope:'ALL',recognition:'NOT_ESTABLISHED',snapshots:[snapshot],payments:[],sellerLedger:[],deliveryLedger:[],refunds:[],exceptions:[],warnings:[]}
beforeEach(()=>{mock.financialReport.mockReset().mockResolvedValue(report)})
describe('recorded financial component reporting',()=>{
 it('keeps unpaid/cancelled and currency buckets explicit rather than net revenue',async()=>{mock.financialReport.mockResolvedValue({...report,snapshots:[snapshot,{...snapshot,currency:'USD',orderStatus:'CANCELLED',paymentStatus:'SUCCESS'}]});render(<PlatformRevenuePage/>);expect(await screen.findByRole('region',{name:'INR CREATED PENDING snapshot'})).toBeVisible();expect(screen.getByRole('region',{name:'USD CANCELLED SUCCESS snapshot'})).toBeVisible();expect(screen.queryByText('Net platform revenue')).not.toBeInTheDocument();expect(screen.getAllByText(/Not recognized revenue/)).toHaveLength(2)})
 it('does not add customer refund, platform allocation and delivery responsibility',async()=>{mock.financialReport.mockResolvedValue({...report,refunds:[{currency:'INR',status:'SUCCEEDED',provider:'SANDBOX',count:1,customerTotal:140,sellerDebit:90,platformAttribution:50,deliveryComponent:40,platformPromotionReversal:0}],deliveryLedger:[{currency:'INR',recipient:'PLATFORM',component:'DELIVERY_REFUND_REVERSAL',status:'PENDING',count:1,signedAmount:-40,net:0,gross:0,fee:0}]});render(<PlatformRevenuePage/>);expect(await screen.findByText(/customer ₹140.00/)).toHaveTextContent('platform attribution ₹50.00');expect(screen.getByText(/Delivery responsibility is detail/)).toBeVisible();expect(screen.queryByText(/₹180.00/)).not.toBeInTheDocument()})
 it('qualifies payment states, COD, raw ledger PAID and refund fields',async()=>{mock.financialReport.mockResolvedValue({...report,payments:[{currency:'INR',method:'CASH_ON_DELIVERY',status:'PENDING',orderStatus:'CONFIRMED',count:1,recordedAmount:220,recordedRefundAmount:0}]});render(<PlatformRevenuePage/>);expect(await screen.findByText(/CASH_ON_DELIVERY PENDING/)).toHaveTextContent('not confirmed collection');expect(screen.getByText(/PAID means internally recorded/)).toBeVisible()})
 it('shows unresolved correlation without offering financial actions',async()=>{mock.financialReport.mockResolvedValue({...report,exceptions:[{reason:'FULL_REFUND_PENDING_WITHOUT_REFERENCE',count:1}]});render(<PlatformRevenuePage/>);expect(await screen.findByRole('alert')).toHaveTextContent('FULL REFUND PENDING WITHOUT REFERENCE');expect(screen.queryByRole('button')).not.toBeInTheDocument()})
 it('does not replace a failed report with an unsafe legacy scalar',async()=>{mock.financialReport.mockRejectedValue(new Error('synthetic unavailable'));render(<PlatformRevenuePage/>);expect(await screen.findByRole('alert')).toHaveTextContent('synthetic unavailable');expect(screen.queryByText(/Quoted contribution estimate:/)).not.toBeInTheDocument()})
 it('ignores asynchronous response after page navigation',async()=>{let resolve!:(value:typeof report)=>void;mock.financialReport.mockReturnValue(new Promise(r=>{resolve=r}));const {unmount}=render(<PlatformRevenuePage/>);unmount();resolve(report);await waitFor(()=>expect(screen.queryByText(/Quoted contribution estimate:/)).not.toBeInTheDocument())})
})

it('presents the synthetic supply bucket without adding subsidy or treating tax as revenue',async()=>{
 mock.financialReport.mockResolvedValue({...report,supplySnapshots:[{
  currency:'INR',orderStatus:'CONFIRMED',paymentStatus:'SUCCESS',paymentMethod:'SANDBOX',deliveryOwner:'PLATFORM',orders:1,
  customerPayable:135.70,platformFeeRevenue:10,commissionRevenue:10,deliveryRevenue:27,ecoTax:5,platformTax:5.70,sellerTax:0,providerTax:0,
  sellerPayable:88,riderPayable:50,agencyPayable:0,deliveryCompensation:50,platformPromotion:10,subsidy:23,platformContribution:-13,
 }]})
 render(<PlatformRevenuePage/>)
 const value=async(label:string)=>(await screen.findByText(label)).nextElementSibling
 expect(await value('Customer transaction value')).toHaveTextContent('₹135.70')
 expect(await value('Seller payable')).toHaveTextContent('₹88.00')
 expect(await value('Rider payable')).toHaveTextContent('₹50.00')
 expect(await value('ECO tax liability')).toHaveTextContent('₹5.00')
 expect(await value('Platform service tax liability')).toHaveTextContent('₹5.70')
 expect(await value('Platform contribution before other expenses')).toHaveTextContent('-₹13.00')
})
