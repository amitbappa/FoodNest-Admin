import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { storesApi } from '../api/catalogApi'
import { Feedback } from '../components/Feedback'
import { ImageField } from '../components/ImageField'
import { PickupLocationFields } from '../components/PickupLocationFields'
import { parsePickupLocation } from '../utils/pickupLocation'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import { StatusBadge } from '../components/StatusBadge'
import type { Page } from '../types/admin'
import type { OrderChannel, Store, StoreRequest, StoreType } from '../types/catalog'
import { labelEnum, money, validImageUrl } from '../utils/format'

const storeTypes: StoreType[] = ['RESTAURANT', 'MARKET', 'GROCERY', 'MEAT_SHOP', 'FISH_MARKET']
const empty: StoreRequest = { code: '', name: '', type: 'RESTAURANT', description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 0, deliveryFee: 0, freeDeliveryThreshold: null, handlingFee: 0, estimatedPreparationMinutes: 20 }

function StoreForm({ store, onClose, onSaved }: { store?: Store; onClose(): void; onSaved(message: string): void }) {
  const [form, setForm] = useState<StoreRequest>(store ? { code: store.code, name: store.name, type: store.type, description: store.description ?? '', imageUrl: store.imageUrl ?? '', active: store.active, acceptingOrders: store.acceptingOrders, minimumOrderAmount: store.minimumOrderAmount, deliveryFee: store.deliveryFee, freeDeliveryThreshold: store.freeDeliveryThreshold, handlingFee: store.handlingFee, estimatedPreparationMinutes: store.estimatedPreparationMinutes } : empty)
  const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  const [pickup, setPickup] = useState({ address: store?.pickupAddress ?? '', latitude: store?.pickupLatitude == null ? '' : String(store.pickupLatitude), longitude: store?.pickupLongitude == null ? '' : String(store.pickupLongitude) })
  const set = <K extends keyof StoreRequest>(key: K, value: StoreRequest[K]) => setForm((old) => ({ ...old, [key]: value }))
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (saving || !validImageUrl(form.imageUrl ?? '')) return
    const parsed = parsePickupLocation(store ? { address: '', latitude: '', longitude: '' } : pickup)
    if ('error' in parsed) { setError(parsed.error); return }
    setSaving(true); setError('')
    try {
      if (store) await storesApi.update(store.id, form)
      else await storesApi.create({ ...form, ...parsed.value })
      onSaved(store ? 'Store updated.' : 'Store created.')
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Store could not be saved') } finally { setSaving(false) }
  }
  return <Modal title={store ? 'Edit Store' : 'Add Store'} onClose={onClose}><form onSubmit={(e) => void submit(e)}>
    <div className="form-grid">
      <div className="field"><label htmlFor="store-code">Code *</label><input id="store-code" required maxLength={80} value={form.code} onChange={(e) => set('code', e.target.value)} /></div>
      <div className="field"><label htmlFor="store-name">Name *</label><input id="store-name" required maxLength={150} value={form.name} onChange={(e) => set('name', e.target.value)} /></div>
      <div className="field"><label htmlFor="store-type">Type *</label><select id="store-type" value={form.type} onChange={(e) => set('type', e.target.value as StoreType)}>{storeTypes.map((type) => <option key={type} value={type}>{labelEnum(type)}</option>)}</select></div>
      <div className="field"><label htmlFor="prep">Preparation minutes *</label><input id="prep" type="number" min="0" required value={form.estimatedPreparationMinutes} onChange={(e) => set('estimatedPreparationMinutes', Number(e.target.value))} /></div>
      <div className="field"><label htmlFor="minimum">Minimum order (INR) *</label><input id="minimum" type="number" min="0" step="0.01" required value={form.minimumOrderAmount} onChange={(e) => set('minimumOrderAmount', Number(e.target.value))} /></div>
      <div className="field"><label htmlFor="delivery">Delivery fee (INR) *</label><input id="delivery" type="number" min="0" step="0.01" required value={form.deliveryFee} onChange={(e) => set('deliveryFee', Number(e.target.value))} /></div>
      <div className="field"><label htmlFor="free-delivery">Free-delivery threshold (INR)</label><input id="free-delivery" type="number" min="0" step="0.01" value={form.freeDeliveryThreshold ?? ''} onChange={(e) => set('freeDeliveryThreshold', e.target.value === '' ? null : Number(e.target.value))} /></div>
      <div className="field"><label htmlFor="handling">Legacy handling fee (INR) *</label><input id="handling" type="number" min="0" step="0.01" required value={form.handlingFee} onChange={(e) => set('handlingFee', Number(e.target.value))} /></div>
      <div className="field full"><label htmlFor="store-description">Description</label><textarea id="store-description" maxLength={1000} value={form.description ?? ''} onChange={(e) => set('description', e.target.value)} /></div>
      <ImageField value={form.imageUrl ?? ''} onChange={(value) => set('imageUrl', value)} />
      <div className="field full"><h3>Pickup location</h3></div>
      {store ? <div className="field full"><p>Changes to an existing pickup point must use <Link to={`/stores/${store.id}#pickup-point`} onClick={onClose}>Pickup point approval</Link>.</p></div>
        : <PickupLocationFields value={pickup} onChange={setPickup} prefix="admin-store" />}
      <label className="checkbox"><input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Active</label>
      <label className="checkbox"><input type="checkbox" checked={form.acceptingOrders} onChange={(e) => set('acceptingOrders', e.target.checked)} /> Accepting orders</label>
    </div>{error && <Feedback message={error} kind="error" />}<div className="form-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={saving}>{saving ? 'Saving…' : 'Save Store'}</button></div>
  </form></Modal>
}

