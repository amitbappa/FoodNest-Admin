import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ordersApi } from '../api/ordersApi'
import { adminSettlementsApi } from '../api/settlementsApi'
import { storesApi } from '../api/catalogApi'
import { Feedback } from '../components/Feedback'
import { OrderDetail } from '../components/OrderDetail'
import { Pagination } from '../components/Pagination'
import type { Page } from '../types/admin'
import type { OrderChannel, Store } from '../types/catalog'
import type { AdminOrderDetail, AdminOrderSummary, OrderStatus } from '../types/orders'
import type { OrderSettlementBreakdown } from '../types/settlements'
import { labelEnum, money, paymentMethodLabel, paymentStatusLabel } from '../utils/format'

const statuses: OrderStatus[] = ['CREATED', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED']
const channels: OrderChannel[] = ['FOOD', 'MARKET']
const dateTime = (value: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const startOfDay = (value: string | null) => value ? `${value}T00:00:00` : undefined
const endOfDay = (value: string | null) => value ? `${value}T23:59:59.999999999` : undefined

export function OrdersPage() {
  const [params, setParams] = useSearchParams(); const [data, setData] = useState<Page<AdminOrderSummary> | null>(null); const [stores, setStores] = useState<Store[]>([])
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [detail, setDetail] = useState<AdminOrderDetail | null>(null); const [settlement, setSettlement] = useState<OrderSettlementBreakdown | null>(null); const [detailLoading, setDetailLoading] = useState(false)
  const page = Number(params.get('page') ?? 0); const search = params.get('orderNumber') ?? ''
  const patch = (values: Record<string, string | undefined>) => { const next = new URLSearchParams(params); Object.entries(values).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key)); if (!('page' in values)) next.set('page', '0'); setParams(next) }
  const load = useCallback(() => { const filters = { page, status: (params.get('status') || undefined) as OrderStatus | undefined, channel: (params.get('channel') || undefined) as OrderChannel | undefined, storeId: Number(params.get('storeId') || 0) || undefined, orderNumber: search || undefined, createdFrom: startOfDay(params.get('createdFrom')), createdTo: endOfDay(params.get('createdTo')) }; setLoading(true); setError(''); void ordersApi.list(filters).then(setData).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Orders could not be loaded')).finally(() => setLoading(false)) }, [page, params, search]) // URL parameters are the authoritative filter state.
  useEffect(load, [load])
  useEffect(() => { void storesApi.list({ size: 100, sort: 'name' }).then((result) => setStores(result.content ?? [])).catch(() => setError('Store choices could not be loaded')) }, [])
  const open = useCallback(async (id: number) => { setDetailLoading(true); setError(''); try { const [order, sellerSettlement] = await Promise.all([ordersApi.detail(id), adminSettlementsApi.order(id)]); setDetail(order); setSettlement(sellerSettlement) } catch (failure) { setError(failure instanceof Error ? failure.message : 'Order detail could not be loaded') } finally { setDetailLoading(false) } }, [])
  const linkedOrderId = Number(params.get('orderId') ?? 0)
  useEffect(() => { if (linkedOrderId > 0) void open(linkedOrderId) }, [linkedOrderId, open])
  const changed = (text: string) => { setDetail(null); setSettlement(null); setMessage(text); load() }
  const reset = () => setParams(new URLSearchParams())
  return <><div className="page-heading"><div><h1>Orders</h1><p>Platform-wide transaction and fulfillment oversight.</p></div><button className="secondary" onClick={load}>Refresh</button></div>
    {message && <Feedback message={message} />}{error && <Feedback message={error} kind="error" />}
    <form className="filters order-filters" onSubmit={(event) => { event.preventDefault(); patch({ orderNumber: new FormData(event.currentTarget).get('orderNumber')?.toString() }) }}>
      <input name="orderNumber" defaultValue={search} aria-label="Order number" placeholder="Search order number" /><button>Search</button>
      <select aria-label="Order status" value={params.get('status') ?? ''} onChange={(event) => patch({ status: event.target.value || undefined })}><option value="">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{labelEnum(status)}</option>)}</select>
      <select aria-label="Order channel" value={params.get('channel') ?? ''} onChange={(event) => patch({ channel: event.target.value || undefined })}><option value="">All channels</option>{channels.map((channel) => <option key={channel}>{channel}</option>)}</select>
      <select aria-label="Order store" value={params.get('storeId') ?? ''} onChange={(event) => patch({ storeId: event.target.value || undefined })}><option value="">All stores</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select>
      <label className="inline-field">Created from<input type="date" value={params.get('createdFrom') ?? ''} onChange={(event) => patch({ createdFrom: event.target.value || undefined })} /></label>
      <label className="inline-field">Created to<input type="date" value={params.get('createdTo') ?? ''} onChange={(event) => patch({ createdTo: event.target.value || undefined })} /></label>
      <button type="button" className="secondary" onClick={reset}>Reset filters</button>
    </form>
    {detailLoading && <p>Loading order detail…</p>}
    {loading ? <p>Loading orders…</p> : data?.content?.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Created</th><th>Store</th><th>Channel</th><th>Customer</th><th>Status</th><th>Payment</th><th>Payable</th><th>Actions</th></tr></thead><tbody>{data.content.map((order) => <tr key={order.id}><td><strong>{order.orderNumber}</strong><small>#{order.id}</small></td><td>{dateTime(order.createdAt)}</td><td>{order.storeName ?? 'Snapshot unavailable'}</td><td>{order.channel}</td><td>{order.customerName ?? <span className="redacted">Redacted</span>}</td><td><span className={`status order-${order.status.toLowerCase()}`}>{labelEnum(order.status)}</span></td><td>{paymentStatusLabel(order.paymentMethod, order.paymentStatus, order.status)}<small>{order.paymentMethod ? `${paymentMethodLabel(order.paymentMethod)} · ${order.paymentCurrency ?? ''}` : '—'}</small></td><td>{money(order.payableAmount, order.currency)}</td><td><button className="link-button" onClick={() => void open(order.id)}>View</button></td></tr>)}</tbody></table></div> : <div className="empty">No orders match these filters.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={(next) => patch({ page: String(next) })} />}
    {detail && <OrderDetail order={detail} settlement={settlement} onClose={() => { setDetail(null); setSettlement(null) }} onChanged={changed} onRefresh={() => void open(detail.id)} />}
  </>
}
