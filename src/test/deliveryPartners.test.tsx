import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { DeliveryPartnersPage } from '../pages/DeliveryPartnersPage'
import type { DeliveryProvider } from '../types/deliveryEconomics'

const api = vi.hoisted(() => ({
  providers: vi.fn(), updateProvider: vi.fn(), createProvider: vi.fn(), storePolicy: vi.fn(), listStores: vi.fn(),
}))
vi.mock('../api/deliveryEconomicsApi', () => ({ deliveryEconomicsApi: api }))
vi.mock('../api/catalogApi', () => ({ storesApi: { list: api.listStores } }))

const original: DeliveryProvider = {
  id: 19, code: 'AGENCY_P0B', name: 'Original agency', providerType: 'THIRD_PARTY', linkedStoreId: null,
  active: true, settlementRecipientType: 'DELIVERY_PROVIDER', paymentCollector: 'BAZAARILLA',
  deliveryFeeBeneficiary: 'DELIVERY_PROVIDER', platformServiceFeePayer: 'DELIVERY_PROVIDER',
  compensationResponsibility: 'DELIVERY_PROVIDER', serviceFeeMode: 'NONE', serviceFeeValue: 0,
  baseDeliveryPay: 40, currency: 'INR', version: 7,
}

beforeEach(() => {
  Object.values(api).forEach(mock => mock.mockReset())
  api.providers.mockResolvedValue([original])
  api.listStores.mockResolvedValue({ content: [] })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

async function beginEditing() {
  render(<DeliveryPartnersPage />)
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  const form = within(screen.getByRole('heading', { name: 'Edit provider' }).closest('form')!)
  await userEvent.clear(form.getByLabelText('Name'))
  await userEvent.type(form.getByLabelText('Name'), 'My pending edit')
  await userEvent.type(form.getByLabelText('Mandatory audit reason'), 'Change service settings')
  return form
}

it('loads the current version after a conflict and waits for an explicit new edit', async () => {
  const latest = { ...original, name: 'Concurrent agency edit', version: 8, baseDeliveryPay: 60 }
  api.providers.mockResolvedValueOnce([original]).mockResolvedValueOnce([latest])
  api.updateProvider.mockRejectedValueOnce(new ApiError(409, 'Delivery provider changed; refresh and retry'))
    .mockResolvedValueOnce({ ...latest, name: 'Reviewed edit', version: 9 })
  const form = await beginEditing()
  expect(form.getByLabelText('Code')).toBeDisabled()
  expect(form.getByLabelText('Provider type')).toBeDisabled()

  await userEvent.click(form.getByRole('button', { name: 'Save provider' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Delivery provider changed; refresh and retry')
  expect(form.getByLabelText('Name')).toHaveValue('Concurrent agency edit')
  expect(form.getByLabelText('Mandatory audit reason')).toHaveValue('')
  expect(form.getByRole('button', { name: 'Save provider' })).toBeDisabled()
  expect(api.updateProvider).toHaveBeenCalledTimes(1)

  await userEvent.clear(form.getByLabelText('Name'))
  await userEvent.type(form.getByLabelText('Name'), 'Reviewed edit')
  await userEvent.type(form.getByLabelText('Mandatory audit reason'), 'Reviewed version 8')
  await userEvent.click(form.getByRole('button', { name: 'Save provider' }))
  await waitFor(() => expect(api.updateProvider).toHaveBeenLastCalledWith(19,
    expect.objectContaining({ expectedVersion: 8, baseDeliveryPay: 60, name: 'Reviewed edit' })))
  expect(await screen.findByText('Delivery provider updated.')).toBeVisible()
})

it('keeps a valid form draft on an ordinary save failure', async () => {
  api.updateProvider.mockRejectedValue(new ApiError(422, 'Base pay exceeds the limit'))
  const form = await beginEditing()
  await userEvent.click(form.getByRole('button', { name: 'Save provider' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Base pay exceeds the limit')
  expect(form.getByLabelText('Name')).toHaveValue('My pending edit')
  expect(form.getByLabelText('Mandatory audit reason')).toHaveValue('Change service settings')
  expect(form.getByRole('button', { name: 'Save provider' })).toBeEnabled()
  expect(api.providers).toHaveBeenCalledTimes(1)
})
