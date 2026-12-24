import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

const PIECES = Array.from({ length: 28 }, (_, index) => index)

export function Confetti() {
  const reduceMotion = useReducedMotion()
  const [visible, setVisible] = useState(!reduceMotion)

  useEffect(() => {
    if (reduceMotion) return
    const timer = window.setTimeout(() => setVisible(false), 2600)
    return () => window.clearTimeout(timer)
  }, [reduceMotion])

  if (!visible) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {PIECES.map((piece) => {
        const left = (piece * 37) % 100
        const delay = (piece % 9) * 0.09
        const hue = (piece * 47) % 360
        const size = 6 + (piece % 4) * 3
        return (
          <span
            key={piece}
            className="absolute top-[-16px] rounded-sm"
            style={{
              left: `${left}%`,
              width: size,
              height: size * 0.6,
              backgroundColor: `hsl(${hue} 85% 62%)`,
              animation: `confetti-fall ${1.8 + (piece % 5) * 0.25}s ${delay}s ease-in forwards`,
            }}
          />
        )
      })}
    </div>
  )
}
