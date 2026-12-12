import { CompliancePanel } from '../components/CompliancePanel'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { storeOperatorApi } from '../api/storeOperatorApi'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'
import { Modal } from '../components/Modal'
import { StatusBadge } from '../components/StatusBadge'
import { labelEnum, money } from '../utils/format'
import type { Category, Product, ProductType, ProductVariant, UnitType } from '../types/catalog'
import { complianceApi } from '../api/complianceApi'
import type { CatalogScope } from '../api/complianceApi'
import type { StoreOperatorProductCreate, StoreOperatorProductUpdate, StoreOperatorVariantRequest } from '../types/storeOperator'

const productTypes: ProductType[] = ['PREPARED_FOOD', 'VEGETABLE', 'FRUIT', 'FISH', 'MEAT', 'GROCERY', 'BEVERAGE', 'DAIRY']
const unitTypes: UnitType[] = ['PIECE', 'GRAM', 'KILOGRAM', 'MILLILITRE', 'LITRE', 'PACKET', 'BOX', 'DOZEN', 'PORTION']

function CategoryForm({ onClose, onSave }: { onClose(): void; onSave(name: string): Promise<void> }) {
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving || !name.trim()) return
    setSaving(true)
    setError('')
    try {
      await onSave(name.trim())
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Category could not be saved')
    } finally {
      setSaving(false)
    }
  }

  return <Modal title="Add Category" onClose={onClose}>
    <form onSubmit={event => void submit(event)}>
      <label className="field">Category name<input required maxLength={150} value={name} onChange={event => setName(event.target.value)} /></label>
      {error && <Feedback message={error} kind="error" />}
      <div className="form-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button disabled={saving || !name.trim()}>Save Category</button></div>
    </form>
  </Modal>
}

