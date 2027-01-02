import { useState } from 'react'
import { useResource } from '../../hooks/useResource'
import { useVacationRequest } from '../../hooks/useVacationRequest'
import { calculate } from '../../services/vacationService'
import { workdays } from '../../utils/dates'
import Dialog, { LoadState } from '../Dialog/Dialog'
import ui from '../Dialog/Dialog.module.css'
import styles from './VacationForm.module.css'

// Recebemos a data de hoje e as funções que fecham o formulário e atualizam a página.
type Props = {
  today: string
  onClose: () => void
  onSaved: (message: string) => void
}

// Este formulário permite marcar férias a partir da página inicial.
export default function VacationForm({ today, onClose, onSaved }: Props) {
  // Guardamos as duas datas que o utilizador escolhe.
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  // A observação permite acrescentar uma mensagem ao pedido.
  const [note, setNote] = useState('')
  // O useVacationRequest guarda o rascunho e envia o pedido para aprovação.
  const { busy, error, submitDraft, hasDraft } = useVacationRequest(onSaved)
  // A última data que o formulário permite escolher é 31 de dezembro do ano seguinte.
  const limit = (Number(today.slice(0, 4)) + 1) + '-12-31'
  // As datas têm de estar por ordem e pertencer ao mesmo ano.
  const valid = start >= today && end >= start && end <= limit && start.slice(0, 4) === end.slice(0, 4)
  // Só pedimos à API o cálculo dos dias úteis quando as datas são válidas.
  const result = useResource(valid ? start + '/' + end : null, token =>
    calculate({ dataInicio: start, dataFim: end }, token))

  // Atualizamos o período sempre que o utilizador muda o primeiro dia.
  function changeStart(value: string) {
    setStart(value)
    // Se o fim já não for válido, usamos a nova data de início nos dois campos.
    if (value > end || value.slice(0, 4) !== end.slice(0, 4)) setEnd(value)
  }

  // Prepara os dados do formulário para enviar à API.
  function submit() {
    // Esperamos que a API confirme pelo menos um dia útil.
    if (!valid || !result.data?.diasUteis) return
    // Se a observação estiver vazia, enviamos null.
    submitDraft({ dataInicio: start, dataFim: end, observacao: note.trim() || null })
  }

  return (
    <Dialog title="Marcar férias" busy={busy} onClose={onClose}>
      <form onSubmit={event => { event.preventDefault(); submit() }}>
        {/* Durante o envio, bloqueamos os campos para evitar alterações ao pedido. */}
        <fieldset className={ui.form} disabled={busy}>
          <div className={styles.dates}>
            <label>Início
              <input type="date" required min={today} max={limit} value={start}
                onChange={event => changeStart(event.target.value)} />
            </label>
            <label>Fim
              <input type="date" required min={start || today} max={start ? start.slice(0, 4) + '-12-31' : limit}
                value={end} onChange={event => setEnd(event.target.value)} />
            </label>
          </div>
          {/* Ao mudar as datas, mostramos os dias úteis e os feriados que a API encontrou. */}
          <div aria-live="polite">
            {!start || !end ? <span className={ui.note}>Seleciona as datas para consultar os dias úteis.</span>
              : !valid ? <span className={ui.note}>Escolhe datas por ordem, a partir de hoje e dentro do mesmo ano.</span>
              : result.data ? (
                <div className={ui.highlight}>
                  <strong>{workdays(result.data.diasUteis)}</strong>
                  {result.data.feriados.map(h => <div key={h.nome + h.dataInicio}>{h.nome} · Feriado</div>)}
                  {!result.data.diasUteis && <div>Inclui pelo menos um dia útil para submeter o pedido.</div>}
                </div>
              ) : <LoadState {...result} />}
          </div>
          <label>Observação (opcional)
            <textarea rows={3} value={note} maxLength={500} onChange={event => setNote(event.target.value)} />
          </label>
        </fieldset>
        {/* Se o rascunho já estiver guardado, podemos voltar a enviar o mesmo pedido. */}
        {error && <p className="alert" role="alert">{error}{hasDraft && ' Podes tentar novamente neste formulário.'}</p>}
        <div className={ui.actions}>
          <button className="button" type="submit" disabled={busy || !result.data?.diasUteis}>
            {busy ? 'A guardar…' : 'Submeter pedido'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
