import type { CalendarMonth, Period } from '../models/Vacation'

// O formato sueco permite obter a data de Lisboa em AAAA-MM-DD, como na API.
const lisbonDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' })
// Usamos UTC para apresentar as datas da API sem as alterar com o fuso horário do navegador.
const date = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeZone: 'UTC' })
const dayMonth = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const full = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'full', timeZone: 'UTC' })

// Devolve o dia de hoje em Lisboa, mesmo que o utilizador esteja noutro país.
export function todayInLisbon() {
  return lisbonDay.format(new Date())
}

// Escrevemos a data por extenso, com o dia da semana a começar por maiúscula.
export function fullDay(iso: string) {
  const text = full.format(new Date(iso))
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// Mostra as duas datas do período por extenso.
export function periodName(period: Period) {
  return date.formatRange(new Date(period.dataInicio), new Date(period.dataFim))
}

// Na versão curta, omitimos o ano se as férias terminarem no ano atual.
export function shortPeriod(period: Period) {
  if (!period.dataFim.startsWith(todayInLisbon().slice(0, 4))) return periodName(period)
  return dayMonth.formatRange(new Date(period.dataInicio), new Date(period.dataFim))
}

// Verifica se o dia pertence ao período, incluindo o primeiro e o último dia.
export function contains(day: string, period: Period) {
  return period.dataInicio <= day && day <= period.dataFim
}

// Devolve os colegas que têm férias aprovadas no dia indicado.
export function absentOn(calendar: CalendarMonth, day: string, profileId: number) {
  // Ignoramos os pedidos pendentes e as férias do próprio utilizador.
  const entries = calendar.ferias.filter(item =>
    item.estado === 3 && item.colaboradorId !== profileId && contains(day, item))
  // Usamos o ID do colaborador para que cada pessoa apareça uma só vez.
  return [...new Map(entries.map(item => [item.colaboradorId, item])).values()]
}

// Devolve os sete dias da semana a que pertence a data indicada.
export function weekOf(day: string) {
  const date = new Date(day)
  // Recuamos até à segunda-feira, mesmo quando o dia escolhido é domingo.
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7)
  // A partir da segunda-feira, somamos um dia de cada vez até domingo.
  return Array.from({ length: 7 }, (_, index) =>
    new Date(date.getTime() + index * 86_400_000).toISOString().slice(0, 10))
}

// Escrevemos «dia útil» ou «dias úteis» de acordo com a quantidade.
export function workdays(count: number) {
  return count + (count === 1 ? ' dia útil' : ' dias úteis')
}
