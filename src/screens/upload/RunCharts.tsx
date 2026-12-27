import { useState, type CSSProperties } from 'react'
import { CalendarDays, ChartColumn, Crosshair, Images, LineChart as LineIcon, Medal, Puzzle, TrendingUp, Trophy } from 'lucide-react'
import { CartesianGrid, LineChart, Line, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, XAxis, YAxis } from 'recharts'
import type { PuzzleCompletionRecord as Run, ChallengeMedal } from '../../types'
import { formatChallengeMedalLabel, getChallengeMedalEmoji } from '../../utils/galleryChallenge'
import { formatDifficultyLabel } from '../../utils/puzzleDifficulty'
import { formatDate, formatTime, getStatsDifficultyKey } from './uploadUtils'
import { compareGroups, formatted, groupTags, measure, metrics, middle, monday, shiftDay, type Metric, type RunIndex } from './runChartData'

export const charts = [
  ['Verlauf', LineIcon], ['Verteilung', ChartColumn], ['Fortschritt', TrendingUp],
  ['Effizienz', Crosshair], ['Spielweise', Puzzle], ['Aktivität', CalendarDays],
  ['Rekorde', Trophy], ['Medaillen', Medal], ['Motive', Images],
] as const
export type ChartName = typeof charts[number][0]

interface Props {
  chart: ChartName
  rows: Run[]
  gallery: RunIndex
  colors: Map<string, string>
  metric: Metric
  single: boolean
  inspect: (runs: Run[]) => void
}

const keys = Object.keys(metrics) as Metric[]
const awards: ChallengeMedal[] = ['bronze', 'silver', 'gold', 'diamond']
const dateLabel = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })
const short = (r: Run) => formatDate(r.completedAt) + ' · ' + formatDifficultyLabel(r.config) + ' · ' + formatTime(r.time) + ' · ' + r.moves + ' Züge'

export function RunInspector({ rows, gallery, close }: { rows: Run[], gallery: RunIndex, close: () => void }) {
  const [page, setPage] = useState(0)
  const r = rows[page]
  const medal = gallery.get(r.id)?.challengeMedal
  return <div className="run-inspector">
    {r.previewImage && <img alt="" src={r.previewImage} />}
    <div aria-live="polite">
      <strong>{short(r)} {medal && getChallengeMedalEmoji(medal)}</strong>
      <div>{r.hasDetailedProfile ? [r.actionMoves + ' Aktionen', measure(r, 'corrections') + ' Zusatzaktionen',
        r.hintCount + ' Hinweise', r.suggestedMoveCount + ' Auto-Züge', (r.ghostUsageCount ?? 0) + '× Geisterbild',
        (r.heatmapUsageCount ?? 0) + '× Heatmap'].join(' · ') : 'Ohne Laufprofil'}</div>
    </div>
    {rows.length > 1 && <>
      <button aria-label="Vorheriger Lauf" disabled={!page} onClick={() => setPage(page - 1)}>‹</button>
      {page + 1}/{rows.length}
      <button aria-label="Nächster Lauf" disabled={page === rows.length - 1} onClick={() => setPage(page + 1)}>›</button>
    </>}
    <button onClick={close}>Schließen</button>
  </div>
}

interface BarItem { name: string, value: number, label: string, group: Run[], rising?: boolean }
function Bars({ items, max, inspect }: { items: BarItem[], max?: number, inspect: Props['inspect'] }) {
  const scale = max ?? Math.max(0, ...items.map(item => item.value))
  return <div className="run-chart-bars">{items.map(item =>
    <button key={item.name} disabled={!item.group.length} onClick={() => inspect(item.group)} data-rising={item.rising}>
      <strong>{item.name}</strong><span><i style={{ width: (scale ? item.value / scale * 100 : 0) + '%' }} /></span>
      <b>{item.label}</b>
    </button>)}</div>
}

