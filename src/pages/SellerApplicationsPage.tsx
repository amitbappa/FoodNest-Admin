import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { adminSellerApplicationsApi } from '../api/sellerApplicationsApi'
import { Feedback } from '../components/Feedback'
import { Pagination } from '../components/Pagination'
import type { SellerApplicationPage, SellerApplicationStatus } from '../types/seller'
import { dateTime, labelEnum } from '../utils/format'

export function SellerApplicationsPage() {
  const navigate = useNavigate(); const [page, setPage] = useState(0); const [status, setStatus] = useState<SellerApplicationStatus | ''>(''); const [search, setSearch] = useState('')
  const [data, setData] = useState<SellerApplicationPage | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  const load = useCallback(() => { setLoading(true); setError(''); void adminSellerApplicationsApi.list(page, status || undefined, search || undefined).then(setData).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Seller applications could not be loaded')).finally(() => setLoading(false)) }, [page, status, search])
  // Reload when authoritative filters change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load])
  return <><div className="page-heading"><div><h1>Seller applications</h1><p>Review applications and grant Store access through an audited approval.</p></div></div>{error && <Feedback kind="error" message={error} />}
    <form className="filters" onSubmit={(event) => { event.preventDefault(); setPage(0); setSearch(new FormData(event.currentTarget).get('search')?.toString().trim() ?? '') }}><input name="search" aria-label="Search seller applications" defaultValue={search} placeholder="Applicant or business" /><button>Search</button><select aria-label="Application status" value={status} onChange={(event) => { setPage(0); setStatus(event.target.value as SellerApplicationStatus | '') }}><option value="">All statuses</option>{['DRAFT','SUBMITTED','UNDER_REVIEW','APPROVED','REJECTED','WITHDRAWN'].map((value) => <option key={value} value={value}>{labelEnum(value)}</option>)}</select></form>
    {loading ? <p>Loading seller applications…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Applicant</th><th>Business</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.content.map((application) => <tr key={application.id}><td><strong>{application.applicantName}</strong><small>{application.applicantEmail}</small></td><td>{application.proposedStoreName ?? 'Draft'}</td><td>{dateTime(application.submittedAt)}</td><td>{labelEnum(application.status)}</td><td><button className="link-button" onClick={() => navigate(`/seller-applications/${application.id}`)}>Review</button></td></tr>)}</tbody></table></div> : <div className="empty">No seller applications match these filters.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}</>
}
