import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { adminApi } from '../api/adminApi'
import { ApiError, clearCsrfToken, setAuthorizationErrorListener } from '../api/client'
import type { AdminSession } from '../types/admin'

interface AuthContextValue {
  session: AdminSession | null
  restoring: boolean
  forbidden: boolean
  login(email: string, password: string): Promise<void>
  logout(): Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminSession | null>(null)
  const [restoring, setRestoring] = useState(true)
  const [forbidden, setForbidden] = useState(false)

  const reset = useCallback(() => {
    setSession(null)
    clearCsrfToken()
  }, [])

  useEffect(() => {
    setAuthorizationErrorListener(({ status, mutating }) => {
      if (status === 403 && mutating) return
      reset()
      setForbidden(status === 403)
    })
    void adminApi.session()
      .then(async (value) => {
        await adminApi.refreshCsrf()
        setSession(value)
        setForbidden(false)
      })
      .catch((error: unknown) => {
        if (!(error instanceof ApiError && (error.status === 401 || error.status === 403))) throw error
      })
      .finally(() => setRestoring(false))
    return () => setAuthorizationErrorListener(undefined)
  }, [reset])

  const value = useMemo<AuthContextValue>(() => ({
    session,
    restoring,
    forbidden,
    login: async (email, password) => {
      const value = await adminApi.login(email, password)
      await adminApi.refreshCsrf()
      setSession(value)
      setForbidden(false)
    },
    logout: async () => {
      try { await adminApi.logout() } finally { reset(); setForbidden(false) }
    },
  }), [session, restoring, forbidden, reset])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}
