import { useEffect, useMemo, useState } from 'react'
import Assistant from '../components/Assistant/Assistant'
import { Agenda, DayDetails } from '../components/Calendar/Agenda'
import CalendarBooking, { BookingGuide } from '../components/Calendar/CalendarBooking'
import { CalendarFilters, Legend, Toolbar } from '../components/Calendar/CalendarControls'
import { MonthGrid, YearGrid } from '../components/Calendar/CalendarGrid'
import { Icon } from '../components/Calendar/CalendarIcons'
import { PersonalWeek, TeamWeek } from '../components/Calendar/CalendarWeek'
import {
  bookingLimit, calendarIndex, daysText, selection, teamLeads, yearNumber,
  type Booking, type Filter, type View,
} from '../components/Calendar/calendarData'
import '../components/Calendar/Calendar.css'
import { LoadState } from '../components/Dialog/Dialog'
import Navbar from '../components/Navbar/Navbar'
import { useResource } from '../hooks/useResource'
import type { Profile } from '../models/Profile'
import type { CalendarRequest, CalendarScope } from '../models/Vacation'
import { getVacationBalance } from '../services/vacationBalanceService'
import { getCalendarYear } from '../services/vacationService'
import { todayInLisbon, weekOf } from '../utils/dates'

// O painel ao lado do calendário pode mostrar a agenda, um dia ou o formulário de férias.
type Panel = { type: 'agenda' } | { type: 'day'; day: string; request?: CalendarRequest }
  | { type: 'book'; dates: Booking }

