import { Fragment, useState, type CSSProperties } from 'react'
import type { CalendarMember, CalendarRequest } from '../../models/Vacation'
import { fullDay, weekOf, workdays } from '../../utils/dates'
import { initials } from '../../utils/initials'
import { Icon, StatusTag } from './CalendarIcons'
import { bookingLimit, counts, dateLabel, dayNumber, emptyText, rangeLabel, status, weekdays, type CalendarIndex } from './calendarData'

// As duas vistas semanais recebem os mesmos dados e a função que seleciona o dia.
type WeekProps = {
  calendar: CalendarIndex
  anchor: string
  today: string
  onDay: (day: string) => void
}

// A semana pessoal permite consultar um pedido ou escolher o início das férias.
export function PersonalWeek({ calendar, anchor, today, onDay, onBook, onOpen }: WeekProps & {
  onBook: (day: string) => void; onOpen: (request: CalendarRequest) => void
}) {
  // Procuramos o pedido e o feriado que correspondem ao dia selecionado.
  const request = calendar.onDay(anchor)[0]
  const holiday = calendar.holidays.get(anchor)
  // Se não houver feriado, indicamos se é dia útil ou fim de semana.
  const dayLabel = (day: string) => calendar.holidays.get(day) ??
    (calendar.work.has(day) ? 'Dia útil' : 'Fim de semana')
  return (
    <>
      <div className="ownWeek" style={{ '--n': 7 } as CSSProperties}>
        {/* Criamos um botão para cada dia, de segunda-feira a domingo. */}
        {weekOf(anchor).map((day, i) => {
          const entry = calendar.onDay(day)[0]
          const kind = calendar.holidays.has(day) ? 'hol' : entry && status(entry)
          return (
            <button key={day} className={'weekDay' + (i >= 5 ? ' rest' : '')} onClick={() => onDay(day)}
              aria-label={fullDay(day) + ', ' + (entry ? entry.estado === 3 ? 'Aprovado' : 'Pendente' : dayLabel(day))}
              aria-current={day === today ? 'date' : undefined} aria-pressed={day === anchor}>
              <span className="dayTitle">{weekdays[i]} <b>{dayNumber(day)}</b></span>
              {kind ? <StatusTag kind={kind} /> : <small>{dayLabel(day)}</small>}
            </button>
          )
        })}
      </div>
      {/* Os detalhes mudam quando o utilizador escolhe outro dia da semana. */}
      <div className="ownDay" aria-live="polite">
        <div>
          <h3>{fullDay(anchor)}</h3>
          <p>{request ? rangeLabel(request) + (request.diasUteis != null ? ' · ' + workdays(request.diasUteis) : '')
            : dayLabel(anchor)}</p>
        </div>
        {/* Se já existir um pedido, mostramos a opção de o consultar. */}
        {request ? (
          <>
            <StatusTag kind={status(request)} />
            <button className="secondary" onClick={() => onOpen(request)}>Ver pedido</button>
          </>
        ) : holiday ? <StatusTag kind="hol" /> : calendar.work.has(anchor) && anchor >= today && anchor <= bookingLimit(today) && (
          <button className="primary" onClick={() => onBook(anchor)}><Icon name="plus" />Iniciar férias neste dia</button>
        )}
      </div>
    </>
  )
}

// Mostra as iniciais e o nome da pessoa junto ao resumo das suas férias.
function Member({ member, label }: { member: CalendarMember; label: string }) {
  return (
    <span className="whoName">
      <span className={'ava tone' + member.id % 4} aria-hidden="true">{initials(member.nome)}</span>
      <span className="copy"><b>{member.nome}</b><small>{label}</small></span>
    </span>
  )
}

