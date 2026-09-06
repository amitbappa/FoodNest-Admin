import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { adminNotificationsApi } from '../api/notificationsApi'
import { NotificationInbox } from '../components/NotificationInbox'

export function AdminNotificationsPage() {
  const navigate = useNavigate()
  return <NotificationInbox
    title="Operational notifications"
    description="Only exceptional events that may require Admin action are shown here."
    load={useCallback((page: number) => adminNotificationsApi.list(page), [])}
    markRead={useCallback((id: string) => adminNotificationsApi.markRead(id), [])}
    markAllRead={useCallback(() => adminNotificationsApi.markAllRead(), [])}
    onOpenOrder={useCallback((notification) => notification.aggregateType === 'SELLER_APPLICATION'
      ? navigate(`/seller-applications/${notification.aggregateId}`)
      : notification.orderId && navigate(`/orders?orderId=${notification.orderId}`), [navigate])}
  />
}
