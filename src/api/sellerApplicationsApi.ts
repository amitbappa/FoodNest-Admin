import { apiRequest, bearerApiRequest } from './client'
import type { SellerApplication, SellerApplicationDraft, SellerApplicationPage, SellerApplicationStatus, SellerLoginResponse } from '../types/seller'

const pageQuery = (page = 0, extra = '') => `?page=${page}&size=20&sort=createdAt,desc${extra}`

export const sellerApplicationsApi = {
  async login(email: string, password: string): Promise<SellerLoginResponse> {
    const response = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
      body: JSON.stringify({ email, password }),
    })
    if (!response.ok) throw new Error('Unable to sign in with those credentials')
    return response.json() as Promise<SellerLoginResponse>
  },
  mine: (token: string, page = 0) => bearerApiRequest<SellerApplicationPage>(`/api/seller-applications/me${pageQuery(page)}`, token),
  get: (token: string, id: number) => bearerApiRequest<SellerApplication>(`/api/seller-applications/${id}`, token),
  create: (token: string, request: SellerApplicationDraft) => bearerApiRequest<SellerApplication>('/api/seller-applications', token, { method: 'POST', body: JSON.stringify(request) }),
  update: (token: string, id: number, request: SellerApplicationDraft) => bearerApiRequest<SellerApplication>(`/api/seller-applications/${id}`, token, { method: 'PATCH', body: JSON.stringify(request) }),
  submit: (token: string, application: SellerApplication) => bearerApiRequest<SellerApplication>(`/api/seller-applications/${application.id}/submit`, token, { method: 'POST', body: JSON.stringify({ expectedVersion: application.version }) }),
  withdraw: (token: string, application: SellerApplication) => bearerApiRequest<SellerApplication>(`/api/seller-applications/${application.id}/withdraw`, token, { method: 'POST', body: JSON.stringify({ expectedVersion: application.version }) }),
}

export const adminSellerApplicationsApi = {
  list: (page = 0, status?: SellerApplicationStatus, search?: string) => {
    const extra = `${status ? `&status=${encodeURIComponent(status)}` : ''}${search ? `&search=${encodeURIComponent(search)}` : ''}`
    return apiRequest<SellerApplicationPage>(`/api/admin/seller-applications${pageQuery(page, extra)}`)
  },
  get: (id: number) => apiRequest<SellerApplication>(`/api/admin/seller-applications/${id}`),
  review: (application: SellerApplication) => apiRequest<SellerApplication>(`/api/admin/seller-applications/${application.id}/review`, { method: 'POST', body: JSON.stringify({ expectedVersion: application.version }) }),
  approve: (application: SellerApplication) => apiRequest<SellerApplication>(`/api/admin/seller-applications/${application.id}/approve`, { method: 'POST', body: JSON.stringify({ expectedVersion: application.version }) }),
  reject: (application: SellerApplication, reason: string) => apiRequest<SellerApplication>(`/api/admin/seller-applications/${application.id}/reject`, { method: 'POST', body: JSON.stringify({ expectedVersion: application.version, reason }) }),
}
