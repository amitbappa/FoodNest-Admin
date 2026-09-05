import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError } from '../api/client'
import { riderApi } from '../api/riderApi'
import type { RiderProfile } from '../types/delivery'

const TOKEN_KEY = 'foodnest_rider_token'

interface RiderAuthValue {
  token: string | null
  profile: RiderProfile | null
  restoring: boolean
  login(email: string, password: string): Promise<void>
  logout(): void
  refreshProfile(): Promise<RiderProfile | null>
}

const Context = createContext<RiderAuthValue | null>(null)

export function RiderAuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(TOKEN_KEY))
  const [profile, setProfile] = useState<RiderProfile | null>(null)
  const [restoring, setRestoring] = useState(() => Boolean(sessionStorage.getItem(TOKEN_KEY)))
  const clear = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY); setToken(null); setProfile(null); setRestoring(false)
  }, [])
  const refreshProfile = useCallback(async () => {
    if (!token) return null
    try { const value = await riderApi.me(token); setProfile(value); return value }
    catch (error) { if (error instanceof ApiError && (error.status === 401 || error.status === 404)) clear(); throw error }
  }, [token, clear])
  useEffect(() => {
    if (!token) return
    // The async session restore intentionally commits loading completion from the effect callback.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshProfile().catch(() => undefined).finally(() => setRestoring(false))
  }, [token, refreshProfile])
  const value = useMemo<RiderAuthValue>(() => ({
    token, profile, restoring,
    login: async (email, password) => {
      const result = await riderApi.login(email, password)
      const verified = await riderApi.me(result.token)
      sessionStorage.setItem(TOKEN_KEY, result.token); setToken(result.token); setProfile(verified)
    },
    logout: clear,
    refreshProfile,
  }), [token, profile, restoring, clear, refreshProfile])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRiderAuth() {
  const value = useContext(Context)
  if (!value) throw new Error('useRiderAuth must be used within RiderAuthProvider')
  return value
}
