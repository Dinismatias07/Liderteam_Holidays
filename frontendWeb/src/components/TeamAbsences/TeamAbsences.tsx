import { useState } from 'react'
import { useResource, type Resource } from '../../hooks/useResource'
import type { CalendarEntry, CalendarMonth } from '../../models/Vacation'
import { getMonth } from '../../services/vacationService'
import { absentOn, contains, fullDay, weekOf } from '../../utils/dates'
import { initials } from '../../utils/initials'
import Dialog, { LoadState } from '../Dialog/Dialog'
import ui from '../Dialog/Dialog.module.css'
import styles from './TeamAbsences.module.css'

// A página inicial envia o calendário do mês e as pessoas que estão de férias hoje.
type Props = {
  calendar: Resource<CalendarMonth>
  today: string
  away?: CalendarEntry[]
  // Usamos o ID do utilizador para o excluir da lista de colegas ausentes.
  profileId: number
  // O âmbito define se a consulta inclui a equipa ou toda a empresa.
  scope: 'equipa' | 'organizacao'
}

// O ListFormat junta os nomes com vírgulas e com a palavra «e» antes do último.
const list = new Intl.ListFormat('pt-PT')

// A janela da semana mostra as ausências e os feriados de cada dia.
function Week({ calendar, today, scope, profileId, onClose }: Omit<Props, 'away'> & { onClose: () => void }) {
  // Obtemos os sete dias da semana atual.
  const days = weekOf(today)
  const month = today.slice(0, 7)
  // Verificamos se algum dia da semana pertence ao mês anterior ou seguinte.
  const other = days.find(day => !day.startsWith(month))?.slice(0, 7)
  // Só pedimos outro mês à API quando faltam dias para completar a semana.
  const adjacent = useResource(other ? scope + '/' + other : null, token => getMonth(other ?? month, scope, token))

  return (
    <Dialog title={scope === 'equipa' ? 'Esta semana na equipa' : 'Esta semana na empresa'} onClose={onClose}>
      {other && !adjacent.data && <LoadState {...adjacent} />}
      {days.map(day => {
        // Escolhemos o calendário que contém os dados deste dia.
        const data = day.startsWith(month) ? calendar.data : adjacent.data
        if (!data) return null
        // Procuramos os colegas de férias e os feriados que abrangem a data.
        const people = absentOn(data, day, profileId)
        const holidays = data.feriados.filter(item => contains(day, item))
        return (
          <div className={ui.row} key={day}>
            <span>
              <strong><time dateTime={day}>{fullDay(day)}</time>{day === today && ' · Hoje'}</strong>
              {holidays.map(h => <small key={h.nome}>{h.nome} · Feriado</small>)}
              <small>{people.length ? list.format(people.map(person => person.nome)) : 'Sem ausências'}</small>
            </span>
          </div>
        )
      })}
    </Dialog>
  )
}

// Este componente mostra o resumo das ausências de hoje na página inicial.
export default function TeamAbsences(props: Props) {
  const { away, calendar } = props
  // Guardamos se o utilizador abriu a janela com os detalhes da semana.
  const [open, setOpen] = useState(false)
  if (!away) return <LoadState {...calendar} />

  // Mostramos as iniciais de até três pessoas.
  const visible = away.slice(0, 3)
  const names = visible.map(person => person.nome.trim().split(/\s+/)[0])
  // Se houver mais colegas ausentes, indicamos quantos faltam na lista.
  if (away.length > visible.length) names.push(`mais ${away.length - visible.length}`)
  // Usamos o nome completo quando só há uma pessoa de férias.
  const summary = !away.length ? 'Ninguém de férias' : away.length === 1 ? away[0].nome : list.format(names)

  return (
    <>
      <button className={styles.today} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog">
        {visible.length > 0 && (
          <span className={styles.people} aria-hidden="true">
            {visible.map(person => <span key={person.colaboradorId}>{initials(person.nome)}</span>)}
          </span>
        )}
        <span><strong>Fora hoje</strong><small>{summary}</small></span>
        <span className={styles.more}>Ver semana
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 19 19 5M6 5h13v13" />
          </svg>
        </span>
      </button>
      {/* Só pedimos os dados em falta quando o utilizador abre a semana. */}
      {open && <Week {...props} onClose={() => setOpen(false)} />}
    </>
  )
}
