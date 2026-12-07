import {render,screen,within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {afterEach,expect,it,vi} from 'vitest'
import {OrderBilling} from '../components/OrderBilling'

const records=[
 {obligationId:10,type:'CREDIT_NOTE',status:'ISSUED',issuer:'QA Seller',documentId:20,number:'QA/0001',synthetic:true},
 {obligationId:11,type:'MERCHANDISE_INVOICE',status:'AWAITING_PARTICULARS',issuer:'QA Seller',documentId:null,number:null,synthetic:true},
]
afterEach(()=>vi.restoreAllMocks())

it('filters own-store documents and does not offer open or issuance for unresolved rows',async()=>{
 const fetchMock=vi.spyOn(globalThis,'fetch').mockResolvedValue(Response.json(records))
 const user=userEvent.setup()
 render(<OrderBilling orderId={7} storeId={2} token="operator-token"/>)
 expect(await screen.findByText(/Missing legal particulars/)).toBeVisible()
 const unresolved=screen.getByText(/Missing legal particulars/).closest('li')!
 expect(within(unresolved).queryByRole('button')).not.toBeInTheDocument()
 await user.selectOptions(screen.getByLabelText('Document type'),'CREDIT_NOTE')
 expect(screen.queryByText(/Missing legal particulars/)).not.toBeInTheDocument()
 expect(screen.queryByText('Reviewed synthetic issuance actions')).not.toBeInTheDocument()
 const [path,init]=fetchMock.mock.calls[0]
 expect(path).toBe('/api/store-operator/stores/2/orders/7/billing')
 expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer operator-token')
 expect(init?.credentials).toBe('omit')
})

it('keeps the issued credit note and its original invoice visible when the PDF is unavailable',async()=>{
 const doc={metadata:records[0],issuedOn:'2026-12-07',frozen:{legal:{issuer:{name:'QA Seller'},recipient:{name:'QA Customer'},currency:'INR',originalDocumentNumber:'QA/0000',originalIssuedOn:'2026-12-06'},totals:{gross:53.5,cgst:1.75},registrationLabel:'QA-SELLER',notice:'TEST',basis:'CONFIRMED_V42_REFUND'},lines:[]}
 vi.spyOn(globalThis,'fetch').mockImplementation(async (input)=>{
  const path=String(input)
  if(path.endsWith('/pdf'))return Response.json({}, {status:503})
  if(path.endsWith('/20'))return Response.json(doc)
  return Response.json(records)
 })
 const user=userEvent.setup()
 render(<OrderBilling orderId={7}/>)
 await user.click(await screen.findByRole('button',{name:'View document QA/0001'}))
 expect(await screen.findByText(/Original invoice QA\/0000/)).toBeVisible()
 await user.click(screen.getByRole('button',{name:'Retrieve PDF'}))
 expect(await screen.findByRole('alert')).toHaveTextContent('Retry without reissuing the document')
 expect(screen.getByText('INR 53.5')).toBeVisible()
 expect(screen.queryByRole('link',{name:'Download PDF'})).not.toBeInTheDocument()
})
