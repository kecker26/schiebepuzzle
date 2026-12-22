import { useMemo, useRef, type KeyboardEvent, type RefObject } from 'react'
import { Crosshair, Play, Trophy } from 'lucide-react'
import type { GalleryChallengeTarget, SolvedGalleryEntry } from '../../types/index.ts'
import { formatChallengeMedalLabel, getChallengeMedalEmoji, getFixedDiamondLimits, getBestChallengeMedal } from '../../utils/galleryChallenge.ts'
import { formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import GalleryStartBoardPreview from './GalleryStartBoardPreview.tsx'
import { canPractice, describeGalleryRun, medalRank, runRecords, type RunChoice } from './galleryRunSelection.ts'
import { formatDate, formatTime } from './uploadUtils.ts'

const filters = [
  { id: 'all', label: 'Alle' },
  { id: 'medals', label: 'Medaillen' },
  { id: 'practice', label: 'Übungen' },
  { id: 'other', label: 'Sonstige ohne Medaille' },
] as const

type RunFilter = typeof filters[number]['id']
const columns = { medal: 'Ergebnis', time: 'Zeit', moves: 'Netto-Züge', date: 'Datum' } as const
type SortKey = keyof typeof columns

function difference(value: number, time = false) {
  return (value > 0 ? '+' : value < 0 ? '−' : '') + (time ? formatTime(Math.abs(value)) : Math.abs(value))
}

export const defaultRunList = {
  filter: 'all' as RunFilter, rules: 'all', sort: 'date' as SortKey, reverse: false,
}

interface GalleryStartStateRunsProps {
  list: typeof defaultRunList
  onListChange: (list: typeof defaultRunList) => void
  entries: SolvedGalleryEntry[]
  choices: RunChoice[]
  all: boolean
  onCompare: (run: SolvedGalleryEntry, button: HTMLButtonElement) => void
  choice: RunChoice
  goal: GalleryChallengeTarget | null
  headingRef: RefObject<HTMLHeadingElement>
  onMedal: (entry: SolvedGalleryEntry) => void
  onPractice: (entry: SolvedGalleryEntry) => void
  onReplay: (entry: SolvedGalleryEntry) => void
  onActionKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void
}

export default function GalleryStartStateRuns({
  list, onListChange, entries, choices, all, onCompare, choice, goal, headingRef, onMedal, onPractice, onReplay, onActionKeyDown,
}: GalleryStartStateRunsProps) {
  const { filter, rules, sort, reverse } = list
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const start = choice.practice
  const scope = all ? entries : choice.entries
  const rows = useMemo(() => {
    const owners = new Map<string, number>()
    choices.forEach((item, index) => {
      for (const entry of item.entries) {
        if (!owners.has(entry.id)) owners.set(entry.id, index)
      }
    })
    return scope.map(run => {
      const index = owners.get(run.id)
      const owner = all && index !== undefined ? choices[index] : choice
      return { ...describeGalleryRun(run, owner), number: index === undefined ? null : index + 1 }
    })
  }, [all, choice, scope, choices])
  const historicalCount = rows.filter(row => row.historical).length
  const currentCount = rows.filter(row => row.run.estimatedChallengeTarget?.medalRulesVersion === 2).length
  const mixed = (historicalCount > 0 && historicalCount < rows.length) || (currentCount > 0 && currentCount < rows.length)
  const eligible = rows.filter(row => !mixed || rules === 'all' || (rules === 'old'
    ? row.historical : rules === 'new' ? row.run.estimatedChallengeTarget?.medalRulesVersion === 2
    : !row.historical && !row.run.estimatedChallengeTarget))
  const matchingRows = {
    all: eligible,
    medals: eligible.filter(row => row.result === 'medals'),
    practice: eligible.filter(row => row.result === 'practice'),
    other: eligible.filter(row => row.result === 'other'),
  }
  const visibleRows = matchingRows[filter].sort(({ run: a }, { run: b }) => {
    const delta = sort === 'medal' ? medalRank(b) - medalRank(a) : sort === 'date'
      ? Date.parse(b.completedAt) - Date.parse(a.completedAt) : a[sort] - b[sort]
    return (reverse ? -delta : delta) || Date.parse(b.completedAt) - Date.parse(a.completedAt)
  })
  const best = getBestChallengeMedal(scope)
  const records = runRecords(scope)
  const diamond = goal && getFixedDiamondLimits(goal)
  const byId = new Map(entries.map(run => [run.id, run]))
  const canReplayMotif = Boolean(choice.anchor.sourceImage ?? choice.anchor.previewImage)

  return (
    <>
      <dl className="run-summary" aria-label="Persönliche Übersicht">
        <div><dt>Beste Medaille</dt><dd>{best ? getChallengeMedalEmoji(best) + ' ' + formatChallengeMedalLabel(best) : '–'}</dd></div>
        <div><dt>Bestzeit</dt><dd>{records ? formatTime(records.time) : '–'}</dd></div>
        <div><dt>Min. Netto-Züge</dt><dd>{records?.moves ?? '–'}</dd></div>
        <div><dt>{all ? 'Motiv gesamt' : 'Auswahl'}</dt>
          <dd><button type="button" className="run-control" onClick={() => {
            resultsHeading.current?.focus({ preventScroll: true })
            resultsHeading.current?.scrollIntoView?.({ block: 'start' })
          }}>{scope.length} {scope.length === 1 ? 'Lauf' : 'Läufe'} ↓</button></dd>
        </div>
      </dl>
      <p className="run-caption">Bestzeit und Zugrekord aus Läufen ohne Spielhilfen{all ? ' über alle Raster' : ''}. {historicalCount > 0 && (historicalCount === rows.length
        ? 'Alle bisherigen Läufe folgen dem alten Medaillensystem.' : `${historicalCount} von ${rows.length} Läufen mit alten Regeln.`)}</p>
      <section className="run-start-state" aria-labelledby="run-start-heading">
        <GalleryStartBoardPreview entry={start ?? choice.anchor} className="run-start-preview" />
        <div className="run-start-info">
          <h4 id="run-start-heading" ref={headingRef} tabIndex={-1}>{start ? 'Startbrett' : 'Gespeicherter Lauf'}</h4>
          <p>{all && start && `Nr. ${choices.indexOf(choice) + 1} · `}{formatDifficultyLabel(choice.anchor.config).replace('x', '×')} · {choice.entries.length} {choice.entries.length === 1 ? 'Lauf' : 'Läufe'}{goal && ' · Aktuelle Ziele'}</p>
          {goal ? (
            <dl className="run-gold-goals" aria-label="Aktuelle Goldziele">
              <div><dt>Max. Zeit für Gold</dt><dd>{formatTime(goal.time)}</dd></div>
              <div><dt>Max. Netto-Züge für Gold</dt><dd>{goal.moves}</dd></div>
            </dl>
          ) : <p>Für diesen Lauf ist kein spielbares Startbrett gespeichert.</p>}
          {diamond && <p>💎 Diamant · Beide Goldziele und höchstens {formatTime(diamond.time)}{diamond.moves !== null && ` oder ${diamond.moves} Netto-Züge`}</p>}
        </div>
        {start && goal ? (
          <div className="run-start-actions" data-gallery-detail-action-group="true">
            <button type="button" className="run-control run-primary"
              onClick={() => onMedal(start)} onKeyDown={onActionKeyDown}>
              <Trophy aria-hidden="true" /><span>Um Medaillen spielen</span>
            </button>
            <button type="button" className="run-control"
              onClick={() => onPractice(start)} onKeyDown={onActionKeyDown}>
              <Crosshair aria-hidden="true" /><span>Dieses Brett üben</span>
            </button>
          </div>
        ) : canReplayMotif && (
          <button type="button" className="run-control run-to-start" onClick={() => onReplay(choice.anchor)}>
            <Play aria-hidden="true" />{choice.anchor.cropTransform ? 'Ausschnitt spielen' : 'Motiv spielen'}
          </button>
        )}
      </section>

      <section className="run-results-list" aria-labelledby="run-results-heading">
        <h4 id="run-results-heading" ref={resultsHeading} tabIndex={-1}>Laufübersicht</h4>
        <div className="run-filters" role="group" aria-label="Läufe filtern" data-gallery-detail-action-group="true">
          {filters.map(({ id, label }) => (
            <button type="button" key={id} className="run-control" aria-pressed={filter === id}
              onClick={() => onListChange({ ...list, filter: id })} onKeyDown={onActionKeyDown}>
              {label} <span>{matchingRows[id].length}</span>
            </button>
          ))}
          {mixed && <select aria-label="Regelwerk" value={rules} onChange={event => onListChange({ ...list, rules: event.target.value })}>
            <option value="all">Alle Regelwerke</option>
            {currentCount > 0 && <option value="new">Aktuelle Regeln</option>}
            {historicalCount + currentCount < rows.length && <option value="none">Ohne Zielangabe</option>}
            {historicalCount > 0 && <option value="old">Altes Medaillensystem</option>}
          </select>}
        </div>
        <div className="run-entry-row run-columns">
          {(Object.keys(columns) as SortKey[]).map(key => (
            <button type="button" key={key} className="run-control" onClick={() => {
              onListChange({ ...list, sort: key, reverse: key === sort && !reverse })
            }}>{columns[key]}{key === sort && ((key === 'date' || key === 'medal') !== reverse ? ' ↓' : ' ↑')}</button>
          ))}
        </div>
        {visibleRows.length ? (
          <ul className="run-entries" aria-label={all ? 'Alle Läufe des Motivs' : start ? 'Läufe des ausgewählten Startbretts' : 'Gespeicherte Laufwerte'}>
            {visibleRows.map(({ run, historical, label, kind, number }) => {
              const target = run.estimatedChallengeTarget ?? (run.challengeTargetId ? byId.get(run.challengeTargetId) : undefined)
              return (
                <li key={run.id}>
                  <details>
                    <summary className="run-entry-row">
                      <strong className="run-entry-result">
                        {run.challengeMedal ? <><span aria-hidden="true">{getChallengeMedalEmoji(run.challengeMedal)}</span>{formatChallengeMedalLabel(run.challengeMedal)}</> : label}
                        {all && <small>{run.config.rows}×{run.config.cols}{number && ` · Nr. ${number}`}</small>}
                        {mixed && historical && <small>Alte Regeln</small>}
                      </strong>
                      <span>{formatTime(run.time)}</span>
                      <span>{run.moves}</span>
                      <span className="run-entry-date">{formatDate(run.completedAt)}</span>
                    </summary>
                    <div className="run-expanded">
                      <p>{formatDifficultyLabel(run.config)} · {formatDate(run.completedAt)} · {kind} · {historical ? 'Altes Medaillensystem' : run.estimatedChallengeTarget ? 'Aktuelle Regeln' : 'Ohne gespeichertes Ziel'}</p>
                      <p>Spielhilfen · {run.assistanceMode === 'auto-assisted' ? 'Auto-Zug' : run.assistanceMode === 'hinted' ? 'Spielhilfe verwendet' : run.hasDetailedProfile ? 'Keine' : 'Unbekannt'}
                        {run.hasDetailedProfile && ` · ${run.actionMoves} Aktionen`}</p>
                      {target && <p>Ziel beim Abschluss · {formatTime(target.time)} und {target.moves} Netto-Züge
                        {' · Abweichung '}{difference(run.time - target.time, true)} / {difference(run.moves - target.moves)} Netto-Züge</p>}
                      <button type="button" className="run-control" onClick={event => onCompare(run, event.currentTarget)}>Lauf vergleichen</button>
                      {canPractice(run) && <button type="button" className="run-control" onClick={() => onPractice(run)}>Brett üben</button>}
                    </div>
                  </details>
                </li>
              )
            })}
          </ul>
        ) : <p role="status">Für diesen Filter sind keine Läufe vorhanden.</p>}
      </section>
    </>
  )
}