function ProductForm({ product, categories, currency, token, storeId, onClose, onSave }: {
  product?: Product; categories: Category[]; currency: string; token: string; storeId: number
  onClose(): void; onSave(request: StoreOperatorProductCreate | StoreOperatorProductUpdate): Promise<void>
}) {
  const [form, setForm] = useState<StoreOperatorProductCreate>({
    name: product?.name ?? '', description: product?.description ?? '', price: String(product?.price ?? ''),
    stock: product?.stock ?? 0, categoryId: product?.categoryId ?? categories[0]?.id ?? 0,
    productType: product?.productType ?? 'GROCERY', imageUrl: product?.imageUrl ?? '',
    available: product?.available ?? true, customizable: product?.customizable ?? false,
  })
  const [scopes, setScopes] = useState<CatalogScope[]>()
  const [scopeError, setScopeError] = useState(false)
  const [selectedId, setSelectedId] = useState(0)
  const [confirmed, setConfirmed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const matching = scopes?.filter(scope => scope.productType === form.productType && !form.customizable) ?? []
  const selected = matching.find(scope => scope.productId === selectedId)

  useEffect(() => {
    if (product) return
    let active = true
    void complianceApi.catalogScopes(token, storeId).then(
      rows => { if (active) setScopes(rows) },
      () => { if (active) setScopeError(true) },
    )
    return () => { active = false }
  }, [product, storeId, token])

  const selectScope = (id: number) => { setSelectedId(id); setConfirmed(false) }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving || (selected && !confirmed)) return
    setSaving(true)
    setError('')
    try {
      const payload = { ...form, imageUrl: form.imageUrl?.trim() || null }
      if (product) {
        const { price: _price, stock: _stock, ...update } = payload
        void _price; void _stock
        await onSave(update)
      } else {
        await onSave(selected ? {
          ...payload, classificationProductId: selected.productId, classificationEvidenceId: selected.evidenceId,
          classificationConfirmed: confirmed,
        } : payload)
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Product could not be saved')
    } finally {
      setSaving(false)
    }
  }

  return <Modal title={product ? `Edit ${product.name}` : 'Add Product'} onClose={onClose}>
    <form onSubmit={event => void submit(event)}>
      <div className="form-grid">
        <label className="field">Name *<input required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        <label className="field">Category *<select required value={form.categoryId} onChange={event => setForm({ ...form, categoryId: Number(event.target.value) })}>
          {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select></label>
        <label className="field">Product type *<select value={form.productType} onChange={event => {
          setForm({ ...form, productType: event.target.value as ProductType }); selectScope(0)
        }}>
          {productTypes.map(type => <option key={type} value={type}>{labelEnum(type)}</option>)}
        </select></label>
        {!product && <>
          <label className="field">Initial price ({currency}) *<input required type="number" min="0.01" step="0.01" value={form.price} onChange={event => setForm({ ...form, price: event.target.value })} /></label>
          <label className="field">Initial stock *<input required type="number" min="0" value={form.stock} onChange={event => setForm({ ...form, stock: Number(event.target.value) })} /></label>
        </>}
        <label className="field full">Description<textarea value={form.description ?? ''} onChange={event => setForm({ ...form, description: event.target.value || null })} /></label>
        {product && <p className="field full">Use name and description for display. Submit classification evidence for changes to the item, ingredients, allergens, or required disclosures.</p>}
        <label className="field full">Image URL<input value={form.imageUrl ?? ''} onChange={event => setForm({ ...form, imageUrl: event.target.value || null })} /></label>
        <label className="checkbox"><input type="checkbox" checked={form.available} onChange={event => setForm({ ...form, available: event.target.checked })} /> Available</label>
        <label className="checkbox"><input type="checkbox" checked={form.customizable} onChange={event => {
          setForm({ ...form, customizable: event.target.checked }); selectScope(0)
        }} /> Customizable</label>
        {!product && matching.length > 0 && <label className="field full">Reviewed classification
          <select value={selectedId} onChange={event => selectScope(Number(event.target.value))}>
            <option value={0}>Submit classification for review after saving</option>
            {matching.map(scope => <option key={scope.productId} value={scope.productId}>{scope.name}</option>)}
          </select>
        </label>}
        {!product && scopes && !matching.length && <p className="field full">
          {form.customizable ? 'Customizable products require individual review.'
            : 'No reviewed classification is available for this product type.'}{' '}
          Save the product, then submit its classification evidence.
        </p>}
        {!product && scopeError && <p>Reviewed classifications could not be loaded. You can save the product for review.</p>}
        {selected && <div className="field full">
          <dl>
            <dt>Sell unit</dt><dd>1 piece</dd>
            <dt>Packaging</dt><dd>{labelEnum(selected.packaging)}</dd>
            <dt>Processing</dt><dd>{labelEnum(selected.processing)}</dd>
            {selected.ingredients && <><dt>Ingredients</dt><dd>{selected.ingredients}</dd></>}
            <dt>Allergens</dt><dd>{selected.allergens}</dd>
            <dt>Disclosures</dt><dd>{selected.disclosures}</dd>
            {selected.manufacturer && <><dt>Manufacturer</dt><dd>{selected.manufacturer}</dd></>}
            {selected.dietaryDeclaration && <><dt>Dietary declaration</dt><dd>{selected.dietaryDeclaration}</dd></>}
            {selected.consumerCare && <><dt>Consumer care</dt><dd>{selected.consumerCare}</dd></>}
            <dt>Tax pricing basis</dt><dd>{labelEnum(selected.pricingBasis)}</dd>
          </dl>
          <label className="checkbox"><input type="checkbox" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
            I confirm this item and its disclosures match the reviewed classification.
          </label>
        </div>}
      </div>
      {error && <Feedback message={error} kind="error" />}
      <div className="form-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button>
        <button disabled={saving || !form.categoryId || Number(form.price || 1) <= 0 || Boolean(selected && !confirmed)}>
          {saving ? 'Saving…' : 'Save Product'}
        </button>
      </div>
    </form>
  </Modal>
}

function VariantForm({ variant, currency, onClose, onSave }: { variant?: ProductVariant; currency: string; onClose(): void; onSave(request: StoreOperatorVariantRequest): Promise<void> }) {
  const [form, setForm] = useState<StoreOperatorVariantRequest>({ name: variant?.name ?? '', sku: variant?.sku ?? '', quantityValue: String(variant?.quantityValue ?? 1), unitType: variant?.unitType ?? 'PIECE', price: String(variant?.price ?? ''), stock: variant?.stock ?? 0, defaultVariant: variant?.defaultVariant ?? false, active: variant?.active ?? true, available: variant?.available ?? true, expectedVersion: variant?.version }); const [saving, setSaving] = useState(false); const [error, setError] = useState('')
  const submit = async (event: React.FormEvent) => { event.preventDefault(); setSaving(true); setError(''); try { await onSave(form) } catch (failure) { setError(failure instanceof Error ? failure.message : 'Variant could not be saved') } finally { setSaving(false) } }
  return <Modal title={variant ? `Edit ${variant.name}` : 'Add Variant'} onClose={onClose}><form onSubmit={(event) => void submit(event)}><div className="form-grid"><div className="field"><label htmlFor="seller-variant-name">Label *</label><input id="seller-variant-name" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></div><div className="field"><label htmlFor="seller-variant-sku">SKU *</label><input id="seller-variant-sku" required value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></div><div className="field"><label htmlFor="seller-variant-quantity">Quantity *</label><input id="seller-variant-quantity" type="number" min="0.001" step="0.001" required value={form.quantityValue} onChange={(event) => setForm({ ...form, quantityValue: event.target.value })} /></div><div className="field"><label htmlFor="seller-variant-unit">Unit *</label><select id="seller-variant-unit" value={form.unitType} onChange={(event) => setForm({ ...form, unitType: event.target.value as UnitType })}>{unitTypes.map((unit) => <option key={unit} value={unit}>{labelEnum(unit)}</option>)}</select></div><div className="field"><label htmlFor="seller-variant-price">Price ({currency}) *</label><input id="seller-variant-price" type="number" min="0.01" step="0.01" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></div><div className="field"><label htmlFor="seller-variant-stock">Stock *</label><input id="seller-variant-stock" type="number" min="0" required value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} /></div><label className="checkbox"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} /> Active</label><label className="checkbox"><input type="checkbox" checked={form.available} onChange={(event) => setForm({ ...form, available: event.target.checked })} /> Available</label></div>{error && <Feedback message={error} kind="error" />}<div className="form-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={saving || Number(form.price) <= 0 || form.stock < 0}>{saving ? 'Saving…' : 'Save Variant'}</button></div></form></Modal>
}

