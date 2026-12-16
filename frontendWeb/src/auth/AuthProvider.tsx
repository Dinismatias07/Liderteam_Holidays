import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { InteractionRequiredAuthError } from '@azure/msal-browser'
import type { AccountInfo } from '@azure/msal-browser'
import { AuthContext } from './authContext'
import { apiScopes, getMsalInstance, initializeMsal, isMsalConfigured, loginRequest } from './msalConfig'

function formatAuthError(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  return 'Não foi possível concluir a autenticação com a Microsoft.'
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AccountInfo | null>(null)
  const [isLoading, setIsLoading] = useState(isMsalConfigured)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isMsalConfigured) {
      return
    }
    let active = true
    initializeMsal()
      .then(resolved => {
        if (!active) return
        setAccount(resolved)
        setIsLoading(false)
      })
      .catch(err => {
        if (!active) return
        setError(formatAuthError(err))
        setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function login() {
    setError('')
    if (!isMsalConfigured) {
      setError('Falta configurar VITE_AZURE_CLIENT_ID no ficheiro .env.local.')
      return
    }
    try {
      await initializeMsal()
      await getMsalInstance().loginRedirect(loginRequest)
    } catch (err) {
      setError(formatAuthError(err))
    }
  }

  async function logout() {
    setError('')
    if (!isMsalConfigured) {
      setAccount(null)
      return
    }
    try {
      await initializeMsal()
      const instance = getMsalInstance()
      const current = instance.getActiveAccount() ?? account ?? undefined
      await instance.logoutRedirect({ account: current })
    } catch (err) {
      setError(formatAuthError(err))
    }
  }

  async function getAccessToken(): Promise<string> {
    await initializeMsal()
    const instance = getMsalInstance()
    const current = instance.getActiveAccount() ?? account
    if (!current) {
      throw new Error('Sessão Microsoft não iniciada.')
    }
    try {
      const response = await instance.acquireTokenSilent({
        account: current,
        scopes: apiScopes,
      })
      return response.accessToken
    } catch (err) {
      if (err instanceof InteractionRequiredAuthError) {
        await instance.acquireTokenRedirect({
          account: current,
          scopes: apiScopes,
        })
        return ''
      }
      throw err
    }
  }

  return (
    <AuthContext.Provider
      value={{
        account,
        isLoading,
        isConfigured: isMsalConfigured,
        error,
        login,
        logout,
        getAccessToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
