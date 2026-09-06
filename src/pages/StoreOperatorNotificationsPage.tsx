import { useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { storeNotificationsApi } from '../api/notificationsApi'
import { NotificationInbox } from '../components/NotificationInbox'
import { useStoreOperatorAuth } from '../auth/StoreOperatorAuthContext'

export function StoreOperatorNotificationsPage() {
  const { token, stores } = useStoreOperatorAuth(); const { storeId } = useParams(); const navigate = useNavigate()
  const id = Number(storeId); const store = stores.find((candidate) => candidate.id === id)
  const bearerToken = token ?? ''
  const load = useCallback((page: number) => storeNotificationsApi.list(bearerToken, id, page), [bearerToken, id])
  const markRead = useCallback((notificationId: string) => storeNotificationsApi.markRead(bearerToken, notificationId), [bearerToken])
  const markAll = useCallback(() => storeNotificationsApi.markAllRead(bearerToken, id), [bearerToken, id])
  if (!store || !token) return <div className="empty">This Store is no longer assigned to your account.</div>
  return <NotificationInbox
    title={`${store.name} notifications`}
    description="New orders and operational changes for this Store."
    load={load} markRead={markRead} markAllRead={markAll}
    onOpenOrder={(notification) => { if (notification.orderId) navigate(`/store-operator/stores/${id}/orders/${notification.orderId}`) }}
  />
}
