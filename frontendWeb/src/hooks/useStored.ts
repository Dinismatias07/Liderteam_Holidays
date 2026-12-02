import { useEffect, useState } from 'react'

export default function useStored<T,>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key)
      return saved ? JSON.parse(saved) as T : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* The demo can run in memory. */ }
  }, [key, value])
  return [value, setValue] as const
}
