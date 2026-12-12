import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'

const managerStore = {
  id: 1, code: 'FISH-1', name: 'Morning Fish Market', type: 'FISH_MARKET',
  channel: 'MARKET', active: true, acceptingOrders: true, currency: 'INR',
  description: 'Daily catch', imageUrl: null, operationalStatus: 'OPEN',
  role: 'STORE_MANAGER',
}

const product = {
  id: 11, name: 'Hilsa Fish', description: 'Fresh', price: 900, stock: 8,
  createdAt: '2026-08-23T08:00:00', updatedAt: '2026-08-23T08:00:00', active: true,
  storeId: 1, storeName: managerStore.name, orderChannel: 'MARKET', categoryId: 4,
  categoryName: 'Fish', productType: 'FISH', imageUrl: null, available: true,
  customizable: false, defaultVariantId: 21,
  variants: [{
    id: 21, productId: 11, name: '1 kg', sku: 'HILSA-1KG', quantityValue: 1,
    unitType: 'KILOGRAM', price: 900, stock: 8, defaultVariant: true,
    active: true, available: true, createdAt: '2026-08-23T08:00:00',
    updatedAt: '2026-08-23T08:00:00', version: 3,
  }],
}

const page = (content: unknown[]) => ({ content, number: 0, size: 100, totalElements: content.length, totalPages: content.length ? 1 : 0 })
const json = (value: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } }))

beforeEach(() => {
  sessionStorage.clear()
  sessionStorage.setItem('foodnest_store_operator_token', 'test-token')
  vi.restoreAllMocks()
})

function baseFetch(store = managerStore) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(input)
    if (url === '/api/admin/session/me') return json({}, 401)
    if (url === '/api/store-operator/stores') return json([store])
    return json({ message: 'Unexpected request' }, 500)
  })
}

