import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Activity, ChartColumn, ChartLine, Clock, Lightbulb, Maximize2, Minimize2, Puzzle, Star, TrendingUp, Undo2 } from 'lucide-react'
import type { PuzzleCompletionRecord as Run } from '../../types'
import AnimatedDialog from '../../motion/AnimatedDialog'
import { formatChallengeMedalLabel } from '../../utils/galleryChallenge'
import { formatDifficultyLabel } from '../../utils/puzzleDifficulty'
import { decimal, elapsed } from './balanceData'
import { compareRuns, developmentRuns, developmentSummary, insights, metrics, plotData, type Comparison, type Metric } from './developmentData'
import { usedAssistance } from './historyFilters'
import type { RunIndex } from './runChartData'
import StatsMotif from './StatsMotif'
import { formatDate, formatDuration, getStatsDifficultyKey } from './uploadUtils'
import '../../styles/screens/development.css'

interface Props {
  rows: Run[]
  history: Run[]
  gallery: RunIndex
  onOpen: (run: Run) => void
}

function ComparisonCards({ data }: { data: Comparison }) {
  return <div className="dev-cards">
    {([['time', Clock, 'Zeit'], ['moves', Puzzle, 'Spielzüge'], ['undo', Undo2, 'Rücknahmen'],
      ['assisted', Lightbulb, 'Partien mit Hilfen']] as const).map(([key, Icon, title]) => {
      const item = data[key]
      const format = (n: number) => key === 'time' ? elapsed(n) : key === 'assisted' ? n + '/' + data.size : decimal(n)
      const delta = item?.delta ?? 0
      const difference = key === 'time' ? decimal(Math.abs(delta)) + ' Sek.' : decimal(Math.abs(delta))
      const direction = key === 'time' ? (delta < 0 ? ' schneller' : ' langsamer') : (delta < 0 ? ' weniger' : ' mehr')
      return <div key={key}>
        <span><Icon aria-hidden />{title}</span>
        {!item ? <p>Profil unvollständig</p> : <>
          <b className={delta < 0 ? 'pb-better' : delta > 0 ? 'pb-worse' : ''}>
            {!delta ? 'Unverändert' : item.percent === null ? difference + direction
              : (delta < 0 ? '−' : '+') + decimal(Math.abs(item.percent)) + ' %'}
          </b>
          {!!delta && item.percent !== null && <span>{difference}{direction}</span>}
          <small>{format(item.a)} → {format(item.b)}</small>
        </>}
      </div>
    })}
  </div>
}

function RunPreview({ run, gallery }: { run: Run; gallery: RunIndex }) {
  const medal = gallery.get(run.id)?.challengeMedal
  const aids = [['Hinweise', run.hintCount], ['Auto-Züge', run.suggestedMoveCount],
    ['Geisterbild', run.ghostUsageCount], ['Heatmap', run.heatmapUsageCount]]
    .filter(([, n]) => n).map(([name, n]) => name + ' × ' + n)
  return <>
    <StatsMotif run={run} gallery={gallery} thumbnail />
    <div><b>{formatDate(run.completedAt)}</b>
      <div>{formatDuration(run.time)} · {run.moves} Züge</div>
      <div>{medal ? formatChallengeMedalLabel(medal) : gallery.has(run.id) ? 'Keine Medaille' : 'Medaille unbekannt'}</div>
      <div>{!run.hasDetailedProfile ? 'Ohne Laufprofil' : aids.join(' · ') || (usedAssistance(run) ? 'Mit Hilfen' : 'Ohne Hilfen')}</div>
    </div>
  </>
}

