import { useEffect, useState } from 'react'
import { adminApi } from '../api/adminApi'
import type { DashboardSummary } from '../types/admin'
import { Link } from 'react-router-dom'

const cards: Array<[keyof DashboardSummary, string]> = [
  ['createdOrders', 'Created orders'], ['confirmedOrders', 'Confirmed orders'],
  ['shippedOrders', 'Shipped orders'], ['deliveredOrders', 'Delivered'],
  ['cancelledOrders', 'Cancelled'], ['activeStores', 'Active stores'],
  ['unavailableProducts', 'Unavailable products'], ['lowStockProducts', 'Low-stock products'],
]

const links: Partial<Record<keyof DashboardSummary, string>> = {
  activeStores: '/stores?active=true',
  unavailableProducts: '/products?available=false',
  lowStockProducts: '/products?lowStock=true',
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const load = () => void adminApi.dashboard().then((value) => { if (active) { setSummary(value); setError('') } })
      .catch(() => { if (active) setError('Dashboard data is temporarily unavailable') })
    load()
    const timer = window.setInterval(load, 60_000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])
  return <><div className="page-heading"><div><h1>Dashboard</h1><p>Current operational summary</p></div></div>
    {error && <div className="error" role="alert">{error}</div>}
    {!summary ? <p aria-live="polite">Loading dashboard…</p> : <section className="card-grid" aria-label="Dashboard summary">
      {cards.map(([key, label]) => <article className="metric-card" key={key}><span>{label}</span><strong>{summary[key]}</strong>{links[key] && <Link to={links[key]}>Open view</Link>}</article>)}
    </section>}</>
}
