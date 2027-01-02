import { useState } from 'react'
import { useMutation, useResource } from '../../hooks/useResource'
import type { Decision } from '../../models/Vacation'
import { decide, getRequest } from '../../services/vacationService'
import { periodName, workdays } from '../../utils/dates'
import Dialog, { LoadState } from '../Dialog/Dialog'
import ui from '../Dialog/Dialog.module.css'

// Recebemos o pedido selecionado e as ações a executar ao fechar ou guardar.
type Props = {
  item: Decision
  // Indica se o utilizador escolheu aprovar ou aceitar diretamente na lista.
  confirming: boolean
  onClose: () => void
  onSaved: (message: string) => void
}

export default function DecisionDialog({ item, confirming, onClose, onSaved }: Props) {
  // Guardamos a decisão escolhida. Ao abrir pela opção Rever, ainda não há uma decisão.
  const [answer, setAnswer] = useState<'accept' | 'reject' | undefined>(confirming ? 'accept' : undefined)
  // Guardamos o motivo que o utilizador escreve ao rejeitar o pedido.
  const [reason, setReason] = useState('')
  // O useMutation permite enviar a decisão e mostrar erros da API.
  const { busy, run, error } = useMutation()
  // Verificamos se o utilizador está a decidir um cancelamento ou um pedido de férias.
  const cancel = item.kind === 'cancel'
  const id = cancel ? item.pedidoFeriasId : item.id
  // O cancelamento já traz o motivo. Só pedimos os detalhes das marcações de férias.
  const request = useResource(cancel ? null : String(id), token => getRequest(id, token))
  const accept = answer === 'accept'
  // O texto do botão muda conforme o tipo de pedido.
  const positive = cancel ? 'Aceitar cancelamento' : 'Aprovar férias'

  // Envia a decisão depois de o utilizador a confirmar.
  function confirm() {
    // Para rejeitar, precisamos de um motivo que não contenha apenas espaços.
    if (!answer || (!accept && !reason.trim())) return
    run(async token => {
      await decide(item, accept, reason.trim(), token)
      // Só mostramos a confirmação depois de a API guardar a decisão.
      onSaved(accept ? (cancel ? 'Cancelamento aceite.' : 'Pedido de férias aprovado.') : 'Pedido rejeitado.')
    })
  }

  return (
    <Dialog title={cancel ? 'Pedido de cancelamento' : 'Pedido de férias'} onClose={onClose} busy={busy}>
      <div className={ui.highlight}>
        <strong>{item.nomeColaborador}</strong>
        <div>{periodName(item)}</div>
        {!cancel && <div>{workdays(item.diasUteis)} · Saldo disponível de {item.diasDisponiveis} dias</div>}
      </div>
      {cancel && <p>Motivo do cancelamento — {item.motivo}</p>}
      {/* Antes de decidir, podemos ver as férias de colegas que coincidem com estas datas. */}
      {!cancel && item.ausenciasDaEquipa.length > 0 && (
        <>
          <h3>Ausências no mesmo período</h3>
          {item.ausenciasDaEquipa.map(person => (
            <p key={person.colaboradorId + person.dataInicio} className={ui.note}>{person.nome} · {periodName(person)}</p>
          ))}
        </>
      )}
      {!cancel && !request.data ? <LoadState {...request} /> : (
        <>
          {request.data?.observacao && <p>Observação — {request.data.observacao}</p>}
          {/* Primeiro escolhemos a decisão e depois pedimos a confirmação. */}
          {!answer ? (
            <div className={ui.actions}>
              <button className={`button ${ui.danger}`} onClick={() => setAnswer('reject')}>Rejeitar</button>
              <button className="button" onClick={() => setAnswer('accept')}>{positive}</button>
            </div>
          ) : (
            <form onSubmit={event => { event.preventDefault(); confirm() }}>
              <p>{accept ? 'Confirmas que queres ' + positive.toLowerCase() + '?' : 'Indica o motivo da rejeição.'}</p>
              {!accept && (
                <div className={ui.form}>
                  <label>Motivo
                    <textarea required maxLength={500} rows={3} disabled={busy} value={reason} onChange={event => setReason(event.target.value)} />
                  </label>
                </div>
              )}
              {error && <p className="alert" role="alert">{error}</p>}
              <div className={ui.actions}>
                <button type="button" className="button secondary" disabled={busy} onClick={() => setAnswer(undefined)}>Voltar</button>
                <button type="submit" className="button" disabled={busy || (!accept && !reason.trim())}>
                  {accept ? 'Confirmar' : 'Confirmar rejeição'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </Dialog>
  )
}
