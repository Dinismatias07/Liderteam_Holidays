import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useAuth } from '../auth/authContext'
import { ApiError, type GetAccessToken } from '../services/apiClient'

// O componente recebe os dados da consulta, o erro e a opção de tentar novamente.
export type Resource<T> = {
  // Enquanto a resposta não chega, data fica com o valor undefined.
  data: T | undefined
  error: string | undefined
  // Permite repetir a consulta sem recarregar a página.
  retry: () => void
}

// A chave identifica a consulta a que pertencem os dados ou o erro.
type Result<T> = { key: string; data?: T; error?: string }

// Mostramos a mensagem da API ou um aviso se não conseguirmos contactar o servidor.
function message(error: unknown) {
  return error instanceof ApiError ? error.message : 'Não foi possível contactar o servidor. Tenta novamente.'
}

// O useResource trata do carregamento dos dados pedidos por um componente.
export function useResource<T>(key: string | null, load: (token: GetAccessToken) => Promise<T>): Resource<T> {
  // O useAuth dá acesso à função que obtém o token da sessão.
  const { getAccessToken } = useAuth()
  // Contamos as tentativas para podermos repetir a mesma consulta.
  const [attempt, setAttempt] = useState(0)
  // Guardamos a última resposta recebida da API.
  const [result, setResult] = useState<Result<T>>()
  // O useRef guarda o pedido em curso entre atualizações do componente.
  const pending = useRef<{ key: string; promise: Promise<T> } | null>(null)
  // Usamos a versão mais recente da função que consulta a API.
  const request = useEffectEvent(() => load(getAccessToken))
  // Juntamos a chave e a tentativa para identificar este pedido.
  const id = key === null ? null : key + ':' + attempt

  // Voltamos a consultar a API quando o identificador muda.
  useEffect(() => {
    // Se a chave for null, não fazemos o pedido.
    if (id === null) {
      pending.current = null
      return
    }
    // A variável active indica se o componente ainda espera esta resposta.
    let active = true
    // Se já pedimos os mesmos dados, aproveitamos o pedido em curso.
    if (pending.current?.key !== id) pending.current = { key: id, promise: request() }
    pending.current.promise.then(
      data => { if (active) setResult({ key: id, data }) },
      error => { if (active) setResult({ key: id, error: message(error) }) },
    )
    // Quando a consulta muda, ignoramos a resposta anterior.
    return () => { active = false }
  }, [id])

  // Só devolvemos os dados que pertencem à consulta atual.
  const current = result?.key === id ? result : undefined
  return { data: current?.data, error: current?.error, retry: () => setAttempt(n => n + 1) }
}

// O useMutation trata das ações que alteram dados na API, como submeter um pedido.
export function useMutation() {
  const { getAccessToken } = useAuth()
  // O formulário usa busy para bloquear os botões e error para mostrar o erro.
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Esta referência permite detetar dois cliques seguidos antes de o botão ficar desativado.
  const running = useRef(false)

  // A função run recebe a ação a executar e dá-lhe acesso ao token.
  async function run(action: (token: GetAccessToken) => Promise<void>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    // Limpamos o erro anterior antes de tentar novamente.
    setError('')
    try {
      await action(getAccessToken)
    } catch (reason) {
      setError(message(reason))
    } finally {
      // No fim, voltamos a permitir o envio, mesmo que a operação tenha falhado.
      running.current = false
      setBusy(false)
    }
  }

  return { run, busy, error }
}
