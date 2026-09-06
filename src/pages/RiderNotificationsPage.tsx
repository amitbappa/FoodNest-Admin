import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { riderNotificationsApi } from '../api/notificationsApi'
import { useRiderAuth } from '../auth/RiderAuthContext'
import { NotificationInbox } from '../components/NotificationInbox'

export function RiderNotificationsPage() {
  const { token } = useRiderAuth(); const navigate = useNavigate(); const value = token ?? ''
  return <NotificationInbox title="Rider notifications" description="Assignment and operations updates for your active Rider profile."
    load={useCallback((page: number) => riderNotificationsApi.list(value, page), [value])}
    markRead={useCallback((id: string) => riderNotificationsApi.markRead(value, id), [value])}
    markAllRead={useCallback(() => riderNotificationsApi.markAllRead(value), [value])}
    onOpenOrder={useCallback((notification) => { if (notification.orderId) navigate(`/rider?orderId=${notification.orderId}`) }, [navigate])} />
}