export function StoresPage() {
  const [params, setParams] = useSearchParams(); const [data, setData] = useState<Page<Store> | null>(null)
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [editing, setEditing] = useState<Store | 'new' | null>(null)
  const page = Number(params.get('page') ?? 0); const search = params.get('search') ?? ''
  const patchParams = (values: Record<string, string | undefined>) => { const next = new URLSearchParams(params); Object.entries(values).forEach(([k, v]) => v ? next.set(k, v) : next.delete(k)); if (!('page' in values)) next.set('page', '0'); setParams(next) }
  const load = useCallback(() => { setLoading(true); setError(''); void storesApi.list({ page, search, type: (params.get('type') || undefined) as StoreType, channel: (params.get('channel') || undefined) as OrderChannel, active: params.has('active') ? params.get('active') === 'true' : undefined, acceptingOrders: params.has('accepting') ? params.get('accepting') === 'true' : undefined }).then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Stores could not be loaded')).finally(() => setLoading(false)) }, [page, params, search])
  // URL filters are external route state; reload the matching server page when they change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load])
  const deactivate = async (store: Store) => { if (!window.confirm(`Deactivate ${store.name}?`)) return; try { await storesApi.deactivate(store.id); setMessage('Store deactivated.'); load() } catch (e) { setError(e instanceof Error ? e.message : 'Store could not be deactivated') } }
  return <><div className="page-heading"><div><h1>Stores</h1><p>Manage every Food and Market-family storefront.</p></div><button onClick={() => setEditing('new')}>Add Store</button></div>
    {message && <Feedback message={message} />}{error && <Feedback message={error} kind="error" />}
    <form className="filters" onSubmit={(e) => { e.preventDefault(); patchParams({ search: new FormData(e.currentTarget).get('search')?.toString() }) }}>
      <input name="search" defaultValue={search} aria-label="Search stores" placeholder="Search name or code" /><button>Search</button>
      <select aria-label="Store type" value={params.get('type') ?? ''} onChange={(e) => patchParams({ type: e.target.value || undefined })}><option value="">All types</option>{storeTypes.map((v) => <option key={v} value={v}>{labelEnum(v)}</option>)}</select>
      <select aria-label="Channel" value={params.get('channel') ?? ''} onChange={(e) => patchParams({ channel: e.target.value || undefined })}><option value="">All channels</option><option>FOOD</option><option>MARKET</option></select>
      <select aria-label="Active status" value={params.get('active') ?? ''} onChange={(e) => patchParams({ active: e.target.value || undefined })}><option value="">Any active state</option><option value="true">Active</option><option value="false">Inactive</option></select>
      <select aria-label="Accepting orders" value={params.get('accepting') ?? ''} onChange={(e) => patchParams({ accepting: e.target.value || undefined })}><option value="">Any order state</option><option value="true">Accepting</option><option value="false">Paused</option></select>
    </form>
    {loading ? <p>Loading stores…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Name</th><th>Code</th><th>Type / channel</th><th>State</th><th>Minimum</th><th>Fees</th><th>Prep</th><th>Actions</th></tr></thead><tbody>{data.content.map((store) => <tr key={store.id}><td>{store.name}</td><td><code>{store.code}</code></td><td>{labelEnum(store.type)}<small>{store.orderChannel}</small></td><td><StatusBadge active={store.active} /><StatusBadge active={store.acceptingOrders} on="Accepting" off="Paused" /></td><td>{money(store.minimumOrderAmount)}</td><td>{money(store.deliveryFee + store.handlingFee)}</td><td>{store.estimatedPreparationMinutes} min</td><td className="actions"><Link to={'/stores/' + store.id}>Manage Members</Link><Link to={`/stores/${store.id}#pickup-point`}>Pickup point</Link><button className="link-button" onClick={() => setEditing(store)}>Edit</button><Link to={`/categories?storeId=${store.id}`}>Categories</Link><Link to={`/products?storeId=${store.id}`}>Products</Link>{store.active && <button className="danger-link" onClick={() => void deactivate(store)}>Deactivate</button>}</td></tr>)}</tbody></table></div> : <div className="empty">No stores match these filters.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={(p) => patchParams({ page: String(p) })} />}
    {editing && <StoreForm store={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={(text) => { setEditing(null); setMessage(text); load() }} />}
  </>
}
