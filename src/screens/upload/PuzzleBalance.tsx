import Development from './Development'
import type { GalleryReplayRequestHandler } from './galleryReplayRequest'
import { useMemo, useState, type RefObject } from 'react'
import { StatsHeading, StatsReset } from './StatsControls'
import { LayoutGrid, ArrowRight, CalendarDays, ChevronRight, Clock, Flame, Ghost,
  Lightbulb, List, Puzzle, Timer, Trophy, X, Zap } from 'lucide-react'
import type { PuzzleCompletionRecord as Run } from '../../types'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty'
import SpringNumber from '../../motion/SpringNumber'
import AnimatedDialog from '../../motion/AnimatedDialog'
import { formatDate, getStatsDifficultyKey } from './uploadUtils'
import type { RunIndex } from './runChartData'
import StatsMotif from './StatsMotif'
import { usedAssistance } from './historyFilters'
import { allRuns, decimal, elapsed, periods, selectBalance, total, type BalanceFilter } from './balanceData'
import '../../styles/screens/puzzle-balance.css'

interface Props {
  history: Run[]
  gallery: RunIndex
  totalSolved?: number
  filter: BalanceFilter
  onFilter: (filter: BalanceFilter) => void
  backRef: RefObject<HTMLButtonElement>
  onBack: () => void
  replay?: GalleryReplayRequestHandler
  transfer?: () => void
  onCharts: () => void
}

type Selection = { title: string; runs: Run[] }
type Open = (title: string, runs: Run[]) => void
const assistance = (r: Run) => !r.hasDetailedProfile ? 'Ohne Profil'
  : usedAssistance(r) ? 'Mit Hilfen' : 'Ohne Hilfen'

function timedAid(rows: Run[], kind: 'ghost' | 'heatmap') {
  const count = `${kind}UsageCount` as const
  const ms = `${kind}UsageDurationMs` as const
  if (!rows.length || rows.some(r => r[count] == null)) return 'Keine Daten'
  const n = total(rows, r => r[count]!)
  if (!n || rows.some(r => r[count] && r[ms] == null)) return n + ' ×'
  return n + ' × · ' + elapsed(total(rows, r => r[ms] ?? 0) / 1000)
}

function BalanceDialog({ selection, gallery, close }: { selection: Selection; gallery: RunIndex; close: () => void }) {
  const [limit, setLimit] = useState(20)
  const { runs, title } = selection
  return <AnimatedDialog overlayClassName="balance-overlay" dialogClassName="balance-dialog"
    titleId="balance-title" closeOnEscape closeOnOverlayClick restoreFocus trapFocus lockScroll onClose={close}>
    <div className="pb-row"><h2 id="balance-title">{title}</h2>
      <button type="button" aria-label="Schließen" onClick={close}><X /></button>
    </div>
    {runs.slice(0, limit).map(r => <details key={r.id} open={runs.length === 1}>
      <summary><StatsMotif run={r} gallery={gallery} thumbnail /><span><b>{formatDifficultyLabel(r.config)} · {elapsed(r.time)} · {r.moves} Züge</b>
        <span>{formatDate(r.completedAt)} · {assistance(r)}</span></span><ChevronRight /></summary>
      {r.hasDetailedProfile ? <dl>
        <dt>Aktionen</dt><dd>{r.actionMoves}</dd><dt>Rücknahmen</dt><dd>{r.undoCount}</dd>
        <dt>Wiederholungen</dt><dd>{r.redoCount}</dd><dt>Zusatzaktionen</dt><dd>{Math.max(0,r.actionMoves-r.moves)}</dd>
        <dt>Hinweise</dt><dd>{r.hintCount}</dd><dt>Auto-Züge</dt><dd>{r.suggestedMoveCount}</dd>
        <dt>Geisterbild</dt><dd>{timedAid([r], 'ghost')}</dd><dt>Heatmap</dt><dd>{timedAid([r], 'heatmap')}</dd>
      </dl> : <p>Für diesen Lauf wurden keine Detailwerte gespeichert.</p>}
    </details>)}
    {runs.length > limit && <button type="button" onClick={() => setLimit(limit + 20)}>Weitere Partien anzeigen</button>}
  </AnimatedDialog>
}

