import { BrowserCacheLocation, PublicClientApplication } from '@azure/msal-browser'
import type { Configuration, RedirectRequest } from '@azure/msal-browser'

// O Vite fornece estes valores a partir das variáveis de ambiente.
// O trim() remove espaços que possam ter ficado ao copiar os valores.
const clientId = import.meta.env.VITE_AZURE_CLIENT_ID?.trim()
const tenantId = import.meta.env.VITE_AZURE_TENANT_ID?.trim()
const redirectUri = import.meta.env.VITE_AZURE_REDIRECT_URI?.trim()
const apiScope = import.meta.env.VITE_API_SCOPE?.trim()

// Se faltar algum valor, interrompemos o arranque antes de tentar iniciar sessão.
if (!clientId || !tenantId || !redirectUri || !apiScope) {
  throw new Error('Falta configurar a autenticação no .env.local.')
}

// A MSAL é a biblioteca que gere a autenticação com a Microsoft.
const msalConfig: Configuration = {
  auth: {
    // O clientId identifica o frontend e o tenantId identifica a organização.
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    // O utilizador volta ao mesmo endereço depois de entrar ou sair.
    redirectUri,
    postLogoutRedirectUri: redirectUri,
  },
  cache: {
    // A MSAL guarda os dados da sessão neste separador, mesmo ao recarregar a página.
    cacheLocation: BrowserCacheLocation.SessionStorage,
  },
}

// Toda a aplicação usa a mesma instância da MSAL para gerir a sessão.
export const msalInstance = new PublicClientApplication(msalConfig)

// Pedimos permissão para aceder à API em nome do utilizador.
export const loginRequest: RedirectRequest = {
  scopes: [apiScope],
  // A Microsoft mostra as contas disponíveis para o utilizador escolher uma.
  prompt: 'select_account',
}

// O main.tsx chama esta função sempre que a aplicação arranca.
export async function initializeMsal() {
  await msalInstance.initialize()

  // Se acabámos de voltar da Microsoft, processamos a resposta na página atual.
  const result = await msalInstance.handleRedirectPromise({
    // Mantemos o utilizador na página de regresso enquanto a MSAL processa a autenticação.
    navigateToLoginRequestUrl: false,
  })

  // A conta escolhida passa a ser usada nos próximos pedidos de acesso à API.
  if (result?.account) {
    msalInstance.setActiveAccount(result.account)
  }
}
