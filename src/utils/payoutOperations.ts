import { ApiError } from '../api/client'

export interface PayoutOperation { action: string; body: Record<string, unknown> }
const keyFor = (actor: string, scope: string) => `seller-payout:${actor}:${scope}`

/** Keep the entire frozen request through a lost response or navigation in this tab. No automatic resend. */
export function pendingPayoutOperation(actor: string, scope: string): PayoutOperation | null {
  const saved = sessionStorage.getItem(keyFor(actor, scope))
  return saved ? JSON.parse(saved) as PayoutOperation : null
}

export function preparePayoutOperation(actor: string, scope: string, action: string, body: Record<string, unknown>): PayoutOperation {
  if (!actor) throw new Error('An authenticated Admin session is required')
  const pending = pendingPayoutOperation(actor, scope)
  if (pending) throw new Error('Resolve the original pending operation before starting another action')
  const operation = { action, body: { ...body, operationKey: crypto.randomUUID() } }
  // A storage failure must prevent submission, rather than losing the recovery key.
  sessionStorage.setItem(keyFor(actor, scope), JSON.stringify(operation))
  return operation
}

export function finishPayoutOperation(actor: string, scope: string) {
  sessionStorage.removeItem(keyFor(actor, scope))
}

export function isDefinitivePayoutRejection(error: unknown) {
  return error instanceof ApiError && [400, 403, 404, 409].includes(error.status)
}
