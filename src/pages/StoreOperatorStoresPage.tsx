import { Link } from 'react-router-dom'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'
import { labelEnum } from '../utils/format'

export function StoreOperatorStoresPage() {
  const { stores, refreshStores } = useStoreOperatorAuth()
  return <><div className="page-heading"><div><h1>Assigned Stores</h1><p>Only Stores returned by the secured membership API are shown.</p></div><button className="secondary" onClick={() => void refreshStores()}>Refresh</button></div>
    <div className="operator-store-grid">{stores.map((store) => <article className="metric-card operator-store-card" key={store.id}><h2>{store.name}</h2><p>{store.code} · {labelEnum(store.type)}</p><p>{store.channel} · {labelEnum(store.operationalStatus)} · {labelEnum(store.role)}</p><div className="actions"><Link className="button-link" to={`/store-operator/stores/${store.id}`}>My Store</Link><Link className="button-link" to={`/store-operator/stores/${store.id}/availability`}>Business Hours</Link><Link className="button-link" to={`/store-operator/stores/${store.id}/promotions`}>Promotions</Link>{store.role === 'STORE_MANAGER' && <Link className="button-link" to={`/store-operator/stores/${store.id}/settlements`}>Earnings</Link>}<Link className="button-link" to={`/store-operator/stores/${store.id}/daily-update`}>Daily Update</Link><Link className="button-link" to={`/store-operator/stores/${store.id}/orders`}>Orders</Link></div></article>)}</div>
  </>
}
