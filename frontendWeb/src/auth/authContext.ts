import { createContext, useContext } from 'react'
import type { AccountInfo } from '@azure/msal-browser'

// Definir os dados e funções da autenticação
export interface AuthContextValue {
  account: AccountInfo | null
  isLoading: boolean
  error: string | null
  login: () => Promise<void>
  logout: () => Promise<void>
  getAccessToken: () => Promise<string>
}

// Criar o contexto de autenticação
export const AuthContext = createContext<AuthContextValue | null>(null)

// Permitir o acesso ao contexto de autenticação
export function useAuth() {
  const context = useContext(AuthContext)

  if (context === null) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.')
  }

  return context
}