import { useEffect, useRef, useState } from 'react'
import { useAuth } from './auth/authContext'
import type { Profile } from './models/Profile'
import Calendar from './pages/Calendar'
import Home from './pages/Home'
import LoginPage from './pages/LoginPage'
import { getProfile } from './services/profileService'

// A App decide que página mostrar de acordo com a sessão do utilizador.
export default function App() {
  // O useAuth permite consultar a conta Microsoft ativa.
  const { account } = useAuth()

  // Se ainda não houver uma conta ativa, mostramos a página de início de sessão.
  if (!account) return <LoginPage />

  // Ao mudar de conta, a chave muda e o React volta a carregar os dados do utilizador.
  return <AuthenticatedApp key={account.homeAccountId} />
}

// Este componente trata da navegação depois de o utilizador iniciar sessão.
function AuthenticatedApp() {
  const { getAccessToken, isLoading, error, logout } = useAuth()
  // Guardamos o perfil recebido da API e a mensagem de erro, caso a consulta falhe.
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  // O useRef permite guardar o pedido de perfil enquanto esperamos pela resposta.
  const request = useRef<Promise<Profile> | null>(null)
  // A parte do endereço a seguir ao símbolo # indica a página escolhida.
  const [page, setPage] = useState(window.location.hash)

  // Ouvimos as mudanças de endereço, incluindo os botões de avançar e voltar do navegador.
  useEffect(() => {
    function navigate() {
      setPage(window.location.hash)
      // Mostramos a nova página a partir do topo.
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    // Deixamos de acompanhar o endereço quando o componente sai do ecrã.
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  // O useEffect pede o perfil à API quando o utilizador entra no portal.
  useEffect(() => {
    // Se a consulta falhar, aguardamos que o utilizador escolha tentar novamente.
    if (profile || profileError) return

    let active = true
    // O React pode executar este efeito duas vezes em desenvolvimento. Reutilizamos o mesmo pedido.
    request.current ??= getProfile(getAccessToken)
    request.current.then(
      (data) => {
        // Guardamos o perfil se o utilizador ainda estiver nesta sessão.
        if (active) setProfile(data)
      },
      (err) => {
        if (!active) return
        // Libertamos o pedido anterior para permitir uma nova tentativa.
        request.current = null
        const message = err instanceof Error && !(err instanceof TypeError) ? err.message : ''
        setProfileError(message || 'Verifica a ligação ao servidor e tenta novamente.')
      },
    )

    // Se o componente sair do ecrã, ignoramos a resposta que ainda falta receber.
    return () => { active = false }
  }, [getAccessToken, profile, profileError])

  // Com o perfil disponível, abrimos o calendário ou a página inicial.
  if (profile) return page === '#calendario' ? <Calendar profile={profile} /> : <Home profile={profile} />
  // Enquanto a API não responder, mantemos a indicação de que estamos a verificar a sessão.
  if (!profileError) return <LoginPage status="checking" />

  return (
    <main className="status-page">
      <h1>Não foi possível carregar o teu perfil</h1>
      <p className="alert" role="alert">{error || profileError}</p>
      <div>
        {/* Limpar o erro permite ao efeito voltar a pedir o perfil à API. */}
        <button className="button" type="button" disabled={isLoading} onClick={() => setProfileError(null)}>
          Tentar novamente
        </button>
        {/* O utilizador também pode terminar sessão e entrar com outra conta. */}
        <button className="button secondary" type="button" disabled={isLoading} onClick={logout}>
          {isLoading ? 'A terminar sessão…' : 'Terminar sessão'}
        </button>
      </div>
    </main>
  )
}