describe('Seller catalog management frontend', () => {
  it('lets a Store Manager update only the assigned Store delivery settings', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1')
    const configured = { ...managerStore, deliveryFee: 40, freeDeliveryThreshold: 800 }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([configured])
      if (url === '/api/store-operator/stores/1') return json(configured)
      if (url === '/api/store-operator/stores/1/financial-settings' && init?.method === 'PUT') {
        return json({ storeId: 1, currency: 'INR', deliveryFee: 50, freeDeliveryThreshold: 900 })
      }
      return json({}, 404)
    })

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Delivery settings' })).toBeVisible()
    const user = userEvent.setup()
    await user.clear(screen.getByLabelText('Delivery fee (INR)'))
    await user.type(screen.getByLabelText('Delivery fee (INR)'), '50')
    await user.clear(screen.getByLabelText('Free-delivery threshold (INR)'))
    await user.type(screen.getByLabelText('Free-delivery threshold (INR)'), '900')
    await user.click(screen.getByRole('button', { name: 'Save Delivery Settings' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/store-operator/stores/1/financial-settings',
      expect.objectContaining({ method: 'PUT' }),
    ))
    const request = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/financial-settings'))?.[1]
    expect(JSON.parse(String(request?.body))).toEqual({ deliveryFee: 50, freeDeliveryThreshold: 900 })
  })

  it('keeps Store Staff delivery settings read-only', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1')
    const staff = { ...managerStore, role: 'STORE_STAFF', deliveryFee: 40, freeDeliveryThreshold: 800 }
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([staff])
      if (url === '/api/store-operator/stores/1') return json(staff)
      return json({}, 404)
    })

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Delivery settings' })).toBeVisible()
    expect(screen.getByText('40 INR')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Save Delivery Settings' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pickup location' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Store' })).not.toBeInTheDocument()
  })

  it('shows pickup location read-only and leaves it out of manager updates', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1')
    const configured = { ...managerStore, pickupAddress: 'Test pickup A', pickupLatitude: 12.1, pickupLongitude: 77.1 }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([configured])
      if (url === '/api/store-operator/stores/1' && init?.method === 'PATCH') return json(configured)
      if (url === '/api/store-operator/stores/1') return json(configured)
      return json({}, 404)
    })
    render(<App />)
    expect(await screen.findByText('Test pickup A')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Edit Store' }))
    expect(screen.queryByLabelText('Pickup address')).not.toBeInTheDocument()
    expect(screen.getByText('Only Platform Admin can approve a pickup point change.')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Save Store' }))
    await waitFor(() => expect(screen.getByText('Test pickup A')).toBeVisible())
    const request = fetchMock.mock.calls.find(([url, init]) => String(url) === '/api/store-operator/stores/1' && init?.method === 'PATCH')
    expect(JSON.parse(String(request?.[1]?.body))).not.toHaveProperty('pickupAddress')
  })

  it('updates only manager-editable Store fields and preserves server-owned identity/currency', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1')
    const fetchMock = baseFetch()
    fetchMock.mockImplementation((input, init) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([managerStore])
      if (url === '/api/store-operator/stores/1' && init?.method === 'PATCH') {
        return json({ ...managerStore, operationalStatus: 'TEMPORARILY_UNAVAILABLE', acceptingOrders: false })
      }
      if (url === '/api/store-operator/stores/1') return json(managerStore)
      return json({}, 404)
    })

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'My Store' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Edit Store' }))
    await userEvent.selectOptions(screen.getByLabelText('Ordering status *'), 'TEMPORARILY_UNAVAILABLE')
    await userEvent.click(screen.getByRole('button', { name: 'Save Store' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/store-operator/stores/1',
      expect.objectContaining({ method: 'PATCH' }),
    ))
    const request = fetchMock.mock.calls.find(([url, init]) => String(url) === '/api/store-operator/stores/1' && init?.method === 'PATCH')?.[1]
    expect(JSON.parse(String(request?.body))).toEqual({
      name: managerStore.name,
      description: managerStore.description,
      imageUrl: managerStore.imageUrl,
      operationalStatus: 'TEMPORARILY_UNAVAILABLE',
    })
  })

  it('sends a transactional daily update with optimistic version and dynamic Store currency', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1/daily-update')
    const fetchMock = baseFetch()
    fetchMock.mockImplementation((input, init) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([managerStore])
      if (url.includes('/api/store-operator/stores/1/products?')) return json(page([product]))
      if (url.endsWith('/catalog/daily-update') && init?.method === 'PATCH') return json([])
      return json({}, 404)
    })

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Daily Update' })).toBeVisible()
    expect(screen.getByText(/Currency: INR/)).toBeVisible()
    const price = await screen.findByLabelText('New price for Hilsa Fish 1 kg')
    await userEvent.clear(price)
    await userEvent.type(price, '1050')
    await userEvent.click(screen.getByRole('button', { name: 'Out of stock' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save All (1)' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/store-operator/stores/1/catalog/daily-update',
      expect.objectContaining({ method: 'PATCH' }),
    ))
    const request = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/catalog/daily-update'))?.[1]
    expect(JSON.parse(String(request?.body))).toEqual({ updates: [{
      variantId: 21, price: '1050', stock: 0, available: false, expectedVersion: 3,
    }] })
  })

  it('creates a product without allowing Store ID or currency mass assignment', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1/catalog')
    const fetchMock = baseFetch()
    fetchMock.mockImplementation((input, init) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([managerStore])
      if (url.includes('/products?')) return json(page([]))
      if (url.endsWith('/categories')) return json([{ id: 4, storeId: 1, storeName: managerStore.name, orderChannel: 'MARKET', name: 'Fish', description: null, imageUrl: null, displayOrder: 1, active: true, createdAt: '', updatedAt: '' }])
      if (url.endsWith('/catalog-scopes')) return json([])
      if (url.endsWith('/products') && init?.method === 'POST') return json(product, 201)
      return json({}, 404)
    })

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Catalog' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Add Product' }))
    await userEvent.type(screen.getByLabelText('Name *'), 'Hilsa Fish')
    await userEvent.clear(screen.getByLabelText('Initial price (INR) *'))
    await userEvent.type(screen.getByLabelText('Initial price (INR) *'), '900')
    await userEvent.selectOptions(screen.getByLabelText('Product type *'), 'FISH')
    expect(await screen.findByText(/No reviewed classification is available for this product type/)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Save Product' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/store-operator/stores/1/products',
      expect.objectContaining({ method: 'POST' }),
    ))
    const request = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/products') && init?.method === 'POST')?.[1]
    const body = JSON.parse(String(request?.body))
    expect(body).toMatchObject({ name: 'Hilsa Fish', price: '900', categoryId: 4, productType: 'FISH', imageUrl: null })
    expect(body).not.toHaveProperty('storeId')
    expect(body).not.toHaveProperty('currency')
    expect(body).not.toHaveProperty('classificationConfirmed')
  })

  it('requires confirmation of reviewed facts and shows effective eligibility separately', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1/catalog')
    const produce = { ...product, name: 'Fresh banana', productType: 'FRUIT' }
    let categoryCreated = false
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([managerStore])
      if (url.includes('/products?')) return json(page([produce]))
      if (url.endsWith('/categories') && init?.method === 'POST') {
        categoryCreated = true
        return json({ id: 4, name: 'Seasonal', active: true }, 201)
      }
      if (url.endsWith('/categories')) return json(categoryCreated ? [{ id: 4, name: 'Seasonal', active: true }] : [])
      if (url === '/api/seller/compliance/stores/1/catalog-scopes') return json([{
        productId: 12, evidenceId: 42, name: 'Reviewed banana', productType: 'FRUIT',
        packaging: 'UNPACKAGED', processing: 'FRESH', ingredients: 'Banana',
        allergens: 'Reviewed disclosure', disclosures: 'Whole fruit', pricingBasis: 'EXCLUSIVE',
      }])
      if (url === '/api/seller/compliance/PRODUCT/11') return json({
        evidence: [], approval: { status: 'APPROVED', version: 1 }, audit: [],
        commercialEligibility: { eligible: false, blocker: 'Store food evidence is not current and verified' },
      })
      if (url.endsWith('/products/11/variants')) return init?.method === 'POST' ? json({}, 201) : json([])
      if (url.endsWith('/products') && init?.method === 'POST') return json(produce, 201)
      return json({}, 404)
    })
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByText('Commercial eligibility'))
    expect(await screen.findByText('Review required')).toBeVisible()
    expect(screen.getByText(/store food evidence is not current/i)).toBeVisible()
    expect(screen.getByText('Available')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Add Product' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Add Category' }))
    await user.type(screen.getByLabelText('Category name'), 'Seasonal')
    await user.click(screen.getByRole('button', { name: 'Save Category' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add Product' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Add Product' }))
    await user.type(screen.getByLabelText('Name *'), 'Fresh banana')
    await user.type(screen.getByLabelText('Initial price (INR) *'), '120')
    await user.selectOptions(screen.getByLabelText('Product type *'), 'FRUIT')
    await user.selectOptions(await screen.findByLabelText('Reviewed classification'), '12')
    expect(screen.getByText('Whole fruit')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Save Product' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /I confirm this item/ }))
    await user.click(screen.getByRole('button', { name: 'Save Product' }))
    expect(await screen.findByText('Product created and commercially eligible.')).toBeVisible()
    const request = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/products') && init?.method === 'POST')?.[1]
    expect(JSON.parse(String(request?.body))).toMatchObject({
      classificationProductId: 12, classificationEvidenceId: 42, classificationConfirmed: true,
    })

    await user.click(screen.getByRole('button', { name: 'Variants' }))
    await user.click(screen.getByRole('button', { name: 'Add Variant' }))
    await user.type(screen.getByLabelText('Label *'), 'One banana')
    await user.type(screen.getByLabelText('SKU *'), 'BANANA-1')
    await user.type(screen.getByLabelText('Price (INR) *'), '120')
    await user.click(screen.getByRole('button', { name: 'Save Variant' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      '/api/store-operator/stores/1/products/11/variants', expect.objectContaining({ method: 'POST' }),
    ))
    const variantRequest = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/variants') && init?.method === 'POST')?.[1]
    expect(JSON.parse(String(variantRequest?.body))).toMatchObject({ quantityValue: '1', unitType: 'PIECE' })
  })

  it('keeps Store Staff catalog access read-only', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1/daily-update')
    const staffStore = { ...managerStore, role: 'STORE_STAFF' }
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([staffStore])
      if (url.includes('/products?')) return json(page([product]))
      return json({}, 404)
    })

    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Daily Update' })).toBeVisible()
    expect(await screen.findByLabelText('New price for Hilsa Fish 1 kg')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save All (0)' })).toBeDisabled()
  })

  it('renders server permission failures without leaking another Store catalog', async () => {
    window.history.replaceState({}, '', '/store-operator/stores/1/catalog')
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([managerStore])
      if (url.endsWith('/categories')) return json([], 404)
      if (url.includes('/products?')) return json({ message: 'Store not found' }, 404)
      return json({}, 404)
    })

    render(<App />)
    expect(await screen.findByText('Store not found')).toBeVisible()
    expect(screen.queryByText('Hilsa Fish')).not.toBeInTheDocument()
  })
  it.each([null, '   '])('preserves an omitted optional product image on edit (%s)', async (imageUrl) => {
    window.history.replaceState({}, '', '/store-operator/stores/1/catalog')
    const fetchMock = baseFetch()
    fetchMock.mockImplementation((input, init) => {
      const url = String(input)
      if (url === '/api/admin/session/me') return json({}, 401)
      if (url === '/api/store-operator/stores') return json([managerStore])
      if (url.includes('/products?')) return json(page([{ ...product, imageUrl }]))
      if (url.endsWith('/categories')) return json([{ id: 4, name: 'Fish', active: true }])
      if (url.endsWith('/products/11') && init?.method === 'PUT') return json(product)
      return json({}, 404)
    })
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(screen.getByText(/Submit classification evidence for changes/)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Save Product' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith('/products/11') && init?.method === 'PUT')).toBe(true))
    const request = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/products/11') && init?.method === 'PUT')?.[1]
    const body = JSON.parse(String(request?.body))
    expect(body.imageUrl).toBeNull()
    expect(body.name).toBe(product.name)
    expect(body).not.toHaveProperty('price')
    expect(body).not.toHaveProperty('stock')
  })

})
