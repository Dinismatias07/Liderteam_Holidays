import { useState } from 'react'
import { employees, notices, requests } from '../data/demo'
import type { Employee, Request, Status } from '../types/holidays'
import { findOverlap } from '../utils/holidayRules'
import useStored from './useStored'

export default function useHolidayDemo() {
  const [items, setItems] = useStored('lh-demo-requests', requests)
  const [team, setTeam] = useStored('lh-demo-team', employees)
  const [messages, setMessages] = useStored('lh-demo-notices', notices)
  const [decisionError, setDecisionError] = useState('')
  const own = items.filter(item => item.employee === 'ana')
  const approved = own.filter(item => item.status === 'Aprovado')
  const used = approved.reduce((sum, item) => sum + item.days, 0)
  const pending = own.filter(item => item.status === 'Pendente')
  const balance = team[0].balance - used
  const review = items.filter(item => item.status === 'Pendente' || item.cancellation)
  const unread = messages.filter(message => !message.read).length

  function approvedDays(employee: string) {
    return items.filter(item => item.employee === employee && item.status === 'Aprovado')
      .reduce((sum, item) => sum + item.days, 0)
  }

  function availableBalance(employeeId: string) {
    const employee = team.find(person => person.id === employeeId)
    return employee ? employee.balance - approvedDays(employeeId) : undefined
  }

  function notify(message: string) {
    setMessages(current => [{ id: crypto.randomUUID(), message, read: false }, ...current])
  }

  function changeRequest(request: Request, status: Status, message: string, cancellation?: string) {
    setDecisionError('')
    if (request.status === 'Pendente' && status === 'Aprovado') {
      const employee = team.find(person => person.id === request.employee)
      if (!employee?.active) {
        setDecisionError('O colaborador tem de estar ativo para o pedido ser aprovado.')
        return
      }
      if (request.days > (availableBalance(request.employee) ?? 0)) {
        setDecisionError('O colaborador não tem saldo suficiente para este pedido.')
        return
      }
      const approvedRequests = items.filter(item => item.employee === request.employee && item.status === 'Aprovado')
      const conflict = findOverlap(request.start, request.end, approvedRequests)
      if (conflict) {
        setDecisionError('O período sobrepõe-se ao pedido aprovado ' + conflict.id + '.')
        return
      }
    }
    setItems(current => current.map(item => item.id === request.id
      ? { ...item, status, cancellation, history: [...item.history, message] }
      : item))
    if (request.employee === 'ana') notify(message + ' ' + request.id)
  }

  function addRequest(request: Request) {
    setItems(current => [request, ...current])
  }

  function markAllRead() {
    setMessages(current => current.map(message => ({ ...message, read: true })))
  }

  function updateEmployee(person: Employee, adjustment: number) {
    if (person.balance < approvedDays(person.id)) return 'O saldo atribuído tem de cobrir os dias já aprovados.'
    setTeam(current => current.map(employee => employee.id === person.id ? person : employee))
    if (adjustment && person.id === 'ana') notify('O teu saldo de férias foi ajustado em ' + adjustment + ' dias.')
    return undefined
  }

  return {
    items, team, messages, own, approved, used, pending, balance, review, unread,
    decisionError, setDecisionError,
    changeRequest, addRequest, markAllRead, updateEmployee, availableBalance,
  }
}
