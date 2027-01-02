// Dados de cada pedido incluído no saldo de férias.
export interface VacationBalanceRequest {
  // Identifica o pedido de férias na API.
  id: number
  // A API envia as duas datas no formato AAAA-MM-DD.
  dataInicio: string
  dataFim: string
  // Número de dias úteis que o pedido ocupa no saldo.
  diasUteis: number
  // O estado indica se o pedido está pendente ou aprovado.
  estado: number
}

// A API devolve o saldo do utilizador para o ano escolhido.
export interface VacationBalance {
  ano: number
  // Dias de férias atribuídos para este ano.
  diasAtribuidos: number
  // Dias que passaram do ano anterior para este ano.
  diasTransitados: number
  // Total dos ajustes feitos ao saldo.
  diasAjustados: number
  // Dias reservados em pedidos que ainda aguardam uma decisão.
  diasPendentes: number
  // Dias de férias que já foram aprovados.
  diasAprovados: number
  // Dias que o utilizador ainda pode marcar.
  diasDisponiveis: number
  // Indica quando podemos usar os dias do ano de admissão. Se já estiverem disponíveis, recebemos null.
  diasDoAnoDeAdmissaoDisponiveisAPartirDe: string | null
  // Pedidos que o utilizador enviou e que aguardam aprovação.
  pedidosPendentes: VacationBalanceRequest[]
  // Férias aprovadas que começam hoje ou mais tarde.
  proximasFerias: UpcomingVacationRequest[]
}

// Este pedido inclui o número de dias que faltam para as férias começarem.
export interface UpcomingVacationRequest extends VacationBalanceRequest {
  // Esta contagem inclui fins de semana e feriados.
  diasAteInicio: number
}
