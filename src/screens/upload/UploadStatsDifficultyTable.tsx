import { type CSSProperties, useMemo, useState } from 'react'
import { PuzzleCompletionRecord, PuzzleStats } from '../../types/index'
import UploadStatsSection from './UploadStatsSection.tsx'
import {
  DifficultyReportRow,
  StandardDifficultyStatsEntry,
  buildStatsDifficultyColorMap,
  buildDifficultyReportRows,
  formatDate,
  formatExtraMoves,
  formatOptionalDuration,
  formatOptionalMoves,
  formatPercent,
  getStatsDifficultyKey,
} from './uploadUtils.ts'

type SortDirection = 'asc' | 'desc'

type DifficultySortKey =
  | 'difficulty'
  | 'solveCount'
  | 'bestTime'
  | 'bestMoves'
  | 'medianTime'
  | 'medianMoves'
  | 'averageExtraMoves'
  | 'lastCompletedAt'

const DIFFICULTY_COLUMN_HELP = {
  solveCount: 'Alle abgeschlossenen Siege dieser Stufe. Darunter steht die Anzahl ohne Hilfe.',
  bestTime: 'Die schnellste bisher gespeicherte Siegzeit dieser Stufe.',
  bestMoves: 'Die niedrigste Zahl an Netto-Zügen, also reine Puzzle-Züge ohne Zusatzaktionen.',
  medianTime: 'Der mittlere Zeitwert dieser Stufe. Ausreißer zählen dadurch weniger stark als beim Durchschnitt.',
  medianMoves: 'Der mittlere Wert der Netto-Züge dieser Stufe.',
  averageExtraMoves: 'Durchschnittliche Zusatzaktionen: Gesamtaktionen minus Netto-Züge. Nur mit Laufprofilen berechenbar.',
  lastCompletedAt: 'Der zuletzt gespeicherte Sieg dieser Stufe mit Zeit und Netto-Zügen.',
}

interface UploadStatsDifficultyTableProps {
  stats: PuzzleStats | null
  completionHistory: PuzzleCompletionRecord[]
  standardDifficultyStats: StandardDifficultyStatsEntry[]
  onReloadView: () => void
  onBackToStart: () => void
  defaultOpen?: boolean
}

function compareNullableNumbers(left: number | null, right: number | null, direction: SortDirection): number {
  if (left === null && right === null) return 0
  if (left === null) return 1
  if (right === null) return -1
  return direction === 'asc' ? left - right : right - left
}

function compareNullableDates(left: string | null, right: string | null, direction: SortDirection): number {
  if (!left && !right) return 0
  if (!left) return 1
  if (!right) return -1

  const leftValue = Date.parse(left)
  const rightValue = Date.parse(right)
  if (Number.isNaN(leftValue) && Number.isNaN(rightValue)) return 0
  if (Number.isNaN(leftValue)) return 1
  if (Number.isNaN(rightValue)) return -1
  return direction === 'asc' ? leftValue - rightValue : rightValue - leftValue
}

function compareDifficulty(left: DifficultyReportRow, right: DifficultyReportRow, direction: SortDirection): number {
  if (left.option.rows !== right.option.rows) {
    return direction === 'asc'
      ? left.option.rows - right.option.rows
      : right.option.rows - left.option.rows
  }

  return direction === 'asc'
    ? left.option.cols - right.option.cols
    : right.option.cols - left.option.cols
}

const SORT_LABELS: Record<DifficultySortKey, string> = {
  difficulty: 'Stufe',
  solveCount: 'Siege',
  bestTime: 'Bestzeit',
  bestMoves: 'Wenigste Züge',
  medianTime: 'Medianzeit',
  medianMoves: 'Median-Züge',
  averageExtraMoves: 'Zusatzaktionen',
  lastCompletedAt: 'Letzter Sieg',
}

const SORT_OPTIONS = (Object.keys(SORT_LABELS) as DifficultySortKey[]).flatMap(key =>
  (['asc', 'desc'] as const).map(direction => ({ key, direction, value: key + '-' + direction }))
)

function sortDifficultyRows(
  rows: DifficultyReportRow[],
  sortKey: DifficultySortKey,
  direction: SortDirection
): DifficultyReportRow[] {
  return [...rows].sort((left, right) => {
    let result = 0

    switch (sortKey) {
      case 'difficulty':
        result = compareDifficulty(left, right, direction)
        break
      case 'solveCount':
        result = compareNullableNumbers(left.solveCount, right.solveCount, direction)
        break
      case 'bestTime':
        result = compareNullableNumbers(left.bestTime, right.bestTime, direction)
        break
      case 'bestMoves':
        result = compareNullableNumbers(left.bestMoves, right.bestMoves, direction)
        break
      case 'medianTime':
        result = compareNullableNumbers(left.medianTime, right.medianTime, direction)
        break
      case 'medianMoves':
        result = compareNullableNumbers(left.medianMoves, right.medianMoves, direction)
        break
      case 'averageExtraMoves':
        result = compareNullableNumbers(left.averageExtraMoves, right.averageExtraMoves, direction)
        break
      case 'lastCompletedAt':
        result = compareNullableDates(left.lastCompletedAt, right.lastCompletedAt, direction)
        break
      default:
        result = 0
        break
    }

    if (result !== 0) return result
    return compareDifficulty(left, right, 'asc')
  })
}

