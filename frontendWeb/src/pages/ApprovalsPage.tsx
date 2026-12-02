import type { Employee, Request } from '../types/holidays'
import PageHeader from '../components/PageHeader'
import RequestList from '../components/RequestList'

export default function ApprovalsPage({ items, team }: { items: Request[]; team: Employee[] }) {
  return <>
    <PageHeader title="Aprovações" description="Analisa os pedidos de férias e de cancelamento da equipa." />
    <section className="panel"><div className="section-heading"><h2>A aguardar decisão</h2></div><RequestList items={items} team={team} /></section>
  </>
}
