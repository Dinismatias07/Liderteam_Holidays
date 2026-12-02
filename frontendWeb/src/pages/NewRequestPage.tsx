import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Request } from '../types/holidays'
import PageHeader from '../components/PageHeader'

import { validateHolidayPeriod } from '../utils/holidayRules'

export default function NewRequestPage({ submit, balance, requests }: { submit: (request: Request) => void; balance: number; requests: Request[] }) {
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const { days, error } = validateHolidayPeriod(start, end, balance, requests)
  const showError = !!(start && end && error)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (error) return

    const form = new FormData(event.currentTarget)
    submit({
      id: 'LH-' + crypto.randomUUID().slice(0, 8), employee: 'ana', start, end, days,
      status: 'Pendente', note: String(form.get('note')).trim(), history: ['Pedido submetido.'],
    })
  }

  return <>
    <PageHeader title="Novo pedido" description="Seleciona as datas das férias e envia o pedido para aprovação." />
    <div className="page-columns">
    <form className="panel form" onSubmit={handleSubmit}>
      <h2>Período de férias</h2>
      <div className="two-fields">
        <label>Data de início<input type="date" required value={start} onChange={event => setStart(event.target.value)} /></label>
        <label>Data de fim<input type="date" required min={start || undefined} value={end} onChange={event => setEnd(event.target.value)} /></label>
      </div>
      <label>Observação <small>(opcional)</small><textarea name="note" rows={3} maxLength={500} /></label>
      <p className="hint">A contagem exclui fins de semana e feriados nacionais obrigatórios.</p>
      {showError && <p className="error" role="alert">{error}</p>}
      <div className="actions"><a className="button secondary" href="#pedidos">Voltar</a><button type="submit" disabled={!!error}>Submeter pedido</button></div>
    </form>
    <aside className="stat featured" aria-live="polite">
      <span>Dias úteis selecionados</span><strong>{days}</strong><small>{balance} dias disponíveis</small>
      {days > 0 && !error && <small>{balance - days} dias disponíveis se o pedido for aprovado</small>}
    </aside>
    </div>
  </>
}
