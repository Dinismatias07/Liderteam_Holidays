import type { Resource } from '../../hooks/useResource'
import type { Profile } from '../../models/Profile'
import type { CalendarEntry, Decision } from '../../models/Vacation'
import type { VacationBalance } from '../../models/VacationBalance'
import Assistant from '../Assistant/Assistant'
import Navbar from '../Navbar/Navbar'
import styles from './HomeHeader.module.css'

// Dados que a página inicial envia para o cabeçalho.
type Props = {
  profile: Profile
  today: string
  // O saldo indica quantos dias de férias o utilizador ainda pode marcar.
  balance: Resource<VacationBalance | null>
  // Os pedidos por decidir e as ausências de hoje servem para o resumo da equipa ou da empresa.
  decisions: Resource<Decision[]>
  away?: CalendarEntry[]
  // Esta função abre o formulário de marcação de férias.
  onBook: () => void
}

// Escrevemos a data da saudação em português, com o dia da semana e o mês.
const greetingDate = new Intl.DateTimeFormat('pt-PT', {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
})
const availableDate = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeZone: 'UTC' })

// O título tem três partes. A parte do meio aparece em destaque.
function summary(role: number, days?: number, decisions?: number, absent?: number) {
  // O administrador vê quantas pessoas estão de férias hoje.
  if (role === 3) {
    if (absent === undefined) return ['Hoje na', 'empresa', '']
    if (absent === 0) return ['Hoje', 'ninguém', 'está fora.']
    return ['Há', absent === 1 ? '1 pessoa' : absent + ' pessoas', 'fora hoje.']
  }
  // O responsável vê quantos pedidos ainda tem de analisar.
  if (role === 2) {
    if (decisions === undefined) return ['A tua', 'equipa', '']
    if (decisions === 0) return ['Está', 'tudo', 'em dia.']
    return ['Tens', decisions === 1 ? '1 pedido' : decisions + ' pedidos', 'por decidir.']
  }
  // O colaborador vê os dias que ainda pode marcar.
  if (days === undefined) return ['As tuas', 'férias', '']
  return ['Tens', days === 1 ? '1 dia' : days + ' dias', 'por marcar.']
}

export default function HomeHeader({ profile, today, balance, decisions, away, onBook }: Props) {
  // Para a saudação, usamos apenas o primeiro nome.
  const firstName = profile.nome.trim().split(/\s+/)[0]
  const date = greetingDate.format(new Date(today))
  const days = balance.data?.diasDisponiveis
  // A API indica se ainda é preciso esperar para usar os dias do ano de admissão.
  const available = balance.data?.diasDoAnoDeAdmissaoDisponiveisAPartirDe
  const count = decisions.data?.length
  const manager = profile.perfil === 2 || profile.perfil === 3
  // Escolhemos o título com os dados do perfil que está a usar o portal.
  const [start, highlight, end] = summary(profile.perfil, days, count, away?.length)

  return (
    <header className={styles.coast}>
      <Navbar profile={profile} />
      <div className={`container ${styles.intro}`}>
        <div className={styles.welcome}>
          <div className={styles.greeting}>
            {firstName ? `Olá, ${firstName}!` : 'Olá!'}{' '}
            <time dateTime={today}>{date.charAt(0).toUpperCase() + date.slice(1)}</time>
          </div>
          <h1 aria-live="polite">
            {start} <em>{highlight}</em>{end && <> <span>{end}</span></>}
          </h1>
          {profile.perfil === 2 && away && (
            <p>{!away.length ? 'Hoje ninguém da equipa está fora.'
              : away.length === 1 ? `Hoje só ${away[0].nome} está fora.`
              : `Hoje há ${away.length} pessoas da equipa fora.`}</p>
          )}
          {profile.perfil === 3 && count !== undefined && (
            <p>{count === 0 ? 'Não tens pedidos por decidir.'
              : count === 1 ? 'Tens 1 pedido por decidir.' : `Tens ${count} pedidos por decidir.`}</p>
          )}
          {/* Distinguimos uma falha ao consultar o saldo de um ano que ainda não tem saldo atribuído. */}
          {balance.error ? (
            <p role="alert">Não foi possível consultar o saldo.{' '}
              <button type="button" className={styles.retry} onClick={balance.retry}>Tentar novamente</button>
            </p>
          ) : balance.data === null ? (
            <p>Ainda não tens saldo registado para {today.slice(0, 4)}.</p>
          ) : !balance.data ? <p role="status">A consultar o saldo…</p> : available && (
            <p>Os dias do ano de admissão ficam disponíveis a partir de{' '}
              <time dateTime={available}>{availableDate.format(new Date(available))}</time>.
            </p>
          )}
          {/* O botão de marcação está disponível para os três perfis. */}
          <div className={styles.actions}>
            <button type="button" className={`button ${styles.book}`} onClick={onBook} aria-haspopup="dialog">
              Marcar férias
            </button>
            {/* Quem vê o resumo da equipa ou da empresa encontra aqui o seu saldo pessoal. */}
            {manager && days !== undefined && (
              <span className={styles.personal}>
                <strong>{days} {days === 1 ? 'dia' : 'dias'}</strong> por marcar
              </span>
            )}
          </div>
        </div>
        {/* O assistente recebe o perfil para escolher o exemplo a mostrar. */}
        <Assistant role={profile.perfil} />
      </div>
    </header>
  )
}
