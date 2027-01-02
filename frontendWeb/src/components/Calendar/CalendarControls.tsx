import type { CalendarMember, CalendarScope } from '../../models/Vacation'
import { weekOf } from '../../utils/dates'
import { Icon } from './CalendarIcons'
import { addDays, monthNumber, months, monthStart, rangeLabel, yearNumber, type Filter, type View } from './calendarData'

// Estas opções ligam os valores dos filtros aos nomes que aparecem nos botões.
const filters = { all: 'Todas', ok: 'Aprovadas', wait: 'Pendentes' } as const
// O utilizador pode escolher entre três vistas do calendário.
const views = { week: 'Semana', month: 'Mês', year: 'Ano' } as const

// Os filtros recebem as opções atuais e as funções que permitem alterá-las.
type FilterProps = {
  scope: CalendarScope
  // O valor de shared indica se existe um calendário de equipa ou de empresa.
  shared: CalendarScope | null
  onScope: (scope: CalendarScope) => void
  filter: Filter
  onFilter: (filter: Filter) => void
  // A lista de responsáveis permite ao administrador escolher uma equipa.
  leads: CalendarMember[]
  // Quando o valor é null, mostramos todas as equipas.
  team: number | null
  onTeam: (id: number | null) => void
}

// Este componente permite escolher que férias aparecem no calendário.
export function CalendarFilters({ scope, shared, onScope, filter, onFilter, leads, team, onTeam }: FilterProps) {
  // Só mostramos o filtro de equipa no calendário da empresa.
  const company = scope === 'organizacao'
  // Procuramos o nome do responsável pela equipa selecionada.
  const lead = leads.find(person => person.id === team)
  return (
    <div className={'filterLine' + (company ? ' companyLine' : '')}>
      {/* Se o perfil tiver acesso a um calendário partilhado, mostramos as duas opções. */}
      {shared ? (
        <div className="scopes" role="group" aria-label="Calendário a consultar">
          <button aria-pressed={scope === 'pessoal'} onClick={() => onScope('pessoal')}>
            <Icon name="single" />As minhas férias
          </button>
          <button aria-pressed={scope === shared} onClick={() => onScope(shared)}>
            <Icon name={shared === 'equipa' ? 'group' : 'building'} />{shared === 'equipa' ? 'Equipa' : 'Empresa'}
          </button>
        </div>
      ) : <div className="personalTitle"><Icon name="single" />As minhas férias</div>}
      <div className="filterTools">
        {/* Cada equipa aparece com o nome do seu responsável. */}
        {company && (
          <div className={'teamSelect' + (lead ? ' activeTeam' : '')}>
            <Icon name="group" /><span>{lead ? 'Equipa de ' + lead.nome : 'Todas as equipas'}</span><Icon name="down" />
            <select value={lead?.id ?? ''} aria-label="Filtrar por equipa"
              onChange={event => onTeam(Number(event.target.value) || null)}>
              <option value="">Todas as equipas</option>
              {leads.map(person => <option key={person.id} value={person.id}>Equipa de {person.nome}</option>)}
            </select>
          </div>
        )}
        {/* O filtro de estado permite ver todas as férias, só as aprovadas ou só as pendentes. */}
        <div className="statusFilter" role="group" aria-label="Filtrar férias por estado">
          {(Object.keys(filters) as Filter[]).map(id => (
            <button key={id} data-value={id} aria-pressed={filter === id} onClick={() => onFilter(id)}>
              {id !== 'all' && <Icon name={id === 'ok' ? 'ok' : 'clock'} />}{filters[id]}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// A barra recebe a vista atual, a data em consulta e a data de hoje.
type ToolbarProps = {
  view: View
  anchor: string
  today: string
  // Esta função permite mudar a data e, se quisermos, a vista.
  navigate: (date: string, view?: View) => void
}

// Cria as opções do seletor de datas de acordo com a vista escolhida.
function choices(view: View, year: number) {
  // Na vista anual podemos escolher os anos de 2000 a 2100.
  if (view === 'year') return Array.from({ length: 101 }, (_, i) => ({
    value: (2000 + i) + '-01-01', label: String(2000 + i),
  }))
  // Na vista mensal usamos o primeiro dia para identificar cada mês.
  if (view === 'month') return months.map((month, i) => ({
    value: monthStart(year, i), label: month + ' ' + year,
  }))
  const options = []
  // Começamos na semana de 1 de janeiro, mesmo que a segunda-feira ainda seja em dezembro.
  for (let day = weekOf(year + '-01-01')[0]; yearNumber(day) <= year; day = addDays(day, 7)) {
    options.push({ value: day, label: rangeLabel({ dataInicio: day, dataFim: addDays(day, 6) }) })
  }
  return options
}

// A barra permite escolher uma data, avançar, recuar ou voltar ao dia de hoje.
export function Toolbar({ view, anchor, today, navigate }: ToolbarProps) {
  const year = yearNumber(anchor)
  const month = monthNumber(anchor)
  const weekly = view === 'week'
  // Obtemos os sete dias da semana que contém a data escolhida.
  const week = weekOf(anchor)
  const range = { dataInicio: week[0], dataFim: week[6] }
  // O seletor usa a primeira data do período como valor da opção atual.
  const value = weekly ? week[0] : monthStart(year, view === 'year' ? 0 : month)
  // Cada clique numa seta muda uma semana, um mês ou um ano, conforme a vista.
  const step = (direction: number) => weekly ? addDays(week[0], 7 * direction)
    : view === 'month' ? monthStart(year, month + direction) : monthStart(year + direction, month)
  // Usamos o nome da vista para identificar os botões nos leitores de ecrã.
  const period = views[view].toLowerCase()
  const article = weekly ? 'a ' : 'o '
  return (
    <div className={'tools' + (weekly ? ' weeklyTools' : '')}>
      <div className="headActions">
        <div className="monthTitle">
          <h2>{weekly ? (
            <>
              <span className="rangeFull">{rangeLabel(range)}</span>
              <span className="rangeBrief">{rangeLabel(range, true)}</span>
              <span className="yearPart"> de {yearNumber(week[6])}</span>
            </>
          ) : view === 'month' ? <>{months[month]} <span>{year}</span></> : year}</h2>
          <Icon name="down" />
          {/* Ao escolher a primeira semana, mantemos o calendário no ano em consulta. */}
          <select aria-label={'Escolher ' + article + period} value={value}
            onChange={event => navigate(weekly && event.target.value < year + '-01-01' ? year + '-01-01' : event.target.value)}>
            {choices(view, year).map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
        {/* Bloqueamos as setas quando o próximo passo ultrapassa os anos disponíveis. */}
        <div className="arrows">
          <button className="arrow" aria-label={views[view] + ' anterior'} disabled={step(-1) < '2000-01-01'}
            onClick={() => navigate(step(-1))}><Icon name="prev" /></button>
          <button className="arrow" aria-label={views[view] + ' seguinte'} disabled={step(1) > '2100-12-31'}
            onClick={() => navigate(step(1))}><Icon name="next" /></button>
        </div>
        <button className="today" onClick={() => navigate(today)}>Hoje</button>
      </div>
      {/* Ao mudar de vista, mantemos a data que o utilizador estava a consultar. */}
      <div className="seg" role="group" aria-label="Vista do calendário">
        {(Object.keys(views) as View[]).map(id => (
          <button key={id} aria-pressed={view === id} onClick={() => navigate(anchor, id)}>{views[id]}</button>
        ))}
      </div>
    </div>
  )
}

// A legenda explica as cores e os símbolos que aparecem na vista atual.
export function Legend({ personal, filter, annual = false }: { personal: boolean; filter: Filter; annual?: boolean }) {
  return (
    <div className="legend">
      <span className="legendKey"><i className="sw now" />Hoje</span>
      <span className="legendKey"><i className="sw hol" />Feriado</span>
      {/* Só mostramos na legenda os estados que o filtro permite ver. */}
      {filter !== 'wait' && <span className="legendKey approvedKey">
        {personal || annual ? <i className={'sw ' + (personal ? 'ok' : 'noted')} /> : <Icon name="ok" />}
        {personal ? 'Aprovadas' : 'De férias'}
      </span>}
      {filter !== 'ok' && <span className="legendKey pendingKey">
        {personal || annual ? <i className="sw wait" /> : <Icon name="clock" />}
        {personal ? 'Pendentes' : 'Por aprovar'}
      </span>}
    </div>
  )
}
