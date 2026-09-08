import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { adminPromotionsApi, storePromotionsApi } from '../api/promotionsApi'
import { storesApi } from '../api/catalogApi'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import type { Store } from '../types/catalog'
import type { Promotion, PromotionDiscountType, PromotionForm, PromotionPage, PromotionRedemption, PromotionScope } from '../types/promotions'
import { dateTime, labelEnum } from '../utils/format'

const localInput = (utcValue: string) => {
  const instant = new Date(utcValue.endsWith('Z') ? utcValue : `${utcValue}Z`)
  return new Date(instant.getTime() - instant.getTimezoneOffset() * 60000).toISOString().slice(0, 19)
}
const utcApiValue = (localValue: string) => new Date(localValue).toISOString().slice(0, 19)
const nowInput = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19)
const blank = (currency = 'INR', scope: PromotionScope = 'STORE', storeId?: number): PromotionForm => ({
  code: '', name: '', description: null, scope, storeId: storeId ?? null, discountType: 'PERCENTAGE',
  percentageValue: 10, fixedAmount: null, currency, maximumDiscountAmount: null, minimumOrderAmount: 0,
  startsAt: nowInput(), endsAt: null, totalUsageLimit: null, perUserUsageLimit: 1, enabled: true,
})
const fromPromotion = (p: Promotion): PromotionForm => ({
  code: p.code, name: p.name, description: p.description, scope: p.scope, storeId: p.storeId,
  discountType: p.discountType, percentageValue: p.percentageValue, fixedAmount: p.fixedAmount,
  currency: p.currency, maximumDiscountAmount: p.maximumDiscountAmount, minimumOrderAmount: p.minimumOrderAmount,
  startsAt: localInput(p.startsAt), endsAt: p.endsAt ? localInput(p.endsAt) : null,
  totalUsageLimit: p.totalUsageLimit, perUserUsageLimit: p.perUserUsageLimit, enabled: p.enabled,
})
const nullableNumber = (value: FormDataEntryValue | null) => value?.toString().trim() ? Number(value) : null

