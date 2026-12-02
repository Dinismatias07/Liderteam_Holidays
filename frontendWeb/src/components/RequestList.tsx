import type { Employee, Request } from '../types/holidays'
import { formatDate } from '../utils/formatDate'
import RequestStatusBadge from './RequestStatusBadge'

export default function RequestList({ items, team }: { items: Request[]; team: Employee[] }) {
  if (!items.length) return <p className="empty">Sem pedidos para mostrar.</p>
  return <ul className="rows">{items.map(request => <li key={request.id}>
    <a className="request-row" href={'#pedido/' + request.id}>
      <span className="row-icon" aria-hidden="true">▦</span>
      <span className="row-main"><strong>{formatDate(request.start)} — {formatDate(request.end)}</strong>
        <small>{team.find(person => person.id === request.employee)?.name} · {request.days} {request.days === 1 ? 'dia útil' : 'dias úteis'}</small>
      </span>
      <RequestStatusBadge request={request} /><span className="arrow" aria-hidden="true">›</span>
    </a>
  </li>)}</ul>
}
