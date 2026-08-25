import { useCallback, useEffect, useState } from 'react'
import { adminApi } from '../api/adminApi'
import { storesApi } from '../api/catalogApi'
import { Feedback } from '../components/Feedback'
import { Pagination } from '../components/Pagination'
import { dateTime, labelEnum } from '../utils/format'
import type { CatalogChangeAudit, Page } from '../types/admin'
import type { Store } from '../types/catalog'

export function CatalogAuditPage() {
  const [data, setData] = useState<Page<CatalogChangeAudit> | null>(null); const [stores, setStores] = useState<Store[]>([]); const [storeId, setStoreId] = useState<number | undefined>(); const [page, setPage] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  const load = useCallback(() => { setLoading(true); void adminApi.catalogAudit(storeId, page).then(setData).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Catalog history could not be loaded')).finally(() => setLoading(false)) }, [page, storeId])
  // URL-like filter state drives the authoritative server page.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load]); useEffect(() => { void storesApi.list({ size: 100 }).then((result) => setStores(result.content)) }, [])
  return <><div className="page-heading"><div><h1>Seller Change History</h1><p>Read-only audit trail for Store, price, stock and availability changes.</p></div><button className="secondary" onClick={() => load()}>Refresh</button></div><div className="filters"><select aria-label="Audit Store" value={storeId ?? ''} onChange={(event) => { setStoreId(Number(event.target.value) || undefined); setPage(0) }}><option value="">All stores</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select></div>{error && <Feedback message={error} kind="error" />}{loading ? <p>Loading seller history…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Time</th><th>Store</th><th>Resource</th><th>Change</th><th>Actor</th><th>Old → new</th></tr></thead><tbody>{data.content.map((item) => <tr key={item.id}><td>{dateTime(item.createdAt)}</td><td>{item.storeName}<small>#{item.storeId}</small></td><td>{item.productName ?? 'Store'}<small>{item.variantName ?? ''}</small></td><td>{labelEnum(item.changeType)}</td><td>{item.actorName ?? 'Deleted user'}<small>{labelEnum(item.actorRole)}</small></td><td><code>{item.oldValue ?? '—'}</code><small>→ {item.newValue ?? '—'}</small></td></tr>)}</tbody></table></div> : <div className="empty">No seller catalog changes found.</div>}{data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}</>
}
