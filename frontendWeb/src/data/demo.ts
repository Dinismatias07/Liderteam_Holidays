import type { Employee, Notice, Request } from '../types/holidays'

export const employees: Employee[] = [
  { id: 'ana', name: 'Ana Martins', manager: 'Rui Lopes', balance: 15, active: true },
  { id: 'joao', name: 'João Costa', manager: 'Rui Lopes', balance: 18, active: true },
  { id: 'ines', name: 'Inês Silva', manager: 'Marta Sousa', balance: 12, active: true },
]
export const requests: Request[] = [
  { id: 'LH-104', employee: 'ana', start: '2026-12-14', end: '2026-12-16', days: 3, status: 'Pendente', note: '', history: ['Pedido submetido.'] },
  { id: 'LH-103', employee: 'ana', start: '2026-12-09', end: '2026-12-11', days: 3, status: 'Aprovado', note: '', history: ['Pedido submetido.', 'Pedido aprovado.'] },
  { id: 'LH-102', employee: 'joao', start: '2026-12-14', end: '2026-12-15', days: 2, status: 'Pendente', note: '', history: ['Pedido submetido.'] },
  { id: 'LH-101', employee: 'ines', start: '2026-12-17', end: '2026-12-18', days: 2, status: 'Aprovado', note: '', history: ['Pedido submetido.', 'Pedido aprovado.'] },
]
export const notices: Notice[] = [
  { id: 'welcome', message: 'O teu pedido de 9 a 11 de dezembro foi aprovado.', read: false },
]
