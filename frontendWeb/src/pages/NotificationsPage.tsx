import type { Notice } from '../types/holidays'
import PageHeader from '../components/PageHeader'

export default function NotificationsPage({ messages, unread, markAllRead }: { messages: Notice[]; unread: number; markAllRead: () => void }) {
  return <>
    <PageHeader title="Notificações" description="Acompanha as decisões e alterações aos teus pedidos." />
    <section className="panel"><div className="section-heading"><h2>Caixa de entrada</h2><button className="secondary" disabled={!unread} onClick={markAllRead}>Marcar todas como lidas</button></div>
      <ul className="rows">{messages.map(message => <li className={message.read ? 'notice' : 'notice unread'} key={message.id}><span className="row-icon" aria-hidden="true">◇</span><span className="row-main">{message.message}</span>{!message.read && <span className="badge" data-status="Pendente">Por ler</span>}</li>)}</ul>
    </section>
  </>
}
