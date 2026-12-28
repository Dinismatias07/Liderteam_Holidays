import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { CacheLookupPolicy, InteractionRequiredAuthError } from '@azure/msal-browser'
import { AuthContext } from './authContext'
import { loginRequest, msalInstance } from './msalConfig'

// Propriedades do componente
type AuthProviderProps = {
  children: ReactNode
}

export default function AuthProvider({ children }: AuthProviderProps) {

  // Estado da autenticação
  const [account, setAccount] = useState(() => msalInstance.getActiveAccount())
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Iniciar ou terminar sessão
  async function redirect(action: 'login' | 'logout') {
    if (isLoading) return

    setIsLoading(true)
    setError(null)

    try {
      if (action === 'login') {
        await msalInstance.loginRedirect(loginRequest)
      } else {
        await msalInstance.logoutRedirect({ account })
      }
    } catch {
      setAccount(msalInstance.getActiveAccount())

      setError(action === 'login'
        ? 'Não foi possível iniciar sessão.'
        : 'Não foi possível concluir o fim de sessão.')
    } finally {
      setIsLoading(false)
    }
  }

  // Obter o token de acesso à API
  const getAccessToken = useCallback(async () => {
    if (!account) throw new Error('É necessário iniciar sessão.')

    setError(null)

    try {
      const result = await msalInstance.acquireTokenSilent({
        account,
        scopes: loginRequest.scopes,
        cacheLookupPolicy: CacheLookupPolicy.AccessTokenAndRefreshToken,
      })

      return result.accessToken

    } catch (err) {
      if (err instanceof InteractionRequiredAuthError) {
        msalInstance.setActiveAccount(null)
        setAccount(null)
        setError('Inicia sessão novamente para continuar.')
      } else {
        setError('Não foi possível obter o token de acesso.')
      }

      throw err
    }
  }, [account])

  // Disponibilizar a autenticação à aplicação
  return (
    <AuthContext.Provider
      value={{
        account,
        isLoading,
        error,
        login: () => redirect('login'),
        logout: () => redirect('logout'),
        getAccessToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}