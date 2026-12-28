// Endereço base da API
const apiUrl = import.meta.env.VITE_API_URL?.trim()

// Tipo da função responsável por obter o token
export type GetAccessToken = () => Promise<string>

// Realizar pedidos autenticados à API
export async function apiRequest(
  path: `/${string}`,
  getAccessToken: GetAccessToken,
  options: RequestInit = {},
): Promise<Response> {

  // Validar a configuração da API
  if (!apiUrl) {
    throw new Error('Falta configurar VITE_API_URL.')
  }

  // Obter o token de acesso
  const token = await getAccessToken()

  if (!token.trim()) {
    throw new Error('Token de acesso vazio.')
  }

  // Configurar os cabeçalhos do pedido
  const headers = new Headers(options.headers)

  headers.set('Authorization', `Bearer ${token}`)
  headers.set('Accept', 'application/json')

  // Enviar o pedido à API
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers,
    mode: 'same-origin',
    redirect: 'error',
  })

  // Tratar erros de autenticação
  if (response.status === 401) {
    throw new Error('401 — A API não aceitou a autenticação.')
  }

  // Tratar erros de autorização
  if (response.status === 403) {
    throw new Error('403 — Acesso recusado pela API.')
  }

  // Tratar os restantes erros HTTP
  if (!response.ok) {
    throw new Error(`Erro da API (${response.status}).`)
  }

  return response
}