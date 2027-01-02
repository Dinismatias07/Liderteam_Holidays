import type { UpcomingVacationRequest } from '../../models/VacationBalance'
import { workdays } from '../../utils/dates'
import styles from './UpcomingVacation.module.css'

// A página inicial envia os dados que o cartão precisa de apresentar.
type Props = {
  year: number
  // O período só existe se houver férias aprovadas por iniciar.
  period?: UpcomingVacationRequest
  // Indica se ainda estamos à espera dos dados.
  loading: boolean
  // Permite voltar a consultar as férias quando o pedido à API falha.
  onRetry?: () => void
}

// Preparamos o nome do dia da semana e a abreviatura do mês em português.
const weekday = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', timeZone: 'UTC' })
const month = new Intl.DateTimeFormat('pt-PT', { month: 'short', timeZone: 'UTC' })

// O TicketDate mostra uma das datas do bilhete.
function TicketDate({ value }: { value: string }) {
  const date = new Date(value)
  const day = weekday.format(date)
  return (
    <time className={styles.stop} dateTime={value}>
      {/* Retiramos o ponto da abreviatura do mês e escrevemos o dia da semana com maiúscula. */}
      <span className={styles.date}>{date.getUTCDate()} {month.format(date).replace('.', '')}</span>
      <span className={styles.weekday}>{day.charAt(0).toUpperCase() + day.slice(1)}</span>
    </time>
  )
}

// Desenha o avião do cartão de embarque.
function Plane() {
  return (
    <svg className={styles.plane} viewBox="0 0 48 42" fill="currentColor" aria-hidden="true">
      <path d="M46.7 21c0-1.6-4-3.85-8.5-3.85h-9.1L15.4 2.4c-.5-.53-1.1-.85-1.88-.85h-3L17.6 17.6l-8.8.85L4 13.2H1.5l2.8 7.8-2.8 7.8H4l4.8-5.25 8.8.85-7.08 16.05h3c.78 0 1.38-.32 1.88-.85l13.7-14.75h9.1c4.5 0 8.5-2.25 8.5-3.85Z" />
      <path d="M7 21h39.7c0 1.6-4 3.85-8.5 3.85H29L15.4 39.6l-3.4.85 8.3-17.8Z" fill="#c9822b" opacity=".27" />
      <path d="M29 17.75h10.2q3.5.34 5.2 1.8H24z" fill="#fff3c9" opacity=".7" />
    </svg>
  )
}

// O talão é a parte lateral do bilhete. O código de barras é apenas decorativo.
function TicketStub() {
  return (
    <span className={styles.stub} aria-hidden="true">
      <Plane />
      <svg className={styles.barcode} viewBox="0 0 48 26" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">
        <path d="M0 0h1.6v26H0zM3 0h.9v26H3zM5.5 0h3v26h-3zM10 0h1v26h-1zm3 0h2.1v26H13zM16.4 0h1.1v26h-1.1zm2.1 0h3.2v26h-3.2zM23.8 0h1v26h-1zM26 0h2.3v26H26zm3.8 0H31v26h-1.2zM33 0h.8v26H33zM34.8 0h3.7v26h-3.7zM40 0h1.3v26H40zM43.3 0h.9v26h-.9zM45.7 0H48v26h-2.3z" />
      </svg>
    </span>
  )
}

// Apresenta o próximo período de férias aprovado para o utilizador.
export default function UpcomingVacation({ year, period, loading, onRetry }: Props) {
  // Verificamos se as férias começam noutro ano para incluir o ano no título.
  const periodYear = period && Number(period.dataInicio.slice(0, 4))
  return (
    <section className={styles.wallet} aria-label="Próximas férias" aria-live="polite">
      {period ? (
        <div className={styles.ticket}>
          <div className={styles.face}>
            <h2 className={styles.heading}>Próximas férias{periodYear !== year && ` · ${periodYear}`}</h2>
            <span className={styles.route}>
              <TicketDate value={period.dataInicio} />
              {/* Se as férias durarem um único dia, evitamos repetir a mesma data. */}
              {period.dataInicio !== period.dataFim && (
                <>
                  <svg className={styles.arc} aria-hidden="true" viewBox="0 0 124 35" fill="none"
                    stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                    <circle cx="5" cy="28" r="3.6" />
                    <path d="M10 25 Q62 -11 114 25" strokeDasharray="3 6" />
                    <circle cx="119" cy="28" r="3.7" fill="currentColor" />
                  </svg>
                  <TicketDate value={period.dataFim} />
                </>
              )}
            </span>
            {/* A API indica quantos dias úteis foram aprovados. */}
            <span className={styles.footer}>
              {workdays(period.diasUteis)}
              <span className={styles.approved}>
                <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="9.25" />
                  <path d="m7.9 12.2 2.8 2.8 5.6-6" />
                </svg>
                Aprovado
              </span>
            </span>
          </div>
          <TicketStub />
        </div>
      ) : (
        <div className={`${styles.ticket} ${styles.empty}`}>
          <div className={styles.face}>
            <h2 className={styles.heading}>Próximas férias</h2>
            {/* Se a consulta falhar, mostramos um botão para tentar novamente. */}
            {onRetry ? (
              <div role="alert">Não foi possível consultar as próximas férias.{' '}
                <button type="button" onClick={onRetry}>Tentar novamente</button>
              </div>
            ) : (
              // Só indicamos que não há férias aprovadas depois de terminar a consulta.
              <span role="status">{loading ? 'A consultar as próximas férias…' : 'Ainda não tens férias aprovadas por iniciar.'}</span>
            )}
          </div>
          <TicketStub />
        </div>
      )}
    </section>
  )
}
