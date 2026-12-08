import {useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {OrderBilling} from '../components/OrderBilling'

export function BillingDocumentsPage(){
 const [params]=useSearchParams()
 const initial=Number(params.get('order'))
 const [order,setOrder]=useState<number|null>(Number.isSafeInteger(initial)&&initial>0?initial:null)
 const ref=order===initial?params.get('refund')??undefined:undefined
 const refund=ref&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(ref)?ref:undefined
 return <><h1>Billing Documents</h1><p>Find documents by original order ID, then filter by document type, number, issuer or status.</p>
  <form onSubmit={event=>{event.preventDefault();const id=Number(new FormData(event.currentTarget).get('order'));if(Number.isSafeInteger(id)&&id>0)setOrder(id)}}>
   <label>Order ID <input name="order" type="number" min="1" defaultValue={order??undefined} required/></label><button type="submit">Find documents</button>
  </form>
  {order!==null&&<OrderBilling key={order} orderId={order} showReview refund={refund}/>}
 </>
}
