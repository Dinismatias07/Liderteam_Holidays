import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './assets/styles/global.css'
import App from './App'
import LoginPage from './pages/LoginPage'

// O React vai apresentar a aplicação dentro do elemento "root" do index.html.
const root = createRoot(document.getElementById('root')!)

// Esta função prepara a sessão Microsoft e inicia a aplicação.
async function startApp() {
  // Enquanto verificamos a sessão, mostramos a página de entrada com os botões de acesso ocultos.
  root.render(<LoginPage status="checking" />)

  try {
    // O initializeMsal prepara a ligação à Microsoft e lê a resposta do início de sessão.
    const { initializeMsal } = await import('./auth/msalConfig')
    await initializeMsal()

    // Só carregamos o AuthProvider quando a MSAL já pode consultar a conta ativa.
    const { default: AuthProvider } = await import('./auth/AuthProvider')

    // O StrictMode ajuda a detetar problemas durante o desenvolvimento.
    // Dentro do AuthProvider, a App pode consultar a sessão através de useAuth().
    root.render(
      <StrictMode>
        <AuthProvider>
          <App />
        </AuthProvider>
      </StrictMode>,
    )
  } catch {
    // Se a autenticação não arrancar, mostramos a opção de tentar novamente.
    root.render(<LoginPage status="failed" />)
  }
}

// Iniciamos a aplicação assim que o navegador carrega este ficheiro.
void startApp()
