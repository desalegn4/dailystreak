import { ArrowRight, Home } from 'lucide-react'

export default function NotFound({ onHome }) {
  return (
    <div className="not-found">
      <span className="not-found-number">404</span>
      <span className="not-found-doodle">✳</span>
      <h1 className="font-display">Looks like you wandered off the path.</h1>
      <p>No worries. Even the best journeys have a wrong turn or two.</p>
      <button className="button-dark" onClick={onHome}><Home size={16} /> Back to your dashboard <ArrowRight size={15} /></button>
    </div>
  )
}
