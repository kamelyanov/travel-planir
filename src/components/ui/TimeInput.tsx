import { useEffect, useState, type InputHTMLAttributes } from 'react'
import { parseTimeInput } from '../../lib/timeInput'

interface TimeInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value: string
  onValueChange: (value: string) => void
}

export function TimeInput({
  value,
  onValueChange,
  onFocus,
  onBlur,
  onKeyDown,
  inputMode = 'numeric',
  ...rest
}: TimeInputProps) {
  const [draft, setDraft] = useState(value || '')
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (!isFocused) setDraft(value || '')
  }, [value, isFocused])

  const commit = (raw: string) => {
    if (!raw.trim()) {
      setDraft('')
      if (value) onValueChange('')
      return
    }
    const parsed = parseTimeInput(raw)
    if (!parsed) {
      setDraft(value || '')
      return
    }
    setDraft(parsed)
    if (parsed !== value) onValueChange(parsed)
  }

  return (
    <input
      {...rest}
      type="text"
      inputMode={inputMode}
      autoComplete="off"
      spellCheck={false}
      value={draft}
      onFocus={(event) => {
        setIsFocused(true)
        event.currentTarget.select()
        onFocus?.(event)
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={(event) => {
        setIsFocused(false)
        commit(event.target.value)
        onBlur?.(event)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
        onKeyDown?.(event)
      }}
    />
  )
}
