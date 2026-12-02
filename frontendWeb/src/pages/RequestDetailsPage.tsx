import type { Request, Status } from '../types/holidays'
import type { Profile } from '../types/profile'
import { formatDate } from '../utils/formatDate'
import PageHeader from '../components/PageHeader'
import RequestStatusBadge from '../components/RequestStatusBadge'

export default function RequestDetailsPage({ detail, employeeName, canReview, profile, decisionError, availableDays, onChangeRequest }: { detail: Request; employeeName?: string; canReview: boolean; profile: Profile; decisionError: string; availableDays?: number; onChangeRequest: (status: Status, message: string, cancellation?: string) => void }) {
  return <>
    <PageHeader title="Detalhe do pedido" description={detail.id} action={<RequestStatusBadge request={detail} />} />
    <a className="back" href={canReview ? '#aprovacoes' : detail.employee === 'ana' ? '#pedidos' : '#calendario'}>← Voltar</a>
    <div className="page-columns">
    <section className="panel form"><h2>Período de férias</h2>
      <p>{employeeName} · {formatDate(detail.start)} — {formatDate(detail.end)} · {detail.days} {detail.days === 1 ? 'dia útil' : 'dias úteis'}</p>
      {decisionError && <p className="error" role="alert">{decisionError}</p>}
      {detail.note && <p>{detail.note}</p>}
      {detail.cancellation && <p><strong>Motivo do cancelamento</strong><br />{detail.cancellation}</p>}
      {canReview && detail.cancellation && <div className="actions">
        <button onClick={() => onChangeRequest('Cancelado', 'Cancelamento aprovado.')}>Aprovar cancelamento</button>
        <button className="secondary" onClick={() => onChangeRequest('Aprovado', 'Cancelamento recusado.')}>Recusar cancelamento</button>
      </div>}
      {canReview && detail.status === 'Pendente' && <>
        {availableDays !== undefined && <div className="review-balance">
          <strong>{availableDays} dias disponíveis</strong>
          <span>{detail.days} dias a descontar se o pedido for aprovado</span>
        </div>}
        <form className="form nested" onSubmit={event => {
          event.preventDefault()
          const input = event.currentTarget.elements.namedItem('rejectionReason') as HTMLTextAreaElement
          const reason = input.value.trim()
          if (!reason) {
            input.setCustomValidity('Indica o motivo da recusa.')
            input.reportValidity()
            return
          }
          onChangeRequest('Recusado', 'Pedido recusado. Motivo: ' + reason)
        }}>
          <label>Motivo da recusa
            <textarea name="rejectionReason" required maxLength={500} rows={2}
              onChange={event => event.currentTarget.setCustomValidity('')} />
          </label>
          <div className="actions">
            <button type="button" onClick={() => onChangeRequest('Aprovado', 'Pedido aprovado.')}>Aprovar pedido</button>
            <button type="submit" className="secondary">Recusar pedido</button>
          </div>
        </form>
      </>}
      {profile === 'colaborador' && detail.employee === 'ana' && detail.status === 'Aprovado' && !detail.cancellation &&
        <form className="form nested" onSubmit={event => {
          event.preventDefault()
          const reason = String(new FormData(event.currentTarget).get('reason')).trim()
          if (reason) onChangeRequest(detail.status, 'Cancelamento solicitado.', reason)
        }}><label>Motivo do cancelamento<textarea name="reason" required maxLength={500} rows={2} /></label>
          <button className="secondary" type="submit">Pedir cancelamento</button></form>}
    </section>
    <section className="panel form"><h2>Histórico</h2><ol className="history">{detail.history.map((entry, index) => <li key={index}>{entry}</li>)}</ol></section>
    </div>
  </>
}
