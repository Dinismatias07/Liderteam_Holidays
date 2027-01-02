import { useCallback, useState } from 'react'
import type { ReactNode } from 'react'
import { CacheLookupPolicy, InteractionRequiredAuthError } from '@azure/msal-browser'
import { AuthContext } from './authContext'
import { loginRequest, msalInstance } from './msalConfig'

// children representa os componentes colocados dentro do AuthProvider, como a App.
type AuthProviderProps = {
  children: ReactNode
}

export default function AuthProvider({ children }: AuthProviderProps) {

  // Recuperamos a conta ativa da MSAL para manter a sessão ao recarregar a página.
  const [account, setAccount] = useState(() => msalInstance.getActiveAccount())
  // A página usa estes valores para bloquear os botões e mostrar erros de autenticação.
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Tanto a entrada como a saída da conta passam pela página da Microsoft.
  async function redirect(action: 'login' | 'logout') {
    // Evitamos iniciar outra ação enquanto a anterior está em curso.
    if (isLoading) return

    setIsLoading(true)
    setError(null)

    try {
      if (action === 'login') {
        // A Microsoft apresenta a escolha de conta e verifica a permissão de acesso à API.
        await msalInstance.loginRedirect(loginRequest)
      } else {
        // Indicamos à Microsoft qual é a conta que deve terminar a sessão.
        await msalInstance.logoutRedirect({ account })
      }
    } catch {
      // Se o redirecionamento falhar, voltamos a confirmar qual é a conta ativa.
      setAccount(msalInstance.getActiveAccount())

      setError(action === 'login'
        ? 'Não foi possível iniciar sessão.'
        : 'Não foi possível concluir o fim de sessão.')
    } finally {
      // Se continuarmos nesta página, os botões voltam a ficar disponíveis.
      setIsLoading(false)
    }
  }

  // O useCallback permite reutilizar a mesma função enquanto a conta não mudar.
  const getAccessToken = useCallback(async () => {
    // Para obter um token precisamos de uma conta ativa.
    if (!account) throw new Error('É necessário iniciar sessão.')

    setError(null)

    try {
      // A MSAL procura um token válido e, se necessário, tenta renová-lo
      // sem pedir ao utilizador que volte a iniciar sessão.
      const result = await msalInstance.acquireTokenSilent({
        account,
        scopes: loginRequest.scopes,
        // Limitamos a consulta à cache e à renovação com o token de atualização.
        cacheLookupPolicy: CacheLookupPolicy.AccessTokenAndRefreshToken,
      })

      return result.accessToken

    } catch (err) {
      if (err instanceof InteractionRequiredAuthError) {
        // A Microsoft precisa da intervenção do utilizador. Voltamos ao ecrã de entrada.
        msalInstance.setActiveAccount(null)
        setAccount(null)
        setError('Inicia sessão novamente para continuar.')
      } else {
        setError('Não foi possível obter o token de acesso.')
      }

      // Lançamos novamente o erro para que o cliente HTTP pare antes de enviar o pedido.
      throw err
    }
  }, [account])

  // Os componentes dentro do AuthProvider recebem estes dados e ações através de useAuth().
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
