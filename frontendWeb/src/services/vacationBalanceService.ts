import type { VacationBalance } from '../models/VacationBalance'
import { ApiError, apiRequest, type GetAccessToken } from './apiClient'

// Consulta o saldo de férias do utilizador que iniciou sessão.
export async function getVacationBalance(
  // O ano indica qual dos saldos do utilizador queremos consultar.
  ano: number,
  getAccessToken: GetAccessToken,
): Promise<VacationBalance | null> {
  try {
    // Enviamos o ano no endereço do pedido. A API identifica o utilizador pelo token.
    const response = await apiRequest(`/me/saldos/${ano}`, getAccessToken)
    // Lemos os dados do saldo que a API devolveu em JSON.
    return response.json()
  } catch (error) {
    // Se a API devolver 404, ainda não existe saldo para esse ano.
    if (error instanceof ApiError && error.status === 404) return null
    // Passamos os outros erros à página para o utilizador poder tentar novamente.
    throw error
  }
}