export default function UploadStatsDifficultyTable({
  stats,
  completionHistory,
  standardDifficultyStats,
  onReloadView,
  onBackToStart,
  defaultOpen = true,
}: UploadStatsDifficultyTableProps) {
  const [sort, setSort] = useState(SORT_OPTIONS[0])

  const difficultyRows = useMemo(
    () => buildDifficultyReportRows(standardDifficultyStats, completionHistory),
    [completionHistory, standardDifficultyStats]
  )

  const sortedRows = useMemo(
    () => sortDifficultyRows(difficultyRows, sort.key, sort.direction),
    [difficultyRows, sort]
  )
  const difficultyColorMap = useMemo(
    () => buildStatsDifficultyColorMap(difficultyRows, true),
    [difficultyRows]
  )

  const solvedDifficultyCount = difficultyRows.filter((row) => row.solveCount > 0).length

  const totalWins = stats?.totalSolved ?? difficultyRows.reduce((total, row) => total + row.solveCount, 0)

  return (
    <UploadStatsSection
      id="stats-report-difficulties"
      kicker="Detailtabelle"
      title="Sortierbarer Vergleich je Schwierigkeit"
      copy="Die Balken zeigen den Anteil an allen Siegen. Zeit und Nettozüge werden getrennt verglichen. Datenqualität bezeichnet den Anteil der Siege mit Laufprofil."
      summaryMeta={<span>{solvedDifficultyCount} von {difficultyRows.length} Stufen gelöst</span>}
      actions={
        <label className="raw-sort">
          <span>Sortieren nach</span>
          <select aria-label="Stufen sortieren" value={sort.value}
            onChange={event => setSort(SORT_OPTIONS[event.currentTarget.selectedIndex])}>
            {SORT_OPTIONS.map(({ key, direction, value }) => (
              <option key={value} value={value}
                aria-label={`${SORT_LABELS[key]} ${direction === 'asc' ? 'aufsteigend' : 'absteigend'}`}>
                {SORT_LABELS[key]} {direction === 'asc' ? '↑' : '↓'}
              </option>
            ))}
          </select>
        </label>
      }
      raw
      collapsible
      defaultOpen={defaultOpen}
      onReloadView={onReloadView}
      onBackToStart={onBackToStart}
    >
      <div className="raw-scroll raw-levels" tabIndex={0} role="region" aria-label="Stufenprofile">
        {sortedRows.map(row => {
          const key = getStatsDifficultyKey(row.option)
          const lastDate = row.lastCompletedAt ? formatDate(row.lastCompletedAt) : null
          const share = totalWins ? Math.min(100, row.solveCount / totalWins * 100) : 0
          return (
            <article key={key} data-unplayed={row.solveCount === 0} style={{ '--level-color': difficultyColorMap.get(key) } as CSSProperties}>
              <h3>{row.option.label} <span>{row.option.rows}×{row.option.cols}</span></h3>
              <div className="raw-wins">
                <div title={DIFFICULTY_COLUMN_HELP.solveCount}>
                  <strong>{row.solveCount} {row.solveCount === 1 ? 'Sieg' : 'Siege'}</strong>
                  <span>{row.solveCount > 0 ? `${row.cleanSolveCount} ohne Hilfe` : 'noch keine Siege'}</span>
                </div>
                <div>
                  <b>{row.profiledSolveCount > 0 ? formatPercent(row.profileCoverage) : '–'}</b>
                  <span>{row.profiledSolveCount > 0 ? 'Datenqualität' : 'kein Laufprofil'}</span>
                </div>
              </div>
              <div className="raw-share" title={`${row.solveCount} von ${totalWins} Siegen`}>
                <span style={{ width: `${share}%` }} />
              </div>
              <table aria-label={`Werte für ${row.option.label}`}>
                <thead><tr><td /><th scope="col">Zeit</th><th scope="col">Züge</th></tr></thead>
                <tbody>
                  <tr>
                    <th scope="row">Bestwert</th>
                    <td title={DIFFICULTY_COLUMN_HELP.bestTime}>{formatOptionalDuration(row.bestTime)}</td>
                    <td title={DIFFICULTY_COLUMN_HELP.bestMoves}>{formatOptionalMoves(row.bestMoves)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Median</th>
                    <td title={DIFFICULTY_COLUMN_HELP.medianTime}>{formatOptionalDuration(row.medianTime)}</td>
                    <td title={DIFFICULTY_COLUMN_HELP.medianMoves}>{formatOptionalMoves(row.medianMoves)}</td>
                  </tr>
                  <tr title={DIFFICULTY_COLUMN_HELP.lastCompletedAt}>
                    <th scope="row">
                      <span>Letzter Sieg</span>
                      <small data-app-tooltip={lastDate ?? undefined}>
                        {lastDate ? (
                          <time dateTime={row.lastCompletedAt ?? undefined}>
                            {lastDate.slice(0, 6)}<span className="raw-date-rest">{lastDate.slice(6)}</span>
                          </time>
                        ) : <span aria-label="noch kein Abschluss">–</span>}
                      </small>
                    </th>
                    <td>{formatOptionalDuration(row.lastTime)}</td>
                    <td>{formatOptionalMoves(row.lastMoves)}</td>
                  </tr>
                  <tr title={DIFFICULTY_COLUMN_HELP.averageExtraMoves}>
                    <th scope="row" colSpan={2}>Zusatzaktionen</th>
                    <td>{formatExtraMoves(row.averageExtraMoves)}</td>
                  </tr>
                </tbody>
              </table>
            </article>
          )
        })}
      </div>
    </UploadStatsSection>
  )
}
