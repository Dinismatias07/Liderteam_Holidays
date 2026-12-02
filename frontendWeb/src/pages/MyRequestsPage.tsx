import type { Employee, Request } from '../types/holidays'
import PageHeader from '../components/PageHeader'
import RequestList from '../components/RequestList'
import NewRequestLink from '../components/NewRequestLink'

const filters = ['Todos', 'Pendente', 'Aprovado', 'Recusado', 'Cancelado']

export default function MyRequestsPage({ items, team, filter, onFilterChange }: {
  items: Request[]
  team: Employee[]
  filter: string
  onFilterChange: (status: string) => void
}) {
  const visible = filter === 'Todos' ? items : items.filter(item => item.status === filter)

  return <>
    <PageHeader title="Os meus pedidos" description="Acompanha o estado dos teus pedidos de férias." action={<NewRequestLink />} />
    <section className="panel requests-panel" aria-labelledby="requests-title">
      <div className="section-heading">
        <h2 id="requests-title">Pedidos de férias</h2>
        <span className="request-total" aria-live="polite">{visible.length} {visible.length === 1 ? 'pedido' : 'pedidos'}</span>
      </div>
      <div className="request-filters" role="group" aria-label="Filtrar por estado">
        {filters.map(status => <button
          key={status}
          type="button"
          className="request-filter"
          aria-pressed={filter === status}
          onClick={() => onFilterChange(status)}
        >{status}</button>)}
      </div>
      <RequestList items={visible} team={team} />
    </section>
  </>
}