// O DayBreakdown mostra as ausências do dia selecionado na semana da equipa.
function DayBreakdown({ calendar, day }: { calendar: CalendarIndex; day: string }) {
  const holiday = calendar.holidays.get(day)
  const rows = calendar.onDay(day)
  return (
    <div className={'dayBreakdown' + (calendar.filter === 'all' ? '' : ' singleGroup')} aria-live="polite">
      <div className="chosenDate"><b>{dateLabel(day)}</b><small>{fullDay(day).split(',')[0]}</small></div>
      {holiday ? (
        <div className="roll holidayName"><h3 className="statusCap"><Icon name="flag" />Feriado</h3><p>{holiday}</p></div>
      ) : (['ok', 'wait'] as const).map(kind => {
        // Só mostramos os grupos que correspondem ao filtro escolhido.
        if (calendar.filter !== 'all' && kind !== calendar.filter) return null
        // Reunimos os nomes dos colaboradores com o mesmo estado de pedido.
        const names = rows.filter(r => status(r) === kind).map(r => r.nome)
        return (
          <div className="roll" key={kind}>
            <h3 className={'statusCap ' + kind}><Icon name={kind === 'ok' ? 'ok' : 'clock'} />
              {kind === 'ok' ? 'De férias' : 'Por aprovar'}
            </h3>
            <p className={names.length ? '' : 'quiet'}>{names.join(', ') || (kind === 'ok' ? 'Ninguém de férias' : 'Sem pedidos')}</p>
          </div>
        )
      })}
    </div>
  )
}