// A página recebe o perfil de quem iniciou sessão.
export default function Calendar({ profile }: { profile: Profile }) {
  // O perfil indica se podemos consultar a equipa, a empresa ou apenas as nossas férias.
  const shared = profile.perfil === 3 ? 'organizacao' : profile.perfil === 2 ? 'equipa' : null
  // Guardamos o calendário escolhido pelo utilizador.
  const [scope, setScope] = useState<CalendarScope>(shared ?? 'pessoal')
  // Usamos a data de Lisboa para assinalar o dia de hoje.
  const [today, setToday] = useState(todayInLisbon)
  // A data de referência indica que semana, mês ou ano estamos a consultar.
  const [anchor, setAnchor] = useState(today)
  // Ao abrir a página mostramos o mês e todos os estados dos pedidos.
  const [view, setView] = useState<View>('month')
  const [filter, setFilter] = useState<Filter>('all')
  // Guardamos o ID do responsável pela equipa escolhida. O valor null mostra todas as equipas.
  const [team, setTeam] = useState<number | null>(null)
  // O painel começa por mostrar a agenda do mês.
  const [panel, setPanel] = useState<Panel>({ type: 'agenda' })
  // Guardamos o pedido a destacar e o dia sobre o qual está o rato.
  const [highlight, setHighlight] = useState<CalendarRequest>()
  const [hover, setHover] = useState('')
  // Guardamos a mensagem que a página mostra depois de enviar o pedido.
  const [notice, setNotice] = useState('')
  // Enquanto busy estiver ativo, os controlos do calendário ficam bloqueados.
  const [busy, setBusy] = useState(false)
  // Mudamos este número para voltar a pedir os dados à API.
  const [revision, setRevision] = useState(0)
  // Só há datas em edição quando o formulário de marcação está aberto.
  const booking = panel.type === 'book' ? panel.dates : null
  const year = yearNumber(anchor)
  // A chave indica quando precisamos de voltar a consultar os dados.
  const key = [profile.id, today, year, revision].join('/')
  // O saldo pertence sempre ao utilizador que iniciou sessão.
  const balance = useResource(key, token => getVacationBalance(year, token))
  // O calendário também depende da escolha entre as férias pessoais, a equipa e a empresa.
  const result = useResource(key + '/' + scope, token => getCalendarYear(year, scope, token))
  const data = result.data
  // O useMemo permite reutilizar a lista de responsáveis enquanto os dados forem os mesmos.
  const leads = useMemo(() => data ? teamLeads(data) : [], [data])
  // Só aplicamos o filtro se o responsável ainda fizer parte da lista.
  const activeTeam = leads.some(person => person.id === team) ? team : null
  // Preparamos os pedidos que a grelha e a agenda devem mostrar com os filtros atuais.
  const calendar = useMemo(() => data && calendarIndex(data, filter, activeTeam), [data, filter, activeTeam])

  // Verificamos se o dia mudou a cada minuto e quando voltamos ao separador.
  useEffect(() => {
    const refresh = () => setToday(todayInLisbon())
    const timer = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    // Ao sair da página, cancelamos as verificações da data.
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  // Ao mudar de painel, limpamos o destaque e a seleção temporária do rato.
  function show(next: Panel) {
    setHighlight(undefined)
    setHover('')
    setPanel(next)
  }

  // Voltamos à agenda ao fechar os detalhes ou o formulário.
  function close() {
    show({ type: 'agenda' })
  }

  // Esta função muda a data e, se necessário, a vista do calendário.
  function navigate(date: string, next: View = view) {
    // Respeitamos os anos que a API permite consultar.
    if (date < '2000-01-01' || date > '2100-12-31') return
    setAnchor(date)
    setView(next)
    // Mantemos as datas em edição ao mudar de mês dentro do mesmo ano.
    if (!booking || next !== 'month' || yearNumber(date) !== year) close()
    else show({ type: 'book', dates: booking })
  }

  // Abre o formulário para marcar as férias do próprio utilizador.
  function book(dates: Booking) {
    if (busy) return
    const limit = bookingLimit(today)
    // Usamos o início das férias para escolher o mês a mostrar.
    const target = dates.start && dates.start >= today && dates.start <= limit ? dates.start : anchor
    setAnchor(target.slice(0, 7) < today.slice(0, 7) || target > limit ? today : target)
    // Todos os perfis fazem a marcação na vista mensal das suas férias.
    setScope('pessoal')
    setView('month')
    setNotice('')
    show({ type: 'book', dates })
  }

  // Ao abrir um pedido, mostramos os seus detalhes ao lado da grelha.
  function openRequest(request: CalendarRequest) {
    // Se o pedido começou antes deste mês, usamos o primeiro dia do mês em consulta.
    const day = request.dataInicio < anchor.slice(0, 7) + '-01' ? anchor.slice(0, 7) + '-01' : request.dataInicio
    setView('month')
    setAnchor(day)
    show({ type: 'day', day, request })
  }

  // A ação de clicar num dia depende de já termos escolhido o início das férias.
  function selectDay(day: string) {
    if (!calendar) return
    // O segundo clique completa a seleção do período.
    if (booking?.start && !booking.end) {
      book(selection(booking.start, day))
    } else if (calendar.personal && calendar.work.has(day) && day >= today &&
      day <= bookingLimit(today) && !calendar.onDay(day).length) {
      book({ start: day, end: '' })
    } else if (panel.type === 'day' && panel.day === day) close()
    else show({ type: 'day', day })
  }

  // Esta função é chamada depois de a API confirmar o envio.
  function saved(message: string) {
    setNotice(message)
    // Mostramos todos os estados para incluir o novo pedido pendente.
    setFilter('all')
    // Atualizamos o saldo e o calendário com os dados da API.
    setRevision(n => n + 1)
    close()
  }

  // A mesma barra permite mudar de data nas três vistas.
  const toolbar = <Toolbar view={view} anchor={anchor} today={today} navigate={navigate} />
  // Quando esta chave muda, a agenda volta à primeira página.
  const selectionKey = [scope, activeTeam, filter, anchor.slice(0, 7)].join('/')

  return (
    <main id="calendario" className="calendar-page">
      <header className="calendar-coast">
        <Navbar profile={profile} page="calendario" />
        <div className="container calendar-intro">
          <div>
            <h1>Calendário de <em>férias</em></h1>
            {/* O cabeçalho mostra os dias disponíveis para o ano em consulta. */}
            {balance.error ? <button className="retry" onClick={balance.retry}>Tentar carregar o saldo novamente</button> :
              <p>{balance.data ? <>Tens <b>{daysText(balance.data.diasDisponiveis)}</b> por marcar{year !== yearNumber(today) && ' em ' + year}.</>
                : balance.data === null ? 'Sem saldo atribuído para ' + year + '.' : 'A consultar o saldo…'}</p>}
          </div>
          <button className="button" disabled={busy} onClick={() => book({ start: '', end: '' })}>
            <Icon name="plus" />Marcar férias
          </button>
        </div>
      </header>
      <div className="container">
        {notice && <div className="home-notice" role="status">{notice}
          <button className="button secondary" onClick={() => setNotice('')}>Fechar</button>
        </div>}
        {/* Se faltarem os feriados, avisamos o utilizador e permitimos repetir a consulta. */}
        {data && !data.feriadosDisponiveis && (
          <div className="home-notice" role="status">
            Não foi possível confirmar os feriados. O calendário pode incluir ausências em dias feriados.
            <button className="button secondary" onClick={result.retry} disabled={busy}>Tentar novamente</button>
          </div>
        )}
        {/* Durante o envio, bloqueamos os controlos e impedimos que a tecla Escape feche o formulário. */}
        <fieldset className="calendar-board" disabled={busy} aria-label="Calendário de férias" aria-busy={busy}
          onKeyDown={event => { if (event.key === 'Escape' && !busy) close() }}>
          {/* Os filtros permitem escolher o calendário, a equipa e o estado dos pedidos. */}
          <CalendarFilters scope={scope} shared={shared} leads={leads} team={activeTeam} filter={filter}
            onScope={value => { if (value !== scope) { setScope(value); setView('month'); close() } }}
            onTeam={value => { setTeam(value); close() }}
            onFilter={value => { setFilter(value); if (!booking) close() }} />
          {!calendar || !data ? <>{toolbar}<LoadState {...result} /></> : view === 'year' ? (
            <section aria-label="Calendário anual">
              {toolbar}
              <YearGrid calendar={calendar} anchor={anchor} today={today} onMonth={date => navigate(date, 'month')} />
            </section>
          ) : view === 'week' ? (
            <section className="weekView" aria-label="Calendário semanal">
              {toolbar}
              {/* Escolhemos entre a semana pessoal e a lista de ausências por colaborador. */}
              {calendar.personal ? (
                <PersonalWeek calendar={calendar} anchor={anchor} today={today} onDay={day => navigate(day)}
                  onBook={start => book({ start, end: '' })} onOpen={openRequest} />
              ) : (
                <TeamWeek key={selectionKey + weekOf(anchor)[0]} calendar={calendar} anchor={anchor}
                  today={today} onDay={day => navigate(day)} />
              )}
            </section>
          ) : (
            <div className="layout">
              <section aria-label="Calendário mensal">
                {toolbar}
                {/* A grelha recebe as datas escolhidas e o pedido destacado na agenda. */}
                <MonthGrid calendar={calendar} anchor={anchor} today={today} booking={booking}
                  selected={panel.type === 'day' ? panel.day : ''}
                  highlight={highlight ?? (panel.type === 'day' ? panel.request : undefined)}
                  onHover={setHover} onDay={selectDay} onRange={book} />
                {booking ? (
                  <BookingGuide dates={booking} hover={hover} data={data} today={today} onClose={close} />
                ) : <Legend personal={calendar.personal} filter={filter} />}
              </section>
              {/* O painel acompanha as escolhas feitas na grelha e na agenda. */}
              <aside aria-label="Detalhes do calendário">
                {panel.type === 'book' ? (
                  <CalendarBooking booking={panel.dates} today={today} data={data} balance={balance}
                    onChange={book} onClose={close} onBusy={setBusy} onSaved={saved} />
                ) : panel.type === 'day' ? (
                  <DayDetails key={panel.day} calendar={calendar} today={today} day={panel.day} request={panel.request}
                    onClose={close} onWeek={() => navigate(panel.day, 'week')} onHighlight={setHighlight} />
                ) : (
                  <Agenda key={selectionKey} calendar={calendar} anchor={anchor} hover={hover} highlight={highlight}
                    onHighlight={setHighlight} onOpen={openRequest} />
                )}
              </aside>
            </div>
          )}
        </fieldset>
      </div>
      <Assistant role={profile.perfil} floatingOnly />
    </main>
  )
}
