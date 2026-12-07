import { OriginalSupplyOrder } from '../components/OriginalSupplyOrder'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiRequest } from '../api/client'
import { Feedback } from '../components/Feedback'
import { statementMoney } from '../utils/statementMoney'

const endpoint = '/api/admin/payment-reconciliation'

const labels = {
  AWAITING_APPROVAL: 'Awaiting approval',
  INVESTIGATION: 'Needs investigation',
  APPROVED: 'Approved, awaiting submission',
  SUBMITTING: 'Submitting to provider',
  REFUND_PENDING: 'Refund pending at provider',
  REFUNDED: 'Refund confirmed',
  REFUND_FAILED: 'Refund failed',
  UNCERTAIN: 'Provider result uncertain',
}

type Status = keyof typeof labels
type Money = number
type Case = {
  id: number
  orderId: number
  orderNumber: string
  paymentReference: string
  providerOrderId: string
  providerPaymentId: string
  providerRefundId: string | null
  currency: string
  capturedAmount: Money
  previouslyRefundedAmount: Money
  previouslyPendingAmount: Money
  approvedAmount: Money | null
  remainingRefundableAmount: Money
  status: Status
  reason: string
  approvalReason: string | null
  approvedBy: number | null
  approvedAt: string | null
  failureReason: string | null
  createdAt: string
  updatedAt: string
}
type Dashboard = {
  cases: Case[]
  pendingCount: number
  hasNextPage: boolean
  outstanding: Array<{ currency: string; amount: Money; cases: number }>
}
type Details = {
  reconciliation: Case
  history: Array<{ status: Status; actorId: number | null; detail: string; createdAt: string }>
}

function message(error: unknown): string {
  if (error instanceof ApiError && error.status === 409) return 'This reconciliation case changed. Review its refreshed state.'
  if (error instanceof ApiError && error.status === 503) return 'Provider refund history is unavailable. Approval was not recorded.'
  return error instanceof Error ? error.message : 'Payment reconciliation could not be loaded.'
}