export function PromotionsPage({ admin = false }: { admin?: boolean }) {
  const params = useParams(); const storeId = Number(params.storeId); const { token, stores: operatorStores } = useStoreOperatorAuth()
  const selectedStore = operatorStores.find((store) => store.id === storeId); const canWrite = admin || selectedStore?.role === 'STORE_MANAGER'
  const [page, setPage] = useState(0); const [data, setData] = useState<PromotionPage | null>(null); const [stores, setStores] = useState<Store[]>([])
  const [scope, setScope] = useState<PromotionScope | ''>(''); const [search, setSearch] = useState(''); const [editing, setEditing] = useState<Promotion | null | 'new'>(null)
  const [redemptionFor, setRedemptionFor] = useState<Promotion | null>(null); const [redemptions, setRedemptions] = useState<PromotionRedemption[]>([])
  const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false)
  const load = useCallback(() => {
    setLoading(true); setError('')
    const request = admin ? adminPromotionsApi.list(page, scope || undefined, search || undefined) : storePromotionsApi.list(token!, storeId, page)
    void request.then(setData).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Promotions could not be loaded')).finally(() => setLoading(false))
  }, [admin, page, scope, search, storeId, token])
  useEffect(load, [load])
  useEffect(() => { if (admin) void storesApi.list({ size: 100 }).then((value) => setStores(value.content)).catch(() => setStores([])) }, [admin])
  const initial = editing === 'new' ? blank(selectedStore?.currency ?? 'INR', admin ? 'PLATFORM' : 'STORE', admin ? undefined : storeId) : editing ? fromPromotion(editing) : blank()
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!canWrite) return; setSaving(true); setError(''); const values = new FormData(event.currentTarget)
    const type = values.get('discountType') as PromotionDiscountType; const request: PromotionForm = {
      code: String(values.get('code') ?? ''), name: String(values.get('name') ?? ''), description: String(values.get('description') ?? '').trim() || null,
      scope: admin ? values.get('scope') as PromotionScope : undefined, storeId: admin && values.get('scope') === 'STORE' ? Number(values.get('storeId')) : undefined,
      discountType: type, percentageValue: type === 'PERCENTAGE' ? nullableNumber(values.get('value')) : null,
      fixedAmount: type === 'FIXED_AMOUNT' ? nullableNumber(values.get('value')) : null,
      currency: admin ? String(values.get('currency') ?? 'INR').toUpperCase() : undefined,
      maximumDiscountAmount: type === 'PERCENTAGE' ? nullableNumber(values.get('maximumDiscountAmount')) : null,
      minimumOrderAmount: Number(values.get('minimumOrderAmount') || 0), startsAt: utcApiValue(String(values.get('startsAt'))),
      endsAt: String(values.get('endsAt') ?? '').trim() ? utcApiValue(String(values.get('endsAt'))) : null, totalUsageLimit: nullableNumber(values.get('totalUsageLimit')),
      perUserUsageLimit: nullableNumber(values.get('perUserUsageLimit')), enabled: values.get('enabled') === 'on',
    }
    try {
      if (admin) {
        if (editing === 'new') await adminPromotionsApi.create(request)
        else await adminPromotionsApi.update(editing as Promotion, request)
      } else if (editing === 'new') await storePromotionsApi.create(token!, storeId, request)
      else await storePromotionsApi.update(token!, storeId, editing as Promotion, request)
      setEditing(null); setSuccess('Promotion saved.'); load()
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Promotion could not be saved') } finally { setSaving(false) }
  }
  const toggle = async (promotion: Promotion) => { try { if (admin) await adminPromotionsApi.enabled(promotion, !promotion.enabled); else await storePromotionsApi.enabled(token!, storeId, promotion, !promotion.enabled); load() } catch (failure) { setError(failure instanceof Error ? failure.message : 'Promotion could not be updated') } }
  const inspectRedemptions = async (promotion: Promotion) => { setError(''); try { const result = await adminPromotionsApi.redemptions(promotion.id); setRedemptions(result.content); setRedemptionFor(promotion) } catch (failure) { setError(failure instanceof Error ? failure.message : 'Redemptions could not be loaded') } }
  return <><div className="page-heading"><div><h1>Promotions</h1><p>{admin ? 'Manage platform and Store coupon codes.' : canWrite ? 'Manage coupons for this Store.' : 'View coupons for this Store. Store Staff cannot change them.'}</p></div>{canWrite && <button onClick={() => setEditing('new')}>Create coupon</button>}</div>
    {error && <Feedback kind="error" message={error} />}{success && <Feedback kind="success" message={success} />}
    {admin && <form className="filters" onSubmit={(event) => { event.preventDefault(); setPage(0); setSearch(new FormData(event.currentTarget).get('search')?.toString() ?? '') }}><input name="search" aria-label="Search promotions" placeholder="Code or name" /><select aria-label="Promotion scope" value={scope} onChange={(event) => setScope(event.target.value as PromotionScope | '')}><option value="">All scopes</option><option value="PLATFORM">Platform</option><option value="STORE">Store</option></select><button>Search</button></form>}
    {loading ? <p>Loading promotions…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Code</th><th>Scope</th><th>Discount</th><th>Schedule</th><th>Usage</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.content.map((p) => <tr key={p.id}><td><strong>{p.code}</strong><small>{p.name}</small></td><td>{labelEnum(p.scope)}<small>{p.storeName}</small></td><td>{p.discountType === 'PERCENTAGE' ? `${p.percentageValue}%` : `${p.currency} ${p.fixedAmount}`}</td><td>{dateTime(p.startsAt)}<small>{p.endsAt ? `to ${dateTime(p.endsAt)}` : 'No end'}</small></td><td>{p.activeUsage}{p.totalUsageLimit ? ` / ${p.totalUsageLimit}` : ''}<small>{p.consumedUsage} consumed</small></td><td>{p.enabled ? 'Enabled' : 'Disabled'}</td><td>{canWrite && <div className="actions"><button className="link-button" onClick={() => setEditing(p)}>Edit</button><button className={p.enabled ? 'danger-link' : 'link-button'} onClick={() => void toggle(p)}>{p.enabled ? 'Disable' : 'Enable'}</button>{admin && <button className="link-button" onClick={() => void inspectRedemptions(p)}>Redemptions</button>}</div>}</td></tr>)}</tbody></table></div> : <div className="empty">No promotions found.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}
    {redemptionFor && <Modal title={`${redemptionFor.code} redemptions`} onClose={() => setRedemptionFor(null)}>{redemptions.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Status</th><th>Discount</th><th>Created</th></tr></thead><tbody>{redemptions.map((row) => <tr key={row.id}><td>#{row.orderId}</td><td>{labelEnum(row.status)}</td><td>{row.currency} {row.discountAmount}</td><td>{dateTime(row.createdAt)}</td></tr>)}</tbody></table></div> : <div className="empty">No redemptions yet.</div>}</Modal>}
    {editing && <Modal title={editing === 'new' ? 'Create coupon' : `Edit ${(editing as Promotion).code}`} onClose={() => setEditing(null)}><form className="form-grid" onSubmit={(event) => void submit(event)}>
      <div className="field"><label htmlFor="promo-code">Coupon code</label><input id="promo-code" name="code" defaultValue={initial.code} required maxLength={40} /></div><div className="field"><label htmlFor="promo-name">Name</label><input id="promo-name" name="name" defaultValue={initial.name} required /></div>
      {admin && <><div className="field"><label htmlFor="promo-scope">Scope</label><select id="promo-scope" name="scope" defaultValue={initial.scope}><option value="PLATFORM">Platform</option><option value="STORE">Store</option></select></div><div className="field"><label htmlFor="promo-store">Store (for Store scope)</label><select id="promo-store" name="storeId" defaultValue={initial.storeId ?? ''}><option value="">Select Store</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select></div></>}
      <div className="field"><label htmlFor="promo-type">Discount type</label><select id="promo-type" name="discountType" defaultValue={initial.discountType}><option value="PERCENTAGE">Percentage</option><option value="FIXED_AMOUNT">Fixed amount</option></select></div><div className="field"><label htmlFor="promo-value">Discount value</label><input id="promo-value" name="value" type="number" min="0.01" step="0.01" defaultValue={initial.percentageValue ?? initial.fixedAmount ?? ''} required /></div>
      {admin && <div className="field"><label htmlFor="promo-currency">Currency</label><input id="promo-currency" name="currency" defaultValue={initial.currency} minLength={3} maxLength={3} required /></div>}<div className="field"><label htmlFor="promo-min">Minimum order</label><input id="promo-min" name="minimumOrderAmount" type="number" min="0" step="0.01" defaultValue={initial.minimumOrderAmount} /></div><div className="field"><label htmlFor="promo-max">Maximum discount (percentage only)</label><input id="promo-max" name="maximumDiscountAmount" type="number" min="0.01" step="0.01" defaultValue={initial.maximumDiscountAmount ?? ''} /></div>
      <div className="field"><label htmlFor="promo-start">Starts</label><input id="promo-start" name="startsAt" type="datetime-local" step="1" defaultValue={initial.startsAt} required /></div><div className="field"><label htmlFor="promo-end">Ends (optional)</label><input id="promo-end" name="endsAt" type="datetime-local" step="1" defaultValue={initial.endsAt ?? ''} /></div><div className="field"><label htmlFor="promo-total">Total usage limit</label><input id="promo-total" name="totalUsageLimit" type="number" min="1" defaultValue={initial.totalUsageLimit ?? ''} /></div><div className="field"><label htmlFor="promo-user">Per-customer limit</label><input id="promo-user" name="perUserUsageLimit" type="number" min="1" defaultValue={initial.perUserUsageLimit ?? ''} /></div>
      <div className="field full"><label htmlFor="promo-description">Description</label><textarea id="promo-description" name="description" defaultValue={initial.description ?? ''} /></div><label className="checkbox"><input name="enabled" type="checkbox" defaultChecked={initial.enabled} /> Enabled</label><div className="form-actions field full"><button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button><button disabled={saving}>{saving ? 'Saving…' : 'Save promotion'}</button></div>
    </form></Modal>}</>
}
