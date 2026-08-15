import { beforeEach, describe, expect, it, vi } from 'vitest'
import { categoriesApi, productsApi, storesApi, variantsApi } from '../api/catalogApi'
import { clearCsrfToken } from '../api/client'

const ok = (body: unknown = {}) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }))
const noContent = () => Promise.resolve(new Response(null, { status: 204 }))

beforeEach(() => {
  clearCsrfToken()
  vi.restoreAllMocks()
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    if (String(input).endsWith('/csrf')) return ok({ headerName: 'X-CSRF-TOKEN', token: 'catalog-csrf' })
    return init?.method === 'DELETE' ? noContent() : ok({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 })
  })
})

describe('catalog API contracts', () => {
  it('sends bounded store filters', async () => {
    await storesApi.list({ page: 2, search: 'fresh', type: 'GROCERY', channel: 'MARKET', active: true, acceptingOrders: false })
    expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining('/api/admin/stores?'), expect.anything())
    const url = String(vi.mocked(fetch).mock.calls.at(-1)?.[0])
    expect(url).toContain('page=2'); expect(url).toContain('size=20'); expect(url).toContain('type=GROCERY'); expect(url).toContain('acceptingOrders=false')
  })

  it('creates, edits, and deactivates a store using CSRF', async () => {
    const request = { code: 'FOOD-1', name: 'Food One', type: 'RESTAURANT' as const, description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 0, deliveryFee: 0, handlingFee: 0, estimatedPreparationMinutes: 10 }
    await storesApi.create(request); await storesApi.update(7, request); await storesApi.deactivate(7)
    const calls = vi.mocked(fetch).mock.calls
    expect(calls.some(([url, init]) => String(url) === '/api/admin/stores' && init?.method === 'POST')).toBe(true)
    expect(calls.some(([url, init]) => String(url) === '/api/admin/stores/7' && init?.method === 'PUT')).toBe(true)
    expect(calls.some(([url, init]) => String(url) === '/api/admin/stores/7' && init?.method === 'DELETE')).toBe(true)
    expect(new Headers(calls.find(([url]) => String(url) === '/api/admin/stores')?.[1]?.headers).get('X-CSRF-TOKEN')).toBe('catalog-csrf')
  })

  it('lists scoped categories and performs create/edit/deactivate', async () => {
    const request = { name: 'Produce', description: '', imageUrl: '', displayOrder: 1, active: true }
    await categoriesApi.list({ storeId: 4, active: true, search: 'prod' }); await categoriesApi.create(4, request); await categoriesApi.update(8, request); await categoriesApi.deactivate(8)
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url))
    expect(urls.some((url) => url.includes('/api/admin/categories?') && url.includes('storeId=4'))).toBe(true)
    expect(urls).toContain('/api/admin/stores/4/categories'); expect(urls).toContain('/api/admin/categories/8')
  })

  it('sends product pagination and all approved filters', async () => {
    await productsApi.list({ page: 1, storeId: 2, categoryId: 3, productType: 'FISH', active: true, available: false, lowStock: true, search: 'salmon' })
    const url = String(vi.mocked(fetch).mock.calls.at(-1)?.[0])
    for (const expected of ['page=1', 'storeId=2', 'categoryId=3', 'productType=FISH', 'available=false', 'lowStock=true', 'search=salmon']) expect(url).toContain(expected)
  })

  it('creates and edits products without floating-point calculations', async () => {
    const create = { name: 'Rice', description: '', price: '42.50', stock: 9, storeId: 2, categoryId: 3, productType: 'GROCERY' as const, imageUrl: '', available: true, customizable: false }
    await productsApi.create(create); const update = { name: create.name, description: create.description, price: create.price, storeId: create.storeId, categoryId: create.categoryId, productType: create.productType, imageUrl: create.imageUrl, available: create.available, customizable: create.customizable }; await productsApi.update(9, update)
    const createBody = vi.mocked(fetch).mock.calls.find(([url]) => String(url) === '/api/admin/products')?.[1]?.body
    expect(createBody).toContain('"price":"42.50"')
  })

  it('updates product stock and activation', async () => {
    await productsApi.stock(9, 4); await productsApi.disable(9); await productsApi.enable(9)
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url))
    expect(urls).toContain('/api/admin/products/9/stock'); expect(urls).toContain('/api/admin/products/9/disable'); expect(urls).toContain('/api/admin/products/9/enable')
  })

  it('manages variants including price stock default and deactivation', async () => {
    const variant = { name: '1 kg', sku: 'RICE-1KG', quantityValue: '1', unitType: 'KILOGRAM' as const, price: '80.00', stock: 12, defaultVariant: false, active: true, available: true }
    await variantsApi.list(9, 1); await variantsApi.create(9, variant); await variantsApi.update(9, 11, { ...variant, price: '85.00', stock: 8 }); await variantsApi.makeDefault(9, 11); await variantsApi.deactivate(9, 11)
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url))
    expect(urls.some((url) => url.includes('/api/admin/products/9/variants?page=1'))).toBe(true)
    expect(urls).toContain('/api/admin/products/9/variants/11/default'); expect(urls).toContain('/api/admin/products/9/variants/11')
  })
})
