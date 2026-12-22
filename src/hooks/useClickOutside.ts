import { useEffect, type RefObject } from 'react'

export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  handler: () => void,
  active = true
): void {
  useEffect(() => {
    if (!active) return
    const handlePointer = (event: MouseEvent | TouchEvent) => {
      const element = ref.current
      if (element && event.target instanceof Node && !element.contains(event.target)) handler()
    }
    document.addEventListener('mousedown', handlePointer)
    document.addEventListener('touchstart', handlePointer)
    return () => {
      document.removeEventListener('mousedown', handlePointer)
      document.removeEventListener('touchstart', handlePointer)
    }
  }, [ref, handler, active])
}
