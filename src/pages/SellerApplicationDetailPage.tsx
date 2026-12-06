import { CompliancePanel } from '../components/CompliancePanel'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { adminSellerApplicationsApi } from '../api/sellerApplicationsApi'
import { Feedback } from '../components/Feedback'
import type { SellerApplication } from '../types/seller'
import { dateTime, labelEnum } from '../utils/format'

export function SellerApplicationDetailPage() {
  const id = Number(useParams().applicationId); const [application, setApplication] = useState<SellerApplication | null>(null); const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false); const [reason, setReason] = useState(''); const [error, setError] = useState(''); const [message, setMessage] = useState('')
  const load = useCallback(() => { setLoading(true); setError(''); void adminSellerApplicationsApi.get(id).then(setApplication).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Application could not be loaded')).finally(() => setLoading(false)) }, [id])
  useEffect(load, [load])
  const act = async (action: 'review' | 'approve' | 'reject') => { if (!application || busy) return; if (action === 'reject' && !reason.trim()) { setError('A rejection reason is required.'); return }
    if (action === 'approve' && !window.confirm(`Approve ${application.proposedStoreName} and create a Store Manager membership?`)) return
    setBusy(true); setError(''); setMessage(''); try { const updated = action === 'review' ? await adminSellerApplicationsApi.review(application) : action === 'approve' ? await adminSellerApplicationsApi.approve(application) : await adminSellerApplicationsApi.reject(application, reason.trim()); setApplication(updated); setMessage(action === 'approve' ? 'Application approved and Store access created.' : action === 'reject' ? 'Application rejected.' : 'Review started.'); if (action === 'reject') setReason('') }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Application could not be updated') } finally { setBusy(false) }
  }
  if (loading) return <p>Loading seller application…</p>
  if (!application) return <div className="empty">Seller application unavailable.</div>
  return <><div className="page-heading"><div><h1>{application.proposedStoreName ?? 'Seller application'}</h1><p>{application.applicantName} · {application.applicantEmail}</p></div><Link className="button-link secondary" to="/seller-applications">Back to applications</Link></div>{error && <Feedback kind="error" message={error} />}{message && <Feedback message={message} />}
    <section className="detail-grid"><div><h2>Decision</h2><dl><dt>Status</dt><dd>{labelEnum(application.status)}</dd><dt>Submitted</dt><dd>{dateTime(application.submittedAt)}</dd><dt>Reviewed</dt><dd>{dateTime(application.reviewedAt)}</dd>{application.rejectionReason && <><dt>Rejection reason</dt><dd>{application.rejectionReason}</dd></>}</dl></div><div><h2>Business</h2><dl><dt>Type</dt><dd>{labelEnum(application.proposedStoreType ?? '')}</dd><dt>Email</dt><dd>{application.businessEmail}</dd><dt>Phone</dt><dd>{application.businessPhone}</dd><dt>Currency</dt><dd>{application.requestedCurrency}</dd></dl></div><div><h2>Address</h2><address>{application.addressLine1}{application.addressLine2 && <><br />{application.addressLine2}</>}<br />{application.city}, {application.state} {application.postalCode}<br />{application.country}</address><p>{application.description || 'No description provided.'}</p></div></section>
    {application.status === 'SUBMITTED' && <section className="section-card"><h2>Review</h2><button disabled={busy} onClick={() => void act('review')}>{busy ? 'Updating…' : 'Start review'}</button></section>}
    {application.status === 'UNDER_REVIEW' && <section className="section-card"><h2>Final decision</h2><p>Approval atomically creates a temporarily unavailable Store and active Store Manager membership.</p><div className="field"><label htmlFor="rejection-reason">Rejection reason</label><textarea id="rejection-reason" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></div><div className="form-actions"><button disabled={busy} onClick={() => void act('approve')}>Approve</button><button className="danger" disabled={busy || !reason.trim()} onClick={() => void act('reject')}>Reject</button></div></section>}
    {application.status === 'APPROVED' && <section className="section-card"><h2>Created Store</h2><p><Link to={`/stores/${application.createdStoreId}`}>{application.createdStoreCode}</Link> · {labelEnum(application.createdStoreStatus ?? '')}</p><p>The applicant is now an active Store Manager. Existing membership controls remain authoritative.</p></section>}
    {application.commercialBusinessId && <CompliancePanel type="BUSINESS" id={application.commercialBusinessId} title="Applicant legal business"/>}
    <section className="section-card"><h2>Audit history</h2><ol className="timeline">{application.history.map((item) => <li key={item.id}><strong>{labelEnum(item.toStatus)}</strong><span>{item.actorType === 'ADMIN' ? 'Admin' : 'Applicant'} · {dateTime(item.createdAt)}</span>{item.reason && <p>{item.reason}</p>}</li>)}</ol></section>
  </>
}
