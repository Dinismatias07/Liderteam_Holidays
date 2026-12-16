import { useState } from 'react'
import { useAuth } from '../auth/authContext'

export default function LoginPage() {
  const { isLoading, isConfigured, error, login } = useAuth()
  const [submitting, setSubmitting] = useState(false)

  async function handleLogin() {
    setSubmitting(true)
    try {
      await login()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-shell">
      <section className="panel login-card" aria-labelledby="login-title">
        <div className="brand login-brand">
          <span className="brand-icon" aria-hidden="true"><span /></span>
          <span className="brand-name">Liderteam<strong>Holidays</strong></span>
        </div>

        <div className="login-copy">
          <h1 id="login-title">Iniciar sessão</h1>
          <p>Acede ao portal de férias com a tua conta Microsoft.</p>
        </div>

        {!isConfigured && (
          <div className="login-notice" role="status">
            <strong>Configuração pendente:</strong> define <code>VITE_AZURE_CLIENT_ID</code> no ficheiro{' '}
            <code>frontendWeb/.env.local</code> com o Client ID da App Registration (SPA) no Microsoft Entra ID.
          </div>
        )}

        {error && <p className="error" role="alert">{error}</p>}

        <button
          type="button"
          className="microsoft-button"
          disabled={isLoading || submitting || !isConfigured}
          onClick={handleLogin}
        >
          <svg className="microsoft-logo" viewBox="0 0 21 21" aria-hidden="true">
            <rect x="1" y="1" width="9" height="9" fill="#f25022" />
            <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
            <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
            <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
          </svg>
          {isLoading ? 'A validar sessão Microsoft...' : submitting ? 'A redirecionar...' : 'Entrar com Microsoft'}
        </button>
      </section>
    </div>
  )
}
