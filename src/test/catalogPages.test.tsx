import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CategoriesPage } from '../pages/CategoriesPage'
import { ProductsPage } from '../pages/ProductsPage'
import { StoresPage } from '../pages/StoresPage'

const mocks = vi.hoisted(() => ({
  storesList: vi.fn(), storeCreate: vi.fn(), storeUpdate: vi.fn(), storeDeactivate: vi.fn(),
  categoriesList: vi.fn(), categoriesForStore: vi.fn(), categoryCreate: vi.fn(), categoryUpdate: vi.fn(), categoryDeactivate: vi.fn(),
  productsList: vi.fn(), productCreate: vi.fn(), productUpdate: vi.fn(), productStock: vi.fn(), productEnable: vi.fn(), productDisable: vi.fn(),
  variantsList: vi.fn(), variantCreate: vi.fn(), variantUpdate: vi.fn(), variantDefault: vi.fn(), variantDeactivate: vi.fn(),
}))

vi.mock('../api/catalogApi', () => ({
  storesApi: { list: mocks.storesList, create: mocks.storeCreate, update: mocks.storeUpdate, deactivate: mocks.storeDeactivate },
  categoriesApi: { list: mocks.categoriesList, forStore: mocks.categoriesForStore, create: mocks.categoryCreate, update: mocks.categoryUpdate, deactivate: mocks.categoryDeactivate },
  productsApi: { list: mocks.productsList, create: mocks.productCreate, update: mocks.productUpdate, stock: mocks.productStock, enable: mocks.productEnable, disable: mocks.productDisable },
  variantsApi: { list: mocks.variantsList, create: mocks.variantCreate, update: mocks.variantUpdate, makeDefault: mocks.variantDefault, deactivate: mocks.variantDeactivate },
}))

const store = { id: 1, code: 'FOOD-ONE', name: 'Food One', type: 'RESTAURANT', orderChannel: 'FOOD', description: '', imageUrl: '', active: true, acceptingOrders: true, minimumOrderAmount: 100, deliveryFee: 20, handlingFee: 5, estimatedPreparationMinutes: 25, createdAt: '', updatedAt: '' } as const
const category = { id: 2, storeId: 1, storeName: 'Food One', orderChannel: 'FOOD', name: 'Meals', description: '', imageUrl: '', displayOrder: 1, active: true, createdAt: '', updatedAt: '' } as const
const product = { id: 3, name: 'Meal', description: '', price: 125, stock: 4, createdAt: '', updatedAt: '', active: true, storeId: 1, storeName: 'Food One', orderChannel: 'FOOD', categoryId: 2, categoryName: 'Meals', productType: 'PREPARED_FOOD', imageUrl: '', available: true, customizable: false, defaultVariantId: 4, variants: [] } as const
const variant = { id: 4, productId: 3, name: 'Regular', sku: 'MEAL-REG', quantityValue: 1, unitType: 'PORTION', price: 125, stock: 4, defaultVariant: true, active: true, available: true, createdAt: '', updatedAt: '' } as const
const page = <T,>(content: T[]) => ({ content, number: 0, size: 20, totalElements: content.length, totalPages: 1 })

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.storesList.mockResolvedValue(page([store])); mocks.categoriesList.mockResolvedValue(page([category])); mocks.categoriesForStore.mockResolvedValue(page([category])); mocks.productsList.mockResolvedValue(page([product])); mocks.variantsList.mockResolvedValue(page([variant]))
  mocks.storeCreate.mockResolvedValue(store); mocks.storeUpdate.mockResolvedValue(store); mocks.storeDeactivate.mockResolvedValue(undefined)
  mocks.categoryCreate.mockResolvedValue(category); mocks.categoryUpdate.mockResolvedValue(category); mocks.categoryDeactivate.mockResolvedValue(undefined)
  mocks.productCreate.mockResolvedValue(product); mocks.productUpdate.mockResolvedValue(product); mocks.productStock.mockResolvedValue(product); mocks.productEnable.mockResolvedValue(product); mocks.productDisable.mockResolvedValue(product)
  mocks.variantCreate.mockResolvedValue(variant); mocks.variantUpdate.mockResolvedValue(variant); mocks.variantDefault.mockResolvedValue(variant); mocks.variantDeactivate.mockResolvedValue(undefined)
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})

