import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { CodSettings } from '../components/CodSettings'
import { ApiError } from '../api/client'

const mock = vi.hoisted(() => ({ global: vi.fn(), store: vi.fn(), operator: vi.fn(),
  updateGlobal: vi.fn(), updateStore: vi.fn(), providers: vi.fn() }))
vi.mock('../api/codApi', () => ({ codApi: mock }))
vi.mock('../api/deliveryEconomicsApi', () => ({ deliveryEconomicsApi: mock }))

const global = { enabled: false, version: 0, history: [] }
const store = { ...global, enabled: true, globalEnabled: false, deliveryMode: 'HYBRID',
  defaultOwner: 'SELLER', eligibilityReason: 'GLOBAL_DISABLED',
  option: { providerId: 8, radiusMeters: 2500, deliveryFee: 32 } }

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  mock.global.mockResolvedValue(global)
  mock.store.mockResolvedValue(store)
  mock.operator.mockResolvedValue(store)
  mock.providers.mockResolvedValue([{ id: 8, active: true, providerType: 'PLATFORM', name: 'Platform QA' }])
})

it('requires an audit reason and shows persisted global status after the server responds', async () => {
  mock.updateGlobal.mockResolvedValue({ ...global, enabled: true, version: 1 })
  const user = userEvent.setup()
  render(<CodSettings />)
  await user.click(await screen.findByRole('checkbox', { name: 'Enable global COD' }))
  expect(screen.getByRole('button', { name: 'Save COD settings' })).toBeDisabled()
  expect(screen.getByText('Disabled')).toBeVisible()
  await user.type(screen.getByLabelText('Audit reason'), 'Synthetic activation')
  await user.click(screen.getByRole('button', { name: 'Save COD settings' }))
  await waitFor(() => expect(mock.updateGlobal).toHaveBeenCalledWith({ enabled: true, expectedVersion: 0, reason: 'Synthetic activation' }))
  expect(await screen.findByText('Enabled')).toBeVisible()
})

it('shows the global override while preserving the store preference and refreshes stale edits', async () => {
  mock.updateStore.mockRejectedValue(new ApiError(409, 'COD settings changed. Reload before saving.'))
  mock.store.mockResolvedValueOnce(store).mockResolvedValue({ ...store, enabled: false, version: 1 })
  const user = userEvent.setup()
  render(<CodSettings storeId={7} />)
  expect(await screen.findByText('Unavailable because global COD is disabled.')).toBeVisible()
  expect(screen.getByRole('checkbox', { name: 'Enable store COD preference' })).toBeChecked()
  await user.type(screen.getByLabelText('Audit reason'), 'Keep preference')
  await user.click(screen.getByRole('button', { name: 'Save COD settings' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('COD settings changed')
  expect(screen.getByRole('checkbox', { name: 'Enable store COD preference' })).not.toBeChecked()
  expect(mock.updateStore).toHaveBeenCalledWith(7, { enabled: true, expectedVersion: 0, option: store.option, reason: 'Keep preference' })
})

it('does not give a Store Operator any configuration controls', async () => {
  render(<CodSettings storeId={7} operatorToken="test-token" />)
  expect(await screen.findByText('Only Platform Admin can change these settings.')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Save COD settings' })).not.toBeInTheDocument()
  expect(mock.providers).not.toHaveBeenCalled()
})