function Plot({ runs, metric, gallery, onOpen, line, trend, average, size }: Pick<Props, 'gallery' | 'onOpen'> & {
  runs: Run[]; metric: Metric; line: boolean; trend: boolean; average: boolean; size: number
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<{ run: Run; x: number } | null>(null)
  const plot = useMemo(() => plotData(runs, metric), [runs, metric])
  const n = runs.length
  const x = (i: number) => (i + .5) * 100 / n
  const y = (v: number) => 96 - v * 86 / plot.max
  const format = (v: number) => metric === 'time' ? formatDuration(Math.round(v)) : decimal(v)
  const path = (points: (number | null)[]) => points.map((v, i) =>
    v === null ? '' : (points[i - 1] == null ? 'M' : 'L') + x(i) + ' ' + y(v)).join(' ')
  const boundary = n - size
  const first = n - 2 * size
  useLayoutEffect(() => {
    const el = scroll.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [runs])
  function show(run: Run, button: HTMLButtonElement) {
    const box = button.getBoundingClientRect()
    const rect = scroll.current!.getBoundingClientRect()
    const edge = Math.min(160, rect.width / 2)
    setHover({ run, x: Math.max(edge, Math.min(rect.width - edge, box.left + box.width / 2 - rect.left)) })
  }
  return <div className="dev-plot">
    <div className="dev-scroll" ref={scroll} onScroll={() => setHover(null)}>
      <div className="dev-canvas" style={{ minWidth: n * (metric === 'time' ? 66 : 52) }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {average && plot.average !== null && <path className="dev-mean" d={'M0 ' + y(plot.average) + ' H100'} />}
          {line && <path className="dev-line" d={path(plot.values)} />}
          {trend && n > 1 && <path className="dev-trend" d={path(plot.trend)} />}
        </svg>
        {runs.map((run, i) => {
          const value = plot.values[i]
          const best = value !== null && value === plot.best
          const top = value === null ? 96 : y(value)
          const label = value === null ? '–' : format(value)
          return <button type="button" className="dev-point" key={run.id}
            data-group={i < first ? 'older' : i < boundary ? 'previous' : 'latest'}
            data-divider={size > 0 && i === boundary} data-best={best}
            aria-label={`Lauf ${i + 1} · ${formatDate(run.completedAt)} · ${metrics[metric]} ${value === null ? 'unbekannt' : label}${best ? ' · Bestwert' : ''} · Laufdetails`}
            onMouseEnter={e => show(run, e.currentTarget)} onMouseLeave={() => setHover(null)}
            onFocus={e => show(run, e.currentTarget)} onBlur={() => setHover(null)}
            onClick={() => { setHover(null); onOpen(run) }}>
            <span className="dev-value" style={{ top: top + '%' }}>{best && <Star aria-hidden />}{label}</span>
            {value !== null && <i className={line ? 'dev-dot' : 'dev-bar'} style={{ top: top + '%' }} />}
            <span className="dev-number">{i + 1}</span>
          </button>
        })}
      </div>
    </div>
    {hover && runs.includes(hover.run) && <div className="dev-preview" role="tooltip" style={{ left: hover.x }}>
      <RunPreview run={hover.run} gallery={gallery} />
    </div>}
    <div className="dev-key">
      {first > 0 && size > 0 && <span>Ältere Läufe außerhalb des Vergleichs</span>}
      {size > 0 && <><span data-group="previous">{size === 1 ? 'Vorherige Partie' : 'Vorherige ' + size}</span>
        <span data-group="latest">{size === 1 ? 'Letzte Partie' : 'Letzte ' + size}</span></>}
      {trend && n > 1 && <span className="dev-trend-key">Trend · bis zu 3 Partien</span>}
      {plot.best !== null && <span><Star aria-hidden />Bestwert {format(plot.best)}</span>}
      {average && plot.average !== null && <span className="dev-average">Ø {format(plot.average)}</span>}
      {plot.values.includes(null) && <span>– Wert fehlt</span>}
    </div>
  </div>
}

export default function Development({ rows, history, gallery, onOpen }: Props) {
  const [metric, setMetric] = useState<Metric>('time')
  const [limit, setLimit] = useState(10)
  const [level, setLevel] = useState('')
  const [line, setLine] = useState(false)
  const [trend, setTrend] = useState(true)
  const [average, setAverage] = useState(true)
  const [fullHeight, setFullHeight] = useState(0)
  const full = fullHeight > 0
  const title = useId()
  const expand = useRef<HTMLButtonElement>(null)
  const restore = useRef(false)
  useLayoutEffect(() => {
    if (!full && restore.current) expand.current?.focus({ preventScroll: true })
    restore.current = full
  }, [full])
  const levels = useMemo(() => new Map(rows.map(r => [getStatsDifficultyKey(r.config) as string, formatDifficultyLabel(r.config)])), [rows])
  const selected = levels.has(level) ? level : getStatsDifficultyKey(rows[0].config)
  const runs = useMemo(() => developmentRuns(rows, selected, limit), [rows, selected, limit])
  const data = useMemo(() => compareRuns(runs), [runs])
  const notes = useMemo(() => insights(runs, history, data), [runs, history, data])
  const size = data?.size ?? 0
  const card = <section className="development" aria-labelledby={title}>
    <div className="pb-row">
      <h3 id={title}><TrendingUp aria-hidden />Deine Entwicklung · {levels.get(selected)}</h3>
      <div className="dev-tools">
        <select aria-label="Stufe der Entwicklung" value={selected} onChange={e => setLevel(e.target.value)}>
          {Array.from(levels, ([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select aria-label="Anzahl der Partien" value={limit} onChange={e => setLimit(Number(e.target.value))}>
          {[5,10,20,50,0].map(n => <option key={n} value={n}>{n ? 'Letzte ' + n : 'Alle Partien'}</option>)}
        </select>
        <button ref={expand} type="button" onClick={e => setFullHeight(full ? 0 : e.currentTarget.closest('section')?.offsetHeight || 1)}>
          {full ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}{full ? 'Verkleinern' : 'Vollbild'}
        </button>
      </div>
    </div>
    <div className="dev-summary" role="status">{developmentSummary(data)}</div>
    {data && <p>{size === 1 ? 'Letzte Partie im Vergleich zur vorherigen.' : `Durchschnitt der letzten ${size} Partien im Vergleich zu den ${size} davor.`}
      {' '}{runs.length} Partien im Diagramm · Älteste links, neueste rechts.</p>}
    <div className="pb-row dev-controls">
      <div className="dev-tools" role="group" aria-label="Messwert">
        {(Object.keys(metrics) as Metric[]).map(key => <button type="button" key={key} aria-pressed={metric === key}
          onClick={() => setMetric(key)}>{metrics[key]}</button>)}
      </div>
      <div className="dev-tools">
        <button type="button" aria-pressed={!line} onClick={() => setLine(false)}><ChartColumn aria-hidden />Säulen</button>
        <button type="button" aria-pressed={line} onClick={() => setLine(true)}><ChartLine aria-hidden />Linie</button>
        <button type="button" disabled={!data} aria-pressed={trend} onClick={() => setTrend(!trend)}
          data-app-tooltip="Gleitender Durchschnitt aus bis zu drei aufeinanderfolgenden Partien."><Activity aria-hidden />Trend</button>
        <button type="button" aria-pressed={average} onClick={() => setAverage(!average)}>Ø Durchschnitt</button>
      </div>
    </div>
    <p>{metric === 'pace' ? 'Höhere Werte bedeuten mehr Aktionen pro Minute.' : 'Niedrigere Werte sind besser.'}
      {' '}Wähle einen Lauf für die Details.</p>
    <Plot {...{ runs, metric, gallery, onOpen, line, trend, average, size }} />
    {data && <ComparisonCards data={data} />}
    {notes.length > 0 && <ul className="dev-notes">{notes.map(note => <li key={note}>{note}</li>)}</ul>}
  </section>
  if (!full) return card
  return <>
    <div aria-hidden style={{ height: fullHeight }} />
    <AnimatedDialog overlayClassName="balance-overlay dev-overlay" dialogClassName="puzzle-balance dev-full"
      titleId={title} closeOnEscape trapFocus lockScroll onClose={() => setFullHeight(0)}>
      {card}
    </AnimatedDialog>
  </>
}
