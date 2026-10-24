import type { CashCurrencyStatus, RiderCashReconciliation as Cash } from '../types/riderFinancialStatement'
import { statementMoney } from '../utils/statementMoney'

function Collections({ rows }: { rows: CashCurrencyStatus[] }) {
  return rows.length ? rows.map(c => <p key={`${c.currency}-${c.status}`}>
    {c.currency} · {c.status}: recorded {statementMoney(c.recordedAmount,c.currency)};
    {' '}consistent recorded collection {statementMoney(c.consistentRecordedAmount,c.currency)};
    {' '}{c.inconsistentRecordCount} of {c.recordCount} record(s) require review.
  </p>) : <p>No recorded collections in this scope.</p>
}
export function RiderCashReconciliation({ cash }: { cash?: Cash | null }) {
  if (!cash) return <p role="status">Cash reconciliation diagnostics unavailable. No verified remittance balance is inferred.</p>
  return <section aria-label="COD reconciliation diagnostics"><h4>COD reconciliation diagnostics</h4>
    <p>Customer custody is separate from compensation. Consistent records are correlated bookkeeping, not physical cash or receipt verification. No remittance deduction, shortage liability or automatic offset is calculated.</p>
    <h5>Selected period collections</h5><Collections rows={cash.periodCollections}/>
    <h5>All recorded periods — collection history</h5><Collections rows={cash.lifetimeCollections}/>
    <p>{cash.collectionExceptionCount} collection record(s) require review.</p>
    <ul>{cash.collectionExceptions.map(c=><li key={c.collectionId}>Collection {c.collectionId}, order {c.orderId}: {c.reasons.map(x=>x.replaceAll('_',' ')).join('; ')}</li>)}</ul>
    {cash.collectionExceptionsTruncated && <p>Latest 40 collection exceptions shown; counts cover all recorded periods.</p>}
    <p>{cash.remittanceRecordCount} unverified remittance record(s); {cash.overlappingRemittanceCount} have potentially overlapping date periods. Currency and receipt allocation are not established.</p>
    {cash.remittanceRecords.map(c=><p key={c.id}>Remittance {c.id}: {c.periodStart} – {c.periodEnd}, {c.status}. Recorded collected {c.recordedCollected}; remitted {c.recordedRemitted}; difference {c.recordedDifference} (currency unqualified; not cash due). {c.warnings.map(x=>x.replaceAll('_',' ')).join('; ')}</p>)}
    {cash.remittanceHistoryTruncated && <p>Latest 20 remittance records shown; counts cover all recorded periods.</p>}
    <p>Rider payout execution is unavailable. Existing internal settlement flags are not verified bank evidence.</p>
  </section>
}