function PlayStyle({ groups, open }: { groups: Selection[]; open: Open }) {
  const count = groups.reduce((s, g) => s + g.runs.length, 0)
  const share = (g: Selection) => g.runs.length / count * 100
  return <section><h3>Deine Spielweise</h3>
    <div className="pb-style">
      <div className="pb-ring">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {groups.map((g, i) => g.runs.length > 0 && <circle key={g.title} data-part={i} cx="50" cy="50" r="42"
            pathLength="100" strokeDasharray={share(g) + ' 100'}
            strokeDashoffset={-groups.slice(0, i).reduce((s, item) => s + share(item), 0)}
            onClick={() => open(g.title, g.runs)} />)}
        </svg>
        <b>{groups[2].runs.length === count ? '–' : Math.round(share(groups[0])) + ' %'}</b>
      </div>
      <div><p>Anteil nachweislich ohne Hilfen gelöster Puzzle</p>
        {groups.map((g, i) => (i < 2 || g.runs.length > 0) && <button type="button" key={g.title}
          className="pb-link" disabled={!g.runs.length} onClick={() => open(g.title, g.runs)}>
          <i data-part={i} />{g.title}<b>{g.runs.length}</b><ChevronRight />
        </button>)}
      </div>
    </div>
  </section>
}

export default function PuzzleBalance({ replay, transfer, history, gallery, totalSolved, filter, onFilter, backRef, onBack, onCharts }: Props) {
  const [selection, setSelection] = useState<Selection | null>(null)
  const open: Open = (title, runs) => setSelection({ title, runs })
  const { rows, profiled, unassisted, assisted, legacy, activeDays } = useMemo(
    () => selectBalance(history, filter), [history, filter])
  const summaries = [
    ['Gelöste Puzzle', Trophy, rows.length], ['Gesamtspielzeit', Clock, total(rows, r => r.time)],
    ['Spielzüge', Puzzle, total(rows, r => r.moves)], ['Aktive Tage', CalendarDays, activeDays],
  ] as const
  const aids = [
    ['Hinweise', Lightbulb, profiled.length ? total(profiled, r => r.hintCount) : 'Keine Daten'],
    ['Auto-Züge', Zap, profiled.length ? total(profiled, r => r.suggestedMoveCount) : 'Keine Daten'],
    ['Geisterbild', Ghost, timedAid(profiled, 'ghost')], ['Heatmap', Flame, timedAid(profiled, 'heatmap')],
  ] as const
  const records = [['Schnellstes Puzzle', Timer, 'time'], ['Wenigste Spielzüge', Puzzle, 'moves']] as const
  const options = new Map(DIFFICULTY_OPTIONS.map(o => [getStatsDifficultyKey(o), formatDifficultyLabel(o)]))
  for (const { config } of history) {
    const key = getStatsDifficultyKey(config)
    if (!options.has(key)) options.set(key, formatDifficultyLabel(config))
  }
  return <div className="puzzle-balance">
    <StatsHeading title="Deine Puzzle-Bilanz" back="Zurück zum Stufenvergleich" backRef={backRef} onBack={onBack}
      actions={<button type="button" disabled={!rows.length} onClick={() => open('Ausgewählte Partien', rows)}
        aria-label="Partien ansehen" data-app-tooltip="Partien ansehen"><List aria-hidden /><span>Partien ansehen</span></button>}>
      {rows.length > 0 && <p>Zuletzt gelöst am {formatDate(rows[0].completedAt)} Uhr · {formatDifficultyLabel(rows[0].config)}</p>}
      {totalSolved != null && totalSolved > history.length && <p>Für {history.length} von {totalSolved} Siegen sind Einzelläufe gespeichert. Die Bilanz berücksichtigt diese Einzelläufe.</p>}
    </StatsHeading>
    <div className="pb-filters stats-filters">
      <label className="stats-field"><LayoutGrid aria-hidden />
      <select aria-label="Schwierigkeitsstufe" data-filtered={!!filter.level} value={filter.level} onChange={e => onFilter({ ...filter, level: e.target.value })}>
        <option value="">Alle Stufen</option>
        {[...options].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      </label>
      <div className="pb-switch" role="group" aria-label="Zeitraum">
        <CalendarDays aria-hidden />
        {periods.map(period => <button type="button" key={period} aria-pressed={filter.period === period}
          onClick={() => onFilter({ ...filter, period })}>{period}</button>)}
      </div>
      <div className="pb-switch" role="group" aria-label="Laufart">
        <Lightbulb aria-hidden />
        {[false, true].map(clean => <button type="button" key={String(clean)} aria-pressed={filter.clean === clean}
          onClick={() => onFilter({ ...filter, clean })}>{clean ? 'Ohne Hilfen' : 'Alle Läufe'}</button>)}
      </div>
      {(filter.level || filter.clean || filter.period !== allRuns.period) && <StatsReset onReset={() => onFilter(allRuns)} />}
    </div>
    <span className="visually-hidden" role="status">{rows.length} passende Partien</span>
    {!rows.length ? <section><h3>Keine passenden Partien</h3>
    </section> : <>
      <div className="stats-visual-kpi-grid">
        {summaries.map(([label, Icon, value], i) => <section key={label}>
          <div className="pb-label"><Icon />{label}</div>
          <strong><SpringNumber value={value} formatter={i === 1 ? elapsed : undefined} durationMs={350} /></strong>
        </section>)}
      </div>
      <div className="pb-pair">
        {records.map(([title, Icon, key]) => {
          const best = rows.reduce((a, b) => a[key] <= b[key] ? a : b)
          const entry = gallery.get(best.id)
          return <section key={title} className="pb-record"><StatsMotif key={best.id} run={best} gallery={gallery} />
            <div><h3 className="pb-label"><Icon />{title}</h3>
              <strong>{key === 'time' ? elapsed(best.time) : decimal(best.moves) + (best.moves === 1 ? ' Zug' : ' Züge')}</strong>
              <p>{formatDifficultyLabel(best.config)} · {assistance(best)}</p><p>{formatDate(best.completedAt)} Uhr</p>
              <button type="button" className="pb-link" onClick={() => open(title, [best])}>Laufdetails ansehen <ChevronRight /></button>
              {entry?.replaySetup && replay && (entry.sourceImage || entry.previewImage) && <div className="player-row">
                <button className="pb-link" onClick={()=>replay(entry,'practice')}>Gleiches Brett üben</button>
                <button className="pb-link" onClick={()=>replay(entry,'run')}>Rekord angreifen</button>
              </div>}
            </div>
          </section>
        })}
      </div>
      <div className="pb-pair">
        <PlayStyle open={open} groups={[{ title: 'Ohne Hilfen', runs: unassisted }, { title: 'Mit Hilfen', runs: assisted },
          { title: 'Ohne Profil', runs: legacy }]} />
        <section><h3>Verwendete Spielhilfen</h3>
          <div className="pb-aids">{aids.map(([label, Icon, value]) => <div key={label}>
            <div className="pb-label"><Icon />{label}</div><b>{value}</b>
          </div>)}</div>
          {legacy.length > 0 && <p>Hilfswerte aus {profiled.length} von {rows.length} Partien mit Profil.</p>}
        </section>
      </div>
      <section><h3>Durchschnitt pro Puzzle</h3>
        <div className="pb-averages">
          <div>Lösungszeit<b>{elapsed(total(rows, r => r.time) / rows.length)}</b></div>
          <div>Spielzüge<b>{decimal(total(rows, r => r.moves) / rows.length)}</b></div>
          <div>Rücknahmen<b>{profiled.length ? decimal(total(profiled, r => r.undoCount) / profiled.length) : 'Keine Daten'}</b></div>
          <div>Aktionen<b>{profiled.length ? decimal(total(profiled, r => r.actionMoves) / profiled.length) : 'Keine Daten'}</b></div>
        </div>
        <p>Aktionen umfassen Spielzüge und zusätzliche Bedienaktionen wie Rücknahmen.
          {legacy.length > 0 && ' Rücknahmen und Aktionen beziehen sich nur auf Partien mit Profil.'}</p>
      </section>
      <Development rows={rows} history={history} gallery={gallery} onOpen={run => open('Laufdetails', [run])} />
    </>}
    <div className="pb-row"><p>Die Filter gelten für diese Bilanz.</p>
      {transfer && <button type="button" className="pb-next" onClick={transfer}>Auswahl für Diagramme übernehmen <ArrowRight /></button>}
      <button type="button" className="pb-next" onClick={onCharts}>Diagramme und Verteilungen · Gesamt <ArrowRight /></button>
    </div>
    {selection && <BalanceDialog selection={selection} gallery={gallery} close={() => setSelection(null)} />}
  </div>
}
