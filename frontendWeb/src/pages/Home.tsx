import { useEffect, useState } from 'react'
import HomeActivity from '../components/HomeActivity/HomeActivity'
import HomeHeader from '../components/HomeHeader/HomeHeader'
import TeamAbsences from '../components/TeamAbsences/TeamAbsences'
import UpcomingVacation from '../components/UpcomingVacation/UpcomingVacation'
import VacationForm from '../components/VacationForm/VacationForm'
import { useResource } from '../hooks/useResource'
import type { Profile } from '../models/Profile'
import { getVacationBalance } from '../services/vacationBalanceService'
import { getDecisions, getMonth } from '../services/vacationService'
import { absentOn, todayInLisbon } from '../utils/dates'

// A página inicial usa o perfil para escolher que informações apresentar.
export default function Home({ profile }: { profile: Profile }) {
  // Guardamos a data de Lisboa para consultar o saldo e as ausências de hoje.
  const [today, setToday] = useState(todayInLisbon)
  // O valor de booking indica se o formulário de férias está aberto.
  const [booking, setBooking] = useState(false)
  // Guardamos a mensagem de confirmação que aparece depois de uma ação.
  const [notice, setNotice] = useState('')
  // Cada alteração deste número faz a página voltar a consultar a API.
  const [revision, setRevision] = useState(0)
  // Os responsáveis e os administradores também podem decidir pedidos.
  const admin = profile.perfil === 3
  const manager = profile.perfil === 2 || admin
  // O administrador vê a empresa e o responsável vê a sua equipa.
  const scope = admin ? 'organizacao' : 'equipa'
  const year = Number(today.slice(0, 4))
  // A chave identifica o utilizador, a data e a versão dos dados a consultar.
  const key = [profile.id, today, revision].join('/')

  // Verificamos se mudou o dia em Lisboa enquanto a página está aberta.
  useEffect(() => {
    const refresh = () => setToday(todayInLisbon())
    const timer = window.setInterval(refresh, 60_000)
    // Também atualizamos a data quando o utilizador volta ao separador.
    document.addEventListener('visibilitychange', refresh)
    // Ao sair da página, paramos estas verificações.
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  // Pedimos os saldos dos dois anos para incluir as férias já marcadas para o ano seguinte.
  const current = useResource(key, token => getVacationBalance(year, token))
  const following = useResource(key, token => getVacationBalance(year + 1, token))
  // A chave null evita pedir dados da equipa quando o perfil é de colaborador.
  const queue = useResource(manager ? key : null, getDecisions)
  const calendar = useResource(manager ? key + '/' + scope : null, token => getMonth(today.slice(0, 7), scope, token))
  // Usamos o calendário do mês para saber que colegas estão de férias hoje.
  const away = calendar.data && absentOn(calendar.data, today, profile.id)

  // Esperamos pelos dois saldos para apresentar a lista completa de pedidos pendentes.
  const loading = current.data === undefined || following.data === undefined
  // Se uma consulta falhar, permitimos repetir a que deu erro.
  const retry = current.error ? current.retry : following.error ? following.retry : undefined
  // Procuramos primeiro as próximas férias deste ano e só depois as do ano seguinte.
  const next = current.data?.proximasFerias[0] ??
    (current.data !== undefined ? following.data?.proximasFerias[0] : undefined)
  // Juntamos os pedidos dos dois anos que ainda aguardam aprovação.
  const pending = loading && !retry ? undefined : [
    ...(current.data?.pedidosPendentes ?? []), ...(following.data?.pedidosPendentes ?? []),
  ]

  // Depois de guardar, fechamos o formulário, mostramos a confirmação e atualizamos os dados.
  function saved(message: string) {
    setBooking(false)
    setNotice(message)
    setRevision(n => n + 1)
  }

  return (
    <main id="inicio" className="home">
      {/* O cabeçalho recebe os dados da saudação e a ação para abrir o formulário. */}
      <HomeHeader profile={profile} today={today} balance={current}
        decisions={queue} away={away} onBook={() => setBooking(true)} />
      <div className="container">
        {notice && (
          <div className="home-notice" role="status">
            {notice}<button className="button secondary" onClick={() => setNotice('')}>Fechar</button>
          </div>
        )}
        <div className="home-grid">
          <div>
            {/* Todos os perfis veem aqui as suas próximas férias. */}
            <UpcomingVacation year={year} period={next} loading={loading} onRetry={retry} />
            {/* Os responsáveis e os administradores também podem consultar as ausências da semana. */}
            {manager && (
              <TeamAbsences calendar={calendar} today={today} away={away} profileId={profile.id} scope={scope} />
            )}
          </div>
          {/* O perfil indica se mostramos os pedidos pessoais ou os que aguardam uma decisão. */}
          <HomeActivity profile={profile} pending={pending} onRetry={retry} queue={queue} onSaved={saved} />
        </div>
      </div>

      {/* O botão Marcar férias abre este formulário. */}
      {booking && <VacationForm today={today} onClose={() => setBooking(false)} onSaved={saved} />}
    </main>
  )
}