describe('Stores management', () => {
  it('lists stores and applies operational filters', async () => {
    render(<MemoryRouter><StoresPage /></MemoryRouter>)
    expect(await screen.findByText('Food One')).toBeVisible()
    await userEvent.selectOptions(screen.getByLabelText('Store type'), 'RESTAURANT')
    await waitFor(() => expect(mocks.storesList).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'RESTAURANT' })))
    expect(screen.getAllByText('Accepting')).toHaveLength(2)
  })

  it('creates a Store with validated form data', async () => {
    render(<MemoryRouter><StoresPage /></MemoryRouter>); const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Add Store' }))
    await user.type(screen.getByLabelText('Code *'), 'MARKET-ONE')
    await user.type(screen.getByLabelText('Name *'), 'Market One')
    await user.selectOptions(screen.getByLabelText('Type *'), 'GROCERY')
    await user.click(screen.getByRole('button', { name: 'Save Store' }))
    await waitFor(() => expect(mocks.storeCreate).toHaveBeenCalledWith(expect.objectContaining({ code: 'MARKET-ONE', name: 'Market One', type: 'GROCERY' })))
  })

  it('edits and deactivates without hard-delete language', async () => {
    render(<MemoryRouter><StoresPage /></MemoryRouter>); const user = userEvent.setup()
    await user.click((await screen.findAllByRole('button', { name: 'Edit' }))[0])
    expect(screen.getByRole('link', { name: 'Pickup point approval' })).toHaveAttribute('href', '/stores/1#pickup-point')
    expect(screen.queryByLabelText('Pickup address')).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText('Name *')); await user.type(screen.getByLabelText('Name *'), 'Food Updated'); await user.click(screen.getByRole('button', { name: 'Save Store' }))
    await waitFor(() => expect(mocks.storeUpdate).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Food Updated' })))
    await user.click(screen.getByRole('button', { name: 'Deactivate' })); expect(window.confirm).toHaveBeenCalled(); await waitFor(() => expect(mocks.storeDeactivate).toHaveBeenCalledWith(1))
  })

  it('saves trimmed initial pickup location and rejects invalid coordinates when creating a store', async () => {
    render(<MemoryRouter><StoresPage /></MemoryRouter>); const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Add Store' }))
    await user.type(screen.getByLabelText('Code *'), 'NEW-STORE')
    await user.type(screen.getByLabelText('Name *'), 'New Store')
    await user.type(screen.getByLabelText('Pickup address'), '  Test pickup  ')
    await user.type(screen.getByLabelText('Latitude'), '91')
    await user.click(screen.getByRole('button', { name: 'Save Store' }))
    expect(screen.getByText('Enter both latitude and longitude, or leave both blank.')).toBeVisible()
    await user.type(screen.getByLabelText('Longitude'), '77')
    await user.click(screen.getByRole('button', { name: 'Save Store' }))
    expect(screen.getByText('Latitude must be between -90 and 90.')).toBeVisible()
    await user.clear(screen.getByLabelText('Latitude')); await user.type(screen.getByLabelText('Latitude'), '12.1')
    await user.clear(screen.getByLabelText('Longitude')); await user.type(screen.getByLabelText('Longitude'), '181')
    await user.click(screen.getByRole('button', { name: 'Save Store' }))
    expect(screen.getByText('Longitude must be between -180 and 180.')).toBeVisible()
    await user.clear(screen.getByLabelText('Longitude')); await user.type(screen.getByLabelText('Longitude'), '77.2')
    await user.click(screen.getByRole('button', { name: 'Save Store' }))
    await waitFor(() => expect(mocks.storeCreate).toHaveBeenCalledWith(expect.objectContaining({ pickupAddress: 'Test pickup', pickupLatitude: '12.1', pickupLongitude: '77.2' })))
  })
})

describe('Category management', () => {
  it('lists and filters categories by store', async () => {
    render(<MemoryRouter><CategoriesPage /></MemoryRouter>)
    expect(await screen.findByText('Meals')).toBeVisible(); await userEvent.selectOptions(screen.getByLabelText('Store'), '1')
    await waitFor(() => expect(mocks.categoriesList).toHaveBeenLastCalledWith(expect.objectContaining({ storeId: 1 })))
  })

  it('creates scoped category and deactivates it', async () => {
    render(<MemoryRouter initialEntries={['/categories?storeId=1']}><CategoriesPage /></MemoryRouter>); const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Add Category' })); await user.clear(screen.getByLabelText('Name *')); await user.type(screen.getByLabelText('Name *'), 'Starters'); await user.click(screen.getByRole('button', { name: 'Save Category' }))
    await waitFor(() => expect(mocks.categoryCreate).toHaveBeenCalledWith(1, expect.objectContaining({ name: 'Starters' })))
    await user.click(screen.getByRole('button', { name: 'Deactivate' })); await waitFor(() => expect(mocks.categoryDeactivate).toHaveBeenCalledWith(2))
  })
})

