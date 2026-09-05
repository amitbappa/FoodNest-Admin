import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { riderApi } from '../api/riderApi'
import { useRiderAuth } from '../auth/RiderAuthContext'
import { Feedback } from '../components/Feedback'
import { Pagination } from '../components/Pagination'
import type { DeliveryPage } from '../types/delivery'
import { labelEnum, paymentMethodLabel, paymentStatusLabel } from '../utils/format'

export function RiderDeliveriesPage() {
  const { token } = useRiderAuth(); const navigate = useNavigate(); const [params] = useSearchParams(); const [page, setPage] = useState(0)
  const [data, setData] = useState<DeliveryPage | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState('')
  const load = useCallback(() => {
    if (!token) return; setLoading(true); setError('')
    void riderApi.deliveries(token, page).then(setData).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Deliveries could not be loaded')).finally(() => setLoading(false))
  }, [token, page])
  // The effect invokes the page loader when its externally controlled paging state changes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(load, [load])
  useEffect(() => {
    const orderId = Number(params.get('orderId') ?? 0)
    if (!token || !orderId) return
    void riderApi.deliveryForOrder(token, orderId)
      .then((delivery) => navigate(`/rider/deliveries/${delivery.id}`, { replace: true }))
      .catch((failure: unknown) => setError(failure instanceof Error
        ? failure.message : 'The assigned delivery is no longer available'))
  }, [token, params, navigate])
  return <><div className="page-heading"><div><h1>Assigned deliveries</h1><p>Only deliveries assigned to your active Rider profile are visible.</p></div><button className="secondary" onClick={load}>Refresh</button></div>
    {error && <Feedback kind="error" message={error} />}
    {loading ? <p>Loading deliveries…</p> : data?.content.length ? <div className="table-wrap"><table><thead><tr><th>Order</th><th>Store</th><th>Status</th><th>Payment</th><th>Action</th></tr></thead><tbody>{data.content.map((delivery) => <tr key={delivery.id}><td><strong>{delivery.orderNumber}</strong><small>#{delivery.orderId}</small></td><td>{delivery.storeName ?? 'Store'}</td><td>{labelEnum(delivery.status)}</td><td>{delivery.paymentMethod ? paymentMethodLabel(delivery.paymentMethod) : '—'}<small>{paymentStatusLabel(delivery.paymentMethod, delivery.paymentStatus, delivery.orderStatus)}</small></td><td><button className="link-button" onClick={() => navigate(`/rider/deliveries/${delivery.id}`)}>Open</button></td></tr>)}</tbody></table></div> : <div className="empty">No deliveries are currently assigned.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}
  </>
}
