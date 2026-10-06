import { useCallback, useEffect, useState } from 'react'
import { ridersApi } from '../api/deliveryApi'
import { deliveryEconomicsApi } from '../api/deliveryEconomicsApi'
import { storeMembershipsApi } from '../api/catalogApi'
import { Feedback } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import type { AdminUserLookup } from '../types/admin'
import type { AdminRiderDetail, RiderAccountStatus, RiderOfficeVerification, RiderPage, RiderProfile } from '../types/delivery'
import type { DeliveryProvider } from '../types/deliveryEconomics'

function CreateRider({ onClose, onSaved }: { onClose(): void; onSaved(): void }) {
  const [query, setQuery] = useState(''); const [users, setUsers] = useState<AdminUserLookup[]>([]); const [selected, setSelected] = useState<number | null>(null)
  const [displayName, setDisplayName] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const search = async () => { if (!query.trim()) return; setBusy(true); setError(''); try { setUsers(await storeMembershipsApi.searchUsers(query)); setSelected(null) } catch (failure) { setError(failure instanceof Error ? failure.message : 'Users could not be searched') } finally { setBusy(false) } }
  const save = async () => { if (!selected || !displayName.trim() || busy) return; setBusy(true); setError(''); try { await ridersApi.create(selected, displayName.trim()); onSaved() } catch (failure) { setError(failure instanceof Error ? failure.message : 'Rider could not be created') } finally { setBusy(false) } }
  return <Modal title="Create Rider application" onClose={onClose}><p>This creates a pending Rider profile. Office verification and final approval are separate authorized actions.</p>
    <div className="field"><label htmlFor="rider-user-search">User email, name, or ID</label><div className="actions"><input id="rider-user-search" value={query} onChange={(event) => setQuery(event.target.value)} /><button type="button" className="secondary" disabled={busy || !query.trim()} onClick={() => void search()}>Search</button></div></div>
    {users.length > 0 && <div className="field"><label htmlFor="rider-user">User</label><select id="rider-user" value={selected ?? ''} onChange={(event) => { const id = Number(event.target.value); setSelected(id || null); const user = users.find((item) => item.id === id); if (user) setDisplayName(user.name) }}><option value="">Choose a user</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></div>}
    <div className="field"><label htmlFor="rider-display-name">Rider display name</label><input id="rider-display-name" maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></div>
    {error && <Feedback kind="error" message={error} />}<div className="form-actions"><button className="secondary" type="button" onClick={onClose}>Cancel</button><button type="button" disabled={busy || !selected || !displayName.trim()} onClick={() => void save()}>{busy ? 'Saving…' : 'Create application'}</button></div>
  </Modal>
}

