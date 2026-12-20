import { ChevronsDown, File, Minus, Timer } from 'lucide-react'
import { formatChallengeMedalLabel, getChallengeMedalEmoji } from '../../utils/galleryChallenge.ts'
import type { RunChoice } from './galleryRunSelection.ts'
import { formatDate, formatTime } from './uploadUtils.ts'

export default function GalleryRunComparison({ choice }: { choice: RunChoice }) {
  const { target, estimate, best, anchor } = choice
  const reference = target ?? estimate
  const saved = best ?? (!target ? anchor : null)
  const time = reference && saved ? reference.time - saved.time : 0
  const moves = reference && saved ? reference.moves - saved.moves : 0
  const ahead = time >= 0 && moves >= 0 && (time > 0 || moves > 0)
  const medal = saved?.challengeMedal

  return (
    <table className="run-table" aria-label="Zeit und Netto-Züge im Vergleich">
      <thead><tr><th scope="col">Lauf</th><th scope="col">Zeit</th><th scope="col">Netto-Züge</th></tr></thead>
      <tbody>
        {reference && (
          <tr>
            <th scope="row"><File aria-hidden="true" />{target ? 'Vorlage' : 'Schätzung'}</th>
            <td>{formatTime(reference.time)}</td><td>{reference.moves}</td>
          </tr>
        )}
        {saved && (
          <tr>
            <th scope="row">
              {medal
                ? <span role="img" aria-label={formatChallengeMedalLabel(medal)}>{getChallengeMedalEmoji(medal)}</span>
                : <Timer aria-hidden="true" />}
              {best ? 'Bestwert' : 'Lauf'}
            </th>
            <td>{formatTime(saved.time)}</td><td>{saved.moves}</td>
          </tr>
        )}
        {reference && saved ? (
          <tr className={ahead ? 'run-gain' : 'run-difference'}>
            <th scope="row">
              {ahead ? <ChevronsDown aria-hidden="true" /> : <Minus aria-hidden="true" />}
              {ahead ? 'Vorsprung' : 'Differenz'}
            </th>
            <td>{ahead || !time ? '' : time > 0 ? '−' : '+'}{formatTime(Math.abs(time))}</td>
            <td>{!ahead && moves < 0 ? '+' : ''}{ahead ? moves : -moves}</td>
          </tr>
        ) : (
          <tr><td className="run-note" colSpan={3}>
            {target ? 'Noch kein Medaillenlauf für diese Vorlage.' : best
              ? 'Die ursprüngliche Vorlage ist nicht mehr verfügbar.'
              : `Gespielt am ${formatDate(anchor.completedAt)} · Keine Vergleichsvorlage`}
          </td></tr>
        )}
      </tbody>
    </table>
  )
}
