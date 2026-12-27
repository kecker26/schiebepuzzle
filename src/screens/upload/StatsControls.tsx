import type { ReactNode, RefObject } from 'react'
import { ArrowLeft, RotateCcw } from 'lucide-react'

export function StatsHeading({ title, back, backRef, onBack, children, actions }: {
  title: string
  back: string
  backRef: RefObject<HTMLButtonElement>
  onBack: () => void
  children?: ReactNode
  actions?: ReactNode
}) {
  return <div className="stats-heading">
    <button type="button" ref={backRef} className="stats-analysis-back"
      aria-label={back} data-app-tooltip={back} onClick={onBack}><ArrowLeft aria-hidden /></button>
    <div><h2>{title}</h2>{children}</div>
    {actions}
  </div>
}

export function StatsReset({ onReset }: { onReset: () => void }) {
  return <button type="button" className="stats-reset" aria-label="Filter zurücksetzen"
    data-app-tooltip="Filter zurücksetzen" onClick={onReset}>
    <RotateCcw aria-hidden /><span>Filter zurücksetzen</span>
  </button>
}
