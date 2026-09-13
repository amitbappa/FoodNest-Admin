import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoreAvailabilityPage } from '../pages/StoreAvailabilityPage'

const mocks = vi.hoisted(() => ({
  get: vi.fn(), update: vi.fn(), addClosure: vi.fn(), deleteClosure: vi.fn(),
  pause: vi.fn(), resume: vi.fn(), role: 'STORE_MANAGER',
}))
vi.mock('../api/availabilityApi', () => ({
  adminAvailabilityApi: mocks,
  storeAvailabilityApi: mocks,
}))
vi.mock('../auth/StoreOperatorAuthContext', () => ({
  useStoreOperatorAuth: () => ({
    token: 'operator-token',
    stores: [{ id: 1, name: 'Green Kitchen', role: mocks.role }],
  }),
}))

const schedule = {
  storeId: 1,
  timeZone: 'Asia/Kolkata',
  version: 3,
  configured: true,
  weeklyHours: [
    { dayOfWeek: 'MONDAY', intervals: [{ openTime: '09:00', closeTime: '13:00', overnight: false }] },
    { dayOfWeek: 'TUESDAY', intervals: [] },
    { dayOfWeek: 'WEDNESDAY', intervals: [] },
    { dayOfWeek: 'THURSDAY', intervals: [] },
    { dayOfWeek: 'FRIDAY', intervals: [] },
    { dayOfWeek: 'SATURDAY', intervals: [] },
    { dayOfWeek: 'SUNDAY', intervals: [] },
  ],
  specialClosures: [],
  availability: {
    available: false,
    reason: 'OUTSIDE_BUSINESS_HOURS',
    timeZone: 'Asia/Kolkata',
    currentLocalDateTime: '2026-09-13T22:00:00',
    currentDayHours: [],
    closesAt: null,
    nextOpenAt: '2026-09-14T03:30:00Z',
    temporaryUnavailableUntil: null,
    customerMessage: 'Store is closed',
  },
} as const

function renderOperator() {
  return render(<MemoryRouter initialEntries={['/store-operator/stores/1/availability']}><Routes>
    <Route path="/store-operator/stores/:storeId/availability" element={<StoreAvailabilityPage/>}/>
  </Routes></MemoryRouter>)
}

beforeEach(() => {
  mocks.role = 'STORE_MANAGER'
  for (const key of ['get','update','addClosure','deleteClosure','pause','resume'] as const) mocks[key].mockReset()
  mocks.get.mockResolvedValue(schedule)
  mocks.update.mockResolvedValue({ ...schedule, version: 4 })
  mocks.pause.mockResolvedValue({ ...schedule, version: 4, availability: { ...schedule.availability, reason: 'TEMPORARILY_UNAVAILABLE' } })
})

describe('Store business hours and availability', () => {
  it('lets a Manager edit split hours using the optimistic version', async () => {
    renderOperator()
    expect(await screen.findByRole('heading', { name: 'Business Hours / Availability' })).toBeVisible()
    const user = userEvent.setup()
    await user.click(screen.getAllByRole('button', { name: '+ Add interval' })[0])
    await user.click(screen.getByRole('button', { name: 'Save business hours' }))
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(
      'operator-token', 1,
      expect.objectContaining({ timeZone: 'Asia/Kolkata', expectedVersion: 3 }),
    ))
    const submitted = mocks.update.mock.calls[0][2]
    expect(submitted.days[0].intervals).toHaveLength(2)
  })

  it('supports pause metadata without changing the weekly schedule', async () => {
    renderOperator(); const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Customer-safe reason'), 'Heavy rush')
    await user.click(screen.getByRole('button', { name: 'Pause accepting orders' }))
    await waitFor(() => expect(mocks.pause).toHaveBeenCalledWith('operator-token', 1, null, 'Heavy rush', 3))
  })

  it('keeps Store Staff read-only', async () => {
    mocks.role = 'STORE_STAFF'
    renderOperator()
    expect(await screen.findByText(/Store Staff can view availability/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Save business hours' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pause accepting orders' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('IANA time zone')).toBeDisabled()
  })
})
