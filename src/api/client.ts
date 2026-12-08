export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
  }
}

interface AuthorizationFailure { status: 401 | 403; mutating: boolean }
type ErrorListener = (failure: AuthorizationFailure) => void
let errorListener: ErrorListener | undefined
let csrfHeader = 'X-CSRF-TOKEN'
let csrfToken: string | undefined

export function setAuthorizationErrorListener(listener?: ErrorListener) {
  errorListener = listener
}

interface CsrfResponse { headerName: string; token: string }

async function ensureCsrf(): Promise<void> {
  if (csrfToken) return
  const response = await fetch('/api/admin/session/csrf', { credentials: 'include' })
  if (!response.ok) throw new ApiError(response.status, 'Unable to initialize secure session')
  const data = await response.json() as CsrfResponse
  csrfHeader = data.headerName
  csrfToken = data.token
}

export async function refreshCsrfToken(): Promise<void> {
  clearCsrfToken()
  await ensureCsrf()
}

export async function apiRequest<T>(path: string, init: RequestInit = {}, expectBody = true): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const mutating = !['GET', 'HEAD', 'OPTIONS'].includes(method)
  if (mutating) await ensureCsrf()

  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (mutating && csrfToken) headers.set(csrfHeader, csrfToken)

  const response = await fetch(path, { ...init, headers, credentials: 'include' })
  if (response.status === 401 || response.status === 403) {
    errorListener?.({ status: response.status, mutating })
  }
  if (!response.ok) {
    let message = 'Request failed'
    try {
      const body = await response.json() as { message?: string; detail?: string }
      if (body.detail || body.message) message = body.detail || body.message || message
    } catch { /* response has no JSON error body */ }
    throw new ApiError(response.status, message)
  }
  if (response.status === 204 || !expectBody) return undefined as T
  return response.json() as Promise<T>
}

/** Bearer requests are used by the Store Operator client, not the Admin cookie session. */
export async function bearerApiRequest<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(path, { ...init, headers, credentials: 'omit' })
  if (!response.ok) {
    let message = 'Request failed'
    try {
      const body = await response.json() as { message?: string; detail?: string }
      if (body.detail || body.message) message = body.detail || body.message || message
    } catch { /* response has no JSON error body */ }
    throw new ApiError(response.status, message)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function clearCsrfToken() {
  csrfToken = undefined
}
