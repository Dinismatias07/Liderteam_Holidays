import type { Profile } from '../models/Profile'
import { apiRequest, type GetAccessToken } from './apiClient'

// Consulta o perfil da pessoa que iniciou sessão no portal.
export async function getProfile(
  // Esta função permite obter o token da conta Microsoft ativa.
  getAccessToken: GetAccessToken
): Promise<Profile> {

  // Enviamos o pedido para /api/me. A API identifica o utilizador pelo token.
  const response = await apiRequest('/me', getAccessToken)

  // Lemos a resposta em JSON para a App poder usar os dados do perfil.
  return response.json()
}
