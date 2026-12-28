import { useState } from 'react'
import { useAuth } from './auth/authContext'
import type { Profile } from './models/Profile'
import { getProfile } from './services/profileService'

export default function App() {

  // Dados da autenticação Microsoft
  const { account, isLoading, error, login, logout, getAccessToken } = useAuth()

  // Estado do perfil do utilizador
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')

  const busy = isLoading || loadingProfile

  // Consultar o perfil através da API
  async function loadProfile() {
    setLoadingProfile(true)
    setProfile(null)
    setProfileError('')

    try {
      setProfile(await getProfile(getAccessToken))
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Erro ao obter o perfil.'
      )
    } finally {
      setLoadingProfile(false)
    }
  }

  return (
    <main>
      <h1>Liderteam Holidays</h1>

      {/* Erros de autenticação */}
      {error && <p role="alert">{error}</p>}

      {/* Verificar se existe uma sessão iniciada */}
      {account ? (
        <>
          {/* Dados da conta Microsoft */}
          <p>Conta Microsoft: {account.username}</p>

          {/* Consultar o perfil */}
          <button
            type="button"
            onClick={loadProfile}
            disabled={busy}
          >
            {loadingProfile ? 'A consultar…' : 'Consultar perfil'}
          </button>

          {/* Erros da consulta */}
          {!error && profileError && (
            <p role="alert">{profileError}</p>
          )}

          {/* Dados recebidos da API */}
          {profile && (
            <section>
              <h2>{profile.nome}</h2>

              <p>Email: {profile.email}</p>

              <p>Perfil: {profile.perfil}</p>

              <p>Data de admissão: {profile.dataAdmissao}</p>

              <p>
                Responsável: {profile.responsavelAtual?.nome
                  ?? 'Sem responsável atribuído'}
              </p>
            </section>
          )}

          {/* Terminar sessão */}
          <button
            type="button"
            onClick={logout}
            disabled={busy}
          >
            {isLoading ? 'A terminar sessão…' : 'Terminar sessão'}
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={login}
          disabled={isLoading}
        >
          {isLoading ? 'A iniciar sessão…' : 'Entrar com a Microsoft'}
        </button>
      )}
    </main>
  )
}