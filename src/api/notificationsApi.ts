import { apiRequest, bearerApiRequest } from './client'
import type { FoodNestNotification, NotificationPage, NotificationReadAll, NotificationUnreadCount } from '../types/notifications'

const paging = (page: number) => `?page=${page}&size=20&sort=createdAt%2Cdesc`

export const adminNotificationsApi = {
  list: (page = 0) => apiRequest<NotificationPage>(`/api/admin/notifications${paging(page)}`),
  unreadCount: () => apiRequest<NotificationUnreadCount>('/api/admin/notifications/unread-count'),
  markRead: (id: string) => apiRequest<FoodNestNotification>(`/api/admin/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest<NotificationReadAll>('/api/admin/notifications/read-all', { method: 'PATCH' }),
}

const storeQuery = (storeId: number, page?: number) =>
  `?scope=STORE_OPERATOR&storeId=${storeId}${page === undefined ? '' : `&page=${page}&size=20&sort=createdAt%2Cdesc`}`

export const storeNotificationsApi = {
  list: (token: string, storeId: number, page = 0) => bearerApiRequest<NotificationPage>(
    `/api/notifications${storeQuery(storeId, page)}`, token,
  ),
  unreadCount: (token: string, storeId: number) => bearerApiRequest<NotificationUnreadCount>(
    `/api/notifications/unread-count${storeQuery(storeId)}`, token,
  ),
  markRead: (token: string, id: string) => bearerApiRequest<FoodNestNotification>(
    `/api/notifications/${id}/read`, token, { method: 'PATCH' },
  ),
  markAllRead: (token: string, storeId: number) => bearerApiRequest<NotificationReadAll>(
    `/api/notifications/read-all${storeQuery(storeId)}`, token, { method: 'PATCH' },
  ),
}

export const riderNotificationsApi = {
  list: (token: string, page = 0) => bearerApiRequest<NotificationPage>(
    `/api/rider/notifications${paging(page)}`, token,
  ),
  unreadCount: (token: string) => bearerApiRequest<NotificationUnreadCount>(
    '/api/rider/notifications/unread-count', token,
  ),
  markRead: (token: string, id: string) => bearerApiRequest<FoodNestNotification>(
    `/api/rider/notifications/${id}/read`, token, { method: 'PATCH' },
  ),
  markAllRead: (token: string) => bearerApiRequest<NotificationReadAll>(
    '/api/rider/notifications/read-all', token, { method: 'PATCH' },
  ),
}
