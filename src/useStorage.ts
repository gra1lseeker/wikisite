import { useState } from 'react'

export function useStorage<T>(key: string, initialValue: T, isValid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem('kontur:' + key)
      const parsed = raw === null ? undefined : JSON.parse(raw)
      return isValid(parsed) ? parsed : initialValue
    } catch {
      return initialValue
    }
  })
  function update(next: T) {
    localStorage.setItem('kontur:' + key, JSON.stringify(next))
    setValue(next)
  }
  return [value, update] as const
}

export const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string')

export const isTheme = (value: unknown): value is 'dark' | 'light' => value === 'dark' || value === 'light'

export function downloadMarkdown(raw: string, name: string) {
  const url = URL.createObjectURL(new Blob([raw], { type: 'text/markdown;charset=utf-8' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
