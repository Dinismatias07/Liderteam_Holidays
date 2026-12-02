import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Employee } from '../types/holidays'
import PageHeader from '../components/PageHeader'

type UpdateEmployee = (employee: Employee, adjustment: number) => string | undefined

function TeamForm({ team, update }: { team: Employee[]; update: UpdateEmployee }) {
  const [selected, setSelected] = useState(team[0].id)
  const [message, setMessage] = useState('')
  const person = team.find(employee => employee.id === selected)!
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const adjustment = Number(form.get('adjustment'))
    const manager = String(form.get('manager')).trim()
    if (!manager) {
      setMessage('Indica o nome do responsável.')
      return
    }
    const error = update({ ...person, manager, active: form.has('active'), balance: person.balance + adjustment }, adjustment)
    if (!error) (event.currentTarget.elements.namedItem('adjustment') as HTMLInputElement).value = '0'
    setMessage(error ?? 'Alterações guardadas.')
  }
  return <form className="panel form" onSubmit={save}>
    <h2>Editar colaborador</h2>
    <label>Colaborador<select value={selected} onChange={event => { setSelected(event.target.value); setMessage('') }}>
      {team.map(employee => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
    </select></label>
    <div key={selected} className="two-fields">
      <label>Responsável<input name="manager" required defaultValue={person.manager} /></label>
      <label>Ajuste de saldo em dias<input name="adjustment" type="number" step="1" defaultValue="0" /></label>
      <label className="checkbox"><input name="active" type="checkbox" defaultChecked={person.active} /> Colaborador ativo</label>
    </div>
    <div className="actions"><button type="submit">Guardar alterações</button><span role="status">{message}</span></div>
  </form>
}

export default function TeamPage({ team, update }: { team: Employee[]; update: UpdateEmployee }) {
  return <>
    <PageHeader title="Gestão da equipa" description="Consulta colaboradores, define responsáveis e ajusta saldos." />
    <div className="page-columns">
    <section className="panel"><div className="section-heading"><h2>Colaboradores</h2></div><ul className="rows">{team.map(person => <li className="notice" key={person.id}>
      <div className="row-main"><strong>{person.name}</strong><small>Responsável · {person.manager}</small></div>
      <span>{person.active ? 'Ativo' : 'Inativo'} · {person.balance} dias atribuídos</span>
    </li>)}</ul></section>
    <TeamForm team={team} update={update} /></div>
  </>
}