export function PaymentReconciliationPage() {
  const [supplyOrder,setSupplyOrder]=useState<number|null>(null)
  const [status, setStatus] = useState<Status | ''>('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [version, setVersion] = useState(0)
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [details, setDetails] = useState<Details | null>(null)
  const [reason, setReason] = useState('')
  const [working, setWorking] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const request = new AbortController()
    const params = new URLSearchParams({ page: String(page) })
    if (status) params.set('status', status)
    void apiRequest<Dashboard>(endpoint + '?' + params, { signal: request.signal })
      .then(value => { setDashboard(value); setLoadError('') })
      .catch((error: unknown) => { if (!request.signal.aborted) setLoadError(message(error)) })
    return () => request.abort()
  }, [status, page, version])

  useEffect(() => {
    if (selected === null) return
    const request = new AbortController()
    void apiRequest<Details>(endpoint + '/' + selected, { signal: request.signal })
      .then(setDetails)
      .catch((error: unknown) => { if (!request.signal.aborted) setActionError(message(error)) })
    return () => request.abort()
  }, [selected, version])

  async function update(action: 'approve' | 'refresh', event?: FormEvent) {
    event?.preventDefault()
    if (selected === null || working || (action === 'approve' && !reason.trim())) return
    setWorking(true)
    setActionError('')
    try {
      await apiRequest<Case>(endpoint + '/' + selected + '/' + action, {
        method: 'POST',
        body: action === 'approve' ? JSON.stringify({ reason: reason.trim() }) : undefined,
      })
      if (action === 'approve') setReason('')
    } catch (error) {
      setActionError(message(error))
    } finally {
      setVersion(value => value + 1)
      setWorking(false)
    }
  }

  const item = details?.reconciliation.id === selected ? details.reconciliation : null
  const money = (amount: Money) => statementMoney(amount, item?.currency ?? '')
  return <>
    <div className="page-heading">
      <div><h1>Payment Reconciliation</h1><p>Verified captures on cancelled orders and their refund obligations.</p></div>
      <button type="button" onClick={() => setVersion(value => value + 1)}>Refresh cases</button>
    </div>
    <label>Status <select value={status} onChange={event => { setStatus(event.target.value as Status | ''); setPage(0) }}>
      <option value="">All statuses</option>
      {Object.entries(labels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
    </select></label>
    {loadError && <Feedback kind="error" message={loadError} />}
    {!dashboard && !loadError && <p role="status">Loading payment reconciliation…</p>}
    {dashboard && <>
      <h2>Outstanding obligations</h2>
      <p>{dashboard.pendingCount} open cases</p>
      <ul>{dashboard.outstanding.map(total => <li key={total.currency}>
        {statementMoney(total.amount, total.currency)} across {total.cases} cases
      </li>)}</ul>
      <h2>Cases</h2>
      {!dashboard.cases.length ? <p>No cases match this status.</p> : <table>
        <thead><tr><th>Order</th><th>Payment</th><th>Captured amount</th><th>Refund status</th><th>Case</th></tr></thead>
        <tbody>{dashboard.cases.map(row => <tr key={row.id}>
          <td>{row.orderNumber} (Cancelled)</td><td>{row.paymentReference}</td>
          <td>{statementMoney(row.capturedAmount, row.currency)}</td><td>{labels[row.status]}</td>
          <td><button type="button" aria-label={'Review ' + row.orderNumber} disabled={working} onClick={() => {
            setSelected(row.id); setReason(''); setActionError(''); setVersion(value => value + 1)
          }}>Review</button></td>
        </tr>)}</tbody>
      </table>}
      <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous page</button>{' '}
      <button type="button" disabled={!dashboard.hasNextPage} onClick={() => setPage(value => value + 1)}>Next page</button>
    </>}
    {actionError && <Feedback kind="error" message={actionError} />}
    {item && <section aria-label="Selected reconciliation case">
      <h2>{item.orderNumber} · {labels[item.status]}</h2>
      <dl>
        <dt>Order status</dt><dd>Cancelled</dd>
        <dt>Payment reference</dt><dd>{item.paymentReference}</dd>
        <dt>Provider order</dt><dd>{item.providerOrderId}</dd>
        <dt>Provider capture</dt><dd>{item.providerPaymentId}</dd>
        <dt>Captured amount</dt><dd>{money(item.capturedAmount)}</dd>
        <dt>Previously refunded</dt><dd>{money(item.previouslyRefundedAmount)}</dd>
        <dt>Previously pending</dt><dd>{money(item.previouslyPendingAmount)}</dd>
        <dt>Remaining refundable</dt><dd>{money(item.remainingRefundableAmount)}</dd>
        {item.approvedAmount !== null && <><dt>Approved amount</dt><dd>{money(item.approvedAmount)}</dd></>}
        <dt>Reason</dt><dd>{item.reason.replaceAll('_', ' ').toLowerCase()}</dd>
        {item.approvalReason && <><dt>Approval reason</dt><dd>{item.approvalReason} · Admin {item.approvedBy}</dd></>}
        {item.providerRefundId && <><dt>Provider refund reference</dt><dd>{item.providerRefundId}</dd></>}
      </dl>
      {item.failureReason && <Feedback kind="error" message={item.failureReason} />}
      {item.status === 'AWAITING_APPROVAL' && <form onSubmit={event => { void update('approve', event) }}>
        <label>Approval reason <textarea required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
        <button type="submit" disabled={working || !reason.trim()}>Approve refund</button>
      </form>}
      {['SUBMITTING', 'REFUND_PENDING', 'UNCERTAIN'].includes(item.status) &&
        <button type="button" disabled={working} onClick={() => { void update('refresh') }}>Check provider evidence</button>}
      <button type="button" onClick={()=>setSupplyOrder(v=>v===item.orderId?null:item.orderId)}>
        {supplyOrder===item.orderId?'Hide original supply records':'View original supply records'}
      </button>
      {supplyOrder===item.orderId&&<OriginalSupplyOrder key={item.orderId} orderId={item.orderId} currency={item.currency}/>}
      <h3>Audit history</h3>
      <ol>{details?.history.map((entry, index) => <li key={entry.createdAt + index}>
        {new Date(entry.createdAt).toLocaleString()} · {labels[entry.status]} · {entry.detail}
        {entry.actorId !== null && ' · Admin ' + entry.actorId}
      </li>)}</ol>
    </section>}
  </>
}
