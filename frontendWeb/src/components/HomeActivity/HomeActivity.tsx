import { useState } from 'react'
import type { Resource } from '../../hooks/useResource'
import type { Profile } from '../../models/Profile'
import type { Decision } from '../../models/Vacation'
import type { VacationBalanceRequest } from '../../models/VacationBalance'
import { shortPeriod, workdays } from '../../utils/dates'
import { initials } from '../../utils/initials'
import { LoadState } from '../Dialog/Dialog'
import DecisionDialog from './DecisionDialog'
import styles from './HomeActivity.module.css'

// Recebemos o perfil, os pedidos pessoais e os pedidos que aguardam uma decisão.
type Props = {
  profile: Profile
  pending?: VacationBalanceRequest[]
  // A página envia esta função quando é preciso repetir a consulta dos pedidos.
  onRetry?: () => void
  queue: Resource<Decision[]>
  // Depois de guardar uma decisão, avisamos a página inicial para atualizar a lista.
  onSaved: (message: string) => void
}

// O componente Pending mostra os pedidos do próprio colaborador.
function Pending({ profile, pending, onRetry }: Pick<Props, 'profile' | 'pending' | 'onRetry'>) {
  // Distinguimos a espera pela resposta de uma lista sem pedidos.
  if (!pending && !onRetry) return <p className={styles.message} role="status">A consultar os pedidos…</p>
  if (!pending?.length && !onRetry) return <p className={styles.message}>Não tens pedidos a aguardar aprovação.</p>

  return (
    <>
      {/* Mostramos apenas os dois primeiros pedidos para manter o resumo curto. */}
      {pending?.slice(0, 2).map(item => (
        <div className={styles.row} key={item.id}>
          <span>
            <strong>{shortPeriod(item)}</strong>
            <small>{workdays(item.diasUteis)}</small>
          </span>
          <span className={styles.pending}>Pendente</span>
        </div>
      ))}
      {/* Se houver pedidos e um responsável atribuído, mostramos quem vai decidir. */}
      {!!pending?.length && profile.responsavelAtual && (
        <p className={styles.reviewer}>Decisão de {profile.responsavelAtual.nome}</p>
      )}
      {onRetry && (
        <div role="alert" className={styles.message}>
          Não foi possível consultar todos os pedidos.{' '}
          <button className={styles.link} onClick={onRetry}>Tentar novamente</button>
        </div>
      )}
    </>
  )
}

// Guardamos o pedido escolhido e se devemos abrir diretamente a confirmação.
type Selection = { item: Decision; confirming: boolean }

// O componente Decisions mostra ao responsável ou administrador os pedidos que pode decidir.
function Decisions({ queue, onSelect }: {
  queue: Resource<Decision[]>
  onSelect: (selection: Selection) => void
}) {
  // Enquanto a lista não chega, mostramos o estado da consulta ou o erro.
  if (!queue.data) return <LoadState {...queue} />
  if (!queue.data.length) return <p className={styles.message}>Não há pedidos a aguardar a tua decisão.</p>
  return (
    <>
      {queue.data.slice(0, 2).map(item => (
        <div className={styles.row} key={item.kind + item.id}>
          <span className={styles.avatar} aria-hidden="true">{initials(item.nomeColaborador)}</span>
          <div className={styles.description}>
            <strong>{item.nomeColaborador}</strong>
            <small>{item.kind === 'cancel' ? 'Cancelar ' + shortPeriod(item)
              : shortPeriod(item) + ' · ' + workdays(item.diasUteis)}</small>
          </div>
          <div className={styles.actions}>
            {/* Rever abre os detalhes. Aprovar ou aceitar leva diretamente à confirmação. */}
            <button type="button" onClick={() => onSelect({ item, confirming: false })} aria-haspopup="dialog">
              Rever
            </button>
            <button type="button" onClick={() => onSelect({ item, confirming: true })} aria-haspopup="dialog">
              {item.kind === 'cancel' ? 'Aceitar' : 'Aprovar'}
            </button>
          </div>
        </div>
      ))}
    </>
  )
}

// Este componente escolhe qual das listas deve aparecer na página inicial.
export default function HomeActivity(props: Props) {
  const { profile, queue, onSaved } = props
  // Sem um pedido selecionado, a janela de decisão fica fechada.
  const [selection, setSelection] = useState<Selection>()
  // Os perfis de responsável e administrador têm acesso à lista de decisões.
  const manager = profile.perfil === 2 || profile.perfil === 3
  // O contador inclui todos os pedidos, mesmo que só apareçam dois na lista.
  const total = manager ? queue.data?.length : props.pending?.length

  return (
    <section className={styles.activity} aria-labelledby="activity-title">
      <div className={styles.heading}>
        <h2 id="activity-title">{manager ? 'À espera da tua decisão' : 'À espera de resposta'}</h2>
        {total !== undefined && total > 2 && <small>2 de {total} pedidos</small>}
      </div>
      {manager ? <Decisions queue={queue} onSelect={setSelection} /> : <Pending {...props} />}
      {/* Depois de guardar a decisão, fechamos a janela e atualizamos o resumo. */}
      {manager && selection && (
        <DecisionDialog {...selection} onClose={() => setSelection(undefined)}
          onSaved={message => { setSelection(undefined); onSaved(message) }} />
      )}
    </section>
  )
}