function CalendarChart({ rows, gallery, inspect, chart, colors }: Props) {
  const [offset, setOffset] = useState(0)
  const [value, setValue] = useState('Siege')
  const valid = rows.filter(r => Number.isFinite(Date.parse(r.completedAt)))
  if (!valid.length) return <p>Keine gültigen Abschlussdaten vorhanden.</p>
  const last = monday(new Date(valid[valid.length - 1].completedAt))
  const earliest = new Date(valid[0].completedAt)
  const first = shiftDay(last, -77 - offset * 84)
  const end = shiftDay(first, 84)
  const groups: Run[][] = Array.from({ length: 84 }, () => [])
  const days = new Map(groups.map((group, i) => [shiftDay(first, i).toDateString(), group]))
  for (const r of valid) days.get(new Date(r.completedAt).toDateString())?.push(r)
  const activity = chart === 'Aktivität'
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const runs = groups.slice(i * 7, i * 7 + 7).flat()
    const counts = awards.map(m => runs.filter(r => gallery.get(r.id)?.challengeMedal === m))
    return { counts, total: counts.flat().length, date: dateLabel(shiftDay(first, i * 7)) }
  })
  const cells = groups.map(runs => {
    const group = value === 'Medaillen' ? runs.filter(r => gallery.get(r.id)?.challengeMedal) : runs
    const levels = new Map<string, { label: string, amount: number }>()
    let amount = 0
    for (const run of group) {
      const key = getStatsDifficultyKey(run.config)
      const level = levels.get(key) ?? { label: formatDifficultyLabel(run.config), amount: 0 }
      const weight = value === 'Spielzeit' ? run.time : 1
      level.amount += weight
      amount += weight
      levels.set(key, level)
    }
    return { group, amount, levels: [...levels].sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true })) }
  })
  const peak = Math.max(1, ...cells.map(cell => cell.amount))
  const display = (amount: number) => value === 'Spielzeit' ? formatTime(amount) : String(amount)
  const max = Math.max(1, ...weeks.map(week => week.total))
  const total = weeks.reduce((sum, week) => sum + week.total, 0)
  return <>
    <div className="chart-options">
      <button disabled={first <= earliest} aria-label="Vorherige zwölf Wochen" onClick={() => { inspect([]); setOffset(offset + 1) }}>‹</button>
      <b>{dateLabel(first)} – {dateLabel(shiftDay(end, -1))}</b>
      <button disabled={!offset} aria-label="Nächste zwölf Wochen" onClick={() => { inspect([]); setOffset(offset - 1) }}>›</button>
      {activity ? <select aria-label="Kalenderwert" value={value} onChange={e => { inspect([]); setValue(e.target.value) }}>
        <option>Siege</option><option>Spielzeit</option><option>Medaillen</option>
      </select> : awards.map(m => <span key={m}>{getChallengeMedalEmoji(m)} {formatChallengeMedalLabel(m)}</span>)}
    </div>
    <div className="run-calendar-scroll">
      {activity ? <div className="run-calendar">
        <span />{weeks.map(week => <span key={week.date}>{week.date.slice(0, 6)}</span>)}
        {['Mo','Di','Mi','Do','Fr','Sa','So'].map((day, d) => <div key={day} className="run-weekday">
          <span>{day}</span>{weeks.map((week, w) => {
            const i = w * 7 + d
            const { amount, group, levels } = cells[i]
            const label = [dateLabel(shiftDay(first, i)), value + ' ' + display(amount),
              ...levels.map(([, level]) => level.label + ': ' + display(level.amount))].join(' · ')
            return <button key={week.date} style={{ '--density': amount / peak } as CSSProperties}
              disabled={!group.length} aria-label={label} data-app-tooltip={label} onClick={() => inspect(group)}>
              {group.length > 0 && <>
                <span className="calendar-levels" aria-hidden="true">
                  {levels.map(([key, level]) => <i key={key} style={{
                    '--level-color': colors.get(key) ?? 'var(--trend-color)', flexGrow: amount ? level.amount : 1,
                  } as CSSProperties} />)}
                </span>
                <span className="calendar-value">{display(amount)}</span>
              </>}
            </button>
          })}
        </div>)}
      </div> : <div className="run-medal-weeks">{weeks.map(week => <div key={week.date}>
        <strong>{week.total || ''}</strong>
        <div>{week.counts.map((group, i) => {
          const label = 'Woche ab ' + week.date + ' · ' + formatChallengeMedalLabel(awards[i]) + ' × ' + group.length
          return group.length ? <button key={i} style={{ height: group.length / max * 100 + '%' }}
            data-award={awards[i]} aria-label={label} data-app-tooltip={label} onClick={() => inspect(group)} /> : null
        })}</div>
        <span>{week.date.slice(0, 6)}</span>
      </div>)}</div>}
    </div>
    <div className="chart-note">{activity ? groups.filter(a => a.length).length + ' aktive Tage · ' + groups.flat().length + ' Siege · Je kräftiger die Farbe, desto höher der Wert.'
      : total + ' zugeordnete Medaillen · Jede Medaille zählt in der Woche ihres Abschlusses.'}</div>
  </>
}

