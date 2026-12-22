import { useEffect, useRef, useState } from 'react'

export function useFlashOnChange<T>(value: T, duration = 1000): boolean {
  const [isFlashing, setIsFlashing] = useState(false)
  const previousRef = useRef(value)

  useEffect(() => {
    if (previousRef.current === value) return
    previousRef.current = value
    setIsFlashing(true)
    const timer = setTimeout(() => setIsFlashing(false), duration)
    return () => clearTimeout(timer)
  }, [value, duration])

  return isFlashing
}
