// Guarda os dados que a API devolve quando consultamos o perfil em /api/me.
export interface Profile {
  // Identificador do utilizador na base de dados da aplicação.
  id: number
  // Usamos o nome e o email para identificar a conta no portal.
  nome: string
  email: string
  // O código 1 identifica um colaborador, o 2 um responsável e o 3 um administrador.
  perfil: number
  // Indica a data de entrada na empresa no formato AAAA-MM-DD.
  dataAdmissao: string
  // Guarda o ID e o nome do responsável atual. Se não houver responsável, recebe null.
  responsavelAtual: {
    id: number
    nome: string
  } | null
}
