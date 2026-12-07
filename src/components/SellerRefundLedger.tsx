import type {SettlementEntry} from '../types/settlements'
import {labelEnum,money} from '../utils/format'

export function SellerRefundLedger({entries,reviewOutstanding}:{entries:SettlementEntry[];reviewOutstanding?:boolean}) {
 return <section aria-label="Seller refund adjustments and ledger">
   <h2>Seller refund adjustments and ledger</h2>
   {reviewOutstanding&&<p>Refund financial review outstanding. This is not an approved Seller deduction.</p>}
   <p>Only recorded Seller entries are shown. Customer refunds do not automatically reduce the Seller’s payable.</p>
   {!entries.length?<p>No Seller ledger entries recorded.</p>:<ul>{entries.map(e=><li key={e.id}>
     {labelEnum(e.entryType)} · {e.direction==='DEBIT'?'Debit':'Credit'} {money(e.amount,e.currency)} · {e.status==='PENDING'?'Pending — not settled':labelEnum(e.status)}
     {e.payoutBatchId&&' · Payout batch '+e.payoutBatchId}
   </li>)}</ul>}
 </section>
}
