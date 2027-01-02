import { useState } from 'react'
import { useResource, type Resource } from '../../hooks/useResource'
import { useVacationRequest } from '../../hooks/useVacationRequest'
import type { CalendarYear, Period } from '../../models/Vacation'
import type { VacationBalance } from '../../models/VacationBalance'
import { calculate } from '../../services/vacationService'
import { weekOf, workdays } from '../../utils/dates'
import { LoadState } from '../Dialog/Dialog'
import { PanelHeading } from './Agenda'
import { Icon } from './CalendarIcons'
import { addDays, bookingLimit, dateLabel, daysText, rangeLabel, selection, yearNumber, type Booking } from './calendarData'

// O formulário recebe a seleção da grelha, os dados do calendário e o saldo pessoal.
type Props = {
  today: string
  booking: Booking
  data: CalendarYear
  balance: Resource<VacationBalance | null>
  // Atualiza a grelha quando o utilizador altera uma data no formulário.
  onChange: (range: Booking) => void
  onClose: () => void
  onSaved: (message: string) => void
  // Avisa a página quando começa e termina o envio do pedido.
  onBusy: (busy: boolean) => void
}

// O RestNote mostra quantos dias seguidos de descanso as férias permitem ter.
function RestNote({ data, dates, cost }: { data: CalendarYear; dates: Period; cost: number }) {
  // Sem os feriados confirmados, não sabemos quantos dias de descanso há à volta das férias.
  if (!data.feriadosDisponiveis) return null
  // O Set permite verificar se uma data pertence aos dias úteis enviados pela API.
  const work = new Set(data.diasUteis)
  // Estas datas limitam a pesquisa aos dias que a API incluiu no calendário.
  const first = weekOf(data.ano + '-01-01')[0]
  const last = weekOf(data.ano + '-12-31')[6]
  let { dataInicio, dataFim } = dates
  // Incluímos os dias de descanso que vêm imediatamente antes e depois das férias.
  while (dataInicio > first && !work.has(addDays(dataInicio, -1))) dataInicio = addDays(dataInicio, -1)
  while (dataFim < last && !work.has(addDays(dataFim, 1))) dataFim = addDays(dataFim, 1)
  // Calculamos a duração total, contando também o primeiro dia.
  const total = (Date.parse(dataFim) - Date.parse(dataInicio)) / 86400000 + 1
  // Só mostramos esta informação se o descanso for maior do que os dias a descontar.
  if (total <= cost) return null
  return (
    <div className="bookNote">
      <Icon name="sun" /><span><b>{total} dias seguidos de descanso</b><br />{rangeLabel({ dataInicio, dataFim })}</span>
    </div>
  )
}

