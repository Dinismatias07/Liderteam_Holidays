import { BrowserCacheLocation, PublicClientApplication } from '@azure/msal-browser'
import type { AccountInfo, Configuration, RedirectRequest } from '@azure/msal-browser'

const clientId = (import.meta.env.VITE_AZURE_CLIENT_ID ?? '').trim()
const tenantId = (import.meta.env.VITE_AZURE_TENANT_ID ?? '80c2db6a-965a-4934-9dfc-b2257f475b6a').trim()
const redirectUri = (import.meta.env.VITE_AZURE_REDIRECT_URI ?? '').trim() || window.location.origin
const apiScope = (import.meta.env.VITE_API_SCOPE ?? 'api://6e3fc446-ad33-48e0-9e42-707af8b5f32d/access_as_user').trim()

export const isMsalConfigured = clientId.length > 0

export const msalConfig: Configuration = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri,
    postLogoutRedirectUri: redirectUri,
  },
  cache: {
    cacheLocation: BrowserCacheLocation.LocalStorage,
  },
}

export const loginRequest: RedirectRequest = {
  scopes: apiScope ? ['openid', 'profile', 'email', apiScope] : ['openid', 'profile', 'email'],
  prompt: 'select_account',
}

export const apiScopes = apiScope ? [apiScope] : ['openid', 'profile', 'email']

let msalInstance: PublicClientApplication | null = null
let initPromise: Promise<AccountInfo | null> | null = null

export function getMsalInstance(): PublicClientApplication {
  if (!isMsalConfigured) {
    throw new Error('VITE_AZURE_CLIENT_ID não está configurado.')
  }
  if (!msalInstance) {
    msalInstance = new PublicClientApplication(msalConfig)
  }
  return msalInstance
}

export function initializeMsal(): Promise<AccountInfo | null> {
  if (!isMsalConfigured) {
    return Promise.resolve(null)
  }
  if (!initPromise) {
    initPromise = (async () => {
      const instance = getMsalInstance()
      await instance.initialize()
      const result = await instance.handleRedirectPromise()
      if (result?.account) {
        instance.setActiveAccount(result.account)
        return result.account
      }
      const existing = instance.getActiveAccount() ?? instance.getAllAccounts()[0] ?? null
      if (existing) {
        instance.setActiveAccount(existing)
      }
      return existing
    })()
  }
  return initPromise
}
