import type { ReactNode } from 'react'
import type { Profile } from '../types/profile'

const navigation = [
  ['inicio', 'Visão geral', '⌂'],
  ['pedidos', 'Os meus pedidos', '≡'],
  ['calendario', 'Calendário', '▦'],
  ['saldo', 'Saldo de férias', '◷'],
  ['notificacoes', 'Notificações', '◇'],
  ['aprovacoes', 'Aprovações', '✓'],
  ['equipa', 'Gestão da equipa', '◎'],
]

export default function AppLayout({ page, profile, unread, onProfileChange, children }: {
  page: string
  profile: Profile
  unread: number
  onProfileChange: (profile: Profile) => void
  children: ReactNode
}) {
  const canReview = profile === 'responsavel' || profile === 'admin'
  const allowedNavigation = navigation.filter(([id]) => id === 'equipa' ? profile === 'admin' : id !== 'aprovacoes' || canReview)
  const active = page.startsWith('pedido/') || page === 'novo' ? 'pedidos' : page

  return <div className="shell">
    <aside className="sidebar">
      <a className="brand" href="#inicio"><span className="brand-icon" aria-hidden="true"><span /></span><span className="brand-name">Liderteam<strong>Holidays</strong></span></a>
      <nav className="sidebar-nav" aria-label="Menu principal">{allowedNavigation.map(([id, label, icon]) => <a key={id} href={'#' + id} aria-current={id === active ? 'page' : undefined}>
        <span className="nav-icon" aria-hidden="true">{icon}</span>{label}{id === 'notificacoes' && unread > 0 && <span className="nav-count">{unread}</span>}
      </a>)}</nav>
      <div className="profile"><span className="avatar" aria-hidden="true">AM</span><div><strong>Ana Martins</strong><small>Conta de demonstração</small></div></div>
    </aside>
    <div className="workspace">
      <div className="topbar"><span className="portal-title">Portal de férias</span><label>Perfil de demonstração<select value={profile} onChange={event => onProfileChange(event.target.value as Profile)}><option value="colaborador">Colaborador</option><option value="responsavel">Responsável</option><option value="admin">Administrador</option></select></label></div>
      <main className="content" key={page}>{children}</main>
    </div>
  </div>
}
