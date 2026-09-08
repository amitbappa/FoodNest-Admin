import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FinancialSettingsPage } from '../pages/FinancialSettingsPage'

const mocks = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }))
vi.mock('../api/financialApi', () => ({
  financialApi: mocks,
  storeFinancialApi: { get: vi.fn(), update: vi.fn() },
}))

const config = {
  taxEnabled: false,
  taxName: 'Tax',
  taxRatePercent: 0,
  platformFeeEnabled: false,
  platformFeeType: null,
  platformFeeValue: 0,
  platformFeeCurrency: null,
  version: 4,
  updatedAt: '2026-09-08T10:00:00',
} as const

beforeEach(() => {
  mocks.get.mockReset().mockResolvedValue(config)
  mocks.update.mockReset().mockImplementation(async (request) => ({
    ...config, ...request, version: 5, updatedAt: '2026-09-08T10:01:00',
  }))
})

describe('platform financial settings', () => {
  it('loads authoritative settings and submits tax and fixed fee with optimistic version', async () => {
    render(<FinancialSettingsPage />)
    expect(await screen.findByRole('heading', { name: 'Financial Settings' })).toBeVisible()
    const user = userEvent.setup()
    await user.click(screen.getByLabelText('Tax enabled'))
    await user.clear(screen.getByLabelText('Rate (%)'))
    await user.type(screen.getByLabelText('Rate (%)'), '5')
    await user.click(screen.getByLabelText('Platform fee enabled'))
    await user.clear(screen.getByLabelText('Value'))
    await user.type(screen.getByLabelText('Value'), '10')
    await user.click(screen.getByRole('button', { name: 'Save Financial Settings' }))

    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({
      taxEnabled: true,
      taxName: 'Tax',
      taxRatePercent: 5,
      platformFeeEnabled: true,
      platformFeeType: 'FIXED_AMOUNT',
      platformFeeValue: 10,
      platformFeeCurrency: 'INR',
      expectedVersion: 4,
    }))
    expect(await screen.findByText('Financial settings updated for future checkouts.')).toBeVisible()
  })

  it('shows a safe load error instead of rendering stale controls', async () => {
    mocks.get.mockRejectedValueOnce(new Error('Financial settings unavailable'))
    render(<FinancialSettingsPage />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Financial settings unavailable')
    expect(screen.queryByRole('button', { name: 'Save Financial Settings' })).not.toBeInTheDocument()
  })
})
