import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError } from '../api/client'
import { storeOperatorApi } from '../api/storeOperatorApi'
import type { StoreOperatorStore } from '../types/storeOperator'

const TOKEN_KEY = 'foodnest_store_operator_token'

interface StoreOperatorAuthValue {
  token: string | null
  stores: StoreOperatorStore[]
  restoring: boolean
  noAccess: boolean
  login(email: string, password: string): Promise<void>
  logout(): void
  refreshStores(): Promise<StoreOperatorStore[]>
}

const Context = createContext<StoreOperatorAuthValue | null>(null)

export function StoreOperatorAuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY))
  const [stores, setStores] = useState<StoreOperatorStore[]>([])
  const [restoring, setRestoring] = useState(() => Boolean(sessionStorage.getItem(TOKEN_KEY)))
  const [noAccess, setNoAccess] = useState(false)

  const clear = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY)
    setToken(null); setStores([])
  }, [])

  const refreshStores = useCallback(async () => {
    if (!token) return []
    try {
      const result = await storeOperatorApi.stores(token)
      setStores(result)
      setNoAccess(result.length === 0)
      return result
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) clear()
      throw error
    }
  }, [token, clear])

  useEffect(() => {
    if (!token) return
    // The async session restore intentionally commits loading completion from the effect callback.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshStores().catch(() => undefined).finally(() => setRestoring(false))
  }, [token, refreshStores])

  const value = useMemo<StoreOperatorAuthValue>(() => ({
    token, stores, restoring, noAccess,
    login: async (email, password) => {
      const result = await storeOperatorApi.login(email, password)
      sessionStorage.setItem(TOKEN_KEY, result.token)
      setToken(result.token)
      const authorized = await storeOperatorApi.stores(result.token)
      if (!authorized.length) {
        sessionStorage.removeItem(TOKEN_KEY); setToken(null); setStores([]); setNoAccess(true)
        throw new Error('No store access assigned')
      }
      setStores(authorized); setNoAccess(false)
    },
    logout: clear,
    refreshStores,
  }), [token, stores, restoring, noAccess, clear, refreshStores])

  return <Context.Provider value={value}>{children}</Context.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStoreOperatorAuth() {
  const value = useContext(Context)
  if (!value) throw new Error('useStoreOperatorAuth must be used within StoreOperatorAuthProvider')
  return value
}
