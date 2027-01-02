import type { CalendarRequest, CalendarYear, Period } from '../../models/Vacation'
import { weekOf } from '../../utils/dates.ts'

// Usamos estes nomes nos títulos dos meses e nos dias da semana.
export const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
  'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
export const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
// A vista indica se o calendário mostra uma semana, um mês ou um ano.
export type View = 'week' | 'month' | 'year'
// O filtro indica se vemos todos os pedidos, só os aprovados ou só os pendentes.
export type Filter = 'all' | 'ok' | 'wait'
// Guardamos as duas datas que o utilizador escolhe para marcar férias.
export type Booking = { start: string; end: string }
export const daysText = (n: number) => n + (n === 1 ? ' dia' : ' dias')
// O estado 3 identifica férias aprovadas. Os restantes pedidos do calendário estão pendentes.
export const status = (request: CalendarRequest) => request.estado === 3 ? 'ok' : 'wait'
// As datas da API vêm em AAAA-MM-DD. Os dois últimos algarismos indicam o dia.
export const dayNumber = (day: string) => Number(day.slice(-2))
// Subtraímos um porque janeiro ocupa a posição zero na lista de meses.
export const monthNumber = (day: string) => Number(day.slice(5, 7)) - 1
// Os primeiros quatro algarismos indicam o ano.
export const yearNumber = (day: string) => Number(day.slice(0, 4))
// O último dia que podemos escolher no formulário é 31 de dezembro do ano seguinte.
export const bookingLimit = (today: string) => (yearNumber(today) + 1) + '-12-31'
// Criamos a data do primeiro dia do mês em UTC para manter o dia em qualquer fuso horário.
export const monthStart = (year: number, month: number) => new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
// Somamos ou retiramos dias à data. Cada dia em UTC tem 86 400 000 milissegundos.
export const addDays = (day: string, count: number) =>
  new Date(Date.parse(day) + count * 86400000).toISOString().slice(0, 10)

// Devolve todos os dias necessários para mostrar as semanas completas do mês.
export function monthGrid(anchor: string) {
  const first = anchor.slice(0, 7) + '-01'
  // O último dia do mês é a véspera do primeiro dia do mês seguinte.
  const last = addDays(monthStart(yearNumber(first), monthNumber(first) + 1), -1)
  // Completamos a grelha desde a segunda-feira da primeira semana até ao último domingo.
  const start = weekOf(first)[0]
  const end = weekOf(last)[6]
  return Array.from({ length: (Date.parse(end) - Date.parse(start)) / 86400000 + 1 }, (_, i) => addDays(start, i))
}

// Mostra a data com o nome do mês por extenso ou abreviado.
export function dateLabel(day: string, short = false) {
  const month = months[monthNumber(day)].toLowerCase()
  return dayNumber(day) + (short ? ' ' + month.slice(0, 3) : ' de ' + month)
}

// Apresenta as datas de um pedido sem repetir informação.
export function rangeLabel({ dataInicio: first, dataFim: last }: Period, short = false) {
  // Quando o pedido é de um dia, basta apresentar uma data.
  if (first === last) return dateLabel(first, short)
  // Se as datas estiverem no mesmo mês, escrevemos o mês apenas no fim.
  const from = first.slice(0, 7) === last.slice(0, 7) ? dayNumber(first) : dateLabel(first, short)
  return from + ' a ' + dateLabel(last, short)
}

// Ordenamos as datas mesmo quando o utilizador escolhe o último dia primeiro.
export function selection(start: string, end: string): Booking {
  return end && end < start ? { start: end, end: start } : { start, end }
}

// Devolve os responsáveis que podem aparecer no filtro de equipa.
export function teamLeads(data: CalendarYear) {
  // O Set guarda cada ID de responsável uma única vez.
  const leads = new Set(data.membros.map(m => m.responsavelId))
  return data.membros.filter(m => leads.has(m.id))
}

// Preparamos os pedidos e os feriados por dia para a grelha e a agenda usarem os mesmos dados.
export function calendarIndex(data: CalendarYear, filter: Filter, team: number | null) {
  // Verificamos se estamos a consultar apenas as férias do utilizador.
  const personal = data.ambito === 'pessoal'
  // Ao escolher uma equipa, incluímos o responsável e os seus colaboradores.
  const members = team && data.ambito === 'organizacao'
    ? data.membros.filter(m => m.id === team || m.responsavelId === team) : data.membros
  // Usamos os identificadores para verificar a quem pertence cada pedido.
  const allowed = new Set(members.map(m => m.id))
  // A API indica quais são os dias úteis do calendário.
  const work = new Set(data.diasUteis)
  // Cada data pode ter um feriado e vários pedidos de férias.
  const holidays = new Map<string, string>()
  const entries = new Map<string, CalendarRequest[]>()
  // Incluímos as semanas que começam ou acabam fora do ano escolhido.
  const first = weekOf(data.ano + '-01-01')[0]
  const last = weekOf(data.ano + '-12-31')[6]

  // Guardamos o nome do feriado em cada um dos dias que ele ocupa.
  for (const holiday of data.feriados) {
    for (let day = holiday.dataInicio; day <= holiday.dataFim; day = addDays(day, 1)) {
      const current = holidays.get(day)
      // Se dois feriados coincidirem, mostramos os dois nomes.
      holidays.set(day, current ? current + ' · ' + holiday.nome : holiday.nome)
    }
  }
  for (const request of data.ferias) {
    // Ignoramos os pedidos que ficam fora da equipa ou do estado escolhido.
    if (!allowed.has(request.colaboradorId) || (filter !== 'all' && filter !== status(request))) continue
    // Se as férias começarem antes da grelha, começamos pelo primeiro dia visível.
    const start = first > request.dataInicio ? first : request.dataInicio
    for (let day = start; day <= request.dataFim && day <= last; day = addDays(day, 1)) {
      // Só associamos pedidos de férias aos dias úteis.
      if (!work.has(day)) continue
      // Juntamos o pedido aos que já existem para esse dia.
      const rows = entries.get(day) ?? []
      rows.push(request)
      entries.set(day, rows)
    }
  }
  // A função onDay devolve os pedidos da data indicada ou uma lista vazia.
  return { personal, members, work, holidays, filter, onDay: (day: string) => entries.get(day) ?? [] }
}

// Reutilizamos o tipo de dados que a função calendarIndex devolve.
export type CalendarIndex = ReturnType<typeof calendarIndex>

// Prepara a lista de pedidos de férias para a agenda mensal.
export function monthAgenda(index: CalendarIndex, anchor: string) {
  // Excluímos os dias dos outros meses que aparecem na primeira e na última semana.
  const days = monthGrid(anchor).filter(day => day.startsWith(anchor.slice(0, 7)))
  // O Set evita repetir um pedido na agenda quando as férias duram vários dias.
  return [...new Set(days.flatMap(index.onDay))]
}

// Conta separadamente os pedidos aprovados e os pendentes.
export function counts(rows: CalendarRequest[]) {
  const approved = rows.filter(r => r.estado === 3).length
  return { approved, pending: rows.length - approved }
}

// A mensagem da lista vazia depende do estado escolhido no filtro.
export function emptyText(filter: Filter) {
  if (filter === 'wait') return 'Sem pedidos pendentes'
  if (filter === 'ok') return 'Sem férias aprovadas'
  return 'Sem pedidos de férias'
}
