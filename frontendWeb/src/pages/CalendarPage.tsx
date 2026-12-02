import { useState } from 'react'
import type { Employee, Request } from '../types/holidays'
import type { Profile } from '../types/profile'
import { isWorkingDay } from '../utils/holidayRules'
import PageHeader from '../components/PageHeader'

const dayNames = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const monthFormat = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' })

const descriptions: Record<Profile, string> = {
  colaborador: 'Consulta os teus pedidos de férias aprovados e pendentes.',
  responsavel: 'Consulta os pedidos aprovados e pendentes dos colaboradores sob a tua responsabilidade.',
  admin: 'Consulta os pedidos aprovados e pendentes de todos os colaboradores.',
}

export default function CalendarPage({ items, team, profile }: { items: Request[]; team: Employee[]; profile: Profile }) {
  const [month, setMonth] = useState(new Date(Date.UTC(2026, 11, 1)))
  const [today] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' }).format(new Date()))
  const year = month.getUTCFullYear()
  const monthNumber = month.getUTCMonth()
  const offset = (month.getUTCDay() + 6) % 7
  const total = new Date(Date.UTC(year, monthNumber + 1, 0)).getUTCDate()
  function move(change: number) {
    setMonth(new Date(Date.UTC(year, monthNumber + change, 1)))
  }
  return <>
    <PageHeader title="Calendário" description={descriptions[profile]} />
    <section className="panel calendar-panel">
      <div className="section-heading">
        <h2 className="month" aria-live="polite">{monthFormat.format(month)}</h2>
        <div className="actions calendar-controls">
          <button className="secondary" aria-label="Mês anterior" onClick={() => move(-1)}>‹</button>
          <button className="secondary" onClick={() => setMonth(new Date(today.slice(0, 7) + '-01T00:00:00Z'))}>Hoje</button>
          <button className="secondary" aria-label="Mês seguinte" onClick={() => move(1)}>›</button>
        </div>
      </div>
      <div className="calendar">
        {dayNames.map(day => <strong key={day}>{day}</strong>)}
        {Array.from({ length: Math.ceil((offset + total) / 7) * 7 }, (_, index) => {
          const day = index - offset + 1
          if (day < 1 || day > total) return <div className="calendar-spacer" key={index} aria-hidden="true" />

          const iso = new Date(Date.UTC(year, monthNumber, day)).toISOString().slice(0, 10)
          const nonWorkingDay = !isWorkingDay(iso)
          return <div className={nonWorkingDay ? 'day non-working' : 'day'} key={index}>
            <time className="day-number" dateTime={iso} aria-current={iso === today ? 'date' : undefined}>{day}</time>
            {!nonWorkingDay && items.filter(item => item.start <= iso && item.end >= iso).map(item => {
              const name = team.find(person => person.id === item.employee)?.name ?? 'Colaborador'
              const label = name + ' · ' + (item.status === 'Pendente' ? 'Pedido pendente' : 'Férias aprovadas')
              return <a key={item.id} href={'#pedido/' + item.id} data-status={item.status} title={label} aria-label={label}>
                {name.split(' ')[0]}
              </a>
            })}
          </div>
        })}
      </div>
      <ul className="calendar-legend">
        <li><span aria-hidden="true" /> Férias aprovadas</li>
        <li><span className="pending-swatch" aria-hidden="true" /> Pedidos pendentes</li>
      </ul>
    </section>
  </>
}