function RiderRow({ rider, onChanged, onError, onInspect }: { rider: RiderProfile; onChanged(): void; onError(message: string): void; onInspect(): void }) {
  const [busy, setBusy] = useState(false)
  const update = async (request: { active?: boolean; available?: boolean }) => { setBusy(true); try { await ridersApi.update(rider.id, { ...request, expectedVersion: rider.version }); onChanged() } catch (failure) { onError(failure instanceof Error ? failure.message : 'Rider could not be updated') } finally { setBusy(false) } }
  const review = async (status: RiderAccountStatus) => { const reason = status === 'REJECTED' || status === 'SUSPENDED' ? window.prompt(`Reason for ${status.toLowerCase()} (required for rejection)`) ?? '' : ''; if (status === 'REJECTED' && !reason.trim()) return; if (!window.confirm(`${status.replace('_', ' ')} Rider ${rider.displayName}?`)) return; setBusy(true); try { await ridersApi.review(rider.id, status, rider.version, reason); onChanged() } catch (failure) { onError(failure instanceof Error ? failure.message : 'Rider status could not be updated') } finally { setBusy(false) } }
  return <tr><td><strong>{rider.displayName}</strong><small>{rider.riderCode} · {rider.email}</small><small>{rider.mobile}</small></td><td>{rider.accountStatus.replace('_', ' ')}</td><td>{rider.availabilityStatus.replace('_', ' ')}</td><td>{[rider.vehicleType, rider.vehicleNumber].filter(Boolean).join(' · ') || '—'}<small>KYC: {rider.kycStatus}</small></td><td className="actions">
    <button className="link-button" disabled={busy} onClick={onInspect}>Inspect</button>
    {rider.accountStatus === 'PENDING_VERIFICATION' && <><button className="link-button" disabled={busy || rider.officeVerification?.status !== 'VERIFIED'} title={rider.officeVerification?.status !== 'VERIFIED' ? 'Office verification must be completed first' : undefined} onClick={() => void review('ACTIVE')}>Approve</button><button className="danger-link" disabled={busy} onClick={() => void review('REJECTED')}>Reject</button></>}
    {rider.accountStatus === 'ACTIVE' && <button className="danger-link" disabled={busy} onClick={() => void review('SUSPENDED')}>Suspend</button>}
    {['SUSPENDED', 'INACTIVE', 'REJECTED'].includes(rider.accountStatus) && <button className="link-button" disabled={busy} onClick={() => void review('ACTIVE')}>Reactivate</button>}
    {rider.accountStatus === 'ACTIVE' && <button className="link-button" disabled={busy} onClick={() => void update({ available: !rider.available })}>{rider.available ? 'Mark offline' : 'Mark online'}</button>}
  </td></tr>
}

const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value)
const when = (value: string | null | undefined) => value ? new Date(value).toLocaleString() : '—'

const checks: { key: keyof RiderOfficeVerification; label: string; group: string }[] = [
  { key: 'physicallyPresent', label: 'Rider physically present', group: 'Identity' },
  { key: 'photoMatched', label: 'Profile photo matches Rider', group: 'Identity' },
  { key: 'identityVerified', label: 'Original identity document checked', group: 'Identity' },
  { key: 'mobileVerified', label: 'Mobile number confirmed', group: 'Identity' },
  { key: 'addressVerified', label: 'Address information checked', group: 'Identity' },
  { key: 'vehicleVerified', label: 'Vehicle physically checked, where applicable', group: 'Vehicle' },
  { key: 'vehicleNumberVerified', label: 'Vehicle number matches submitted details', group: 'Vehicle' },
  { key: 'licenceVerified', label: 'Driving licence original checked, where applicable', group: 'Vehicle' },
  { key: 'vehicleDocumentVerified', label: 'Vehicle document original checked, where applicable', group: 'Vehicle' },
  { key: 'emergencyContactVerified', label: 'Emergency contact confirmed', group: 'Other' },
]

