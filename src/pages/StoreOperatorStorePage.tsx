import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { storeOperatorApi } from '../api/storeOperatorApi'
import { ApiError } from '../api/client'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'
import type { StoreOperatorStoreUpdate } from '../types/storeOperator'
import type { StoreOperationalStatus } from '../types/catalog'
import { labelEnum } from '../utils/format'

export function StoreOperatorStorePage() {
  const { token, stores, refreshStores } = useStoreOperatorAuth(); const { storeId } = useParams(); const navigate = useNavigate(); const id = Number(storeId)
  const assigned = stores.find((item) => item.id === id); const [store, setStore] = useState(assigned); const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<StoreOperatorStoreUpdate>({ name: assigned?.name ?? '', description: assigned?.description ?? '', imageUrl: assigned?.imageUrl ?? '', operationalStatus: assigned?.operationalStatus ?? 'OPEN' })
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('')
  useEffect(() => { if (!token || !id) return; void storeOperatorApi.store(token, id).then((value) => { setStore(value); setForm({ name: value.name, description: value.description, imageUrl: value.imageUrl, operationalStatus: value.operationalStatus }); setError('') }).catch(async (failure: unknown) => { if (failure instanceof ApiError && failure.status === 404) { await refreshStores().catch(() => undefined); navigate('/store-operator', { replace: true }); return } setError(failure instanceof Error ? failure.message : 'Store could not be loaded') }).finally(() => setLoading(false)) }, [id, navigate, refreshStores, token])
  if (!assigned) return <div className="empty"><h1>Store unavailable</h1><p>Your current membership does not grant access to this Store.</p></div>
  if (loading) return <p>Loading Store…</p>
  const save = async (event: React.FormEvent) => { event.preventDefault(); if (!token || saving) return; setSaving(true); setError(''); try { const changed = await storeOperatorApi.updateStore(token, id, form); setStore(changed); setEditing(false); setMessage('Store details updated.'); await refreshStores() } catch (failure) { setError(failure instanceof Error ? failure.message : 'Store could not be updated') } finally { setSaving(false) } }
  return <><div className="page-heading"><div><h1>My Store</h1><p>{store?.code} · {labelEnum(store?.type ?? '')}</p></div>{store?.role === 'STORE_MANAGER' && <button onClick={() => setEditing((value) => !value)}>{editing ? 'Cancel' : 'Edit Store'}</button>}</div>
    {message && <Feedback message={message} />}{error && <Feedback message={error} kind="error" />}
    {editing ? <form className="metric-card operator-form" onSubmit={(event) => void save(event)}><div className="form-grid"><div className="field"><label htmlFor="seller-store-name">Store name *</label><input id="seller-store-name" required maxLength={150} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div><div className="field"><label htmlFor="seller-store-status">Ordering status *</label><select id="seller-store-status" value={form.operationalStatus} onChange={(event) => setForm({ ...form, operationalStatus: event.target.value as StoreOperationalStatus })}><option value="OPEN">Open</option><option value="TEMPORARILY_UNAVAILABLE">Temporarily unavailable</option><option value="CLOSED">Closed</option></select></div><div className="field full"><label htmlFor="seller-store-description">Description</label><textarea id="seller-store-description" maxLength={1000} value={form.description ?? ''} onChange={(event) => setForm({ ...form, description: event.target.value || null })} /></div><div className="field full"><label htmlFor="seller-store-image">Image URL</label><input id="seller-store-image" value={form.imageUrl ?? ''} onChange={(event) => setForm({ ...form, imageUrl: event.target.value || null })} /></div></div><div className="form-actions"><button disabled={saving}>{saving ? 'Saving…' : 'Save Store'}</button></div></form> : <div className="detail-grid"><div><h3>Store</h3><dl><dt>Name</dt><dd>{store?.name}</dd><dt>Currency</dt><dd>{store?.currency}</dd><dt>Status</dt><dd>{labelEnum(store?.operationalStatus ?? '')}</dd><dt>Role</dt><dd>{labelEnum(store?.role ?? '')}</dd></dl></div><div><h3>Customer ordering</h3><p>{store?.acceptingOrders ? 'Customers can place new orders.' : 'New orders are paused.'}</p><p>{store?.description || 'No description provided.'}</p></div></div>}
  </>
}
