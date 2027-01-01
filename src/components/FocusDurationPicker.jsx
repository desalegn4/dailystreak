import { useEffect, useRef } from 'react'

// A native scrolling list with snap points; buttons also support keyboard selection.
function Wheel({ label, values, value, onChange }) {
  const ref = useRef(null)
  const current = useRef(value)
  const timer = useRef(null)
  current.current = value
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = values.indexOf(value) * 44
    return () => clearTimeout(timer.current)
    // Position on mount; subsequent changes come from scrolling or selection.
  }, [])
  const select = (next) => {
    current.current = next
    onChange(next)
    if (ref.current) ref.current.scrollTo({ top: values.indexOf(next) * 44, behavior: 'instant' })
  }
  const scroll = () => {
    const el = ref.current
    if (!el) return
    const next = values[Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / 44)))]
    if (next !== current.current) { current.current = next; onChange(next) }
  }
  return <div className="focus-wheel-column">
    <span className="focus-wheel-label">{label}</span>
    <div className="focus-wheel-frame">
      <div className="focus-wheel-highlight" aria-hidden="true" />
      <div className="focus-wheel" ref={ref} onScroll={scroll} role="listbox" aria-label={label}>
        {values.map((n) => <button key={n} type="button" role="option" aria-selected={n === value}
          className={n === value ? 'is-selected' : ''} onClick={() => select(n)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const next = values[Math.max(0, Math.min(values.length - 1, values.indexOf(n) + (e.key === 'ArrowDown' ? 1 : -1)))]
              select(next)
              ref.current?.children[values.indexOf(next)]?.focus({ preventScroll: true })
            }
          }}>{String(n).padStart(2, '0')}</button>)}
      </div>
    </div>
  </div>
}

const hours = Array.from({ length: 13 }, (_, i) => i)
const minutes = Array.from({ length: 12 }, (_, i) => i * 5)

export default function FocusDurationPicker({ value, onChange }) {
  const h = Math.floor(value / 60)
  const m = value % 60
  return <div className="focus-duration-picker">
    <div className="focus-wheel-summary" aria-live="polite">{String(h).padStart(2, '0')}h {String(m).padStart(2, '0')}m</div>
    <div className="focus-wheel-columns">
      <Wheel label="Hours" values={hours} value={h} onChange={(n) => onChange(n === 12 ? 720 : n * 60 + m)} />
      <Wheel key={h === 12 ? 'max' : 'normal'} label="Minutes" values={h === 12 ? [0] : minutes} value={m} onChange={(n) => onChange(h * 60 + n)} />
    </div>
    <p className="focus-wheel-hint">Scroll to choose hours and minutes.</p>
  </div>
}
