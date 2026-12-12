import { bearerApiRequest } from './client'
import type { DailyCatalogUpdate, StoreOperatorLoginResponse, StoreOperatorOrderDetail, StoreOperatorOrderPage, StoreOperatorProductCreate, StoreOperatorProductPage, StoreOperatorProductUpdate, StoreOperatorStore, StoreOperatorStoreUpdate, StoreOperatorTransitionResponse, StoreOperatorVariantRequest, StoreFulfillmentStatus } from '../types/storeOperator'
import type { StoreDeliveryStatus } from '../types/delivery'
import type { Category, Product, ProductVariant } from '../types/catalog'
import { storeFinancialApi } from './financialApi'

const query = (params: Record<string, string | number | undefined>) => {
  const value = new URLSearchParams()
  Object.entries(params).forEach(([key, item]) => { if (item !== undefined && item !== '') value.set(key, String(item)) })
  return value.size ? `?${value.toString()}` : ''
}

export const storeOperatorApi = {
  async login(email: string, password: string): Promise<StoreOperatorLoginResponse> {
    const response = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
      body: JSON.stringify({ email, password }),
    })
    if (!response.ok) throw new Error('Unable to sign in with those credentials')
    return response.json() as Promise<StoreOperatorLoginResponse>
  },
  stores: (token: string) => bearerApiRequest<StoreOperatorStore[]>('/api/store-operator/stores', token),
  store: (token: string, storeId: number) => bearerApiRequest<StoreOperatorStore>(`/api/store-operator/stores/${storeId}`, token),
  updateStore: (token: string, storeId: number, request: StoreOperatorStoreUpdate) => bearerApiRequest<StoreOperatorStore>(`/api/store-operator/stores/${storeId}`, token, { method: 'PATCH', body: JSON.stringify(request) }),
  financialSettings: storeFinancialApi.get,
  updateFinancialSettings: storeFinancialApi.update,
  categories: (token: string, storeId: number) => bearerApiRequest<Category[]>(`/api/store-operator/stores/${storeId}/categories`, token),
  createCategory: (token: string, storeId: number, name: string) => bearerApiRequest<Category>(
    `/api/store-operator/stores/${storeId}/categories`, token,
    { method: 'POST', body: JSON.stringify({ name, displayOrder: 0, active: true }) }),
  products: (token: string, storeId: number, page = 0, size = 100) => bearerApiRequest<StoreOperatorProductPage>(`/api/store-operator/stores/${storeId}/products${query({ page, size, sort: 'name' })}`, token),
  product: (token: string, storeId: number, productId: number) => bearerApiRequest<Product>(`/api/store-operator/stores/${storeId}/products/${productId}`, token),
  createProduct: (token: string, storeId: number, request: StoreOperatorProductCreate) => bearerApiRequest<Product>(`/api/store-operator/stores/${storeId}/products`, token, { method: 'POST', body: JSON.stringify(request) }),
  updateProduct: (token: string, storeId: number, productId: number, request: StoreOperatorProductUpdate) => bearerApiRequest<Product>(`/api/store-operator/stores/${storeId}/products/${productId}`, token, { method: 'PUT', body: JSON.stringify(request) }),
  setProductActive: (token: string, storeId: number, productId: number, active: boolean) => bearerApiRequest<Product>(`/api/store-operator/stores/${storeId}/products/${productId}/active`, token, { method: 'PATCH', body: JSON.stringify({ active }) }),
  variants: (token: string, storeId: number, productId: number) => bearerApiRequest<ProductVariant[]>(`/api/store-operator/stores/${storeId}/products/${productId}/variants`, token),
  createVariant: (token: string, storeId: number, productId: number, request: StoreOperatorVariantRequest) => bearerApiRequest<ProductVariant>(`/api/store-operator/stores/${storeId}/products/${productId}/variants`, token, { method: 'POST', body: JSON.stringify(request) }),
  updateVariant: (token: string, storeId: number, productId: number, variantId: number, request: StoreOperatorVariantRequest) => bearerApiRequest<ProductVariant>(`/api/store-operator/stores/${storeId}/products/${productId}/variants/${variantId}`, token, { method: 'PUT', body: JSON.stringify(request) }),
  setVariantActive: (token: string, storeId: number, productId: number, variant: ProductVariant, active: boolean) => bearerApiRequest<ProductVariant>(`/api/store-operator/stores/${storeId}/products/${productId}/variants/${variant.id}/active`, token, { method: 'PATCH', body: JSON.stringify({ active, expectedVersion: variant.version }) }),
  updatePrice: (token: string, storeId: number, productId: number, variant: ProductVariant, price: string) => bearerApiRequest<ProductVariant>(`/api/store-operator/stores/${storeId}/products/${productId}/variants/${variant.id}/price`, token, { method: 'PATCH', body: JSON.stringify({ price, expectedVersion: variant.version }) }),
  updateInventory: (token: string, storeId: number, productId: number, variant: ProductVariant, stock: number, available: boolean) => bearerApiRequest<ProductVariant>(`/api/store-operator/stores/${storeId}/products/${productId}/variants/${variant.id}/inventory`, token, { method: 'PATCH', body: JSON.stringify({ stock, available, expectedVersion: variant.version }) }),
  dailyUpdate: (token: string, storeId: number, updates: DailyCatalogUpdate[]) => bearerApiRequest<ProductVariant[]>(`/api/store-operator/stores/${storeId}/catalog/daily-update`, token, { method: 'PATCH', body: JSON.stringify({ updates }) }),
  orders: (token: string, storeId: number, page = 0) => bearerApiRequest<StoreOperatorOrderPage>(`/api/store-operator/stores/${storeId}/orders${query({ page, size: 20, sort: 'createdAt,desc' })}`, token),
  order: (token: string, storeId: number, orderId: number) => bearerApiRequest<StoreOperatorOrderDetail>(`/api/store-operator/stores/${storeId}/orders/${orderId}`, token),
  delivery: (token: string, storeId: number, orderId: number) => bearerApiRequest<StoreDeliveryStatus>(`/api/store-operator/stores/${storeId}/orders/${orderId}/delivery`, token),
  transition: (token: string, storeId: number, orderId: number, status: StoreFulfillmentStatus, reason?: string) => bearerApiRequest<StoreOperatorTransitionResponse>(`/api/store-operator/stores/${storeId}/orders/${orderId}/fulfillment-status`, token, { method: 'PATCH', body: JSON.stringify({ status, ...(reason ? { reason } : {}) }) }),
}
