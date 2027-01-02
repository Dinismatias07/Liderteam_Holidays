import { useState } from 'react'
import type { Draft } from '../models/Vacation'
import { saveDraft, submitRequest } from '../services/vacationService'
import { useMutation } from './useResource'

// O formulário da página inicial e o calendário usam esta função para pedir férias.
export function useVacationRequest(onSaved: (message: string) => void) {
  // Guardamos o identificador que a API atribui ao rascunho.
  const [id, setId] = useState<number>()
  // O useMutation indica se o pedido está a ser enviado ou se ocorreu um erro.
  const { busy, run, error } = useMutation()

  // O formulário envia as datas escolhidas e a observação do utilizador.
  function submitDraft(body: Draft) {
    return run(async token => {
      // Criamos o rascunho ou atualizamos o que já existe.
      const draft = await saveDraft(id, body, token)
      // Guardamos o ID antes de submeter para reutilizar o rascunho se o envio falhar.
      setId(draft.id)
      // A API recebe o ID do rascunho que deve seguir para aprovação.
      await submitRequest(draft.id, token)
      // Avisamos a página de que o pedido foi enviado.
      onSaved('Pedido enviado para aprovação.')
    })
  }

  // O formulário usa hasDraft para indicar se já existe um rascunho guardado.
  return { busy, error, submitDraft, hasDraft: id !== undefined }
}