// O utilizador pode rever e enviar o pedido sem sair do calendário.
export default function CalendarBooking({ today, booking, data, balance, onChange, onClose, onSaved, onBusy }: Props) {
  // Guardamos a mensagem que o utilizador quer enviar com o pedido.
  const [note, setNote] = useState('')
  // O useVacationRequest trata do rascunho e do envio para aprovação.
  const { busy, error, submitDraft, hasDraft } = useVacationRequest(onSaved)
  const { start, end } = booking
  // Se só foi escolhido o primeiro dia, preparamos um pedido de um dia.
  const dates = { dataInicio: start, dataFim: end || start }
  // O limite corresponde ao último dia do ano seguinte.
  const max = bookingLimit(today)
  // No ano de admissão, a API pode indicar uma data a partir da qual é possível marcar férias.
  const availableFrom = balance.data?.diasDoAnoDeAdmissaoDisponiveisAPartirDe
  // Verificamos se as datas estão por ordem e dentro do mesmo ano.
  const invalid = start < today || dates.dataFim < start || dates.dataFim > max || yearNumber(start) !== yearNumber(dates.dataFim)
  // Procuramos um pedido que coincida com estas datas, mesmo que esteja oculto pelos filtros.
  const conflict = data.ferias.find(item => item.dataInicio <= dates.dataFim && item.dataFim >= start)
  // Mostramos o primeiro aviso que o utilizador precisa de resolver.
  const warning = !start ? '' : invalid ? 'Escolhe datas por ordem, a partir de hoje e dentro do mesmo ano.'
    : availableFrom && start < availableFrom ? 'Podes marcar férias a partir de ' + dateLabel(availableFrom) + '.'
    : data.feriadosDisponiveis && (!data.diasUteis.includes(start) || !data.diasUteis.includes(dates.dataFim))
      ? 'Escolhe um dia útil para o início e para o fim das férias.'
    : conflict ? 'Já tens um pedido para ' + rangeLabel(conflict) + '. Escolhe outro período.' : ''
  // Pedimos à API o total de dias úteis assim que as datas são válidas.
  const result = useResource(start && !warning ? start + '/' + dates.dataFim : null, token => calculate(dates, token))
  // O valor de cost indica quantos dias úteis serão descontados do saldo.
  const cost = result.data?.diasUteis
  const available = balance.data?.diasDisponiveis
  // Ativamos o envio quando há dias úteis, saldo suficiente e nenhum aviso.
  const canSend = !busy && !warning && cost && available != null && cost <= available

  async function submit() {
    if (!canSend) return
    // Pedimos à página para bloquear o calendário enquanto enviamos o pedido.
    onBusy(true)
    try {
      // Uma observação vazia é enviada como null.
      await submitDraft({ ...dates, observacao: note.trim() || null })
    } finally {
      // Voltamos a permitir a seleção de datas, mesmo que o pedido falhe.
      onBusy(false)
    }
  }

  return (
    <form className="section" onSubmit={event => { event.preventDefault(); submit() }}>
      <PanelHeading title="Marcar férias" onClose={onClose} />
      <div className="fields">
        <label className={!start ? 'active' : ''}>Primeiro dia
          <input type="date" min={today} max={max} required value={start}
            onChange={event => {
              const value = event.target.value
              // Só mantemos a data final se ainda for válida para o novo início.
              onChange({ start: value, end: value && value <= end && yearNumber(value) === yearNumber(end) ? end : '' })
            }} />
        </label>
        <label className={start && !end ? 'active' : ''}>Último dia
          <input type="date" min={start || today} max={start ? start.slice(0, 4) + '-12-31' : max}
            disabled={!start} value={end || start} onChange={event => onChange({ start, end: event.target.value })} />
        </label>
      </div>
      {/* Mostramos o aviso ou o resumo do pedido assim que a resposta chega. */}
      <div className="recap" aria-live="polite">
        {warning ? <p className="info warn">{warning}</p> : start && !result.data ? <LoadState {...result} /> : (
          <>
            {cost === 0 && <p className="info warn">Inclui pelo menos um dia útil.</p>}
            {!!cost && <RestNote data={data} dates={dates} cost={cost} />}
            {available == null ? balance.data === null
              ? <p className="info warn">Sem saldo atribuído para {data.ano}.</p> : <LoadState {...balance} />
              : (
                <>
                  <div className="between"><span>Disponível em {data.ano}</span><b>{daysText(available)}</b></div>
                  {/* Comparamos os dias pedidos com o saldo para mostrar quantos ficam por marcar. */}
                  {!!cost && (
                    <>
                      <div className="between"><span>Neste pedido</span><b>{workdays(cost)}</b></div>
                      {cost > available ? <p className="info warn">Saldo insuficiente para este período.</p> :
                        <div className="between remain"><span>Por marcar</span><b>{daysText(available - cost)}</b></div>}
                    </>
                  )}
                </>
              )}
          </>
        )}
      </div>
      <label>Observação (opcional)
        <textarea rows={2} maxLength={500} value={note} onChange={event => setNote(event.target.value)} />
      </label>
      {/* Se a submissão falhar, indicamos se o rascunho já está guardado. */}
      {error && <p role="alert" className="info warn">{error}{hasDraft && ' Podes corrigir e voltar a submeter o mesmo rascunho.'}</p>}
      <button className="primary" type="submit" disabled={!canSend}>
        {busy ? 'A enviar…' : 'Submeter pedido'}<Icon name="right" />
      </button>
    </form>
  )
}

// A ajuda à marcação acompanha as datas escolhidas e o dia onde está o rato.
type GuideProps = {
  dates: Booking
  hover: string
  data: CalendarYear
  today: string
  onClose: () => void
}

// O BookingGuide indica ao utilizador qual é o próximo passo na marcação.
export function BookingGuide({ dates, hover, data, today, onClose }: GuideProps) {
  const { start, end } = dates
  let message = 'Escolhe o primeiro dia de férias.'
  // Quando as duas datas já estão escolhidas, mostramos o período completo.
  if (start && end) message = rangeLabel({ dataInicio: start, dataFim: end })
  else if (start) {
    message = 'Escolhe o último dia ou pede só ' + dateLabel(start) + '.'
    // Antes do segundo clique, mostramos como ficaria a seleção até ao dia apontado.
    if (hover && hover !== start && hover >= today && yearNumber(hover) === yearNumber(start)) {
      const range = selection(start, hover)
      // Para a pré-visualização, usamos os dias úteis que já recebemos da API.
      const days = data.diasUteis.filter(day => range.start <= day && day <= range.end)
      message = rangeLabel({ dataInicio: range.start, dataFim: range.end })
      if (data.feriadosDisponiveis) message += ' · ' + workdays(days.length)
    }
  }
  return (
    <div className="guide">
      <Icon name="calendar" /><span>{message}</span>
      <button className="cancel" onClick={onClose}>Cancelar</button>
    </div>
  )
}