describe('Product and variant management', () => {
  it('lists products and applies low-stock and availability filters', async () => {
    render(<MemoryRouter><ProductsPage /></MemoryRouter>)
    expect(await screen.findByText('Meal')).toBeVisible(); expect(screen.getByText('4')).toHaveClass('low-stock')
    await userEvent.click(screen.getByLabelText('Low stock only')); await waitFor(() => expect(mocks.productsList).toHaveBeenLastCalledWith(expect.objectContaining({ lowStock: true })))
    await userEvent.selectOptions(screen.getByLabelText('Product availability'), 'false'); await waitFor(() => expect(mocks.productsList).toHaveBeenLastCalledWith(expect.objectContaining({ available: false })))
  })

  it('creates product under selected Store and Category', async () => {
    render(<MemoryRouter><ProductsPage /></MemoryRouter>); const user = userEvent.setup(); await user.click(await screen.findByRole('button', { name: 'Add Product' }))
    await waitFor(() => expect(screen.getByLabelText('Category *')).not.toBeDisabled()); await user.type(screen.getByLabelText('Name *'), 'New Meal'); await user.clear(screen.getByLabelText('Default price (INR) *')); await user.type(screen.getByLabelText('Default price (INR) *'), '99.50'); await user.click(screen.getByRole('button', { name: 'Save Product' }))
    await waitFor(() => expect(mocks.productCreate).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Meal', storeId: 1, categoryId: 2, price: '99.5' })))
  })

  it('updates product availability, stock and activation', async () => {
    render(<MemoryRouter><ProductsPage /></MemoryRouter>); const user = userEvent.setup(); await user.click((await screen.findAllByRole('button', { name: 'Edit' }))[0]); await user.click(screen.getByLabelText('Available')); await user.click(screen.getByRole('button', { name: 'Save Product' })); await waitFor(() => expect(mocks.productUpdate).toHaveBeenCalledWith(3, expect.objectContaining({ available: false })))
    await user.click(screen.getByRole('button', { name: 'Stock' })); await user.clear(screen.getByLabelText('Inventory stock count *')); await user.type(screen.getByLabelText('Inventory stock count *'), '12'); await user.click(screen.getByRole('button', { name: 'Update Stock' })); await waitFor(() => expect(mocks.productStock).toHaveBeenCalledWith(3, 12))
    await user.click(screen.getByRole('button', { name: 'Deactivate' })); await waitFor(() => expect(mocks.productDisable).toHaveBeenCalledWith(3))
  })

  it('edits variant price/stock and supports make-default/deactivate', async () => {
    mocks.variantsList.mockResolvedValue(page([{ ...variant, defaultVariant: false }]))
    render(<MemoryRouter><ProductsPage /></MemoryRouter>); const user = userEvent.setup(); await user.click(await screen.findByRole('button', { name: 'Variants' })); expect(await screen.findByText('MEAL-REG')).toBeVisible()
    const manager = screen.getByText('MEAL-REG').closest('[role="dialog"]') as HTMLElement; await user.click(within(manager).getByRole('button', { name: 'Edit' })); const editor = screen.getAllByRole('dialog').at(-1) as HTMLElement; await user.clear(within(editor).getByLabelText('Price (INR) *')); await user.type(within(editor).getByLabelText('Price (INR) *'), '135.00'); await user.clear(within(editor).getByLabelText('Inventory stock *')); await user.type(within(editor).getByLabelText('Inventory stock *'), '8'); await user.click(within(editor).getByRole('button', { name: 'Save Variant' })); await waitFor(() => expect(mocks.variantUpdate).toHaveBeenCalledWith(3, 4, expect.objectContaining({ price: '135', stock: 8 })))
    await user.click(within(manager).getByRole('button', { name: 'Make default' })); await waitFor(() => expect(mocks.variantDefault).toHaveBeenCalledWith(3, 4)); await user.click(within(manager).getByRole('button', { name: 'Deactivate' })); await waitFor(() => expect(mocks.variantDeactivate).toHaveBeenCalledWith(3, 4))
  })
})
