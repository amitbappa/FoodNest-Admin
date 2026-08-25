import { apiRequest } from './client'
import type { AdminUserLookup, Page, StoreMembership, StoreMembershipRole } from '../types/admin'
import type { Category, CategoryFilters, CategoryRequest, Product, ProductCreateRequest, ProductFilters, ProductUpdateRequest, ProductVariant, ProductVariantRequest, Store, StoreFilters, StoreRequest } from '../types/catalog'

function query(params: Record<string, unknown>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const encoded = search.toString()
  return encoded ? `?${encoded}` : ''
}

export const storesApi = {
  list: (filters: StoreFilters = {}) => apiRequest<Page<Store>>(`/api/admin/stores${query({ size: 20, ...filters })}`),
  get: (id: number) => apiRequest<Store>(`/api/admin/stores/${id}`),
  create: (request: StoreRequest) => apiRequest<Store>('/api/admin/stores', { method: 'POST', body: JSON.stringify(request) }),
  update: (id: number, request: StoreRequest) => apiRequest<Store>(`/api/admin/stores/${id}`, { method: 'PUT', body: JSON.stringify(request) }),
  deactivate: (id: number) => apiRequest<void>(`/api/admin/stores/${id}`, { method: 'DELETE' }),
}

export const storeMembershipsApi = {
  list: (storeId: number) => apiRequest<StoreMembership[]>(`/api/admin/stores/${storeId}/members`),
  add: (storeId: number, userId: number, role: StoreMembershipRole) => apiRequest<StoreMembership>(`/api/admin/stores/${storeId}/members`, { method: 'POST', body: JSON.stringify({ userId, role }) }),
  changeRole: (storeId: number, membershipId: number, role: StoreMembershipRole) => apiRequest<StoreMembership>(`/api/admin/stores/${storeId}/members/${membershipId}`, { method: 'PATCH', body: JSON.stringify({ role }) }),
  remove: (storeId: number, membershipId: number) => apiRequest<void>(`/api/admin/stores/${storeId}/members/${membershipId}`, { method: 'DELETE' }),
  searchUsers: (value: string) => {
    const normalized = value.trim()
    return apiRequest<AdminUserLookup[]>(`/api/admin/users/search${query(/^\d+$/.test(normalized) ? { userId: normalized } : { query: normalized })}`)
  },
}

export const categoriesApi = {
  list: (filters: CategoryFilters = {}) => apiRequest<Page<Category>>(`/api/admin/categories${query({ size: 20, ...filters })}`),
  forStore: (storeId: number, filters: CategoryFilters = {}) => apiRequest<Page<Category>>(`/api/admin/stores/${storeId}/categories${query({ size: 100, ...filters })}`),
  create: (storeId: number, request: CategoryRequest) => apiRequest<Category>(`/api/admin/stores/${storeId}/categories`, { method: 'POST', body: JSON.stringify(request) }),
  update: (id: number, request: CategoryRequest) => apiRequest<Category>(`/api/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(request) }),
  deactivate: (id: number) => apiRequest<void>(`/api/admin/categories/${id}`, { method: 'DELETE' }),
}

export const productsApi = {
  list: (filters: ProductFilters = {}) => apiRequest<Page<Product>>(`/api/admin/products${query({ size: 20, ...filters })}`),
  create: (request: ProductCreateRequest) => apiRequest<Product>('/api/admin/products', { method: 'POST', body: JSON.stringify(request) }),
  update: (id: number, request: ProductUpdateRequest) => apiRequest<Product>(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(request) }),
  stock: (id: number, stock: number) => apiRequest<Product>(`/api/admin/products/${id}/stock`, { method: 'PUT', body: JSON.stringify({ stock }) }),
  enable: (id: number) => apiRequest<Product>(`/api/admin/products/${id}/enable`, { method: 'PUT' }),
  disable: (id: number) => apiRequest<Product>(`/api/admin/products/${id}/disable`, { method: 'PUT' }),
}

export const variantsApi = {
  list: (productId: number, page = 0) => apiRequest<Page<ProductVariant>>(`/api/admin/products/${productId}/variants${query({ page, size: 20, sort: 'id' })}`),
  create: (productId: number, request: ProductVariantRequest) => apiRequest<ProductVariant>(`/api/admin/products/${productId}/variants`, { method: 'POST', body: JSON.stringify(request) }),
  update: (productId: number, id: number, request: ProductVariantRequest) => apiRequest<ProductVariant>(`/api/admin/products/${productId}/variants/${id}`, { method: 'PUT', body: JSON.stringify(request) }),
  makeDefault: (productId: number, id: number) => apiRequest<ProductVariant>(`/api/admin/products/${productId}/variants/${id}/default`, { method: 'PUT' }),
  deactivate: (productId: number, id: number) => apiRequest<void>(`/api/admin/products/${productId}/variants/${id}`, { method: 'DELETE' }),
}
