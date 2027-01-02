import type {
  Calculation, CalendarMonth, CalendarScope, CalendarYear, Cancellation, Decision, Draft,
  Period, RequestDetail, Scope, TeamRequest,
} from '../models/Vacation'
import { apiRequest, type GetAccessToken } from './apiClient'

// Os caminhos dos pedidos começam por uma barra e são acrescentados ao endereço da API.
type Path = `/${string}`

// Convertemos os dados em JSON e indicamos à API o formato que estamos a enviar.
function json(body: unknown, method = 'POST'): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

// Esta função serve para os pedidos em que a API devolve dados em JSON.
async function read<T>(path: Path, token: GetAccessToken, options?: RequestInit): Promise<T> {
  // O apiRequest trata da autenticação e verifica se o pedido teve sucesso.
  const response = await apiRequest(path, token, options)
  return response.json()
}

// Consulta as ausências do mês para a página inicial.
export const getMonth = (month: string, scope: Scope, token: GetAccessToken) =>
  read<CalendarMonth>(`/calendario?mes=${month}&ambito=${scope}`, token)

// Carrega os dados do ano usados nas vistas de semana, mês e ano.
export const getCalendarYear = (year: number, scope: CalendarScope, token: GetAccessToken) =>
  read<CalendarYear>(`/calendario/ano?ano=${year}&ambito=${scope}`, token)

// Obtém os detalhes de um pedido a partir do seu identificador.
export const getRequest = (id: number, token: GetAccessToken) =>
  read<RequestDetail>(`/pedidos/${id}`, token)

// Pede à API os dias úteis e os feriados entre as duas datas escolhidas.
export const calculate = (dates: Period, token: GetAccessToken) =>
  read<Calculation>('/pedidos/calculo', token, json(dates))

// Usamos POST para criar um rascunho e PUT para alterar um rascunho que já tem ID.
export const saveDraft = (id: number | undefined, draft: Draft, token: GetAccessToken) =>
  read<{ id: number }>(id ? `/pedidos/${id}` : '/pedidos', token, json(draft, id ? 'PUT' : 'POST'))

// Envia o rascunho guardado para aprovação.
export const submitRequest = (id: number, token: GetAccessToken) =>
  apiRequest(`/pedidos/${id}/submeter`, token, { method: 'POST' })

// Reúne os pedidos que aguardam uma decisão do responsável ou do administrador.
export async function getDecisions(token: GetAccessToken): Promise<Decision[]> {
  // O Promise.all permite consultar as duas listas ao mesmo tempo.
  const [requests, cancellations] = await Promise.all([
    // Nos pedidos de férias, o estado 2 significa pendente.
    read<TeamRequest[]>('/equipa/pedidos?estado=2', token),
    // Nos cancelamentos, o estado pendente tem o código 1.
    read<Cancellation[]>('/equipa/cancelamentos?estado=1', token),
  ])
  // Identificamos o tipo de cada pedido e ordenamos a lista pela data de início.
  return [
    ...requests.map(item => ({ ...item, kind: 'vacation' as const })),
    ...cancellations.map(item => ({ ...item, kind: 'cancel' as const })),
  ].sort((a, b) => a.dataInicio.localeCompare(b.dataInicio))
}

// Envia à API a decisão tomada na página inicial.
export function decide(item: Decision, accept: boolean, motivo: string, token: GetAccessToken) {
  const cancel = item.kind === 'cancel'
  // Podemos aprovar férias, aceitar um cancelamento ou rejeitar qualquer um dos pedidos.
  const action = accept ? (cancel ? 'aceitar' : 'aprovar') : 'rejeitar'
  // Só enviamos o motivo quando o pedido é rejeitado.
  return apiRequest(`/${cancel ? 'cancelamentos' : 'pedidos'}/${item.id}/${action}`, token,
    accept ? { method: 'POST' } : json({ motivo }))
}

