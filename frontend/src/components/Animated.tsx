import { useEffect, type ReactNode } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'

const EASE_OUT = [0.22, 1, 0.36, 1] as const

type AnimatedNumberProps = {
  value: number
  format: (value: number) => string
}

/** Counts from the previous value to the new one, always ending on the exact value. */
export function AnimatedNumber({ value, format }: AnimatedNumberProps) {
  const current = useMotionValue(value)
  const text = useTransform(current, format)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (reducedMotion) {
      current.set(value)
      return
    }
    const controls = animate(current, value, { duration: 0.7, ease: EASE_OUT })
    return () => controls.stop()
  }, [current, reducedMotion, value])

  return <motion.span>{text}</motion.span>
}

type ProgressFillProps = {
  percent: number
  className?: string
}

/** Slides the bar in with a transform, so the rounded end keeps its shape. */
export function ProgressFill({ percent, className }: ProgressFillProps) {
  const filled = Math.min(Math.max(percent, 0), 100)
  return (
    <motion.span
      className={className}
      initial={{ x: '-100%' }}
      animate={{ x: `${filled - 100}%` }}
      transition={{ duration: 0.7, ease: EASE_OUT }}
    />
  )
}

type ModalShellProps = {
  onClose: () => void
  children: ReactNode
}

/** Shared modal frame. Render it inside AnimatePresence to get the closing animation. */
export function ModalShell({ onClose, children }: ModalShellProps) {
  return (
    <motion.div
      className="modal-backdrop"
      onMouseDown={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <motion.div
        className="modal"
        onMouseDown={(event) => event.stopPropagation()}
        initial={{ y: 18, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 10, scale: 0.98 }}
        transition={{ duration: 0.22, ease: EASE_OUT }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
