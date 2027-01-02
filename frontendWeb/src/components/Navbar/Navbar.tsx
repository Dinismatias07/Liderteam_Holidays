import { useState } from 'react'
import logo from '../../assets/images/holidays.svg'
import { useAuth } from '../../auth/authContext'
import type { Profile } from '../../models/Profile'
import { initials } from '../../utils/initials'
import Dialog from '../Dialog/Dialog'
import styles from './Navbar.module.css'

// Cada código de perfil tem um nome e pode ter uma opção extra no menu.
const roles: Record<number, { name: string; section?: string; short?: string }> = {
  1: { name: 'Colaborador' },
  2: { name: 'Responsável', section: 'Equipa' },
  3: { name: 'Administrador', section: 'Administração', short: 'Admin.' },
}

// Usamos um botão desativado para as páginas que ainda não estão disponíveis.
function DisabledItem({ label, short }: { label: string; short?: string }) {
  return (
    <button type="button" disabled aria-label={label}>
      {/* Se existir um nome mais curto, usamos essa versão nos ecrãs pequenos. */}
      {short ? (
        <>
          <span className={styles.full}>{label}</span>
          <span className={styles.short}>{short}</span>
        </>
      ) : label}
    </button>
  )
}

// A barra de navegação recebe o perfil e o nome da página atual.
export default function Navbar({ profile, page = 'inicio' }: { profile: Profile; page?: 'inicio' | 'calendario' }) {
  // O useAuth permite terminar sessão e mostrar um aviso se a operação falhar.
  const { logout, isLoading, error } = useAuth()
  // Guardamos se a janela da conta está aberta ou fechada.
  const [accountOpen, setAccountOpen] = useState(false)
  // Procuramos o nome e as opções do perfil no conjunto de perfis acima.
  const role = roles[profile.perfil] ?? { name: 'Utilizador' }
  // Mostramos as iniciais do nome ou a primeira letra do email se o nome estiver vazio.
  const avatar = (
    <span className={styles.avatar} aria-hidden="true">
      {initials(profile.nome) || profile.email.charAt(0).toUpperCase()}
    </span>
  )

  return (
    <div className={`container ${styles.content}`}>
      <div className={styles.brand}>
        <img src={logo} width="38" height="38" alt="" />
        <span><strong>Liderteam</strong> Holidays</span>
      </div>

      {/* O atributo aria-current indica a página onde o utilizador se encontra. */}
      <nav className={styles.links} aria-label="Menu principal">
        <a href="#inicio" aria-current={page === 'inicio' ? 'page' : undefined}>Início</a>
        <a href="#calendario" aria-current={page === 'calendario' ? 'page' : undefined}>Calendário</a>
        <DisabledItem label="Os meus pedidos" short="Pedidos" />
        {/* A opção adicional é Equipa para o responsável e Administração para o administrador. */}
        {role.section && <DisabledItem label={role.section} short={role.short} />}
      </nav>

      <div className={styles.account}>
        <svg className={styles.bell} viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 10a7 7 0 1 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7Zm5 10a2.3 2.3 0 0 0 4 0" />
        </svg>
        {/* Clicar no nome ou nas iniciais abre os dados da conta. */}
        <button type="button" className={styles.person} aria-haspopup="dialog"
          aria-label={`A minha conta, ${profile.nome}, ${role.name}`} onClick={() => setAccountOpen(true)}>
          {avatar}
          <span className={styles.identity}>
            <strong>{profile.nome}</strong>
            <small>{role.name}</small>
          </span>
        </button>
      </div>

      {/* Nesta janela podemos confirmar o email da conta e terminar sessão. */}
      {accountOpen && (
        <Dialog title="A minha conta" onClose={() => setAccountOpen(false)} busy={isLoading}>
          <div className={styles.user}>
            {avatar}
            <div>
              <strong>{profile.nome}</strong>
              <small>{profile.email}</small>
            </div>
          </div>
          {error && <p className="alert" role="alert">{error}</p>}
          {/* Enquanto a sessão está a terminar, impedimos um segundo clique. */}
          <button type="button" className={`button ${styles.logout}`} onClick={logout} disabled={isLoading}>
            {isLoading ? 'A terminar sessão…' : 'Terminar sessão'}
          </button>
        </Dialog>
      )}
    </div>
  )
}
