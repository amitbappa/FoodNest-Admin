import { RiderCashReconciliation } from './RiderCashReconciliation'
import { statementMoney } from '../utils/statementMoney'
import type { RiderCurrencyTotals, RiderFinancialStatement as Statement } from '../types/riderFinancialStatement'
import { settlementStatusLabels } from '../types/riderFinancialStatement'
import { dateTime } from '../utils/format'

export function RiderCurrencyStatement({ totals }: { totals: RiderCurrencyTotals }) {
  return <section aria-label={`${totals.currency} recorded delivery statement`}><h4>{totals.currency} · Recorded delivery earnings</h4><dl>
    <dt>Gross delivery earnings</dt><dd>{statementMoney(totals.grossDeliveryEarnings, totals.currency)}</dd>
    <dt>Captured service-fee deductions</dt><dd>{statementMoney(totals.capturedServiceFees, totals.currency)}</dd>
    <dt>Recorded net earned (all statuses)</dt><dd>{statementMoney(totals.recordedNetDeliveryEarnings, totals.currency)}</dd>
    {Object.entries(settlementStatusLabels).map(([status, label]) => <div key={status}><dt>{label}</dt><dd>{statementMoney(totals.netByStatus[status as keyof typeof settlementStatusLabels] ?? 0, totals.currency)}</dd></div>)}
  </dl><small>Internal records only. PAID is not bank-verified; approved, processing and failed amounts are not withdrawal balances. Reversed amounts are shown separately in the partition.</small></section>
}
export function RiderFinancialStatement({ statement }: { statement?: Statement | null }) {
  if (!statement) return <p role="status">Canonical financial statement unavailable. Legacy earnings and cash summaries are not a verified net balance.</p>
  return <section><h3>{statement.period} financial statement</h3><p>{dateTime(statement.fromInclusive)} – {dateTime(statement.toExclusive)} (Asia/Kolkata; end exclusive)</p>
    {statement.currencies.length ? statement.currencies.map(t => <RiderCurrencyStatement key={`${t.riderId}-${t.currency}`} totals={t} />) : <p>No reconciled delivery entries for this period.</p>}
    {statement.exceptionCount > 0 && <div role="alert"><p>{statement.exceptionCount} reconciliation exception(s); excluded from canonical totals.</p><ul>{statement.exceptions.map((e,i) => <li key={`${e.settlementId}-${e.assignmentId}-${e.reason}-${i}`}>{e.reason.replaceAll('_',' ')}</li>)}</ul></div>}
    <h4>Delivery-level records</h4>{statement.entries.map(e => <p key={e.id}>Order {e.orderId} · {statementMoney(e.gross,e.currency)} gross / {statementMoney(e.capturedFee,e.currency)} captured fee / {statementMoney(e.net,e.currency)} net · {settlementStatusLabels[e.status as keyof typeof settlementStatusLabels] ?? e.status} · {e.reconciliation.replaceAll('_',' ')}{e.internallyMarkedPaidAt ? ` · Internally marked ${dateTime(e.internallyMarkedPaidAt)}` : ''}</p>)}
    {statement.historyTruncated && <p>Showing the latest 50 delivery records; totals cover the full period.</p>}
    <h4>Separate legacy payout history (uncorrelated; latest 20, all periods)</h4>{statement.legacyPayouts.length ? statement.legacyPayouts.map(p => <p key={p.id}>Legacy payout {p.id} · {statementMoney(p.amount,p.currency)} · {p.status} (internally recorded; not bank-verified) · Reference: {p.reference || 'not recorded'} · {dateTime(p.processedAt)}</p>) : <p>No recorded legacy payouts.</p>}
    <h4>Customer COD cash custody — separate from compensation</h4>{statement.cashCollections.length ? statement.cashCollections.map(c => <p key={`${c.currency}-${c.status}`}>{c.currency} · {c.status}: {statementMoney(c.recordedAmount,c.currency)} recorded customer cash; not Rider income.</p>) : <p>No recorded cash collections for this period.</p>}
    <h4>Unverified remittance records (latest 20, all periods; currency/collection linkage unavailable)</h4>{statement.unverifiedCashRecords.map(c => <p key={c.id}>{c.status} · Recorded collected {c.recordedCollected}; recorded remitted {c.recordedRemitted}; reference {c.reference || 'not recorded'}. Not deducted from custody or compensation.</p>)}
    <RiderCashReconciliation cash={statement.cashReconciliation}/>
    {statement.warnings.map(w => <p key={w}><small>{w}</small></p>)}
  </section>
}
