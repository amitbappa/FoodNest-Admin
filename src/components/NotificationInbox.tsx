import { useCallback, useEffect, useState } from 'react'
import { Feedback } from './Feedback'
import { Pagination } from './Pagination'
import type { FoodNestNotification, NotificationPage, NotificationReadAll } from '../types/notifications'

interface NotificationInboxProps {
  title: string
  description: string
  load(page: number): Promise<NotificationPage>
  markRead(id: string): Promise<FoodNestNotification>
  markAllRead(): Promise<NotificationReadAll>
  onOpenOrder(notification: FoodNestNotification): void
}

export function NotificationInbox({ title, description, load: requestPage, markRead, markAllRead, onOpenOrder }: NotificationInboxProps) {
  const [page, setPage] = useState(0); const [data, setData] = useState<NotificationPage | null>(null)
  const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const load = useCallback(() => {
    setLoading(true); setError('')
    void requestPage(page).then(setData).catch((failure: unknown) =>
      setError(failure instanceof Error ? failure.message : 'Notifications could not be loaded')).finally(() => setLoading(false))
  }, [page, requestPage])
  useEffect(load, [load])
  const open = async (notification: FoodNestNotification) => {
    if (busy) return
    setBusy(true); setError('')
    try {
      if (!notification.read) await markRead(notification.id)
      onOpenOrder(notification)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Notification could not be opened')
      load()
    } finally { setBusy(false) }
  }
  const readAll = async () => {
    if (busy) return
    setBusy(true); setError('')
    try { await markAllRead(); load() }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Notifications could not be marked read') }
    finally { setBusy(false) }
  }
  const unread = data?.content.filter((item) => !item.read).length ?? 0
  return <>
    <div className="page-heading"><div><h1>{title}</h1><p>{description}</p></div><div className="actions">
      {unread > 0 && <button disabled={busy} onClick={() => void readAll()}>Mark all read</button>}
      <button className="secondary" disabled={loading} onClick={load}>Refresh</button>
    </div></div>
    {error && <Feedback kind="error" message={error} />}
    {loading ? <p>Loading notifications…</p> : data?.content.length ? <div className="notification-list">
      {data.content.map((notification) => <button type="button" className={`notification-card ${notification.read ? 'read' : 'unread'}`} key={notification.id} disabled={busy} onClick={() => void open(notification)}>
        <span><strong>{notification.title}</strong>{!notification.read && <small>Unread</small>}</span>
        <span>{notification.body}</span><small>{notification.aggregateType === 'SELLER_APPLICATION' ? `Seller application #${notification.aggregateId}` : notification.orderId ? `Order #${notification.orderId}` : 'FoodNest update'}</small>
      </button>)}
    </div> : <div className="empty">No notifications require attention.</div>}
    {data && <Pagination page={data.number} totalPages={data.totalPages} onChange={setPage} />}
  </>
}
