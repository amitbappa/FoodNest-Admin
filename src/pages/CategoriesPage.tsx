import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { categoriesApi, storesApi } from '../api/catalogApi'
import { Feedback } from '../components/Feedback'
import { ImageField } from '../components/ImageField'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import { StatusBadge } from '../components/StatusBadge'
import type { Page } from '../types/admin'
import type { Category, CategoryRequest, Store } from '../types/catalog'
import { validImageUrl } from '../utils/format'

function CategoryForm({ category, stores, presetStoreId, onClose, onSaved }: { category?: Category; stores: Store[]; presetStoreId?: number; onClose(): void; onSaved(message: string): void }) {
  const [storeId, setStoreId] = useState(category?.storeId ?? presetStoreId ?? stores[0]?.id ?? 0)
  const [form, setForm] = useState<CategoryRequest>(category ? { name: category.name, description: category.description ?? '', imageUrl: category.imageUrl ?? '', displayOrder: category.displayOrder, active: category.active } : { name: '', description: '', imageUrl: '', displayOrder: 0, active: true })
  const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => { event.preventDefault(); if (!storeId || saving || !validImageUrl(form.imageUrl ?? '')) return; setSaving(true); setError(''); try { if (category) await categoriesApi.update(category.id, form); else await categoriesApi.create(storeId, form); onSaved(category ? 'Category updated.' : 'Category created.') } catch (e) { setError(e instanceof Error ? e.message : 'Category could not be saved') } finally { setSaving(false) } }
  return <Modal title={category ? 'Edit Category' : 'Add Category'} onClose={onClose}><form onSubmit={(e) => void submit(e)}><div className="form-grid">
    <div className="field"><label htmlFor="category-store">Store *</label><select id="category-store" required disabled={Boolean(category)} value={storeId} onChange={(e) => setStoreId(Number(e.target.value))}><option value="">Select store</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
    <div className="field"><label htmlFor="category-name">Name *</label><input id="category-name" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
    <div className="field"><label htmlFor="display-order">Display order *</label><input id="display-order" required type="number" min="0" value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} /></div>
    <div className="field full"><label htmlFor="category-description">Description</label><textarea id="category-description" maxLength={1000} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
    <ImageField value={form.imageUrl ?? ''} onChange={(imageUrl) => setForm({ ...form, imageUrl })} />
    <label className="checkbox"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>
  </div>{error && <Feedback message={error} kind="error" />}<div className="form-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={saving || !storeId}>{saving ? 'Saving…' : 'Save Category'}</button></div></form></Modal>
}

export function CategoriesPage() {
  const [params, setParams] = useSearchParams(); const [data, setData] = useState<Page<Category> | null>(null); const [stores, setStores] = useState<Store[]>([])
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const page = Number(params.get('page') ?? 0); const storeId = Number(params.get('storeId') || 0) || undefined; const search = params.get('search') ?? ''
  const patchParams = (values: Record<string, string | undefined>) => { const next = new URLSearchParams(params); Object.entries(values).forEach(([k, v]) => v ? next.set(k, v) : next.delete(k)); if (!('page' in values)) next.set('page', '0'); setParams(next) }
  const load = useCallback(() => { setLoading(true); setError(''); void categoriesApi.list({ page, storeId, search, active: params.has('active') ? params.get('active') === 'true' : undefined }).then(setData).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Categories could not be loaded')).finally(() => setLoading(false)) }, [page, params, search, storeId])
  // URL filters are external route state; reload the matching server page when they change.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load])
  useEffect(() => { void storesApi.list({ size: 100, active: true }).then((p) => setStores(p.content)).catch(() => setError('Store choices could not be loaded')) }, [])
  const deactivate = async (category: Category) => { if (!window.confirm(`Deactivate ${category.name}?`)) return; try { await categoriesApi.deactivate(category.id); setMessage('Category deactivated.'); load() } catch (e) { setError(e instanceof Error ? e.message : 'Category could not be deactivated') } }
  return <><div className="page-heading"><div><h1>Categories</h1><p>Store-scoped catalog grouping.</p></div><button disabled={!stores.length} onClick={() => setEditing('new')}>Add Category</button></div>
    {message && <Feedback message={message} />}{error && <Feedback message={error} kind="error" />}
    <form className="filters" onSubmit={(e) => { e.preventDefault(); patchParams({ search: new FormData(e.currentTarget).get('search')?.toString() }) }}><input name="search" defaultValue={search} aria-label="Search categories" placeholder="Search categories" /><button>Search</button><select aria-label="Store" value={storeId ?? ''} onChange={(e) => patchParams({ storeId: e.target.value || undefined })}><option value="">All stores</option>{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><select aria-label="Active status" value={params.get('active') ?? ''} onChange={(e) => patchParams({ active: e.target.value || undefined })}><option value="">Any active state</option><option value="true">Active</option><option value="false">Inactive</option></select></form>
    {loading ? <p>Loading categories…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Name</th><th>Store</th><th>Channel</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead><tbody>{data.content.map((category) => <tr key={category.id}><td>{category.name}</td><td>{category.storeName}</td><td>{category.orderChannel}</td><td>{category.displayOrder}</td><td><StatusBadge active={category.active} /></td><td className="actions"><button className="link-button" onClick={() => setEditing(category)}>Edit</button>{category.active && <button className="danger-link" onClick={() => void deactivate(category)}>Deactivate</button>}</td></tr>)}</tbody></table></div> : <div className="empty">No categories match these filters.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={(p) => patchParams({ page: String(p) })} />}
    {editing && <CategoryForm category={editing === 'new' ? undefined : editing} stores={stores} presetStoreId={storeId} onClose={() => setEditing(null)} onSaved={(text) => { setEditing(null); setMessage(text); load() }} />}
  </>
}
