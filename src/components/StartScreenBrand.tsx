import { Home, Puzzle } from 'lucide-react'
import AnimatedButton from '../motion/AnimatedButton.tsx'

export default function StartScreenBrand({ onHome }: { onHome?: () => void }) {
  return (
    <header className="start-screen-brand">
      <h1><Puzzle aria-hidden="true" />Schiebepuzzle</h1>
      {onHome && (
        <AnimatedButton
          className="selection-home"
          onClick={onHome}
          aria-label="Zur Startseite wechseln"
          data-app-tooltip="Zur Startseite wechseln und aktuelle Ansicht verlassen."
        >
          <Home aria-hidden="true" />
        </AnimatedButton>
      )}
    </header>
  )
}
