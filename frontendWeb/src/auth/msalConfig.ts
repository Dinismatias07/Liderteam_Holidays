import { BrowserCacheLocation, PublicClientApplication } from '@azure/msal-browser'
import type { Configuration, RedirectRequest } from '@azure/msal-browser'

// Configurações do ambiente
const clientId = import.meta.env.VITE_AZURE_CLIENT_ID?.trim()
const tenantId = import.meta.env.VITE_AZURE_TENANT_ID?.trim()
const redirectUri = import.meta.env.VITE_AZURE_REDIRECT_URI?.trim()
const apiScope = import.meta.env.VITE_API_SCOPE?.trim()

// Validar as configurações necessárias
if (!clientId || !tenantId || !redirectUri || !apiScope) {
  throw new Error('Falta configurar a autenticação no .env.local.')
}

// Configuração da autenticação Microsoft
const msalConfig: Configuration = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri,
    postLogoutRedirectUri: redirectUri,
  },
  cache: {
    cacheLocation: BrowserCacheLocation.SessionStorage,
  },
}

// Instância de autenticação
export const msalInstance = new PublicClientApplication(msalConfig)

// Configuração do pedido de login
export const loginRequest: RedirectRequest = {
  scopes: [apiScope],
  prompt: 'select_account',
}

// Inicializar a autenticação
export async function initializeMsal() {
  await msalInstance.initialize()

  const result = await msalInstance.handleRedirectPromise({
    navigateToLoginRequestUrl: false,
  })

  if (result?.account) {
    msalInstance.setActiveAccount(result.account)
  }
}