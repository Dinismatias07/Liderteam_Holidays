import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { CalendarRequest } from '../../models/Vacation'
import { contains, fullDay, workdays } from '../../utils/dates'
import { Icon } from './CalendarIcons'
import { Legend } from './CalendarControls'
import {
  addDays, bookingLimit, counts, dayNumber, monthGrid, monthStart, months, selection, status, weekdays, yearNumber,
  type Booking, type CalendarIndex,
} from './calendarData'

// A grelha recebe os dados do calendário, a data em consulta e o dia de hoje.
type GridProps = {
  calendar: CalendarIndex
  anchor: string
  today: string
}

// A vista anual mostra os doze meses e permite abrir um deles.
export function YearGrid({ calendar, anchor, today, onMonth }: GridProps & { onMonth: (date: string) => void }) {
  const year = yearNumber(anchor)
  return (
    <>
      <div className="year">
        {months.map((name, i) => {
          // Usamos o primeiro dia para identificar o mês que vamos desenhar.
          const first = monthStart(year, i)
          const prefix = first.slice(0, 7)
          return (
            <button key={name} className={'mini' + (anchor.startsWith(prefix) ? ' active' : '')}
              aria-label={'Ver ' + name.toLowerCase() + ' de ' + year} onClick={() => onMonth(first)}>
              <b>{name}<Icon name="up" /></b>
              <span className="miniGrid">
                {weekdays.map(day => <i key={day}>{day[0]}</i>)}
                {monthGrid(first).map(day => {
                  // Deixamos os dias dos outros meses em branco para alinhar as semanas.
                  if (!day.startsWith(prefix)) return <span key={day} />
                  // Contamos os pedidos aprovados e pendentes de cada dia.
                  const { approved, pending } = counts(calendar.onDay(day))
                  // O estado mixed indica que há pedidos aprovados e pendentes no mesmo dia.
                  const kind = calendar.holidays.has(day) ? 'hol' : approved && pending ? 'mixed'
                    : approved ? calendar.personal ? 'ok' : 'noted' : pending ? 'wait' : ''
                  return (
                    <span key={day} className={kind + (day === today ? ' now' : '')}
                      aria-current={day === today ? 'date' : undefined}>{dayNumber(day)}</span>
                  )
                })}
              </span>
            </button>
          )
        })}
      </div>
      <Legend personal={calendar.personal} filter={calendar.filter} annual />
    </>
  )
}

// A grelha mensal também recebe as datas em edição e as ações para selecionar os dias.
type MonthProps = GridProps & {
  booking: Booking | null
  // O dia selecionado é o que está aberto no painel de detalhes.
  selected: string
  // O pedido em destaque vem da agenda ou dos detalhes do dia.
  highlight?: CalendarRequest
  onHover: (day: string) => void
  onDay: (day: string) => void
  // Envia as duas datas à página quando o utilizador arrasta o rato.
  onRange: (range: Booking) => void
}

// Permite percorrer os dias da grelha com as setas do teclado.
function navigateGrid(event: KeyboardEvent<HTMLButtonElement>, day: string) {
  // As setas para os lados mudam o dia. As setas para cima e para baixo mudam a semana.
  const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
  if (!offsets[event.key]) return
  const next = addDays(day, offsets[event.key])
  // Procuramos o botão que corresponde à nova data na grelha visível.
  const target = event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('button[data-date="' + next + '"]')
  if (target) {
    event.preventDefault()
    target.focus()
  }
}

// No calendário partilhado, mostramos quantas pessoas estão de férias ou aguardam aprovação.
function Numbers({ approved, pending }: ReturnType<typeof counts>) {
  return (
    <span className="staffNums" aria-hidden="true">
      {approved > 0 && <span><Icon name="ok" />{approved}</span>}
      {pending > 0 && <span className="awaiting"><Icon name="clock" />{pending}</span>}
    </span>
  )
}

