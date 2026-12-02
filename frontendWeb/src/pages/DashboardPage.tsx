import { useState } from 'react'
import type { Employee, Request } from '../types/holidays'
import { formatDate } from '../utils/formatDate'
import PageHeader from '../components/PageHeader'
import RequestList from '../components/RequestList'
import NewRequestLink from '../components/NewRequestLink'

function NextVacation({ approved }: { approved: Request[] }) {
  const [localToday] = useState(() =>
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Lisbon' }).format(new Date()),
  )
  const next = approved.filter(item => item.end >= localToday)
    .sort((first, second) => first.start.localeCompare(second.start))[0]

  return <section className="panel upcoming">
    <div className="section-heading"><h2>Próximas férias</h2></div>
    {next ? <div className="upcoming-body">
      <div className="calendar-date" aria-hidden="true">
        <span>{new Intl.DateTimeFormat('pt-PT', { month: 'short', timeZone: 'UTC' }).format(new Date(next.start)).replace('.', '')}</span>
        <strong>{Number(next.start.slice(8, 10))}</strong>
      </div>
      <div><h3>{next.start <= localToday ? 'Férias em curso' : 'Férias marcadas'}</h3>
        <p>{formatDate(next.start)} — {formatDate(next.end)}</p>
        <p>{next.days} {next.days === 1 ? 'dia útil' : 'dias úteis'}</p>
      </div>
      <a className="button secondary" href={'#pedido/' + next.id}>Ver pedido <span aria-hidden="true">→</span></a>
    </div> : <div className="upcoming-body"><p>Não tens férias futuras aprovadas.</p>
      <a className="button secondary" href="#novo">Marcar férias</a>
    </div>}
  </section>
}

export default function DashboardPage({ own, approved, team, used, pendingCount, balance }: { own: Request[]; approved: Request[]; team: Employee[]; used: number; pendingCount: number; balance: number }) {
  return <>
    <PageHeader home title="Olá, Ana." description="Planeia as tuas férias e acompanha os teus pedidos." action={<NewRequestLink />} />
    <div className="stats dashboard-stats">
      <a className="stat featured" href="#saldo"><span><span className="stat-label"><span className="stat-icon" aria-hidden="true">◷</span> Saldo disponível</span><span className="stat-arrow" aria-hidden="true">↗</span></span><strong>{balance}</strong><small>dias de férias</small></a>
      <a className="stat" href="#pedidos?estado=Pendente"><span><span className="stat-label"><span className="stat-icon amber" aria-hidden="true">≡</span> Pedidos pendentes</span><span className="stat-arrow" aria-hidden="true">↗</span></span><strong>{pendingCount}</strong><small>a aguardar decisão</small></a>
      <a className="stat" href="#calendario"><span><span className="stat-label"><span className="stat-icon" aria-hidden="true">✓</span> Dias aprovados</span><span className="stat-arrow" aria-hidden="true">↗</span></span><strong>{used}</strong><small>dias de férias marcados</small></a>
    </div>
    <div className="dashboard-panels">
      <section className="panel"><div className="section-heading"><h2>Pedidos recentes</h2><a href="#pedidos">Ver todos <span aria-hidden="true">→</span></a></div>
        <RequestList items={own.slice(0, 4)} team={team} />
      </section>
      <NextVacation approved={approved} />
    </div>
  </>
}
