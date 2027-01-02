import { useState } from 'react'
import Dialog from '../Dialog/Dialog'
import styles from './Assistant.module.css'

// Estes exemplos são fixos. Ainda não fazemos pedidos à IA nem usamos dados pessoais.
// O exemplo do colaborador mostra como juntar férias a um feriado.
const employee = {
  title: 'Descobre como aproveitar melhor os feriados.',
  caption: 'Neste exemplo, dois dias de férias a seguir a um feriado dão cinco dias de descanso.',
  detail: 'O assistente vai procurar pontes entre feriados, fins de semana e dias que já pediste. Poderás rever as datas antes de marcar férias.',
}
// O exemplo do responsável compara dois pedidos da equipa.
const manager = {
  title: 'Compara pedidos que coincidem na mesma semana.',
  caption: 'Neste exemplo, os dois pedidos coincidem na quinta e na sexta-feira.',
  detail: 'O assistente vai destacar os dias em que os pedidos se cruzam com outras ausências da equipa. A decisão de aprovar ou rejeitar continua a ser tua.',
}
// O exemplo do administrador compara ausências de equipas diferentes.
const admin = {
  title: 'Vê quando várias equipas têm ausências ao mesmo tempo.',
  caption: 'Neste exemplo, há ausências nas duas equipas na quarta e na quinta-feira.',
  detail: 'O assistente vai destacar os períodos com mais ausências na empresa e mostrar que equipas poderão precisar de apoio.',
}

// Desenha o ícone de conversa que aparece no cartão e no botão do assistente.
function Bubble() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21.6 11.2c0 5.2-4.3 8.6-9.6 8.6-1.6 0-3-.2-4.2-.8l-5 2 1.4-4.9a8 8 0 0 1-1.8-4.9c0-5.3 4.2-8.8 9.6-8.8s9.6 3.5 9.6 8.8Z" />
      <path d="M7.4 12c3.1-3.1 6 3 9.2-.3" />
    </svg>
  )
}

// A ilustração muda de acordo com o perfil de quem iniciou sessão.
function Illustration({ role }: { role: number }) {
  const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
  // O colaborador vê os sete dias da semana, incluindo o fim de semana.
  if (role !== 2 && role !== 3) {
    return (
      <div className={styles.days} aria-hidden="true">
        {labels.map(day => <span key={day}>{day}</span>)}
      </div>
    )
  }
  // Comparamos dois pedidos para o responsável ou duas equipas para o administrador.
  const group = role === 2 ? 'Pedido' : 'Equipa'
  return (
    <div className={styles.matrix} aria-hidden="true">
      <span />
      {labels.slice(0, 5).map(day => <span key={day}>{day}</span>)}
      <strong>{group} A</strong>
      {labels.slice(0, 5).map((day, i) => <i key={day} className={role === 2 || i < 4 ? styles.amber : undefined} />)}
      <strong>{group} B</strong>
      {labels.slice(0, 5).map((day, i) => <i key={day} className={i >= (role === 2 ? 3 : 2) ? styles.sea : undefined} />)}
    </div>
  )
}

// A opção floatingOnly permite usar o assistente sem o cartão da página inicial.
export default function Assistant({ role, floatingOnly = false }: { role: number; floatingOnly?: boolean }) {
  // Guardamos se a janela do assistente está aberta.
  const [open, setOpen] = useState(false)
  // Escolhemos o texto do exemplo a partir do código do perfil.
  const preview = role === 3 ? admin : role === 2 ? manager : employee

  return (
    <>
      {!floatingOnly && <aside className={styles.card} aria-label="Sugestão do assistente">
        <div className={styles.label}>
          <Bubble /> Sugestão do assistente
          <span>Em breve</span>
        </div>
        <h2>{preview.title}</h2>
        <Illustration role={role} />
        <p>{preview.caption}</p>
        <button type="button" className={styles.more} onClick={() => setOpen(true)} aria-haspopup="dialog">
          Como vai funcionar?
        </button>
      </aside>}

      {/* O botão flutuante abre a mesma janela que o botão do cartão. */}
      <button type="button" className={styles.floating} aria-label="Abrir assistente" aria-haspopup="dialog"
        onClick={() => setOpen(true)}>
        <Bubble />
      </button>
      {open && (
        <Dialog title="Assistente de férias" onClose={() => setOpen(false)}>
          {/* No calendário mostramos apenas o aviso de que o assistente estará disponível em breve. */}
          {floatingOnly ? <p>O assistente estará disponível em breve.</p> : (
            <>
              <h3>Sugestões personalizadas em breve</h3>
              <p>{preview.detail}</p>
              <p>Por enquanto, o cartão mostra apenas um exemplo.</p>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