function PointChart({ chart, rows, metric, inspect, colors }: Props) {
  const scatter = chart === 'Effizienz'
  const levelColor = (run: Run) => colors.get(getStatsDifficultyKey(run.config)) ?? 'var(--trend-color)'
  const key = scatter ? 'time' : metric
  let best = Infinity
  let count = 0
  const points = rows.map((r, i) => {
    const v = measure(r, key)!
    const record = v < best
    if (record) { best = v; count++ }
    return { x: scatter ? r.moves : i + 1, y: scatter ? v : best, record, r }
  })
  const x = middle(rows.map(r => r.moves))
  const y = middle(rows.map(r => r.time))
  const dot = ({ cx, cy, payload }: { cx?: number, cy?: number, payload?: typeof points[number] }) => {
    if (!payload || (!scatter && !payload.record)) return <g />
    const r = payload.r
    return <circle cx={cx} cy={cy} r={5} fill={levelColor(r)}
      stroke="var(--start-paper)" data-app-tooltip={short(r)} onClick={() => inspect([r])} style={{ cursor: 'pointer' }} />
  }
  const axes = <>
    <CartesianGrid stroke="var(--start-line)" strokeDasharray="3 4" />
    <XAxis type="number" dataKey="x" allowDecimals={false} domain={scatter ? [0, 'auto'] : [1, Math.max(2, rows.length)]} stroke="var(--start-muted)" />
    <YAxis type="number" dataKey="y" allowDecimals={false} tickFormatter={v => formatted(v, key)} stroke="var(--start-muted)" />
  </>
  return <>
    <div className="chart-options">{scatter ? 'Zeit nach Netto-Zügen · Gestrichelt = Median' : metrics[key] + ' nach Laufnummer · Bestwert im Ausschnitt'}</div>
    <div className="stats-recharts-line-frame">
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 200 }}>
        {scatter ? <ScatterChart margin={{ top: 10, right: 24 }}>
          {axes}
          <ReferenceLine x={x} stroke="var(--start-accent)" strokeDasharray="6 4" />
          <ReferenceLine y={y} stroke="var(--start-accent)" strokeDasharray="6 4" />
          <Scatter data={points} shape={dot} isAnimationActive={false} />
        </ScatterChart> : <LineChart data={points} margin={{ top: 10, right: 24 }}>
          {axes}
          <Line dataKey="y" type="stepAfter" stroke={levelColor(rows[0])} dot={dot} isAnimationActive={false} />
        </LineChart>}
      </ResponsiveContainer>
    </div>
    <div className="chart-note">{scatter ? 'Median · ' + formatted(x, 'moves') + ' Züge · ' + formatted(y, 'time')
      : 'Bestwert ' + formatted(best, key) + ' · Verbesserungen seit dem ersten Lauf: ' + (count - 1)}</div>
  </>
}

