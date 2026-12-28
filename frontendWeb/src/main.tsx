import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

// Criar a raiz da aplicação
const root = createRoot(document.getElementById('root')!)

// Inicializar a aplicação
async function startApp() {
  root.render(<p role="status">A verificar a sessão…</p>)

  try {
    // Inicializar a autenticação Microsoft
    const { initializeMsal } = await import('./auth/msalConfig')
    await initializeMsal()

    // Carregar o fornecedor de autenticação
    const { default: AuthProvider } = await import('./auth/AuthProvider')

    // Apresentar a aplicação
    root.render(
      <StrictMode>
        <AuthProvider>
          <App />
        </AuthProvider>
      </StrictMode>,
    )
  } catch {
    // Tratar erros de inicialização
    root.render(
      <main>
        <p role="alert">Não foi possível iniciar a autenticação.</p>
        <a href="/">Tentar novamente</a>
      </main>,
    )
  }
}

// Arrancar a aplicação
void startApp()