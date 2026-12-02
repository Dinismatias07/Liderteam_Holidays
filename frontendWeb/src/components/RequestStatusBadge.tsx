import type { Request } from '../types/holidays'

export default function RequestStatusBadge({ request }: { request: Request }) {
  return <span className="badge" data-status={request.cancellation ? 'Pendente' : request.status}>
    {request.cancellation ? 'Cancelamento pendente' : request.status}
  </span>
}
