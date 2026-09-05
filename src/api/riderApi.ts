import { bearerApiRequest } from './client'
import type { DeliveryAssignment, DeliveryPage, RiderProfile } from '../types/delivery'

interface LoginResponse { token: string }

export const riderApi = {
  async login(email: string, password: string): Promise<LoginResponse> {
    const response = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      credentials: 'omit', body: JSON.stringify({ email, password }),
    })
    if (!response.ok) throw new Error('Unable to sign in with those credentials')
    return response.json() as Promise<LoginResponse>
  },
  me: (token: string) => bearerApiRequest<RiderProfile>('/api/rider/me', token),
  deliveries: (token: string, page = 0) => bearerApiRequest<DeliveryPage>(
    `/api/rider/deliveries?page=${page}&size=20&sort=assignedAt%2Cdesc`, token,
  ),
  delivery: (token: string, id: number) => bearerApiRequest<DeliveryAssignment>(`/api/rider/deliveries/${id}`, token),
  deliveryForOrder: (token: string, orderId: number) => bearerApiRequest<DeliveryAssignment>(
    `/api/rider/deliveries/by-order/${orderId}`, token,
  ),
  action: (token: string, id: number, action: 'accept' | 'pickup' | 'out-for-delivery' | 'deliver', expectedVersion: number, note?: string) =>
    bearerApiRequest<DeliveryAssignment>(`/api/rider/deliveries/${id}/${action}`, token, {
      method: 'POST', body: JSON.stringify({ expectedVersion, note: note || undefined }),
    }),
}
