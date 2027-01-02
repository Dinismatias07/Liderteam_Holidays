// Lemos o endereço base comum a todos os pedidos. Em desenvolvimento usamos /api.
const apiUrl = import.meta.env.VITE_API_URL?.trim()

// Cada serviço passa uma função que devolve o token quando o pedido é feito.
export type GetAccessToken = () => Promise<string>

// O ApiError guarda a mensagem e o código HTTP que a API devolveu.
export class ApiError extends Error {
  // Os serviços usam este código para distinguir os erros, como o 404 de um saldo em falta.
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Os serviços usam esta função para enviar pedidos à API com o token da sessão.
export async function apiRequest(
  // O caminho começa por uma barra, por exemplo "/me".
  path: `/${string}`,
  getAccessToken: GetAccessToken,
  // O serviço pode indicar o método, os cabeçalhos e os dados a enviar.
  options: RequestInit = {},
): Promise<Response> {

  // Sem o endereço base, não sabemos para onde enviar o pedido.
  if (!apiUrl) {
    throw new Error('Falta configurar VITE_API_URL.')
  }

  // Pedimos o token à função fornecida pelo AuthProvider antes de contactar a API.
  const token = await getAccessToken()

  // Interrompemos o pedido se o token estiver vazio ou só tiver espaços.
  if (!token.trim()) {
    throw new Error('Token de acesso vazio.')
  }

  // Criamos uma cópia para manter os cabeçalhos que o serviço já definiu.
  const headers = new Headers(options.headers)

  // O cabeçalho Authorization envia o token que a API usa para validar o acesso.
  headers.set('Authorization', `Bearer ${token}`)
  // O cabeçalho Accept indica que esperamos receber dados em JSON.
  headers.set('Accept', 'application/json')

  // Juntamos o endereço base ao caminho do serviço. Por exemplo, /api e /me formam /api/me.
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers,
    // O navegador só permite pedidos com o mesmo protocolo, domínio e porta da página.
    mode: 'same-origin',
    // Se o servidor pedir um redirecionamento, o navegador interrompe o pedido.
    redirect: 'error',
  })

  // 401 indica que a API não aceitou a autenticação do pedido.
  if (response.status === 401) {
    throw new ApiError(401, 'A sessão expirou. Volta a iniciar sessão.')
  }

  // 403 indica que o utilizador não tem permissão para aceder a este recurso.
  if (response.status === 403) {
    throw new ApiError(403, 'Não tens permissão para esta operação.')
  }

  // Para os restantes erros, procuramos a mensagem que a API enviou.
  if (!response.ok) {
    // Se a resposta não tiver JSON válido, usamos a mensagem de erro da aplicação.
    const problem = await response.json().catch(() => null)
    // Só mostramos o título da API nos erros do cliente sem mensagens de validação por campo.
    const title = typeof problem?.title === 'string' && !problem.errors && response.status < 500
      ? problem.title : null
    // O código 503 indica que o serviço está temporariamente indisponível.
    throw new ApiError(response.status, title || (response.status === 503
      ? 'Serviço temporariamente indisponível. Tenta novamente mais tarde.'
      : 'Não foi possível concluir o pedido. Tenta novamente.'))
  }

  // Cada serviço decide como ler o conteúdo da resposta.
  return response
}
