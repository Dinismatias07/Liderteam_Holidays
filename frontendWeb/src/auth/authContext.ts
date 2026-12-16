import { createContext, useContext } from 'react'
import type { AccountInfo } from '@azure/msal-browser'

export interface AuthContextValue {
  account: AccountInfo | null
  isLoading: boolean
  isConfigured: boolean
  error: string
  login: () => Promise<void>
  logout: () => Promise<void>
  getAccessToken: () => Promise<string>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.')
  }
  return context
}
