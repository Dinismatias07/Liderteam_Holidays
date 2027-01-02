import { useState } from 'react'
import type { CalendarRequest } from '../../models/Vacation'
import { contains, fullDay, workdays } from '../../utils/dates'
import { initials } from '../../utils/initials'
import { Icon, StatusTag } from './CalendarIcons'
import {
  counts, dateLabel, dayNumber, emptyText, monthAgenda, monthNumber, months, rangeLabel, status,
  type CalendarIndex,
} from './calendarData'

// Mostramos até seis pedidos de cada vez para a lista não ocupar a página toda.
const pageSize = 6

// Dados que a página envia para construir a agenda do mês.
type AgendaProps = {
  calendar: CalendarIndex
  anchor: string
  // O hover indica o dia onde está o rato e o highlight identifica o pedido em destaque.
  hover: string
  highlight?: CalendarRequest
  // Estas funções permitem destacar um período na grelha e abrir os detalhes do pedido.
  onHighlight: (request?: CalendarRequest) => void
  onOpen: (request: CalendarRequest) => void
}

// A paginação é usada na agenda do mês e nos detalhes de cada dia.
function Pagination({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  // Se os pedidos couberem numa página, escondemos as setas.
  if (total <= pageSize) return null
  // A primeira página tem índice 0. Para o utilizador, o primeiro pedido tem o número 1.
  const start = page * pageSize + 1
  // Na última página, o número final nunca ultrapassa o total de pedidos.
  const end = Math.min(start + pageSize - 1, total)
  return (
    <div className="pageControls" role="group" aria-label="Paginação dos pedidos">
      <span aria-live="polite">{start}{end > start && '–' + end} de {total} pedidos</span>
      <div>
        <button className="pageArrow" aria-label="Página anterior" disabled={!page}
          onClick={() => onPage(page - 1)}><Icon name="prev" /></button>
        <button className="pageArrow" aria-label="Página seguinte" disabled={end === total}
          onClick={() => onPage(page + 1)}><Icon name="next" /></button>
      </div>
    </div>
  )
}

export function Agenda({ calendar, anchor, hover, highlight, onHighlight, onOpen }: AgendaProps) {
  // Guardamos o número da página da agenda que está aberta.
  const [page, setPage] = useState(0)
  // Obtemos os pedidos do mês que correspondem aos filtros escolhidos.
  const rows = monthAgenda(calendar, anchor)
  // Contamos os pedidos de todo o mês antes de separar as páginas.
  const { approved, pending } = counts(rows)
  return (
    <div className="log">
      <div className="between asideHeading">
        <h2>Agenda de {months[monthNumber(anchor)].toLowerCase()}</h2><Icon name="calendar" />
      </div>
      {/* Mostramos os totais dos estados que o utilizador escolheu ver. */}
      <div className="agendaTotals">
        {calendar.filter !== 'wait' && <span className="approvedTotal"><Icon name="ok" />
          <span><b>{approved}</b> {approved === 1 ? 'aprovado' : 'aprovados'}</span>
        </span>}
        {calendar.filter !== 'ok' && <span className="pendingTotal"><Icon name="clock" />
          <span><b>{pending}</b> {pending === 1 ? 'pendente' : 'pendentes'}</span>
        </span>}
      </div>
      <div className={'agendaItems' + (rows.length > pageSize ? ' paged' : '')}>
        {!rows.length && <div className="empty"><p className="muted">{emptyText(calendar.filter)} neste mês.</p></div>}
        {/* Escolhemos só os pedidos da página atual. */}
        {rows.slice(page * pageSize, (page + 1) * pageSize).map(item => {
          // Destacamos o pedido escolhido ou os pedidos que incluem o dia útil apontado na grelha.
        const linked = highlight ? highlight.id === item.id : calendar.work.has(hover) && contains(hover, item)
          const kind = status(item)
          return (
            <button key={item.id} className={'ev' + (linked ? ' linked' : '')} data-status={kind}
              onMouseEnter={() => onHighlight(item)} onMouseLeave={() => onHighlight()}
              onFocus={() => onHighlight(item)} onBlur={() => onHighlight()} onClick={() => onOpen(item)}>
              {/* Na agenda pessoal mostramos a data. Na agenda partilhada identificamos o colaborador. */}
              {calendar.personal ? (
                <>
                  <span className={'stamp ' + kind} aria-hidden="true">
                    <b>{dayNumber(item.dataInicio)}</b>
                    <span>{months[monthNumber(item.dataInicio)].slice(0, 3).toLowerCase()}</span>
                  </span>
                  <span className="copy"><b>{rangeLabel(item)}</b>
                    <small>{item.diasUteis != null && workdays(item.diasUteis)}</small>
                  </span>
                </>
              ) : (
                <>
                  <span className="ava" aria-hidden="true">{initials(item.nome)}</span>
                  <span className="copy"><b>{item.nome}</b><small>{rangeLabel(item)}</small></span>
                </>
              )}
              <StatusTag kind={kind} />
            </button>
          )
        })}
      </div>
      {/* Ao mudar de página, retiramos o destaque do pedido anterior. */}
      <Pagination page={page} total={rows.length} onPage={value => { onHighlight(); setPage(value) }} />
    </div>
  )
}

// O título e o botão de voltar à agenda são comuns aos detalhes e à marcação.
export function PanelHeading({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="sectionHead">
      <h2>{title}</h2>
      <button type="button" aria-label="Voltar à agenda" onClick={onClose}><Icon name="close" /></button>
    </div>
  )
}

// Os detalhes podem ser abertos a partir de um dia da grelha ou de um pedido da agenda.
type DetailsProps = {
  calendar: CalendarIndex
  day: string
  request?: CalendarRequest
  today: string
  onClose: () => void
  // Permite consultar a semana a que pertence o dia selecionado.
  onWeek: () => void
  onHighlight: (request?: CalendarRequest) => void
}

export function DayDetails({ calendar, day, today, request, onClose, onWeek, onHighlight }: DetailsProps) {
  // A lista de pessoas deste dia tem a sua própria paginação.
  const [page, setPage] = useState(0)
  // Apresentamos primeiro as férias aprovadas e depois as pendentes.
  const rows = calendar.onDay(day).toSorted((a, b) => b.estado - a.estado)
  // Se o utilizador abriu um pedido pela agenda, mostramos os dados desse pedido.
  const current = request ?? (calendar.personal ? rows[0] : undefined)
  // Procuramos o nome do feriado que coincide com o dia selecionado.
  const holiday = calendar.holidays.get(day)
  // Selecionamos as pessoas a apresentar nesta página.
  const slice = rows.slice(page * pageSize, (page + 1) * pageSize)
  return (
    <div className="section">
      <PanelHeading title={current ? (calendar.personal ? 'As minhas férias' : current.nome) : dateLabel(day)} onClose={onClose} />
      {current ? (
        <div className="ev">
          <span className="copy"><b>{rangeLabel(current)}</b>
            <small>{current.diasUteis != null && workdays(current.diasUteis)}</small>
          </span>
          <StatusTag kind={status(current)} />
        </div>
      ) : (
        <>
          <p className="muted">{fullDay(day).split(',')[0]}{day === today && ' · Hoje'}</p>
          {/* Explicamos por que razão um feriado ou um dia de fim de semana não reduz o saldo. */}
          {!calendar.work.has(day) ? (
            <>
              <div className="ev">
                <span className={'mark' + (holiday ? ' hol' : '')}><Icon name={holiday ? 'flag' : 'sun'} /></span>
                <span className="copy"><b>{holiday || 'Fim de semana'}</b>{holiday && <small>Feriado</small>}</span>
              </div>
              <p>Este dia não desconta no teu saldo de férias.</p>
            </>
          ) : !rows.length ? <p>{emptyText(calendar.filter)} neste dia.</p> : (
            <>
              {/* Separamos os colegas de férias dos que ainda aguardam aprovação. */}
              {(['ok', 'wait'] as const).map(kind => {
                const group = slice.filter(item => status(item) === kind)
                if (!group.length) return null
                return (
                  <div key={kind}>
                    <h3 className={'statusCap ' + kind}><Icon name={kind === 'ok' ? 'ok' : 'clock'} />
                      {kind === 'ok' ? 'De férias' : 'Por aprovar'}
                    </h3>
                    {group.map(item => (
                      <div key={item.id} className="ev" onMouseEnter={() => onHighlight(item)} onMouseLeave={() => onHighlight()}>
                        <span className="ava">{initials(item.nome)}</span>
                        <span className="copy"><b>{item.nome}</b><small>{rangeLabel(item)}</small></span>
                      </div>
                    ))}
                  </div>
                )
              })}
              <Pagination page={page} total={rows.length} onPage={setPage} />
            </>
          )}
        </>
      )}
      <button className="secondary" onClick={onWeek}><Icon name="calendar" />Ver semana</button>
      <button className="toAgenda" onClick={onClose}>Agenda do mês<Icon name="right" /></button>
    </div>
  )
}
