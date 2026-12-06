import { SellerBusinessIntake } from '../components/CompliancePanel'
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { sellerApplicationsApi } from '../api/sellerApplicationsApi'
import { useSellerAuth } from '../auth/SellerAuthContext'
import { Feedback } from '../components/Feedback'
import { dateTime, labelEnum } from '../utils/format'
import type { SellerApplication, SellerApplicationDraft, SellerStoreType } from '../types/seller'

const empty: SellerApplicationDraft = { proposedStoreName: '', proposedStoreType: 'RESTAURANT', businessEmail: '', businessPhone: '', addressLine1: '', addressLine2: null, city: '', state: '', postalCode: '', country: 'India', description: null, requestedCurrency: 'INR' }
const formOf = (application: SellerApplication): SellerApplicationDraft => ({
  proposedStoreName: application.proposedStoreName ?? '', proposedStoreType: application.proposedStoreType ?? 'RESTAURANT',
  businessEmail: application.businessEmail ?? '', businessPhone: application.businessPhone ?? '', addressLine1: application.addressLine1 ?? '',
  addressLine2: application.addressLine2, city: application.city ?? '', state: application.state ?? '', postalCode: application.postalCode ?? '',
  country: application.country ?? 'India', description: application.description, requestedCurrency: 'INR', expectedVersion: application.version, commercialBusinessId: application.commercialBusinessId,
})

export function SellerApplicationPage() {
  const { token } = useSellerAuth(); const bearer = token ?? ''
  const [application, setApplication] = useState<SellerApplication | null>(null); const [form, setForm] = useState<SellerApplicationDraft>(empty)
  const [businessId,setBusinessId]=useState<number|null>(null)
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('')
  const load = useCallback(() => { setLoading(true); setError(''); void sellerApplicationsApi.mine(bearer).then((page) => { const latest = page.content[0] ?? null; setApplication(latest); setForm(latest && ['DRAFT', 'REJECTED', 'WITHDRAWN'].includes(latest.status) ? formOf(latest) : empty) }).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Application could not be loaded')).finally(() => setLoading(false)) }, [bearer])
  useEffect(load, [load])
  const save = async (event: FormEvent) => { event.preventDefault(); setBusy(true); setError(''); setMessage(''); try {
    const result = application?.status === 'DRAFT' ? await sellerApplicationsApi.update(bearer, application.id, { ...form, expectedVersion: application.version }) : await sellerApplicationsApi.create(bearer, { ...form, commercialBusinessId: businessId })
    setApplication(result); setForm(formOf(result)); setMessage('Draft saved.')
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'Draft could not be saved') } finally { setBusy(false) } }
  const act = async (action: 'submit' | 'withdraw') => { if (!application || busy) return; setBusy(true); setError(''); setMessage(''); try {
    const result = action === 'submit' ? await sellerApplicationsApi.submit(bearer, application) : await sellerApplicationsApi.withdraw(bearer, application)
    setApplication(result); setMessage(action === 'submit' ? 'Application submitted for review.' : 'Application withdrawn.')
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'Application could not be updated') } finally { setBusy(false) } }
  if (loading) return <p>Loading seller application…</p>
  const editable = !!businessId&&application?.status==='APPROVED' || !application || application.status === 'DRAFT' || application.status === 'REJECTED' || application.status === 'WITHDRAWN'
  const reapply = application?.status === 'REJECTED' || application?.status === 'WITHDRAWN'
  return <><div className="page-heading"><div><h1>Seller application</h1><p>Apply with your existing FoodNest identity. Store access is granted only after Admin approval.</p></div></div>
    {token && <SellerBusinessIntake token={token} choose={setBusinessId}/>}
    {error && <Feedback kind="error" message={error} />}{message && <Feedback message={message} />}
    {application && application.status !== 'DRAFT' && <section className="section-card"><h2>{labelEnum(application.status)}</h2>
      <p>{application.status === 'SUBMITTED' ? 'Submitted — awaiting review.' : application.status === 'UNDER_REVIEW' ? 'An administrator is reviewing your application.' : application.status === 'APPROVED' ? 'Approved for onboarding. New sales need separate commercial approval, even after opening the store.' : application.status === 'REJECTED' ? 'The application was not approved.' : 'This application was withdrawn.'}</p>
      {application.rejectionReason && <Feedback kind="error" message={`Reason: ${application.rejectionReason}`} />}
      {application.status === 'APPROVED' && <Link className="button-link" to="/store-operator/login">Open Store Operator portal</Link>}
      {(application.status === 'SUBMITTED' || application.status === 'UNDER_REVIEW') && <button className="danger-link" disabled={busy} onClick={() => void act('withdraw')}>Withdraw application</button>}
    </section>}
    {editable && <form className="section-card operator-form" onSubmit={(event) => void save(event)}><h2>{reapply ? 'Start a new application' : application ? 'Edit draft' : 'Start application'}</h2><div className="form-grid">
      <Field id="business-name" label="Store / business name *"><input id="business-name" maxLength={150} value={form.proposedStoreName} onChange={(e) => setForm({ ...form, proposedStoreName: e.target.value })} /></Field>
      <Field id="business-type" label="Store type *"><select id="business-type" value={form.proposedStoreType} onChange={(e) => setForm({ ...form, proposedStoreType: e.target.value as SellerStoreType })}><option value="RESTAURANT">Restaurant</option><option value="MARKET">Market</option><option value="GROCERY">Grocery</option><option value="MEAT_SHOP">Meat shop</option><option value="FISH_MARKET">Fish market</option></select></Field>
      <Field id="business-email" label="Business email *"><input id="business-email" type="email" maxLength={150} value={form.businessEmail} onChange={(e) => setForm({ ...form, businessEmail: e.target.value })} /></Field>
      <Field id="business-phone" label="Business phone *"><input id="business-phone" maxLength={20} value={form.businessPhone} onChange={(e) => setForm({ ...form, businessPhone: e.target.value })} /></Field>
      <Field id="address-one" label="Address *"><input id="address-one" maxLength={255} value={form.addressLine1} onChange={(e) => setForm({ ...form, addressLine1: e.target.value })} /></Field>
      <Field id="address-two" label="Address line 2"><input id="address-two" maxLength={255} value={form.addressLine2 ?? ''} onChange={(e) => setForm({ ...form, addressLine2: e.target.value || null })} /></Field>
      <Field id="city" label="City *"><input id="city" maxLength={100} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
      <Field id="state" label="State *"><input id="state" maxLength={100} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></Field>
      <Field id="postal" label="Postal code *"><input id="postal" maxLength={20} value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></Field>
      <Field id="country" label="Country *"><input id="country" maxLength={100} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></Field>
      <Field id="currency" label="Currency"><input id="currency" value="INR" readOnly /></Field>
      <div className="field full"><label htmlFor="description">Description</label><textarea id="description" maxLength={1000} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value || null })} /></div>
    </div><div className="form-actions"><button disabled={busy}>{busy ? 'Saving…' : 'Save draft'}</button>{application?.status === 'DRAFT' && <button type="button" disabled={busy} onClick={() => void act('submit')}>Submit for review</button>}</div></form>}
    {application && <section className="section-card"><h2>Application history</h2><ol className="timeline">{application.history.map((item) => <li key={item.id}><strong>{labelEnum(item.toStatus)}</strong><span>{item.actorType === 'ADMIN' ? 'Admin' : 'Applicant'} · {dateTime(item.createdAt)}</span>{item.reason && <p>{item.reason}</p>}</li>)}</ol></section>}
  </>
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <div className="field"><label htmlFor={id}>{label}</label>{children}</div>
}