export function RunCharts(props: Props) {
  const { chart, rows, gallery, inspect, metric, single } = props
  const [size, setSize] = useState(5)
  if (!single && ['Fortschritt', 'Rekorde', 'Motive'].includes(chart)) {
    return <div className="trend-empty">Wähle oben eine Stufe, um gleich große Raster zu vergleichen.</div>
  }
  if (!rows.length) return <div className="trend-empty">Keine passenden Läufe. Ändere die Filter.</div>
  if (chart === 'Aktivität' || chart === 'Medaillen') return <CalendarChart {...props} />
  if (chart === 'Fortschritt') {
    const items = keys.map(key => {
      const pair = compareGroups(rows, size, key)
      const delta = pair?.change
      return { name: metrics[key], value: Math.abs(delta ?? 0), rising: (delta ?? 0) > 0,
        label: pair ? formatted(pair.before, key) + ' → ' + formatted(pair.after, key) +
          (delta == null ? '' : ' · ' + (delta / 100).toLocaleString('de-DE', { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1 })) : 'Laufprofil fehlt',
        group: pair ? rows.slice(-2 * size) : [] }
    })
    return <>
      <div className="chart-options">Vorherige und letzte Gruppe
        <select aria-label="Gruppengröße" value={size} onChange={e => { inspect([]); setSize(Number(e.target.value)) }}>
          {[2,5,10,20].map(n => <option key={n} value={n}>Je {n} Läufe</option>)}
        </select>
      </div>
      {rows.length < 2 * size ? <div className="trend-empty">Für diesen Vergleich fehlen {2 * size - rows.length} Läufe.</div>
        : <><Bars items={items} inspect={inspect} /><div className="chart-note">Durchschnitt vorher → jetzt · Balken zeigen die relative Änderung. Bei einem Ausgangswert von 0 entfällt die Prozentangabe.</div></>}
    </>
  }
  if (chart === 'Spielweise') {
    const profiled = rows.filter(r => r.hasDetailedProfile)
    if (!profiled.length) return <div className="trend-empty">Keine Laufprofile für diese Auswahl.</div>
    const items = ['Ohne Hilfe', 'Hinweise', 'Auto-Zug', 'Geisterbild', 'Heatmap'].map((name, i) => {
      const group = profiled.filter(r => [r.assistanceMode === 'clean', r.hintCount, r.suggestedMoveCount, r.ghostUsageCount, r.heatmapUsageCount][i])
      return { name, group, value: group.length, label: group.length + ' · ' + Math.round(100 * group.length / profiled.length) + ' %' }
    })
    return <><Bars items={items} max={profiled.length} inspect={inspect} />
      <div className="chart-note">Anteil an {profiled.length} Läufen mit Profil · Mehrere Hilfen pro Lauf sind möglich.</div></>
  }
  const valid = chart === 'Effizienz' ? rows : rows.filter(r => measure(r, metric) !== null)
  if (!valid.length) return <div className="trend-empty">Keine Werte verfügbar. Wähle Zeit oder Netto-Züge.</div>
  if (chart === 'Motive') {
    const items = Array.from(groupTags(valid, gallery), ([name, group]) => {
      const value = middle(group.map(r => measure(r, metric)!))
      return { name, value, label: formatted(value, metric) + ' · ' + group.length + '×', group }
    }).sort((a,b) => a.value - b.value)
    if (!items.length) return <div className="trend-empty">Keine Galerie-Tags für die ausgewählten Läufe vorhanden.</div>
    return <><Bars items={items} inspect={inspect} />
      <div className="chart-note">Median je Schlagwort · Anzahl der Läufe · Ein Motiv kann mehrere Tags haben.</div></>
  }
  return <PointChart {...props} rows={valid} />
}