export function MonthGrid({ calendar, anchor, today, booking, selected, highlight, onHover, onDay, onRange }: MonthProps) {
  // Guardamos o dia onde está o rato e o dia onde começou o arrastamento.
  const [hover, setHover] = useState('')
  const [drag, setDrag] = useState('')
  // O useRef permite ignorar o clique que o navegador envia no fim de um arrastamento.
  const skipClick = useRef(false)
  // Obtemos os dias que preenchem as semanas deste mês.
  const days = monthGrid(anchor)
  const prefix = anchor.slice(0, 7)
  // A seleção começa ao arrastar o rato ou ao clicar no primeiro dia de férias.
  const draft = drag || (booking && !booking.end && booking.start)
  // Antes de confirmar o último dia, mostramos o período que está a ser escolhido.
  const preview = draft && hover >= today && hover <= bookingLimit(today) && yearNumber(hover) === yearNumber(draft)
    ? selection(draft, hover) : booking
  // Verificamos se cada dia pertence à seleção que estamos a mostrar.
  const picking = (day: string) => !!preview?.start && day >= preview.start && day <= (preview.end || preview.start)
  // Damos prioridade ao pedido que o utilizador destacou na agenda.
  const active = highlight ?? (calendar.personal ? calendar.onDay(hover)[0] : undefined)

  // Ouvimos o fim do arrastamento mesmo que o rato já esteja fora da grelha.
  useEffect(() => {
    if (!drag) return
    const stop = () => setDrag('')
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    // Quando o arrastamento termina, deixamos de acompanhar estes eventos.
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [drag])

  // Guardamos o pedido de cada dia útil para desenhar as faixas das férias pessoais.
  const ribbons = days.map(day => {
    if (!calendar.personal || !day.startsWith(prefix) || !calendar.work.has(day)) return null
    // Se ainda não houver pedido, podemos mostrar a seleção em curso.
    return calendar.onDay(day).at(0) ?? (picking(day) ? 'pick' : null)
  })

  // Esta função prepara a informação a mostrar dentro de cada dia.
  function strip(i: number) {
    const day = days[i]
    const entry = ribbons[i]
    const holiday = calendar.holidays.has(day)
    // Nas vistas partilhadas mostramos os totais do dia em vez das datas de um só pedido.
    if (!holiday && !calendar.personal) return <Numbers {...counts(calendar.onDay(day))} />
    // Se o dia anterior já começou esta faixa na mesma linha, evitamos desenhá-la de novo.
    if (!holiday && (!entry || (i % 7 && ribbons[i - 1] === entry))) return null
    let size = 1
    // Contamos os dias seguidos do mesmo pedido até ao fim da semana.
    while (!holiday && i % 7 + size < 7 && ribbons[i + size] === entry) size++
    const request = entry && entry !== 'pick' ? entry : null
    const kind = request ? status(request) : holiday ? 'hol' : 'pick'
    // Usamos um texto mais curto quando a faixa ocupa menos de três dias.
    const title = kind === 'ok' ? size >= 3 ? 'Férias aprovadas' : 'Aprovado'
      : kind === 'wait' ? 'Pendente' : holiday ? 'Feriado' : 'Seleção'
    const icon = kind === 'ok' ? 'ok' : kind === 'wait' ? 'clock' : holiday ? 'flag' : 'calendar'
    // Realçamos a faixa que corresponde ao pedido escolhido.
    const hot = request && request.id === active?.id
    return (
      <span className={'ribbon ' + kind + (size === 1 ? ' one' : '') + (hot ? ' hot' : '')}
        aria-hidden="true" style={{ '--len': size } as CSSProperties}>
        <Icon name={icon} />
        <span>{title}{size >= 3 && request?.diasUteis != null && <span className="ext"> · {workdays(request.diasUteis)}</span>}</span>
      </span>
    )
  }

  return (
    <div className="weekGrid planner" onMouseLeave={() => { setHover(''); onHover('') }}>
      {weekdays.map((name, i) => <span key={name} className={'dow' + (i >= 5 ? ' rest' : '')}>{name}</span>)}
      {days.map((day, i) => {
        const weekend = i % 7 >= 5
        const holiday = calendar.holidays.get(day)
        const now = today === day
        // Destacamos todos os dias entre o início e o fim das férias, incluindo os dias de descanso.
        const inside = active && contains(day, active)
        const outside = !day.startsWith(prefix)
        // Estas classes permitem ao CSS distinguir o início, o fim e o estado do pedido.
        const classes = ['day', weekend && 'rest', outside && 'outside', inside && 'period',
          inside && active.estado === 2 && 'pendingPeriod', inside && day === active.dataInicio && 'firstDay',
          inside && day === active.dataFim && 'lastDay', drag && picking(day) && 'dragging'].filter(Boolean).join(' ')
        const number = (
          <span className={'num' + (holiday ? ' special' : '') + (now ? ' now' : '')}>
            {dayNumber(day)}{now && <span className="todayWord">Hoje</span>}
          </span>
        )
        // Os dias dos outros meses servem para completar a semana e não têm botão.
        if (outside) return <span className={classes} key={day} aria-hidden="true">{number}</span>
        const { approved, pending } = counts(calendar.onDay(day))
        // Preparamos uma descrição da data e dos pedidos para os leitores de ecrã.
        const label = [fullDay(day), now && 'hoje', holiday, approved && approved + ' de férias',
          pending && pending + (pending === 1 ? ' pendente' : ' pendentes')].filter(Boolean).join(', ')
        return (
          <button key={day} className={classes} data-date={day} aria-label={label} title={holiday}
            aria-current={now ? 'date' : undefined} aria-pressed={day === selected || picking(day)}
            onKeyDown={event => navigateGrid(event, day)}
            onFocus={() => onHover(day)} onBlur={() => onHover('')}
            onPointerEnter={() => { setHover(day); onHover(day) }}
            onPointerDown={event => {
              skipClick.current = false
              // Só iniciamos o arrastamento com o botão esquerdo num dia útil livre do calendário pessoal.
              if (calendar.personal && event.pointerType === 'mouse' && event.button === 0 &&
                  calendar.work.has(day) && day >= today && day <= bookingLimit(today) && !calendar.onDay(day).length) setDrag(day)
            }}
            onPointerUp={() => {
              if (drag && drag !== day) {
                // Enviamos as duas datas e evitamos que o clique seguinte desfaça a seleção.
                skipClick.current = true
                onRange(selection(drag, day))
              }
              setDrag('')
            }}
            onClick={event => {
              // Continuamos a aceitar os cliques do teclado, mesmo depois de arrastar o rato.
              if (!skipClick.current || !event.detail) onDay(day)
              skipClick.current = false
            }}>
            {number}{strip(i)}
          </button>
        )
      })}
    </div>
  )
}
