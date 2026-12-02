import type { Employee } from '../types/holidays'
import type { Profile } from '../types/profile'

const demoManager = 'rui lopes'

export function canViewEmployeeRequests(profile: Profile, employeeId: string, team: Employee[]) {
  switch (profile) {
    case 'admin':
      return true
    case 'responsavel':
      return team.some(person =>
        person.id === employeeId && person.manager.trim().toLocaleLowerCase('pt-PT') === demoManager)
    case 'colaborador':
      return employeeId === 'ana'
  }
}
