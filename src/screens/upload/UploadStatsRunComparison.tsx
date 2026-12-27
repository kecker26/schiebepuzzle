import type {GalleryReplayRequestHandler} from './galleryReplayRequest'
import { useState } from 'react'
import { Clock, Puzzle, Undo2, Zap } from 'lucide-react'
import StatsMotif from './StatsMotif'
import type { PuzzleCompletionRecord as Run, PuzzleStats } from '../../types'
import { formatDifficultyLabel } from '../../utils/puzzleDifficulty'
import { createCropKey, createStartBoardFingerprint } from '../../utils/puzzleEstimates'
import { isSamePuzzleConfig } from '../../utils/puzzleRunComparison'
import type { RunIndex } from './runChartData'
import { formatDate, formatDuration, formatAssistanceModeLabel } from './uploadUtils'
import UploadStatsSection from './UploadStatsSection'

interface Actions {
  replay?:GalleryReplayRequestHandler
  detail?:(id:string)=>void
}
interface Props extends Actions {
  latestCompletion: Run
  completionHistory: Run[]
  gallery: RunIndex
  stats: PuzzleStats | null
  onReloadView: () => void
  onBackToStart: () => void
}

const choices = ['Vorheriger Lauf', 'Rekorde', 'Durchschnitt', 'Letzte 10 Läufe', 'Gleiches Motiv', 'Gleiches Startbrett'] as const
const metrics = [
  ['time', 'Spielzeit', Clock], ['moves', 'Spielzüge', Puzzle],
  ['undoCount', 'Rücknahmen', Undo2], ['suggestedMoveCount', 'Auto-Züge', Zap],
] as const
const aids = [
  ['hintCount', 'Hinweise'], ['suggestedMoveCount', 'Auto-Züge'],
  ['ghostUsageCount', 'Geisterbild'], ['ghostUsageDurationMs', 'Geisterbild in Sek.'],
  ['heatmapUsageCount', 'Heatmap'], ['heatmapUsageDurationMs', 'Heatmap in Sek.'],
] as const
type Metric = typeof metrics[number][0] | typeof aids[number][0]

function value(run: Run, key: Metric) {
  if (key !== 'time' && key !== 'moves' && !run.hasDetailedProfile) return null
  const n = run[key]
  if (n == null) return null
  return key.endsWith('Ms') ? Math.round(n / 100) / 10 : n
}

function mean(rows: Run[], key: Metric) {
  if (!rows.length) return null
  let sum = 0
  for (const row of rows) {
    const n = value(row, key)
    if (n === null) return null
    sum += n
  }
  const scale = key === 'time' ? 1 : 10
  return Math.round(sum * scale / rows.length) / scale
}

function display(n: number | null, key: Metric) {
  return n === null ? 'Keine Daten' : key === 'time' ? formatDuration(n) : n.toLocaleString('de-DE')
}

function difference(n: number, ref: number, key: Metric) {
  if (n === ref) return 'Unverändert'
  const amount = Math.abs(n - ref)
  if (key === 'time') return amount + ' Sek. ' + (n < ref ? 'schneller' : 'langsamer')
  const unit = key === 'moves' ? ' Züge' : key === 'suggestedMoveCount' ? ' Auto-Züge' : ' Rücknahmen'
  const singular = key === 'moves' ? ' Zug' : key === 'suggestedMoveCount' ? ' Auto-Zug' : ' Rücknahme'
  return amount.toLocaleString('de-DE') + (amount === 1 ? singular : unit) + (n < ref ? ' weniger' : ' mehr')
}

function Preview({ run, gallery, title,replay,detail }: Actions & { run: Run; gallery: RunIndex; title: string }) {
  const entry=gallery.get(run.id)
  return <div className="rc-preview">
    <StatsMotif key={run.id} run={run} gallery={gallery} alt={'Motiv · ' + title} />
    <div><b>{title}</b><div>{formatDate(run.completedAt)} Uhr</div>
      <span>{formatDifficultyLabel(run.config)} · {run.hasDetailedProfile ? formatAssistanceModeLabel(run.assistanceMode) : 'Ohne Profil'}</span>
      {entry && <div className="rc-options">
        {detail && <button type="button" onClick={()=>detail(entry.id)}>Laufdetails</button>}
        {entry.replaySetup && (entry.sourceImage || entry.previewImage) && replay && <>
          <button type="button" onClick={()=>replay(entry,'practice')}>Gleiches Brett üben</button>
          <button type="button" onClick={()=>replay(entry,'run')}>Rekord angreifen</button>
        </>}
      </div>}
    </div>
  </div>
}

