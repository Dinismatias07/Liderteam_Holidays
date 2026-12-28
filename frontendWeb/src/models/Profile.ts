// Estrutura dos dados do perfil do utilizador
export interface Profile {
  id: number
  nome: string
  email: string
  perfil: number
  dataAdmissao: string
  responsavelAtual: {
    id: number
    nome: string
  } | null
}