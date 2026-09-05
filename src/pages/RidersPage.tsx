import { useCallback, useEffect, useState } from 'react'
import { ridersApi } from '../api/deliveryApi'
import { storeMembershipsApi } from '../api/catalogApi'
import { Feedback } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import type { AdminUserLookup } from '../types/admin'
import type { RiderPage, RiderProfile } from '../types/delivery'

function CreateRider({ onClose, onSaved }: { onClose(): void; onSaved(): void }) {
  const [query, setQuery] = useState(''); const [users, setUsers] = useState<AdminUserLookup[]>([]); const [selected, setSelected] = useState<number | null>(null)
  const [displayName, setDisplayName] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const search = async () => { if (!query.trim()) return; setBusy(true); setError(''); try { setUsers(await storeMembershipsApi.searchUsers(query)); setSelected(null) } catch (failure) { setError(failure instanceof Error ? failure.message : 'Users could not be searched') } finally { setBusy(false) } }
  const save = async () => { if (!selected || !displayName.trim() || busy) return; setBusy(true); setError(''); try { await ridersApi.create(selected, displayName.trim()); onSaved() } catch (failure) { setError(failure instanceof Error ? failure.message : 'Rider could not be created') } finally { setBusy(false) } }
  return <Modal title="Activate Rider profile" onClose={onClose}><p>Rider access is assignment-scoped and does not grant Store or Admin permissions.</p>
    <div className="field"><label htmlFor="rider-user-search">User email, name, or ID</label><div className="actions"><input id="rider-user-search" value={query} onChange={(event) => setQuery(event.target.value)} /><button type="button" className="secondary" disabled={busy || !query.trim()} onClick={() => void search()}>Search</button></div></div>
    {users.length > 0 && <div className="field"><label htmlFor="rider-user">User</label><select id="rider-user" value={selected ?? ''} onChange={(event) => { const id = Number(event.target.value); setSelected(id || null); const user = users.find((item) => item.id === id); if (user) setDisplayName(user.name) }}><option value="">Choose a user</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></div>}
    <div className="field"><label htmlFor="rider-display-name">Rider display name</label><input id="rider-display-name" maxLength={100} value={displayName} onChange={(event) => setDisplayName(event.target.value)} /></div>
    {error && <Feedback kind="error" message={error} />}<div className="form-actions"><button className="secondary" type="button" onClick={onClose}>Cancel</button><button type="button" disabled={busy || !selected || !displayName.trim()} onClick={() => void save()}>{busy ? 'Saving…' : 'Activate Rider'}</button></div>
  </Modal>
}

function RiderRow({ rider, onChanged, onError }: { rider: RiderProfile; onChanged(): void; onError(message: string): void }) {
  const [busy, setBusy] = useState(false)
  const update = async (request: { active?: boolean; available?: boolean }) => { setBusy(true); try { await ridersApi.update(rider.id, { ...request, expectedVersion: rider.version }); onChanged() } catch (failure) { onError(failure instanceof Error ? failure.message : 'Rider could not be updated') } finally { setBusy(false) } }
  return <tr><td><strong>{rider.displayName}</strong><small>{rider.email}</small></td><td>{rider.active ? 'Active' : 'Disabled'}</td><td>{rider.active ? rider.available ? 'Available' : 'Assigned' : 'Unavailable'}</td><td className="actions">
    {rider.active && <button className="link-button" disabled={busy} onClick={() => void update({ available: !rider.available })}>{rider.available ? 'Mark unavailable' : 'Mark available'}</button>}
    {rider.active ? <button className="danger-link" disabled={busy} onClick={() => { if (window.confirm(`Disable Rider access for ${rider.displayName}?`)) void update({ active: false }) }}>Disable</button> : <button className="link-button" disabled={busy} onClick={() => void update({ active: true })}>Reactivate</button>}
  </td></tr>
}

export function RidersPage() {
  const [page, setPage] = useState(0); const [search, setSearch] = useState(''); const [data, setData] = useState<RiderPage | null>(null)
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [adding, setAdding] = useState(false)
  const load = useCallback(() => { setLoading(true); setError(''); void ridersApi.list({ page, search: search || undefined }).then(setData).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Riders could not be loaded')).finally(() => setLoading(false)) }, [page, search])
  // The effect invokes the page loader when its externally controlled filters change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load])
  return <><div className="page-heading"><div><h1>Riders</h1><p>Activate delivery partners and manage immediate availability.</p></div><button onClick={() => setAdding(true)}>Activate Rider</button></div>
    {error && <Feedback kind="error" message={error} />}<form className="filters" onSubmit={(event) => { event.preventDefault(); setPage(0); setSearch(new FormData(event.currentTarget).get('search')?.toString().trim() ?? '') }}><input name="search" aria-label="Search Riders" defaultValue={search} placeholder="Name or email" /><button>Search</button></form>
    {loading ? <p>Loading Riders…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Rider</th><th>Access</th><th>Availability</th><th>Actions</th></tr></thead><tbody>{data.content.map((rider) => <RiderRow key={rider.id} rider={rider} onChanged={load} onError={setError} />)}</tbody></table></div> : <div className="empty">No Rider profiles match this search.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}
    {adding && <CreateRider onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load() }} />}
  </>
}
