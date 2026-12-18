import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { motionDuration, motionEase, reducedMotion } from '../lib/motion'

export default function Dialog({ open, onClose, title, children, size = 'regular', fullscreen = false, className = '', keepMounted = false }) {
  const closeRef = useRef(null)
  const panelRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    const previousFocus = document.activeElement
    closeRef.current?.focus()
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.()
      if (event.key !== 'Tab') return
      const focusable = panelRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]')
      if (!focusable?.length) {
        event.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
      previousFocus?.focus?.()
    }
  }, [open])

  return (
    <AnimatePresence>
      {(open || keepMounted) && (
        <motion.div style={{ display: open ? 'block' : 'none' }} className={`dialog-scrim ${fullscreen ? 'dialog-fullscreen' : ''}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
          <motion.section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="dialog-title" className={`dialog-panel ${size === 'wide' ? 'dialog-wide' : ''} ${fullscreen ? 'dialog-fullscreen' : ''} ${className}`} initial={{ opacity: 0, y: reducedMotion ? 0 : 20, scale: reducedMotion ? 1 : .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: reducedMotion ? 0 : 14, scale: reducedMotion ? 1 : .98 }} transition={reducedMotion ? { duration: 0 } : { duration: motionDuration.screen, ease: motionEase }}>
            <header className="dialog-header">
              <h2 id="dialog-title" className="font-display">{title}</h2>
              <button ref={closeRef} type="button" className="icon-btn" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
            </header>
            {children}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
