import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SellerApplicationPage } from '../pages/SellerApplicationPage'
import { SellerApplicationDetailPage } from '../pages/SellerApplicationDetailPage'
import type { SellerApplication } from '../types/seller'

const api = vi.hoisted(() => ({
  mine: vi.fn(), create: vi.fn(), update: vi.fn(), submit: vi.fn(), withdraw: vi.fn(),
  get: vi.fn(), review: vi.fn(), approve: vi.fn(), reject: vi.fn(), list: vi.fn(),
}))
vi.mock('../auth/SellerAuthContext', () => ({ useSellerAuth: () => ({ token: 'jwt', logout: vi.fn() }) }))
vi.mock('../api/sellerApplicationsApi', () => ({
  sellerApplicationsApi: { mine: api.mine, create: api.create, update: api.update, submit: api.submit, withdraw: api.withdraw },
  adminSellerApplicationsApi: { get: api.get, review: api.review, approve: api.approve, reject: api.reject, list: api.list },
}))

const application = (status: SellerApplication['status'] = 'DRAFT'): SellerApplication => ({
  id: 41, applicantId: 7, applicantName: 'Seller User', applicantEmail: 'seller@example.com', status,
  proposedStoreName: 'Fresh Basket', proposedStoreType: 'MARKET', businessEmail: 'shop@example.com',
  businessPhone: '9000000000', addressLine1: '1 Market Road', addressLine2: null, city: 'Kolkata',
  state: 'West Bengal', postalCode: '700001', country: 'India', description: 'Local groceries',
  requestedCurrency: 'INR', submittedAt: status === 'DRAFT' ? null : '2026-09-06T10:00:00',
  reviewedAt: null, rejectionReason: null, createdStoreId: null, createdStoreCode: null,
  createdStoreStatus: null, version: 2, createdAt: '2026-09-06T09:00:00', updatedAt: '2026-09-06T10:00:00',
  history: [{ id: 1, actorType: 'APPLICANT', fromStatus: null, toStatus: 'DRAFT', reason: null, createdAt: '2026-09-06T09:00:00' }],
})

describe('seller onboarding', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('loads an owned draft, saves it with optimistic version and submits', async () => {
    const draft = application(); const saved = { ...draft, version: 3 }; const submitted = { ...saved, status: 'SUBMITTED' as const, version: 4 }
    api.mine.mockResolvedValue({ content: [draft], number: 0, size: 20, totalElements: 1, totalPages: 1 })
    api.update.mockResolvedValue(saved); api.submit.mockResolvedValue(submitted)
    render(<MemoryRouter><SellerApplicationPage /></MemoryRouter>)
    expect(await screen.findByDisplayValue('Fresh Basket')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('jwt', 41, expect.objectContaining({ expectedVersion: 2, requestedCurrency: 'INR' })))
    await userEvent.click(screen.getByRole('button', { name: 'Submit for review' }))
    await waitFor(() => expect(api.submit).toHaveBeenCalledWith('jwt', saved))
    expect(await screen.findByText('Submitted — awaiting review.')).toBeVisible()
  })

  it('shows rejection reason and allows a new historical reapplication', async () => {
    api.mine.mockResolvedValue({ content: [{ ...application('REJECTED'), rejectionReason: 'Service area unavailable' }], number: 0, size: 20, totalElements: 1, totalPages: 1 })
    api.create.mockResolvedValue(application())
    render(<MemoryRouter><SellerApplicationPage /></MemoryRouter>)
    expect(await screen.findByText('Reason: Service area unavailable')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Start a new application' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }))
    await waitFor(() => expect(api.create).toHaveBeenCalledWith('jwt', expect.objectContaining({ requestedCurrency: 'INR' })))
  })

  it('admin starts review then sees guarded approve and reason-required reject actions', async () => {
    const submitted = application('SUBMITTED'); const reviewing = { ...submitted, status: 'UNDER_REVIEW' as const, version: 3 }
    api.get.mockResolvedValue(submitted); api.review.mockResolvedValue(reviewing); api.reject.mockResolvedValue({ ...reviewing, status: 'REJECTED' })
    render(<MemoryRouter initialEntries={['/seller-applications/41']}><Routes><Route path="/seller-applications/:applicationId" element={<SellerApplicationDetailPage />} /></Routes></MemoryRouter>)
    await userEvent.click(await screen.findByRole('button', { name: 'Start review' }))
    await waitFor(() => expect(api.review).toHaveBeenCalledWith(submitted))
    expect(screen.getByText('Approval atomically creates a temporarily unavailable Store and active Store Manager membership.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Rejection reason'), 'Incomplete business address')
    await userEvent.click(screen.getByRole('button', { name: 'Reject' }))
    await waitFor(() => expect(api.reject).toHaveBeenCalledWith(reviewing, 'Incomplete business address'))
  })

  it('approved applicant receives the existing Store Operator portal link', async () => {
    api.mine.mockResolvedValue({ content: [{ ...application('APPROVED'), createdStoreId: 9, createdStoreCode: 'SELLER-00000041', createdStoreStatus: 'TEMPORARILY_UNAVAILABLE' }], number: 0, size: 20, totalElements: 1, totalPages: 1 })
    render(<MemoryRouter><SellerApplicationPage /></MemoryRouter>)
    expect(await screen.findByRole('link', { name: 'Open Store Operator portal' })).toHaveAttribute('href', '/store-operator/login')
  })
})
