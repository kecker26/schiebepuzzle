import {
  ArrowRight, ArrowRightLeft, ChevronRight, CircleCheck, CircleHelp, Clock,
  HandHelping, LineChart, RotateCcw, Trophy,
} from 'lucide-react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import type { PuzzleCompletionRecord } from '../../types/index'
import { type DifficultyReportRow, formatTime, getStatsDifficultyKey } from './uploadUtils.ts'

interface OverviewProps {
  rows: DifficultyReportRow[]
  history: PuzzleCompletionRecord[]
  totals: { totalSolved: number; cleanSolvedCount: number; legacySolvedCount: number }
  selectedKey: string | null
  onSelect: (key: string | null) => void
  onHistory: (key: string | null) => void
  onMatrix: () => void
  onAnalysis: () => void
}

function winLabel(count: number) {
  return count === 1 ? '1 Sieg' : `${count} Siege`
}

function AssistanceBar({ total, clean, legacy }: { total: number; clean: number; legacy: number }) {
  const segments = [
    { type: 'clean', label: 'ohne Hilfe', count: clean },
    { type: 'assisted', label: 'mit Hilfe', count: total - clean - legacy },
    { type: 'legacy', label: 'ohne Profil', count: legacy },
  ].filter(segment => segment.count > 0)

  return (
    <div className="level-distribution">
      <div className="level-bar" aria-hidden="true">
        {segments.map(({ type, count }) => (
          <span key={type} data-kind={type} style={{ flex: count }}>
            {count / total >= 0.18 && `${Math.round(count / total * 100)} %`}
          </span>
        ))}
      </div>
      <div className="level-legend">
        {segments.map(({ type, label, count }) => (
          <span key={type}><i data-kind={type} />{count} {label}</span>
        ))}
      </div>
    </div>
  )
}

export default function UploadStatsOverview({
  rows, history, totals, selectedKey, onSelect, onHistory, onMatrix, onAnalysis,
}: OverviewProps) {
  const selected = rows.find(row => getStatsDifficultyKey(row.option) === selectedKey)
  const level = selected?.option
  const key = level ? getStatsDifficultyKey(level) : null
  const latest = key ? history.find(entry => getStatsDifficultyKey(entry.config) === key) : history[0]
  const total = selected?.solveCount ?? totals.totalSolved
  const clean = selected?.cleanSolveCount ?? totals.cleanSolvedCount
  const legacy = selected?.legacySolveCount ?? totals.legacySolvedCount
  const unassisted = latest?.assistanceMode === 'clean' && !latest.hintCount && !latest.suggestedMoveCount
  const StatusIcon = !latest?.hasDetailedProfile ? CircleHelp : unassisted ? CircleCheck : HandHelping

  return (
    <div className="stats-levels">
      <section className="level-comparison" aria-label="Stufenvergleich">
        <div className="level-heading">
          <h3>Stufenvergleich</h3>
          <button type="button" aria-pressed={!level} onClick={() => onSelect(null)}
            data-app-tooltip={level ? 'Filter zurücksetzen und alle Stufen vergleichen' : 'Alle Stufen sind ausgewählt'}>
            <RotateCcw aria-hidden="true" />Alle Stufen
          </button>
        </div>
        <div className="level-columns" aria-hidden="true">
          <span>Stufe</span><span>Siege</span><span>Bestzeit</span><span>Ohne Hilfe</span>
        </div>
        <div className="level-list" role="group" aria-label="Stufe wählen" onKeyDown={handleDirectionalFocusNavigation}>
          {rows.map(row => {
            const { option, solveCount, bestTime, cleanRate, legacySolveCount } = row
            const rowKey = getStatsDifficultyKey(option)
            const best = bestTime !== null && solveCount > 0 ? formatTime(bestTime) : '–'
            const rate = cleanRate === null || legacySolveCount === solveCount ? '–' : `${cleanRate} %`
            return (
              <button type="button" key={rowKey} aria-pressed={key === rowKey} onClick={() => onSelect(rowKey)}
                aria-label={`${option.label}, ${option.rows} mal ${option.cols}, ${winLabel(solveCount)}, Bestzeit ${best}, ohne Hilfe ${rate}`}>
                <span className="level-name">
                  <span className="level-grid" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${option.cols}, 1fr)` }}>
                    {Array.from({ length: option.tileCount }, (_, index) => <i key={index} />)}
                  </span>
                  <span>{option.label}<small>{option.rows} × {option.cols}</small></span>
                </span>
                <span>{solveCount}</span>
                <span>{best}</span>
                <span className="level-rate">
                  <span><i style={{ width: `${cleanRate ?? 0}%` }} /></span>{rate}
                </span>
                <ChevronRight aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <div className="level-links">
          <button type="button" onClick={onAnalysis}>Weitere Auswertungen</button>
          <button type="button" onClick={onMatrix}>Vergleichsmatrix öffnen <ArrowRight aria-hidden="true" /></button>
        </div>
      </section>

      <section className="level-details" aria-live="polite" aria-atomic="true" aria-label="Stufendetails">
        <div>
          <h3>{level?.label ?? 'Alle Stufen'} {level && <small>{level.rows} × {level.cols}</small>}</h3>
          <div className="level-wins"><Trophy aria-hidden="true" />{winLabel(total)}</div>
        </div>
        {total > 0 && <AssistanceBar total={total} clean={clean} legacy={legacy} />}
        <div className="level-latest">
          <h4>Letzter Lauf</h4>
          {latest ? (
            <div>
              <span><Clock aria-hidden="true" />{formatTime(latest.time)}</span>
              <span><ArrowRightLeft aria-hidden="true" />{latest.moves} {latest.moves === 1 ? 'Zug' : 'Züge'}</span>
              <span><StatusIcon aria-hidden="true" />{!latest.hasDetailedProfile ? 'Ohne Profil' : unassisted ? 'Ohne Hilfe' : 'Mit Hilfe'}</span>
            </div>
          ) : <p>{total ? 'Keine Laufdetails vorhanden.' : 'Noch kein Sieg auf dieser Stufe.'}</p>}
        </div>
        <button type="button" disabled={!latest} onClick={() => onHistory(key)}>
          <LineChart aria-hidden="true" />Verlauf für {level?.label ?? 'alle'}
        </button>
      </section>
    </div>
  )
}
