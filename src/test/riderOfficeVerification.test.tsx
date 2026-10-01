/*
============================================================================
Copyright (c) 2026 OrangeJumbo Pvt Ltd.
All Rights Reserved.
============================================================================

CONFIDENTIAL AND PROPRIETARY

This source code and all associated materials are the confidential and
proprietary information of OrangeJumbo Pvt Ltd.
Unauthorized copying, modification, distribution, disclosure, reproduction,
reverse engineering, or use of this file, in whole or in part, is strictly
prohibited without prior written authorization from OrangeJumbo Pvt Ltd.

Author      : Amit Kumar Das
Created On  : 24/09/26
Component   : RiderOfficeVerificationTest
Module      : Bazaarilla Admin
============================================================================
*/
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RidersPage } from '../pages/RidersPage'

const mocks = vi.hoisted(() => ({ list: vi.fn(), detail: vi.fn(), verification: vi.fn(), start: vi.fn(), save: vi.fn(), review: vi.fn() }))
vi.mock('../api/deliveryApi', () => ({ ridersApi: {
  list: mocks.list, detail: mocks.detail, verification: mocks.verification,
  startVerification: mocks.start, saveVerification: mocks.save, review: mocks.review,
  requestCorrection: vi.fn(), verifyOffice: vi.fn(), failVerification: vi.fn(), create: vi.fn(), update: vi.fn(),
} }))
vi.mock('../api/catalogApi', () => ({ storeMembershipsApi: { searchUsers: vi.fn() } }))

const profile = { id: 8, userId: 4, displayName: 'Rider Eight', email: 'rider@example.com', mobile: '9000000000', riderCode: 'BZ-R-8', active: false, available: false, version: 0, createdAt: '', updatedAt: '', accountStatus: 'PENDING_VERIFICATION', availabilityStatus: 'OFFLINE', vehicleType: 'BIKE', vehicleNumber: 'WB01AB1234', kycStatus: 'PENDING', profileImageUrl: null, rejectionReason: null, officeVerification: { status: 'WAITING_FOR_RIDER', version: 0, correctionReason: null, failureReason: null, updatedAt: '' } } as const
const waiting = { id: 2, riderId: 8, status: 'WAITING_FOR_RIDER', version: 0, physicallyPresent: false, identityVerified: false, photoMatched: false, mobileVerified: false, addressVerified: false, vehicleVerified: false, vehicleNumberVerified: false, licenceVerified: false, vehicleDocumentVerified: false, emergencyContactVerified: false, startedByUserId: null, startedByEmail: null, startedAt: null, completedByUserId: null, completedByEmail: null, completedAt: null, remarks: null, correctionReason: null, failureReason: null, createdAt: '', updatedAt: '' } as const
const detail = { profile, activeDelivery: null, recentDeliveries: [], money: { deliveryEarnings: 0, incentives: 0, adjustments: 0, totalEarnings: 0, cashCollected: 0, cashSettled: 0, cashOutstanding: 0, payoutStatus: null, payoutReference: null }, settlements: [], payouts: [], issues: [], latestLocation: null }

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.list.mockResolvedValue({ content: [profile], number: 0, totalPages: 1 })
  mocks.detail.mockResolvedValue(detail); mocks.verification.mockResolvedValue(waiting)
  mocks.start.mockResolvedValue({ ...waiting, status: 'IN_PROGRESS', version: 1, startedByEmail: 'admin@example.com' })
  mocks.save.mockImplementation((_id, request) => Promise.resolve({ ...waiting, ...request, status: 'IN_PROGRESS', version: 2 }))
  mocks.review.mockResolvedValue({ ...profile, accountStatus: 'ACTIVE' })
})

describe('Rider office verification Admin UI', () => {
  it('renders the section, starts verification, and saves checklist progress with a version', async () => {
    render(<RidersPage />)
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Inspect' }))
    expect(await screen.findByText('Status: WAITING FOR RIDER')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Start Verification' }))
    await userEvent.click(await screen.findByLabelText('Rider physically present'))
    await userEvent.click(screen.getByRole('button', { name: 'Save Progress' }))
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(8, expect.objectContaining({ expectedVersion: 1, physicallyPresent: true })))
  })

  it('reloads a changed verification after an optimistic-lock conflict', async () => {
    mocks.save.mockRejectedValueOnce(new Error('Office verification changed; refresh and retry'))
    render(<RidersPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Inspect' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Start Verification' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Save Progress' }))
    await waitFor(() => expect(mocks.verification).toHaveBeenCalledTimes(2))
    expect(screen.getByText('Office verification changed; refresh and retry')).toBeVisible()
  })

  it('keeps final approval separate and exposes it only after VERIFIED', async () => {
    mocks.verification.mockResolvedValue({ ...waiting, status: 'VERIFIED', version: 3, completedByEmail: 'admin@example.com' })
    mocks.detail.mockResolvedValueOnce(detail).mockResolvedValueOnce({ ...detail, profile: { ...profile, version: 1, kycStatus: 'VERIFIED' } })
    render(<RidersPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Inspect' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Approve Rider' }))
    await waitFor(() => expect(mocks.review).toHaveBeenCalledWith(8, 'ACTIVE', 1))
  })
})
