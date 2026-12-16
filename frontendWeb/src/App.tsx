import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useAuth } from './auth/authContext'
import PageHeader from './components/PageHeader'
import useHolidayDemo from './hooks/useHolidayDemo'
import AppLayout from './layouts/AppLayout'
import ApprovalsPage from './pages/ApprovalsPage'
import BalancePage from './pages/BalancePage'
import CalendarPage from './pages/CalendarPage'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import MyRequestsPage from './pages/MyRequestsPage'
import NewRequestPage from './pages/NewRequestPage'
import NotificationsPage from './pages/NotificationsPage'
import RequestDetailsPage from './pages/RequestDetailsPage'
import TeamPage from './pages/TeamPage'
import type { Profile } from './types/profile'
import { canViewEmployeeRequests } from './utils/holidayVisibility'
import './App.css'

const route = () => window.location.hash.slice(1).split('?')[0] || 'inicio'
const requestFilter = () => new URLSearchParams(window.location.hash.split('?')[1]).get('estado') ?? 'Todos'

function App() {
  const { account, isLoading, logout } = useAuth()
  const [page, setPage] = useState(route)
  const [profile, setProfile] = useState<Profile>('colaborador')
  const [filter, setFilter] = useState(requestFilter)
  const {
    items, team, messages, own, approved, used, pending, balance, review, unread,
    decisionError, setDecisionError, changeRequest, addRequest, markAllRead, updateEmployee, availableBalance,
  } = useHolidayDemo()
  useEffect(() => {
    function navigate() {
      setPage(route())
      setFilter(requestFilter())
      setDecisionError('')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [setDecisionError])

  if (isLoading || !account) {
    return <LoginPage />
  }

  const canView = (employeeId: string) => canViewEmployeeRequests(profile, employeeId, team)
  const canReview = profile === 'responsavel' || profile === 'admin'
  const detail = page.startsWith('pedido/') ? items.find(item =>
    item.id === page.slice(7) && canView(item.employee)
  ) : undefined

  function changeProfile(next: Profile) {
    setProfile(next)
    if ((page === 'equipa' && next !== 'admin') || (page === 'aprovacoes' && next === 'colaborador')) {
      window.location.hash = 'inicio'
    }
  }

  let content: ReactNode
  switch (page) {
    case 'inicio':
      content = <DashboardPage own={own} approved={approved} team={team} used={used} pendingCount={pending.length} balance={balance} />
      break
    case 'pedidos':
      content = <MyRequestsPage items={own} team={team} filter={filter} onFilterChange={status => {
        window.location.hash = status === 'Todos' ? 'pedidos' : 'pedidos?estado=' + encodeURIComponent(status)
      }} />
      break
    case 'novo':
      content = <NewRequestPage balance={balance} requests={own} submit={request => {
        addRequest(request)
        window.location.hash = 'pedido/' + request.id
      }} />
      break
    case 'calendario':
      content = <CalendarPage items={items.filter(item => (item.status === 'Aprovado' || item.status === 'Pendente') && canView(item.employee))} team={team} profile={profile} />
      break
    case 'saldo':
      content = <BalancePage approved={approved} team={team} used={used} balance={balance} assigned={team[0].balance} />
      break
    case 'notificacoes':
      content = <NotificationsPage messages={messages} unread={unread} markAllRead={markAllRead} />
      break
    case 'aprovacoes':
      content = canReview && <ApprovalsPage items={review.filter(item => canView(item.employee))} team={team} />
      break
    case 'equipa':
      content = profile === 'admin' && <TeamPage team={team} update={updateEmployee} />
      break
    default:
      if (!detail) break
      content = <RequestDetailsPage
        detail={detail}
        employeeName={team.find(person => person.id === detail.employee)?.name}
        canReview={canReview}
        profile={profile}
        decisionError={decisionError}
        availableDays={availableBalance(detail.employee)}
        onChangeRequest={(status, message, cancellation) => changeRequest(detail, status, message, cancellation)}
      />
  }

  return <AppLayout
    page={page}
    profile={profile}
    unread={unread}
    userName={account.name || account.username}
    userEmail={account.username}
    onLogout={logout}
    onProfileChange={changeProfile}
  >
    {content || <PageHeader
      title="Página indisponível"
      description="Usa o menu para abrir uma página disponível neste perfil."
      action={<a className="button" href="#inicio">Ir para início</a>}
    />}
  </AppLayout>
}

export default App
