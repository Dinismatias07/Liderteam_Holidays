export type Status = 'Pendente' | 'Aprovado' | 'Recusado' | 'Cancelado'
export type Request = {
  id: string
  employee: string
  start: string
  end: string
  days: number
  status: Status
  note: string
  cancellation?: string
  history: string[]
}
export type Employee = { id: string; name: string; manager: string; balance: number; active: boolean }
export type Notice = { id: string; message: string; read: boolean }
