import { apiRequest, clearCsrfToken, refreshCsrfToken } from './client'
import type { AdminSession, DashboardSummary } from '../types/admin'

export const adminApi = {
  login: (email: string, password: string) => apiRequest<AdminSession>('/api/admin/session/login', {
    method: 'POST', body: JSON.stringify({ email, password }),
  }),
  session: () => apiRequest<AdminSession>('/api/admin/session/me'),
  refreshCsrf: () => refreshCsrfToken(),
  dashboard: () => apiRequest<DashboardSummary>('/api/admin/dashboard'),
  logout: async () => {
    await apiRequest<void>('/api/admin/session/logout', { method: 'POST' })
    clearCsrfToken()
  },
}
