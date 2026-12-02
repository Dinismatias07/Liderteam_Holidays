import type { Employee, Request } from '../types/holidays'
import PageHeader from '../components/PageHeader'
import RequestList from '../components/RequestList'
import NewRequestLink from '../components/NewRequestLink'

export default function BalancePage({ approved, team, used, balance, assigned }: { approved: Request[]; team: Employee[]; used: number; balance: number; assigned: number }) {
  return <>
    <PageHeader title="Saldo de férias" description="Consulta os dias disponíveis e os dias já aprovados." action={<NewRequestLink />} />
    <div className="stats">
      <div className="stat featured"><span>Dias disponíveis</span><strong>{balance}</strong></div>
      <div className="stat"><span>Saldo atribuído</span><strong>{assigned}</strong></div>
      <div className="stat"><span>Dias aprovados</span><strong>{used}</strong></div>
    </div>
    <section className="panel"><div className="section-heading"><h2>Pedidos aprovados</h2></div><RequestList items={approved} team={team} /></section>
  </>
}
