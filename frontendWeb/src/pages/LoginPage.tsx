import { useRef, useState } from 'react'
import { useAuth } from '../auth/authContext'
import logo from '../assets/images/holidays.svg'
import illustration from '../assets/images/ferias.svg'
import lagoon from '../assets/images/lagoa.webp'
import '../assets/styles/login.css'

// Usamos o ano atual no rodapé da página.
const currentYear = new Date().getFullYear()
// Estas condições indicam quando devemos começar com a fotografia fixa.
const staticBackground = '(max-width: 700px), (prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)'
// A linha tracejada e o avião usam o mesmo percurso.
const flightPath = 'M-14 57C66 100 71-3 91 31c16 26-39 35-18 4 25-34 92 66 137-49'

// O estado indica se estamos a verificar a sessão, se já podemos entrar ou se houve um erro.
type LoginPageProps = {
  status?: 'checking' | 'ready' | 'failed'
}

// Esta parte do bilhete mostra a ilustração da viagem e o avião.
function TicketIllustration() {
  return (
    <div className="login-stub" aria-hidden="true">
      <svg className="login-route" viewBox="0 0 225 298" preserveAspectRatio="none" fill="none">
        <g stroke="#128b8e" strokeWidth="1.5" strokeDasharray="4.3 5.3" strokeLinecap="round" opacity=".55">
          <path d={flightPath} />
          <path d="M-19 337c54-154 154-42 227-110q29-26 48-27" />
        </g>
        <circle cx="76" cy="244" r="6.8" stroke="#108c8f" strokeOpacity=".35" strokeWidth="1.4" />
        <circle cx="76" cy="244" r="3" fill="#108c8f" />
        {/* O offsetPath indica ao navegador por onde o avião deve passar. */}
        <g className="login-plane" style={{ offsetPath: `path("${flightPath}")` }}>
          <path fill="#0c6571" d="M-11-2l3-1 3 2 5-1-4-8h3l7 8h4q4 0 4 2t-4 2H6l-7 8h-3l4-8-5-1-3 2-3-1 2-2Z" />
        </g>
      </svg>
      <img className="login-illustration" src={illustration} width="260" height="148" alt="" />
    </div>
  )
}

// Só mostramos o botão de entrada quando o AuthProvider já está disponível.
function LoginAction() {
  // O useAuth permite iniciar sessão, verificar se o pedido está em curso e ler o erro.
  const { login, isLoading, error } = useAuth()

  return (
    <>
      {error && <p className="login-error" role="alert">{error}</p>}
      {/* Desativamos o botão enquanto o utilizador está a ser encaminhado para a Microsoft. */}
      <button className="login-button" type="button" onClick={login} disabled={isLoading} aria-busy={isLoading}>
        {!isLoading && (
          <svg width="19" height="19" viewBox="0 0 21 21" aria-hidden="true">
            <path fill="#f25022" d="M0 0h10v10H0z" />
            <path fill="#7fba00" d="M11 0h10v10H11z" />
            <path fill="#00a4ef" d="M0 11h10v10H0z" />
            <path fill="#ffb900" d="M11 11h10v10H11z" />
          </svg>
        )}
        {/* Os leitores de ecrã anunciam a mudança do texto do botão. */}
        <span aria-live="polite">
          {isLoading ? 'A iniciar sessão…' : 'Entrar com a Microsoft'}
        </span>
      </button>
    </>
  )
}

// Permite consultar as instruções de acesso antes de iniciar sessão.
function LoginHelp() {
  // O useRef permite abrir a janela de ajuda ao clicar no botão.
  const dialog = useRef<HTMLDialogElement>(null)

  return (
    <>
      <button
        className="login-control login-help"
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M9.3 9a2.8 2.8 0 1 1 4.5 2.6C12.6 12.5 12 12.6 12 14m0 3h.01" />
        </svg>
        Ajuda
      </button>

      <dialog className="login-dialog" ref={dialog} aria-labelledby="help-title">
        <h2 id="help-title">Ajuda com o acesso</h2>
        <h3>Que conta devo usar?</h3>
        <p>
          Seleciona a tua conta Microsoft profissional da Liderteam. Se não aparecer na lista,
          escolhe “Utilizar outra conta” e introduz o teu email de trabalho.
        </p>
        <h3>Continuas sem conseguir entrar?</h3>
        <p>
          Confirma que escolheste a conta certa e tenta novamente. Se o problema persistir,
          contacta o suporte informático da Liderteam.
        </p>
        {/* O método dialog fecha a janela sem enviar os dados do formulário. */}
        <form method="dialog">
          <button className="login-button" type="submit">Fechar</button>
        </form>
      </dialog>
    </>
  )
}

// Se a página não receber um estado, apresenta a opção de iniciar sessão.
export default function LoginPage({ status = 'ready' }: LoginPageProps) {
  // O matchMedia verifica o tamanho do ecrã e as preferências de movimento e de dados.
  const [animated, setAnimated] = useState(() => !window.matchMedia(staticBackground).matches)
  // O texto do botão indica se o próximo clique vai parar ou iniciar a animação.
  const motionLabel = animated ? 'Parar animação de fundo' : 'Reproduzir animação de fundo'

  return (
    <div className="login-page">
      {/* Carregamos a imagem animada quando a página está pronta e a animação está ativa. */}
      {animated && status === 'ready' && (
        <img className="login-background" src={lagoon} alt="" fetchPriority="low" />
      )}

      <header className="login-header">
        <div className="login-brand">
          <img src={logo} width="42" height="42" alt="" />
          <span><strong>Liderteam</strong> Holidays</span>
        </div>
        <LoginHelp />
      </header>

      {/* O cartão reúne a ilustração, a mensagem e a opção de entrada. */}
      <main className="login-card" data-status={status}>
        <div className="login-ticket">
          <TicketIllustration />
          <div className="login-details">
            <h1>Iniciar sessão</h1>
            <p className="login-description">
              Acede ao portal de férias com a tua conta profissional da Liderteam.
            </p>

            {/* Enquanto verificamos a sessão, mostramos uma mensagem no lugar do botão. */}
            {status === 'checking' && (
              <p className="login-button" role="status">A verificar a sessão…</p>
            )}
            {/* Se o arranque falhar, o utilizador pode voltar a carregar a aplicação. */}
            {status === 'failed' && (
              <>
                <p className="login-error" role="alert">Não foi possível iniciar a autenticação.</p>
                <a className="login-button" href="/">Tentar novamente</a>
              </>
            )}
            {status === 'ready' && <LoginAction />}

            <p className="login-note">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <rect x="4.5" y="10" width="15" height="11" rx="2.5" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v1.5" />
              </svg>
              Acesso exclusivo a colaboradores
            </p>
          </div>
        </div>
      </main>

      <footer className="login-footer">
        <small>© {currentYear} Liderteam</small>
        {/* O utilizador pode ligar ou desligar a animação sem sair da página. */}
        {status === 'ready' && (
          <button
            type="button"
            className="login-control login-motion"
            aria-label={motionLabel}
            title={motionLabel}
            onClick={() => setAnimated(!animated)}
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              {animated
                ? <path d="M4 3h4v14H4zm8 0h4v14h-4z" />
                : <path d="M5 2.5 17 10 5 17.5z" />}
            </svg>
          </button>
        )}
      </footer>
    </div>
  )
}
