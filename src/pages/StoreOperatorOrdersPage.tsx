import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { storeOperatorApi } from '../api/storeOperatorApi'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { Feedback } from '../components/Feedback'
import { Pagination } from '../components/Pagination'
import { labelEnum, money, paymentMethodLabel, paymentStatusLabel } from '../utils/format'
import type { StoreOperatorOrderPage, StoreFulfillmentStatus } from '../types/storeOperator'

const dateTime = (value: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const statusClass = (status: StoreFulfillmentStatus) => status === 'LEGACY_UNTRACKED' || status === 'REJECTED' ? 'status-off' : status === 'READY_FOR_PICKUP' ? 'status-on' : 'status-default'

export function StoreOperatorOrdersPage() {
  const { token, stores, refreshStores, logout } = useStoreOperatorAuth(); const { storeId } = useParams(); const navigate = useNavigate(); const id = Number(storeId)
  const [data, setData] = useState<StoreOperatorOrderPage | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [page, setPage] = useState(0)
  const store = stores.find((item) => item.id === id)
  const load = useCallback(async () => {
    if (!token || !id) return; setLoading(true); setError('')
    try { setData(await storeOperatorApi.orders(token, id, page)) }
    catch (failure) { if (failure instanceof ApiError && failure.status === 401) { logout(); navigate('/store-operator/login', { replace: true }); return } if (failure instanceof ApiError && failure.status === 404) { await refreshStores().catch(() => undefined); navigate('/store-operator', { replace: true, state: { message: 'Store access or resource is no longer available.' } }); return } setError(failure instanceof Error ? failure.message : 'Orders could not be loaded') }
    finally { setLoading(false) }
  }, [token, id, page, refreshStores, navigate, logout])
  useEffect(() => { void load() }, [load])
  if (!store) return <div className="empty"><h1>Store unavailable</h1><p>This Store is not in your current authorized Store list.</p><Link className="button-link" to="/store-operator">Choose another Store</Link></div>
  return <><div className="page-heading"><div><h1>{store.name} orders</h1><p>{store.code} · {store.channel}</p></div><div><button className="secondary" onClick={() => void load()}>Refresh</button> <Link className="button-link" to="/store-operator">Stores</Link></div></div>
    {error && <Feedback message={error} kind="error" />}{loading ? <p>Loading orders…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Created</th><th>Customer</th><th>Order status</th><th>Fulfillment</th><th>Payment</th><th>Total</th><th>Action</th></tr></thead><tbody>{data.content.map((order) => <tr key={order.id}><td><strong>{order.orderNumber}</strong><small>#{order.id}</small></td><td>{dateTime(order.createdAt)}</td><td>{order.customerName ?? <span className="redacted">Redacted</span>}</td><td><span className="status status-default">{labelEnum(order.status)}</span></td><td><span className={`status ${statusClass(order.fulfillmentStatus)}`}>{labelEnum(order.fulfillmentStatus)}</span></td><td>{paymentMethodLabel(order.paymentMethod)}<small>{paymentStatusLabel(order.paymentMethod, order.paymentStatus, order.status)}</small></td><td>{money(order.payableAmount, order.currency)}</td><td><Link className="button-link" to={`/store-operator/stores/${id}/orders/${order.id}`}>View</Link></td></tr>)}</tbody></table></div> : <div className="empty">No orders are available for this Store.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}
  </>
}