function VariantManager({ product, storeId, token, currency, onClose }: { product: Product; storeId: number; token: string; currency: string; onClose(): void }) {
  const [variants, setVariants] = useState<ProductVariant[]>([]); const [editing, setEditing] = useState<ProductVariant | 'new' | null>(null); const [error, setError] = useState(''); const load = useCallback(() => { void storeOperatorApi.variants(token, storeId, product.id).then(setVariants).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Variants could not be loaded')) }, [product.id, storeId, token]); useEffect(load, [load])
  const save = async (request: StoreOperatorVariantRequest) => { if (editing === 'new') await storeOperatorApi.createVariant(token, storeId, product.id, request); else if (editing) await storeOperatorApi.updateVariant(token, storeId, product.id, editing.id, request); setEditing(null); load() }
  return <Modal title={`Variants — ${product.name}`} onClose={onClose}><CompliancePanel type="PRODUCT" id={product.id} token={token ?? ""} title="Product compliance classification"/><div className="page-heading compact"><p>Manage sell units, price, stock and availability.</p><button onClick={() => setEditing('new')}>Add Variant</button></div>{error && <Feedback message={error} kind="error" />}<div className="operator-card-list">{variants.map((variant) => <article className="metric-card" key={variant.id}><h3>{variant.name}</h3><CompliancePanel type="VARIANT" id={variant.id} token={token ?? ""} title="Variant classification" refreshKey={variant.version}/><p><code>{variant.sku}</code> · {variant.quantityValue} {labelEnum(variant.unitType)}</p><strong>{money(variant.price, currency)}</strong><p>Stock: {variant.stock}</p><StatusBadge active={variant.active} /><StatusBadge active={variant.available} on="Available" off="Unavailable" /><div className="actions"><button className="link-button" onClick={() => setEditing(variant)}>Edit</button>{!variant.defaultVariant && <button className="danger-link" onClick={() => void storeOperatorApi.setVariantActive(token, storeId, product.id, variant, !variant.active).then(load).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Variant could not be changed'))}>{variant.active ? 'Deactivate' : 'Activate'}</button>}</div></article>)}</div>{editing && <VariantForm variant={editing === 'new' ? undefined : editing} currency={currency} onClose={() => setEditing(null)} onSave={save} />}</Modal>
}

export function StoreOperatorCatalogPage() {
  const { token, stores } = useStoreOperatorAuth(); const { storeId } = useParams(); const id = Number(storeId); const store = stores.find((item) => item.id === id); const [products, setProducts] = useState<Product[]>([]); const [categories, setCategories] = useState<Category[]>([]); const [editing, setEditing] = useState<Product | 'new' | null>(null); const [variantProduct, setVariantProduct] = useState<Product | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [catalogRevision, setCatalogRevision] = useState(0); const [addingCategory, setAddingCategory] = useState(false)
  const load = useCallback(async () => { if (!token || !id) return; setLoading(true); try { const [page, allowed] = await Promise.all([storeOperatorApi.products(token, id), storeOperatorApi.categories(token, id)]); setProducts(page.content); setCategories(allowed); setCatalogRevision(revision => revision + 1); setError('') } catch (failure) { setError(failure instanceof Error ? failure.message : 'Catalog could not be loaded') } finally { setLoading(false) } }, [id, token]); useEffect(() => { void load() }, [load])
  if (!store) return <div className="empty">Store unavailable.</div>
  const save = async (request: StoreOperatorProductCreate | StoreOperatorProductUpdate) => { if (!token) return; if (editing === 'new') await storeOperatorApi.createProduct(token, id, request as StoreOperatorProductCreate); else if (editing) await storeOperatorApi.updateProduct(token, id, editing.id, request as StoreOperatorProductUpdate); setEditing(null); setMessage(editing === 'new' ? ('classificationProductId' in request && request.classificationProductId ? 'Product created and commercially eligible.' : 'Product created. Submit classification evidence for review.') : 'Product updated.'); await load() }
  return <><div className="page-heading"><div><h1>Catalog</h1><p>{store.name} · Prices in {store.currency}</p></div>{store.role === 'STORE_MANAGER' && <div className="actions">
    <button className="secondary" onClick={() => setAddingCategory(true)}>Add Category</button>
    <button disabled={!categories.length} onClick={() => setEditing('new')}>Add Product</button>
  </div>}</div>{message && <Feedback message={message} />}{error && <Feedback message={error} kind="error" />}{loading ? <p>Loading products…</p> : products.length ? <div className="operator-card-list">{products.map((product) => <article className="metric-card operator-product-card" key={product.id}><div><h2>{product.name}</h2><p>{product.categoryName} · {labelEnum(product.productType)}</p></div><strong>{money(product.price, store.currency)}</strong><p>Default stock: {product.stock}</p><StatusBadge active={product.active} /><StatusBadge active={product.available} on="Available" off="Unavailable" /><div className="actions"><button className="link-button" onClick={() => setVariantProduct(product)}>Variants</button>{store.role === 'STORE_MANAGER' && <><button className="link-button" onClick={() => setEditing(product)}>Edit</button><button className="danger-link" onClick={() => token && void storeOperatorApi.setProductActive(token, id, product.id, !product.active).then(() => { setMessage(product.active ? 'Product deactivated.' : 'Product activated.'); return load() }).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Product could not be changed'))}>{product.active ? 'Deactivate' : 'Activate'}</button></>}</div>{token && store.role === 'STORE_MANAGER' && <CompliancePanel type="PRODUCT" id={product.id} token={token} title="Commercial eligibility" refreshKey={catalogRevision} />}</article>)}</div> : <div className="empty">No products have been created for this Store.</div>}{addingCategory && token && <CategoryForm onClose={() => setAddingCategory(false)} onSave={async name => {
    await storeOperatorApi.createCategory(token, id, name)
    setAddingCategory(false)
    setMessage('Category created.')
    await load()
  }} />}{editing && token && <ProductForm token={token} storeId={id} product={editing === 'new' ? undefined : editing} categories={categories} currency={store.currency} onClose={() => setEditing(null)} onSave={save} />}{variantProduct && token && <VariantManager product={variantProduct} storeId={id} token={token} currency={store.currency} onClose={() => { setVariantProduct(null); void load() }} />}</>
}