// A semana partilhada mostra os pedidos da equipa ou da empresa.
export function TeamWeek({ calendar, anchor, today, onDay }: WeekProps) {
  // A opção expanded permite ver também as pessoas sem pedidos nesta semana.
  const [expanded, setExpanded] = useState(false)
  // Guardamos o ID do pedido que o utilizador está a apontar com o rato.
  const [highlight, setHighlight] = useState<number>()
  // Nesta vista mostramos os dias de segunda a sexta-feira.
  const days = weekOf(anchor).slice(0, 5)
  // Se o utilizador escolheu um fim de semana, mostramos os detalhes de sexta-feira.
  const chosen = days.includes(anchor) ? anchor : days[4]
  // Para cada dia, associamos o ID de cada pessoa ao respetivo pedido.
  const daily = days.map(day => new Map(calendar.onDay(day).map(row => [row.colaboradorId, row])))
  // Preparamos uma linha por colaborador, com uma posição para cada dia.
  const rows = calendar.members.map(member => {
    const slots = daily.map(map => map.get(member.id))
    // O Set evita contar o mesmo pedido várias vezes quando ocupa mais de um dia.
    const periods = [...new Set(slots.filter(r => r !== undefined))]
    return { member, slots, periods }
  })
  // Ordenamos os colegas pelo primeiro dia da semana em que estão ausentes.
  const active = rows.filter(r => r.periods.length).sort((a, b) => a.slots.findIndex(Boolean) - b.slots.findIndex(Boolean))
  // Guardamos à parte os colegas sem pedidos que correspondam ao filtro.
  const idle = rows.filter(r => !r.periods.length)
  const visible = expanded ? active.concat(idle) : active
  // Estas classes assinalam a coluna escolhida e os feriados.
  const shade = (day: string) => (day === chosen ? ' chosen' : '') + (calendar.holidays.has(day) ? ' holiday' : '')
  const empty = emptyText(calendar.filter)
  return (
    <>
      <div className="weekSurface">
        <div className="weekBoard" style={{ '--n': days.length } as CSSProperties}>
          <div className="whoHead"><b>Colaborador</b><small>{rows.length} {rows.length === 1 ? 'pessoa' : 'pessoas'}</small></div>
          {days.map((day, i) => {
            // O cabeçalho de cada dia mostra o número de pedidos por estado.
            const { approved, pending } = counts(calendar.onDay(day))
            const text = calendar.holidays.has(day) ? 'Feriado' : approved ? approved + ' de férias'
              : pending ? pending + (pending === 1 ? ' pendente' : ' pendentes')
              : calendar.filter === 'wait' ? 'Sem pendentes' : 'Sem férias'
            return (
              <button key={day} className={'weekDay' + shade(day)} aria-pressed={chosen === day}
                aria-label={fullDay(day) + ', ' + (calendar.holidays.get(day) ?? text + (approved && pending ? ', ' + pending + ' por aprovar' : ''))}
                aria-current={day === today ? 'date' : undefined} onClick={() => onDay(day)}>
                <span className="dayTitle">{weekdays[i]} <b>{dayNumber(day)}</b></span><small>{text}</small>
              </button>
            )
          })}
          {visible.map(({ member, slots, periods }, j) => {
            const row = j + 2
            // Se houver só um pedido, mostramos as datas. Se houver vários, mostramos a quantidade.
            const label = !periods.length ? empty : periods.length === 1 ? rangeLabel(periods[0], true) : periods.length + ' pedidos'
            return (
              <Fragment key={member.id}>
                <div className="weekName" style={{ gridRow: row, gridColumn: 1 }}><Member member={member} label={label} /></div>
                {days.map((day, i) => {
                  if (calendar.holidays.has(day)) return null
                  const item = slots[i]
                  const position = { gridRow: row, gridColumn: i + 2 }
                  if (!item) return <div key={day} className={'slot' + shade(day)} style={position} />
                  // Contamos quantas colunas seguidas pertencem ao mesmo pedido.
                  let size = 1
                  while (slots[i + size] === item) size++
                  const ok = item.estado === 3
                  return (
                    <Fragment key={day}>
                      <button className={'slot leave' + shade(day)} style={position} onClick={() => onDay(day)}
                        onMouseEnter={() => setHighlight(item.id)} onMouseLeave={() => setHighlight(undefined)}
                        aria-label={member.nome + ', ' + dateLabel(day) + (ok ? ', férias aprovadas' : ', pedido pendente')} />
                      {/* A faixa começa apenas na primeira coluna de cada grupo de dias seguidos. */}
                      {slots[i - 1] !== item && (
                        <span className={'periodBar ' + status(item) + (highlight === item.id ? ' hot' : '')}
                          aria-hidden="true" style={{ gridRow: row, gridColumn: (i + 2) + ' / span ' + size }}>
                          <Icon name={ok ? 'ok' : 'clock'} />{ok ? 'De férias' : 'Pendente'}
                        </span>
                      )}
                    </Fragment>
                  )
                })}
              </Fragment>
            )
          })}
          {/* Um único botão de feriado ocupa a coluna de todos os colaboradores. */}
          {visible.length > 0 && days.map((day, i) => calendar.holidays.has(day) && (
            <button key={day} className={'bankHoliday' + shade(day)} onClick={() => onDay(day)}
              style={{ gridColumn: i + 2, gridRow: '2 / span ' + visible.length }}>
              <Icon name="flag" /><span>{calendar.holidays.get(day)}</span>
            </button>
          ))}
        </div>
        {visible.length === 0 ? <div className="weekEmpty"><Icon name="sun" /><p>{empty} nesta semana.</p></div> : (
          <div className="phoneAgenda">
            <h3>Pedidos da semana</h3>
            {/* No telemóvel, cada pedido aparece uma vez na lista da semana. */}
            {visible.map(({ member, slots, periods }) => periods.length ? periods.map(item => (
              <button key={item.id} className={'phoneLine' + (slots[days.indexOf(chosen)] === item ? ' shows' : '')}
                onClick={() => onDay(days[slots.indexOf(item)])}>
                <Member member={member} label={rangeLabel(item)} /><StatusTag kind={status(item)} />
              </button>
            )) : <div key={'member' + member.id} className="phoneLine"><Member member={member} label={empty} /></div>)}
          </div>
        )}
        {/* Podemos mostrar ou ocultar os colegas sem pedidos nesta semana. */}
        {idle.length > 0 && (
          <button className="expandPeople" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            <Icon name="down" />
            {expanded ? 'Ocultar pessoas' : 'Ver ' + idle.length + (idle.length === 1 ? ' pessoa' : ' pessoas')} {empty.toLowerCase()} nesta semana
          </button>
        )}
      </div>
      <DayBreakdown calendar={calendar} day={chosen} />
    </>
  )
}
