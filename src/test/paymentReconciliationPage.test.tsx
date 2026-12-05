import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from '../api/client'
import { PaymentReconciliationPage } from '../pages/PaymentReconciliationPage'

vi.mock('../api/client', async importOriginal => ({
  ...await importOriginal<typeof import('../api/client')>(),
  apiRequest: vi.fn(),
}))

it('requires an approval reason and refreshes balances and audit history after a conflict', async () => {
  const first = {
    id: 12, orderId: 8, orderNumber: 'QA-ORDER-8', paymentReference: 'QA-PAYMENT-8',
    providerOrderId: 'order_qa', providerPaymentId: 'pay_qa', providerRefundId: null,
    currency: 'INR', capturedAmount: 540, previouslyRefundedAmount: 40, previouslyPendingAmount: 0,
    approvedAmount: null, remainingRefundableAmount: 500, status: 'AWAITING_APPROVAL',
    reason: 'CAPTURE_AFTER_CANCELLATION', approvalReason: null, approvedBy: null, approvedAt: null,
    failureReason: null, createdAt: '2026-12-05T12:00:00+05:30', updatedAt: '2026-12-05T12:00:00+05:30',
  }
  let entry = first
  vi.mocked(apiRequest).mockImplementation(async (path, init) => {
    if (path.endsWith('/approve')) {
      expect(JSON.parse(String(init?.body))).toEqual({ reason: 'Verified synthetic capture' })
      entry = { ...first, status: 'REFUND_PENDING', remainingRefundableAmount: 0 }
      throw new ApiError(409, 'This case is no longer awaiting refund approval')
    }
    if (path.endsWith('/12')) {
      return { reconciliation: entry, history: [{ status: entry.status, actorId: null,
        detail: entry.status === 'REFUND_PENDING' ? 'Provider accepted the refund' : 'Capture verified',
        createdAt: first.createdAt }] }
    }
    return { cases: [entry], pendingCount: 1, hasNextPage: false,
      outstanding: [{ currency: 'INR', amount: 500, cases: 1 }] }
  })

  const user = userEvent.setup()
  render(<PaymentReconciliationPage />)
  expect(await screen.findByText(/₹500.00 across 1 cases/)).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Review QA-ORDER-8' }))
  const approve = await screen.findByRole('button', { name: 'Approve refund' })
  expect(approve).toBeDisabled()
  await user.type(screen.getByLabelText('Approval reason'), 'Verified synthetic capture')
  await user.click(approve)

  expect(await screen.findByText(/This reconciliation case changed/)).toBeVisible()
  expect(await screen.findByText(/Provider accepted the refund/)).toBeVisible()
  expect(await screen.findByRole('button', { name: 'Check provider evidence' })).toBeVisible()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Approve refund' })).not.toBeInTheDocument())
})
