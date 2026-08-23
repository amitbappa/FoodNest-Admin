import { ApiError, apiRequest, clearCsrfToken, refreshCsrfToken } from './client'
import type { AdminSession, CatalogChangeAudit, DashboardSummary, Page } from '../types/admin'

export const adminApi = {
  login: (email: string, password: string) => apiRequest<AdminSession>('/api/admin/session/login', {
    method: 'POST', body: JSON.stringify({ email, password }),
  }),
  session: () => apiRequest<AdminSession>('/api/admin/session/me'),
  refreshCsrf: () => refreshCsrfToken(),
  dashboard: () => apiRequest<DashboardSummary>('/api/admin/dashboard'),
  catalogAudit: (storeId?: number, page = 0) => apiRequest<Page<CatalogChangeAudit>>(`/api/admin/catalog-audit?page=${page}&size=50&sort=createdAt,desc${storeId ? `&storeId=${storeId}` : ''}`),
  logout: async () => {
    try {
      await apiRequest<void>('/api/admin/session/logout', { method: 'POST' })
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 403) throw error
      await refreshCsrfToken()
      await apiRequest<void>('/api/admin/session/logout', { method: 'POST' })
    }
    clearCsrfToken()
  },
}