function OfficeVerification({ rider, onApproved }: { rider: RiderProfile; onApproved(): void }) {
  const [value, setValue] = useState<RiderOfficeVerification | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const load = useCallback(() => { void ridersApi.verification(rider.id).then(setValue).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Office verification could not be loaded')) }, [rider.id])
  useEffect(load, [load])
  const run = async (operation: () => Promise<RiderOfficeVerification>) => { setBusy(true); setError(''); try { setValue(await operation()) } catch (failure) { const message = failure instanceof Error ? failure.message : 'Verification could not be updated'; setError(message); if (/changed|conflict/i.test(message)) load() } finally { setBusy(false) } }
  const setCheck = (key: keyof RiderOfficeVerification, checked: boolean) => setValue((current) => current ? { ...current, [key]: checked } : current)
  if (!value) return <section><h3>Office Verification</h3>{error ? <Feedback kind="error" message={error} /> : <p>Loading verification…</p>}</section>
  const savePayload = { expectedVersion: value.version, ...Object.fromEntries(checks.map(({ key }) => [key, value[key]])), remarks: value.remarks }
  const decide = (kind: 'correction' | 'failed') => { const reason = window.prompt(kind === 'correction' ? 'Correction reason shown to the Rider' : 'Safe failure reason shown to the Rider')?.trim(); if (!reason) return; void run(() => kind === 'correction' ? ridersApi.requestCorrection(rider.id, value.version, reason, value.remarks ?? undefined) : ridersApi.failVerification(rider.id, value.version, reason, value.remarks ?? undefined)) }
  const approve = async () => { setBusy(true); setError(''); try { const latest = await ridersApi.detail(rider.id); await ridersApi.review(rider.id, 'ACTIVE', latest.profile.version); onApproved() } catch (failure) { setError(failure instanceof Error ? failure.message : 'Rider could not be approved') } finally { setBusy(false) } }
  return <section><h3>Office Verification</h3><p><strong>Status: {value.status.replaceAll('_', ' ')}</strong></p>
    {error && <Feedback kind="error" message={error} />}
    <dl><dt>Application</dt><dd>{rider.accountStatus}</dd><dt>Rider ID</dt><dd>{rider.riderCode}</dd><dt>Contact</dt><dd>{rider.mobile ?? '—'} · {rider.email}</dd><dt>Address</dt><dd>{rider.residentialAddress ?? '—'}</dd><dt>Emergency contact</dt><dd>{rider.emergencyContact ?? '—'}</dd><dt>Vehicle</dt><dd>{rider.vehicleType ?? '—'} · {rider.vehicleNumber ?? '—'}</dd><dt>Driving licence</dt><dd>{rider.drivingLicenceNumber ?? 'Not submitted'}</dd><dt>Identity metadata</dt><dd>{rider.identityDocumentType ? `${rider.identityDocumentType} · ending ${rider.identityDocumentLastFour ?? '—'}` : 'Not submitted'}</dd><dt>KYC</dt><dd>{rider.kycStatus}</dd><dt>Started by</dt><dd>{value.startedByEmail ?? '—'} · {when(value.startedAt)}</dd><dt>Completed by</dt><dd>{value.completedByEmail ?? '—'} · {when(value.completedAt)}</dd></dl>
    {['IN_PROGRESS'].includes(value.status) && <>{['Identity', 'Vehicle', 'Other'].map((group) => <fieldset key={group}><legend>{group}</legend>{checks.filter((item) => item.group === group).map((item) => <label key={item.key as string} style={{ display: 'block' }}><input type="checkbox" checked={Boolean(value[item.key])} onChange={(event) => setCheck(item.key, event.target.checked)} /> {item.label}</label>)}</fieldset>)}
      <div className="field"><label htmlFor="verification-remarks">Internal remarks</label><textarea id="verification-remarks" maxLength={1000} value={value.remarks ?? ''} onChange={(event) => setValue({ ...value, remarks: event.target.value })} /></div></>}
    <div className="form-actions">
      {['NOT_STARTED', 'WAITING_FOR_RIDER', 'NEEDS_CORRECTION'].includes(value.status) && <button disabled={busy} onClick={() => void run(() => ridersApi.startVerification(rider.id, value.version))}>Start Verification</button>}
      {value.status === 'IN_PROGRESS' && <><button className="secondary" disabled={busy} onClick={() => void run(() => ridersApi.saveVerification(rider.id, savePayload))}>Save Progress</button><button className="secondary" disabled={busy} onClick={() => decide('correction')}>Request Correction</button><button disabled={busy} onClick={() => void run(() => ridersApi.verifyOffice(rider.id, value.version, value.remarks ?? undefined))}>Mark Verified</button><button className="danger-link" disabled={busy} onClick={() => decide('failed')}>Mark Failed</button></>}
      {value.status === 'VERIFIED' && rider.accountStatus === 'PENDING_VERIFICATION' && <button disabled={busy} onClick={() => void approve()}>Approve Rider</button>}
    </div>
  </section>
}

function RiderDetail({ riderId, onClose }: { riderId: number; onClose(): void }) {
  const [detail, setDetail] = useState<AdminRiderDetail | null>(null); const [error, setError] = useState('')
  const [providers,setProviders]=useState<DeliveryProvider[]>([]);const [providerId,setProviderId]=useState(0);const [providerReason,setProviderReason]=useState('');const [providerBusy,setProviderBusy]=useState(false)
  useEffect(() => { void ridersApi.detail(riderId).then(value=>{setDetail(value);setProviderId(value.profile.deliveryProviderId??0)}).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Rider detail could not be loaded'));void deliveryEconomicsApi.providers().then(setProviders).catch(()=>setProviders([])) }, [riderId])
  const changeProvider=async()=>{if(!providerId||!providerReason.trim())return;setProviderBusy(true);setError('');try{await deliveryEconomicsApi.assignRiderProvider(riderId,providerId,providerReason.trim());const value=await ridersApi.detail(riderId);setDetail(value);setProviderId(value.profile.deliveryProviderId??0);setProviderReason('')}catch(failure){setError(failure instanceof Error?failure.message:'Rider provider could not be changed')}finally{setProviderBusy(false)}}
  return <Modal title="Rider operations detail" onClose={onClose}>{error && <Feedback kind="error" message={error} />}{!detail ? <p>Loading Rider detail…</p> : <>
    <div className="detail-grid"><div><h3>{detail.profile.displayName}</h3><dl><dt>Rider ID</dt><dd>{detail.profile.riderCode}</dd><dt>Contact</dt><dd>{detail.profile.mobile}<br />{detail.profile.email}</dd><dt>Status</dt><dd>{detail.profile.accountStatus}</dd><dt>Availability</dt><dd>{detail.profile.availabilityStatus}</dd><dt>Vehicle</dt><dd>{detail.profile.vehicleType} · {detail.profile.vehicleNumber}</dd><dt>KYC</dt><dd>{detail.profile.kycStatus}</dd></dl></div>
      <div><h3>Current operation</h3>{detail.activeDelivery ? <dl><dt>Order</dt><dd>{detail.activeDelivery.orderNumber}</dd><dt>Status</dt><dd>{detail.activeDelivery.status}</dd><dt>Store</dt><dd>{detail.activeDelivery.storeName}</dd><dt>Assigned</dt><dd>{when(detail.activeDelivery.assignedAt)}</dd></dl> : <p>No active delivery.</p>}
      {detail.latestLocation ? <p><strong>{detail.latestLocation.stale ? 'Stale location' : 'Live location'}</strong><br />{detail.latestLocation.latitude}, {detail.latestLocation.longitude}<br /><small>Captured {when(detail.latestLocation.capturedAt)} · ±{detail.latestLocation.accuracy}m</small><br /><a href={`https://www.google.com/maps?q=${detail.latestLocation.latitude},${detail.latestLocation.longitude}`} target="_blank" rel="noreferrer">Open live position on map</a></p> : <p className="muted">No active location update.</p>}</div>
      <div><h3>Month finances</h3><dl><dt>Earnings</dt><dd>{money(detail.money.totalEarnings)}</dd><dt>COD collected</dt><dd>{money(detail.money.cashCollected)}</dd><dt>Cash settled</dt><dd>{money(detail.money.cashSettled)}</dd><dt>Cash outstanding</dt><dd>{money(detail.money.cashOutstanding)}</dd><dt>Payout</dt><dd>{detail.money.payoutStatus ?? '—'}</dd></dl><small>COD custody and Rider earnings are reported separately.</small></div></div>
    {detail.profile.deliveryProviderId!=null&&<section><h3>Delivery provider</h3><p>Current: <strong>{detail.profile.deliveryProviderName}</strong> · {detail.profile.deliveryProviderType}</p><div className="form-grid"><div className="field"><label htmlFor="rider-provider">Authorized provider</label><select id="rider-provider" value={providerId} onChange={e=>setProviderId(Number(e.target.value))}>{providers.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{p.name} · {p.providerType}</option>)}</select></div><div className="field"><label htmlFor="rider-provider-reason">Mandatory audit reason</label><input id="rider-provider-reason" value={providerReason} onChange={e=>setProviderReason(e.target.value)}/></div></div><button disabled={providerBusy||!providerReason.trim()||providerId===detail.profile.deliveryProviderId} onClick={()=>void changeProvider()}>Change Rider provider</button><p><small>An active delivery must finish before provider membership changes.</small></p></section>}
    <OfficeVerification rider={detail.profile} onApproved={onClose} />
    <h3>Recent deliveries</h3>{detail.recentDeliveries.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Store</th><th>Status</th><th>Assigned</th><th>COD</th></tr></thead><tbody>{detail.recentDeliveries.map((delivery) => <tr key={delivery.id}><td>{delivery.orderNumber}</td><td>{delivery.storeName}</td><td>{delivery.status}</td><td>{when(delivery.assignedAt)}</td><td>{delivery.paymentMethod === 'CASH_ON_DELIVERY' ? money(delivery.paymentAmount ?? 0) : 'Prepaid'}</td></tr>)}</tbody></table></div> : <p>No deliveries.</p>}
    <div className="detail-grid" style={{ marginTop: '1rem' }}><div><h3>Cash settlements</h3><p>{detail.settlements.length ? `${detail.settlements.length} recent settlement record(s)` : 'No settlements.'}</p></div><div><h3>Payouts</h3><p>{detail.payouts.length ? `${detail.payouts.length} recent payout record(s)` : 'No payouts.'}</p></div><div><h3>Issues</h3><p>{detail.issues.length ? `${detail.issues.length} issue(s) require review` : 'No Rider issues.'}</p></div></div>
  </>}</Modal>
}

export function RidersPage() {
  const [page, setPage] = useState(0); const [search, setSearch] = useState(''); const [data, setData] = useState<RiderPage | null>(null)
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [adding, setAdding] = useState(false)
  const [status, setStatus] = useState<RiderAccountStatus | ''>(''); const [inspectId, setInspectId] = useState<number | null>(null)
  const load = useCallback(() => { setLoading(true); setError(''); void ridersApi.list({ page, search: search || undefined }).then(setData).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Riders could not be loaded')).finally(() => setLoading(false)) }, [page, search])
  // The effect invokes the page loader when its externally controlled filters change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load])
  return <><div className="page-heading"><div><h1>Riders</h1><p>Verify Rider applications in person, approve access, and manage availability.</p></div><button onClick={() => setAdding(true)}>Create Rider application</button></div>
    {error && <Feedback kind="error" message={error} />}<form className="filters" onSubmit={(event) => { event.preventDefault(); setPage(0); setSearch(new FormData(event.currentTarget).get('search')?.toString().trim() ?? '') }}><input name="search" aria-label="Search Riders" defaultValue={search} placeholder="Name, Rider ID or email" /><select aria-label="Rider status" value={status} onChange={(event) => setStatus(event.target.value as RiderAccountStatus | '')}><option value="">All statuses</option>{['PENDING_VERIFICATION', 'ACTIVE', 'INACTIVE', 'SUSPENDED', 'REJECTED'].map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}</select><button>Search</button></form>
    {loading ? <p>Loading Riders…</p> : data?.content.filter((rider) => !status || rider.accountStatus === status).length ? <div className="table-wrap"><table><thead><tr><th>Rider</th><th>Account</th><th>Availability</th><th>Vehicle / KYC</th><th>Actions</th></tr></thead><tbody>{data.content.filter((rider) => !status || rider.accountStatus === status).map((rider) => <RiderRow key={rider.id} rider={rider} onChanged={load} onError={setError} onInspect={() => setInspectId(rider.id)} />)}</tbody></table></div> : <div className="empty">No Rider profiles match this search.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}
    {adding && <CreateRider onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load() }} />}
    {inspectId && <RiderDetail riderId={inspectId} onClose={() => setInspectId(null)} />}
  </>
}
