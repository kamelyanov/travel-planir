import type { ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface CollapsibleProps {
  isOpen: boolean
  children: ReactNode
  duration?: number
  className?: string
}

export function Collapsible({ isOpen, children, duration = 0.18, className = 'overflow-hidden' }: CollapsibleProps) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration }}
          className={className}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
