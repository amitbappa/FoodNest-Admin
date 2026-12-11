import { CompliancePanel } from '../components/CompliancePanel'
import { PickupPointPanel } from '../components/PickupPointPanel'
import { CodSettings } from '../components/CodSettings'
import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { storeMembershipsApi, storesApi } from '../api/catalogApi'
import { Feedback } from '../components/Feedback'
import { Modal } from '../components/Modal'
import type { AdminUserLookup, StoreMembership, StoreMembershipRole } from '../types/admin'
import type { Store } from '../types/catalog'
import { labelEnum } from '../utils/format'

function AddMemberModal({ storeId, onClose, onSaved }: { storeId: number; onClose(): void; onSaved(): void }) {
  const [query, setQuery] = useState(''); const [results, setResults] = useState<AdminUserLookup[]>([])
  const [selected, setSelected] = useState<number | null>(null); const [role, setRole] = useState<StoreMembershipRole>('STORE_MANAGER')
  const [searched, setSearched] = useState(false); const [searching, setSearching] = useState(false); const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  const search = async () => {
    if (searching || !query.trim()) return
    setSearching(true); setSearched(false); setError('')
    try { const users = await storeMembershipsApi.searchUsers(query); setResults(users); setSelected(users.length === 1 ? users[0].id : null); setSearched(true) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Users could not be searched') }
    finally { setSearching(false) }
  }
  const add = async (event: React.FormEvent) => {
    event.preventDefault(); if (saving || selected === null) return
    setSaving(true); setError('')
    try { await storeMembershipsApi.add(storeId, selected, role); onSaved() }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Member could not be added') }
    finally { setSaving(false) }
  }
  return <Modal title="Add Store Member" onClose={onClose}><form onSubmit={(event) => void add(event)}>
    <div className="member-search"><label htmlFor="member-user-search">User ID, email, or name</label><div className="actions"><input id="member-user-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="18 or seller@example.com" /><button type="button" className="secondary" disabled={searching || !query.trim()} onClick={() => void search()}>{searching ? 'Searching…' : 'Search'}</button></div></div>
    {results.length > 0 && <fieldset className="member-results"><legend>Select user</legend>{results.map((user) => <label key={user.id} className="member-result"><input type="radio" name="member-user" checked={selected === user.id} onChange={() => setSelected(user.id)} /><span><strong>{user.name}</strong><small>User {user.id} · {user.email}</small></span></label>)}</fieldset>}
    {searched && results.length === 0 && <p className="muted">No matching users.</p>}
    <div className="field"><label htmlFor="member-role">Store role</label><select id="member-role" value={role} onChange={(event) => setRole(event.target.value as StoreMembershipRole)}><option value="STORE_MANAGER">Store Manager</option><option value="STORE_STAFF">Store Staff</option></select></div>
    {error && <Feedback message={error} kind="error" />}<div className="form-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={saving || selected === null}>{saving ? 'Adding…' : 'Add Member'}</button></div>
  </form></Modal>
}

function MemberRow({ storeId, member, onChanged, onError }: { storeId: number; member: StoreMembership; onChanged(message: string): void; onError(message: string): void }) {
  const [role, setRole] = useState(member.role); const [busy, setBusy] = useState(false)
  const changeRole = async () => {
    if (busy || role === member.role) return; setBusy(true)
    try { await storeMembershipsApi.changeRole(storeId, member.id, role); onChanged('Membership role updated.') }
    catch (failure) { onError(failure instanceof Error ? failure.message : 'Membership role could not be updated') }
    finally { setBusy(false) }
  }
  const remove = async () => {
    if (busy || !window.confirm(`Remove ${member.userEmail} from this Store?`)) return; setBusy(true)
    try { await storeMembershipsApi.remove(storeId, member.id); onChanged('Store membership removed.') }
    catch (failure) { onError(failure instanceof Error ? failure.message : 'Membership could not be removed') }
    finally { setBusy(false) }
  }
  return <tr><td>{member.userId}</td><td><strong>{member.userName}</strong><small>{member.userEmail}</small></td><td><select aria-label={`Role for ${member.userEmail}`} value={role} disabled={busy} onChange={(event) => setRole(event.target.value as StoreMembershipRole)}><option value="STORE_MANAGER">Store Manager</option><option value="STORE_STAFF">Store Staff</option></select></td><td>{new Date(member.createdAt).toLocaleString()}</td><td className="actions"><button className="link-button" disabled={busy || role === member.role} onClick={() => void changeRole()}>Change Role</button><button className="danger-link" disabled={busy} onClick={() => void remove()}>Remove</button></td></tr>
}

export function StoreDetailPage() {
  const storeId = Number(useParams().storeId); const [store, setStore] = useState<Store | null>(null); const [members, setMembers] = useState<StoreMembership[]>([])
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [adding, setAdding] = useState(false)
  const [pickupRefresh, setPickupRefresh] = useState(0)
  const refreshPickup = () => setPickupRefresh(value => value + 1)
  const load = useCallback(() => {
    if (!Number.isSafeInteger(storeId) || storeId <= 0) { setError('Store not found'); setLoading(false); return }
    setLoading(true); setError('')
    void Promise.all([storesApi.get(storeId), storeMembershipsApi.list(storeId)])
      .then(([nextStore, nextMembers]) => { setStore(nextStore); setMembers(nextMembers) })
      .catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Store members could not be loaded'))
      .finally(() => setLoading(false))
  }, [storeId])
  // Route state determines the selected Store.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load])
  const changed = (nextMessage: string) => { setMessage(nextMessage); setError(''); setAdding(false); load() }
  return <><div className="page-heading"><div><Link to="/stores">← Stores</Link><h1>{store?.name ?? 'Store details'}</h1><p>{store ? `${store.code} · ${labelEnum(store.type)} · ${store.currency ?? 'INR'}` : 'Manage Store membership.'}</p></div><div className="actions">{store&&<Link className="button-link" to={`/stores/${storeId}/availability`}>Business Hours</Link>}<button onClick={() => setAdding(true)} disabled={loading || !store}>Add Member</button></div></div>
    {message && <Feedback message={message} />}{error && <Feedback message={error} kind="error" />}
    {store && <PickupPointPanel key={storeId} storeId={storeId} refreshKey={pickupRefresh} onChanged={refreshPickup}/>}
    {store && <CompliancePanel type="STORE" id={storeId} refreshKey={pickupRefresh} onChanged={refreshPickup}/>}
    {store && <CodSettings key={storeId} storeId={storeId} />}
    <section className="section-card"><div className="section-heading"><div><h2>Store Members</h2><p>Membership changes take effect immediately for existing Store Operator sessions.</p></div></div>
      {loading ? <p>Loading Store members…</p> : members.length ? <div className="table-wrap"><table><thead><tr><th>User ID</th><th>User</th><th>Role</th><th>Created</th><th>Actions</th></tr></thead><tbody>{members.map((member) => <MemberRow key={member.id} storeId={storeId} member={member} onChanged={changed} onError={setError} />)}</tbody></table></div> : <div className="empty">No active Store members.</div>}
    </section>{adding && <AddMemberModal storeId={storeId} onClose={() => setAdding(false)} onSaved={() => changed('Store member added.')} />}
  </>
}
