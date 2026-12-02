import type { Request } from '../types/holidays'

const dayMs = 86_400_000
const fixedHolidays = new Set([
  '01-01', '04-25', '05-01', '06-10', '08-15', '10-05', '11-01', '12-01', '12-08', '12-25',
])

function easterSunday(year: number) {
  // Meeus/Jones/Butcher algorithm for Gregorian Easter.
  const lunarCycle = year % 19
  const century = Math.floor(year / 100)
  const yearInCentury = year % 100
  const leapCenturies = Math.floor(century / 4)
  const lunarCorrection = Math.floor((century + 8) / 25)
  const weekdayCorrection = Math.floor((century - lunarCorrection + 1) / 3)
  const moon = (19 * lunarCycle + century - leapCenturies - weekdayCorrection + 15) % 30
  const weekday = (32 + 2 * (century % 4) + 2 * Math.floor(yearInCentury / 4) - moon - yearInCentury % 4) % 7
  const correction = Math.floor((lunarCycle + 11 * moon + 22 * weekday) / 451)
  const marchOffset = moon + weekday - 7 * correction + 114
  return Date.UTC(year, Math.floor(marchOffset / 31) - 1, marchOffset % 31 + 1)
}

export function isWorkingDay(iso: string) {
  const date = new Date(iso + 'T00:00:00Z')
  const weekday = date.getUTCDay()
  if (!(weekday >= 1 && weekday <= 5) || fixedHolidays.has(iso.slice(5))) return false

  const daysFromEaster = (date.getTime() - easterSunday(date.getUTCFullYear())) / dayMs
  return daysFromEaster !== -2 && daysFromEaster !== 60
}

export function findOverlap(start: string, end: string, requests: Request[]) {
  return requests.find(request => (request.status === 'Pendente' || request.status === 'Aprovado')
    && request.start <= end && request.end >= start)
}

export function validateHolidayPeriod(start: string, end: string, balance: number, requests: Request[]) {
  if (!start || !end) return { days: 0, error: 'Preenche as duas datas.' }
  if (end < start) return { days: 0, error: 'A data de fim tem de ser igual ou posterior à data de início.' }
  if (start.slice(0, 4) !== end.slice(0, 4)) {
    return { days: 0, error: 'Submete um pedido por ano civil para este período.' }
  }

  let days = 0
  for (let time = Date.parse(start); time <= Date.parse(end); time += dayMs) {
    if (isWorkingDay(new Date(time).toISOString().slice(0, 10))) days++
  }

  if (!days) return { days, error: 'O período selecionado não tem dias úteis.' }
  const conflict = findOverlap(start, end, requests)
  if (conflict) return { days, error: 'O período sobrepõe-se ao pedido ' + conflict.id + ' (' + conflict.status.toLowerCase() + ').' }
  if (days > balance) return { days, error: 'O pedido usa ' + days + ' dias úteis e tens ' + balance + ' dias disponíveis.' }
  return { days, error: '' }
}
