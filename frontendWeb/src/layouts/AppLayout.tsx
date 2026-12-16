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

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'MS'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function AppLayout({ page, profile, unread, userName, userEmail, onLogout, onProfileChange, children }: {
  page: string
  profile: Profile
  unread: number
  userName: string
  userEmail: string
  onLogout: () => void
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
      <div className="profile-area">
        <div className="profile">
          <span className="avatar" aria-hidden="true">{initials(userName)}</span>
          <div className="profile-meta"><strong>{userName}</strong><small>{userEmail}</small></div>
        </div>
        <button type="button" className="secondary logout-button" onClick={onLogout}>Terminar sessão</button>
      </div>
    </aside>
    <div className="workspace">
      <div className="topbar"><span className="portal-title">Portal de férias</span><div className="topbar-actions"><label>Perfil de demonstração<select value={profile} onChange={event => onProfileChange(event.target.value as Profile)}><option value="colaborador">Colaborador</option><option value="responsavel">Responsável</option><option value="admin">Administrador</option></select></label><button type="button" className="secondary topbar-logout" onClick={onLogout}>Sair</button></div></div>
      <main className="content" key={page}>{children}</main>
    </div>
  </div>
}
