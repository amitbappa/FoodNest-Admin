import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { sellerApplicationsApi } from '../api/sellerApplicationsApi'

const TOKEN_KEY = 'foodnest_seller_application_token'
interface SellerAuthValue {
  token: string | null
  login(email: string, password: string): Promise<void>
  logout(): void
}
const Context = createContext<SellerAuthValue | null>(null)

export function SellerAuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY))
  const logout = useCallback(() => { sessionStorage.removeItem(TOKEN_KEY); setToken(null) }, [])
  const value = useMemo<SellerAuthValue>(() => ({ token, logout, login: async (email, password) => {
    const result = await sellerApplicationsApi.login(email, password)
    sessionStorage.setItem(TOKEN_KEY, result.token); setToken(result.token)
  } }), [token, logout])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSellerAuth() {
  const value = useContext(Context)
  if (!value) throw new Error('useSellerAuth must be used within SellerAuthProvider')
  return value
}
