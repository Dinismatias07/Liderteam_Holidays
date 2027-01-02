import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import styles from './Dialog.module.css'

// Cada página indica o título, o conteúdo e a função que fecha a janela.
type Props = {
  title: string
  children: ReactNode
  onClose: () => void
  // O valor de busy impede que a janela feche enquanto guardamos os dados.
  busy?: boolean
}

// Este componente permite usar a mesma janela em vários pontos do portal.
export default function Dialog({ title, children, onClose, busy }: Props) {
  // O useRef dá acesso ao elemento dialog do navegador.
  const ref = useRef<HTMLDialogElement>(null)
  // O useId cria um identificador para associar a janela ao respetivo título.
  const titleId = useId()
  // O useLayoutEffect abre a janela antes de o navegador mostrar o conteúdo.
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    // Quando o componente sai do ecrã, fechamos a janela.
    return () => dialog.close()
  }, [])

  return (
    <dialog
      className={styles.dialog}
      ref={ref}
      aria-labelledby={titleId}
      onCancel={event => {
        // Evitamos que a tecla Escape feche a janela durante o envio.
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <div className={styles.top}>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className={styles.icon} disabled={busy} aria-label="Fechar" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
        </button>
      </div>
      {/* Aqui aparece o conteúdo que a página enviou para a janela. */}
      {children}
    </dialog>
  )
}

// O LoadState mostra o estado da consulta e permite repetir um pedido que falhou.
export function LoadState({ error, retry }: { error?: string; retry: () => void }) {
  return error ? (
    <div role="alert" className={styles.message}>
      {error}
      <button type="button" className="button secondary" onClick={retry}>Tentar novamente</button>
    </div>
  ) : <p role="status" className={styles.message}>A carregar…</p>
}
