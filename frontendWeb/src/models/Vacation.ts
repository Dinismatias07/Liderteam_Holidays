// Guarda o primeiro e o último dia de um período de férias ou de um feriado.
export type Period = { dataInicio: string; dataFim: string }
// O âmbito indica se estamos a consultar a equipa ou toda a organização.
export type Scope = 'equipa' | 'organizacao'
// O calendário também permite ver apenas as férias do utilizador.
export type CalendarScope = 'pessoal' | Scope
// O responsável de cada pessoa permite saber a que equipa pertence.
export type CalendarMember = { id: number; nome: string; responsavelId: number | null }
// Cada pedido do calendário anual inclui o número de dias úteis, se estiver disponível.
export type CalendarRequest = CalendarEntry & { diasUteis: number | null }
// Dados que a API envia para construir o calendário de um ano.
export type CalendarYear = {
  ano: number
  ambito: CalendarScope
  // Pessoas que o utilizador tem permissão para consultar.
  membros: CalendarMember[]
  // Pedidos pendentes e aprovados dessas pessoas.
  ferias: CalendarRequest[]
  // Datas que a API considera dias úteis.
  diasUteis: string[]
  feriados: Holiday[]
  // Indica se a API conseguiu consultar os feriados.
  feriadosDisponiveis: boolean
}
// Um feriado tem um nome, um período e uma indicação de âmbito nacional.
export type Holiday = Period & { nome: string; nacional: boolean }
// O estado 2 identifica um pedido pendente e o estado 3 identifica um pedido aprovado.
export type CalendarEntry = Period & { id: number; colaboradorId: number; nome: string; estado: 2 | 3 }
// A página inicial usa o calendário do mês para mostrar quem está de férias.
export type CalendarMonth = {
  mes: string
  ambito: Scope
  ferias: CalendarEntry[]
  feriados: Holiday[]
  feriadosDisponiveis: boolean
}

// Resultado do cálculo dos dias úteis e dos feriados entre duas datas.
export type Calculation = Period & { diasUteis: number; feriados: Holiday[] }
// O rascunho guarda as datas e uma observação opcional antes da submissão.
export type Draft = Period & { observacao: string | null }
// Ao rever um pedido, consultamos a observação deixada pelo colaborador.
export type RequestDetail = { observacao: string | null }

// Identifica o pedido, o colaborador e as datas das férias.
type TeamPeriod = Period & { id: number; nomeColaborador: string; colaboradorId: number }
// Dados que ajudam o responsável a analisar o pedido de férias.
export type TeamRequest = TeamPeriod & {
  diasUteis: number
  diasDisponiveis: number
  // Colegas com férias aprovadas que coincidem com o período pedido.
  ausenciasDaEquipa: (Period & { nome: string; colaboradorId: number })[]
}
// O cancelamento indica o motivo e o pedido de férias a que se refere.
export type Cancellation = TeamPeriod & { motivo: string; pedidoFeriasId: number }
// O campo kind permite distinguir um pedido de férias de um pedido de cancelamento.
export type Decision = (TeamRequest & { kind: 'vacation' }) | (Cancellation & { kind: 'cancel' })