export default function UploadStatsRunComparison({
  latestCompletion: last, completionHistory, stats, gallery, replay,detail, onReloadView, onBackToStart,
}: Props) {
  const [mode, setMode] = useState<typeof choices[number]>('Vorheriger Lauf')
  const history = completionHistory.filter(r => r.id !== last.id && isSamePuzzleConfig(last.config, r.config))
  const best = stats?.byDifficulty.find(d => isSamePuzzleConfig(last.config, d.config))
  const level = formatDifficultyLabel(last.config)
  const current = gallery.get(last.id)
  const motif = current?.sourceImage || current?.previewImage || last.previewImage
  function sameMotif(r: Run) {
    const other = gallery.get(r.id)
    return Boolean(motif && motif === (other?.sourceImage || other?.previewImage || r.previewImage))
  }
  function sameBoard(r: Run) {
    const other = gallery.get(r.id)
    return current?.replaySetup && other?.replaySetup && sameMotif(r)
      && createCropKey(current) === createCropKey(other)
      && (current.cropTransform?.rotationDeg ?? 0) === (other.cropTransform?.rotationDeg ?? 0)
      && createStartBoardFingerprint(current.replaySetup) === createStartBoardFingerprint(other.replaySetup)
  }
  const records = mode === 'Rekorde'
  const average = mode === 'Durchschnitt' || mode === 'Letzte 10 Läufe'
  const rows = mode === 'Letzte 10 Läufe' ? history.slice(0, 10) : history
  const previous = records || average ? undefined : mode === 'Gleiches Motiv' ? history.find(sameMotif)
    : mode === 'Gleiches Startbrett' ? history.find(sameBoard) : history[0]
  function reference(key: Metric) {
    if (records) return (key === 'time' ? best?.bestTime : best?.bestMoves) ?? null
    if (average) return mean(rows, key)
    return previous ? value(previous, key) : null
  }
  const label = records ? 'Rekord' : average ? 'Durchschnitt' : 'Vorher'
  const time = reference('time')
  const baseline = records ? 'der Bestzeit' : average ? 'dem Durchschnitt' : 'dem vorherigen Lauf'
  const verdict = time === null ? 'Kein Zeitvergleich möglich'
    : last.time === time ? 'Zeit entspricht ' + baseline
    : difference(last.time, time, 'time') + ' als ' + (records ? 'die Bestzeit' : average ? 'der Durchschnitt' : 'im vorherigen Lauf')
  const description = records ? 'Bestzeit und Zugrekord können aus verschiedenen Partien stammen.'
    : average ? rows.length ? 'Durchschnitt der vorherigen Abschlüsse · ' + rows.length + (rows.length === 1 ? ' Lauf' : ' Läufe') : 'Noch kein früherer Abschluss.'
    : !previous ? 'Kein passender früherer Lauf verfügbar.'
    : sameBoard(previous) ? 'Gleiches Motiv, gleicher Zuschnitt und gleiches Startbrett.'
    : sameMotif(previous) ? 'Gleiches Motiv. Startbrett oder Zuschnitt abweichend oder unbekannt.'
    : current?.sourceImage && gallery.get(previous.id)?.sourceImage ? 'Unterschiedliche Motive auf derselben Stufe.'
    : 'Gleiche Stufe. Die Motive lassen sich nicht sicher zuordnen.'
  return <UploadStatsSection id="stats-report-run-comparison" kicker="Laufvergleich"
    title={'Dein letzter Lauf im Vergleich · ' + level}
    copy={'Vergleich mit anderen Abschlüssen auf ' + level + ', einschließlich Läufen mit Spielhilfen.'}
    collapsible defaultOpen onReloadView={onReloadView} onBackToStart={onBackToStart}>
    <div className="run-compare">
      <div className="rc-options" role="group" aria-label="Vergleichsgrundlage">
        {choices.map(choice => <button key={choice} type="button" aria-pressed={mode === choice}
          onClick={() => setMode(choice)}>{choice}</button>)}
      </div>
      <div className="rc-pair">
        <Preview replay={replay} detail={detail} title="Letzter Lauf" run={last} gallery={gallery} />
        {previous ? <Preview replay={replay} detail={detail} title={mode === 'Vorheriger Lauf' ? mode : 'Vorheriger Lauf · ' + mode}
          run={previous} gallery={gallery} /> : <div className="rc-preview"><div><b>{mode} · {level}</b><div>{description}</div></div></div>}
      </div>
      <div className="rc-result" aria-live="polite">
        <b>{verdict}</b>
        {previous && <span>{description}</span>}
      </div>
      {time !== null && <div className="rc-legend"><span>Letzter Lauf</span><span>{average ? 'Durchschnitt' : mode}</span></div>}
      <div className="rc-cards">
        {metrics.map(([key, title, Icon]) => {
          if (records && key !== 'time' && key !== 'moves') return null
          const n = value(last, key)
          const ref = reference(key)
          const max = Math.max(n ?? 0, ref ?? 0, 1)
          return <div className="rc-card" key={key}>
            <b><Icon aria-hidden="true" />{title}</b>
            <div className="rc-values"><strong>{display(n, key)}</strong><span>{label} {display(ref, key)}</span></div>
            {n !== null && ref !== null ? <>
              <div className="rc-bars" aria-hidden="true">
                <i style={{ width: n / max * 100 + '%' }} /><i style={{ width: ref / max * 100 + '%' }} />
              </div>
              <div className={n < ref ? 'rc-good' : n > ref ? 'rc-bad' : ''}>
                {n < ref ? '↓ ' : n > ref ? '↑ ' : '= '}{difference(n, ref, key)}
              </div>
            </> : <span>Kein Vergleich möglich</span>}
          </div>
        })}
      </div>
      {!records && best && <div className="rc-best"><b>Persönliche Rekorde · {level}</b>
        <div>Bestzeit <b>{display(best.bestTime, 'time')}</b>{best.bestTime != null && ' · ' + (last.time - best.bestTime) + ' Sek. Abstand'}</div>
        <div>Zugrekord <b>{display(best.bestMoves, 'moves')}</b>{best.bestMoves != null && ' · ' + (last.moves - best.bestMoves) + ' Züge Abstand'}</div>
      </div>}
      {!records && <details><summary>Alle Spielhilfen vergleichen</summary>
        <table><thead><tr><th>Spielhilfe</th><th>Letzter Lauf</th><th>{average ? 'Durchschnitt' : 'Vorheriger Lauf'}</th></tr></thead>
          <tbody>{aids.map(([key, title]) => <tr key={key}><th>{title}</th>
            <td>{display(value(last, key), key)}</td><td>{display(reference(key), key)}</td></tr>)}</tbody>
        </table>
      </details>}
    </div>
  </UploadStatsSection>
}
