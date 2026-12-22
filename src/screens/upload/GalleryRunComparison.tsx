import type { GalleryChallengeTarget, SolvedGalleryEntry } from '../../types'
import { createCropKey } from '../../utils/puzzleEstimates.ts'
import { ChevronsDown, File, Minus, Timer } from 'lucide-react'
import { formatChallengeMedalLabel, getChallengeMedalEmoji } from '../../utils/galleryChallenge.ts'
import type { RunChoice } from './galleryRunSelection.ts'
import { formatDate, formatTime } from './uploadUtils.ts'

export default function GalleryRunComparison({
  choice,
  records, entries, goal, selection, onChange,
}: {
  entries: SolvedGalleryEntry[]
  goal: GalleryChallengeTarget | null
  selection: { run: string; against: string }
  onChange: (selection: { run: string; against: string }) => void
  choice: RunChoice
  records?: { time: number; moves: number } | null
}) {
  const { target, estimate, best, anchor } = choice
  const fixedGoal = estimate?.medalRulesVersion === 2
  const saved = choice.entries.find(entry => entry.id === selection.run) ?? best ?? (!target ? anchor : null)
  const other = entries.find(entry => entry.id === selection.against && entry.id !== saved?.id)
  const [last, previous] = choice.entries
  const original = fixedGoal ? estimate : target?.id !== saved?.id ? target ?? estimate : null
  const reference = other ?? (selection.against === 'goal' ? goal : original)
  const different = other && saved && (!saved.replaySetup || !other.replaySetup ||
    other.config.rows !== saved.config.rows || other.config.cols !== saved.config.cols ||
    createCropKey(other) !== createCropKey(saved) ||
    other.replaySetup.startBoard.join() !== saved.replaySetup.startBoard.join())
  const options = (runs: SolvedGalleryEntry[]) => runs.map((run, index) => (
    <option key={run.id} value={run.id}>{index + 1} · {formatDate(run.completedAt)} · {run.config.rows}×{run.config.cols} · {formatTime(run.time)} · {run.moves} Netto-Züge</option>
  ))
  const time = reference && saved ? reference.time - saved.time : 0
  const moves = reference && saved ? reference.moves - saved.moves : 0
  const ahead = time >= 0 && moves >= 0 && (time > 0 || moves > 0)
  const medal = saved?.challengeMedal

  return (
    <>
    <div className="run-selects">
      <label>Lauf der Serie
        <select value={saved?.id ?? ''} onChange={event => onChange({ run: event.target.value, against: event.target.value === selection.against ? '' : selection.against })}>
          {!saved && <option value="">Lauf wählen</option>}
          {options(choice.entries)}
        </select>
      </label>
      <label>Vergleichen mit
        <select value={selection.against} onChange={event => onChange({ ...selection, against: event.target.value })}>
          <option value="">{!original ? 'Vergleich wählen' : fixedGoal ? 'Goldziel' : target ? 'Ursprünglicher Referenzlauf' : 'Alter Zielwert'}</option>
          {!fixedGoal && goal && <option value="goal">Aktuelles Goldziel</option>}
          {options(entries.filter(run => run.id !== saved?.id))}
        </select>
      </label>
    </div>
    <div className="run-presets">
      {previous && <button className="run-control" type="button" onClick={() => onChange({ run: last.id, against: previous.id })}>Letzter mit vorherigem Lauf</button>}
      {best && last.id !== best.id && <button className="run-control" type="button" onClick={() => onChange({ run: last.id, against: best.id })}>Letzter mit bestem Medaillenlauf</button>}
      {goal && saved && <button className="run-control" type="button" onClick={() => onChange({ run: saved.id, against: fixedGoal ? '' : 'goal' })}>Mit Goldziel vergleichen</button>}
    </div>
    {different && <p className="run-caption" role="status">Nur eingeschränkt vergleichbar. Raster, Ausschnitt oder Startbrett unterscheiden sich oder sind unvollständig.</p>}
    <table className="run-table" aria-label="Zeit und Netto-Züge im Vergleich">
      <thead><tr><th scope="col">Lauf</th><th scope="col">Zeit</th><th scope="col">Netto-Züge</th></tr></thead>
      <tbody>
        {reference && (
          <tr>
            <th scope="row"><File aria-hidden="true" />{other ? 'Vergleichslauf' : reference === goal || fixedGoal ? 'Goldziel' : target ? 'Referenzlauf' : 'Alter Zielwert'}</th>
            <td>{formatTime(reference.time)}</td><td>{reference.moves}</td>
          </tr>
        )}
        {fixedGoal && records && (
          <tr>
            <th scope="row"><Timer aria-hidden="true" />Persönliche Rekorde</th>
            <td>{formatTime(records.time)}</td><td>{records.moves}</td>
          </tr>
        )}
        {saved && (
          <tr>
            <th scope="row">
              {medal
                ? <span role="img" aria-label={formatChallengeMedalLabel(medal)}>{getChallengeMedalEmoji(medal)}</span>
                : <Timer aria-hidden="true" />}
              {saved === best ? 'Bester Medaillenlauf' : 'Gewählter Lauf'}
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
            {fixedGoal ? 'Löse das Startbrett ohne Spielhilfen für Bronze.' : saved && target ? 'Wähle einen anderen Lauf oder ein Ziel zum Vergleich.' : target ? 'Noch kein Medaillenlauf für diese Vorlage.' : best
              ? 'Die ursprüngliche Vorlage ist nicht mehr verfügbar.'
              : `Gespielt am ${formatDate(anchor.completedAt)} · Keine Vergleichsvorlage`}
          </td></tr>
        )}
      </tbody>
    </table>
    {records && <p className="run-caption">Rekorde für Zeit und Netto-Züge können aus verschiedenen Läufen ohne Spielhilfen stammen.</p>}
    </>
  )
}
