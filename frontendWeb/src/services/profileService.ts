import type { Profile } from '../models/Profile'
import { apiRequest, type GetAccessToken } from './apiClient'

// Consultar o perfil do utilizador autenticado
export async function getProfile(
  getAccessToken: GetAccessToken
): Promise<Profile> {

  const response = await apiRequest('/me', getAccessToken)

  return response.json()
}