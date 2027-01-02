import { createContext, useContext } from 'react'
import type { AccountInfo } from '@azure/msal-browser'

// Define os dados e as ações que o AuthProvider partilha com os componentes.
export interface AuthContextValue {
  // Sem sessão iniciada, o valor de account é null.
  account: AccountInfo | null
  // Indica se estamos a iniciar ou a terminar sessão.
  isLoading: boolean
  // Guarda a mensagem de erro de autenticação, se existir.
  error: string | null
  // Estas funções iniciam e terminam a sessão sem devolver dados ao componente.
  login: () => Promise<void>
  logout: () => Promise<void>
  // Devolve o token que a API usa para identificar o utilizador.
  getAccessToken: () => Promise<string>
}

// O contexto permite partilhar a sessão sem passar os dados de componente em componente.
export const AuthContext = createContext<AuthContextValue | null>(null)

// Os componentes chamam useAuth() para consultar a sessão e usar as ações acima.
export function useAuth() {
  const context = useContext(AuthContext)

  // Um contexto nulo indica que falta o AuthProvider. Uma conta nula indica que não há sessão ativa.
  if (context === null) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.')
  }

  return context
}
