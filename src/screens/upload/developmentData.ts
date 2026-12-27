import type { PuzzleCompletionRecord as Run } from '../../types'
import { decimal, total } from './balanceData'
import { usedAssistance } from './historyFilters'
import { getCompletionExtraMoves, getStatsDifficultyKey } from './uploadUtils'

export const metrics = {
  time: 'Zeit', moves: 'Spielzüge', undo: 'Rücknahmen', aids: 'Spielhilfen',
  pace: 'Aktionen pro Minute', extra: 'Zusatzaktionen',
}
export type Metric = keyof typeof metrics

export function metricValue(run: Run, metric: Metric): number | null {
  if (metric === 'time' || metric === 'moves') return run[metric]
  if (!run.hasDetailedProfile) return null
  switch (metric) {
    case 'undo': return run.undoCount
    case 'extra': return getCompletionExtraMoves(run)
    case 'pace': return run.time > 0 ? run.actionMoves * 60 / run.time : null
    case 'aids': {
      const count = run.hintCount + run.suggestedMoveCount + (run.ghostUsageCount ?? 0) + (run.heatmapUsageCount ?? 0)
      return !count && usedAssistance(run) ? null : count
    }
  }
}

// Der Verlauf kommt mit der neuesten Partie zuerst. Im Diagramm steht sie rechts.
export function developmentRuns(rows: Run[], level: string, limit: number) {
  const matches = rows.filter(r => getStatsDifficultyKey(r.config) === level)
  return matches.slice(0, limit || matches.length).reverse()
}

export function plotData(runs: Run[], metric: Metric) {
  const values = runs.map(run => metricValue(run, metric))
  const valid = values.filter((x): x is number => x !== null)
  const average = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null
  const best = valid.length ? valid.reduce((a, b) => metric === 'pace' ? Math.max(a, b) : Math.min(a, b)) : null
  const trend = values.map((value, i) => {
    const window = values.slice(Math.max(0, i - 2), i + 1)
    if (value === null || window.includes(null)) return null
    return window.reduce<number>((sum, x) => sum + (x ?? 0), 0) / window.length
  })
  return { values, average, best, trend, max: valid.reduce((a, b) => Math.max(a, b), 1) }
}

export function compareRuns(runs: Run[]) {
  const size = Math.min(5, Math.floor(runs.length / 2))
  if (!size) return null
  const before = runs.slice(-2 * size, -size)
  const after = runs.slice(-size)
  function compare(read: (r: Run) => number, divisor = size) {
    const a = total(before, read) / divisor
    const b = total(after, read) / divisor
    return { a, b, delta: b - a, percent: a ? (b - a) * 100 / a : null }
  }
  const detailed = runs.slice(-2 * size).every(r => r.hasDetailedProfile)
  return {
    size, time: compare(r => r.time), moves: compare(r => r.moves),
    undo: detailed ? compare(r => r.undoCount) : null,
    assisted: detailed ? compare(r => Number(usedAssistance(r)), 1) : null,
  }
}

export type Comparison = NonNullable<ReturnType<typeof compareRuns>>

export function developmentSummary(data: Comparison | null) {
  if (!data) return 'Dein erster Messwert in dieser Auswahl. Ab der zweiten Partie siehst du den Vergleich.'
  function change({ percent, delta }: Comparison['moves'], unit: string) {
    if (!delta) return 'gleich viel ' + unit
    const amount = percent === null ? decimal(Math.abs(delta)) : decimal(Math.abs(percent)) + ' %'
    return amount + (delta < 0 ? ' weniger ' : ' mehr ') + unit
  }
  const moves = data.moves.delta ? change(data.moves, 'Spielzüge') : 'gleich viele Spielzüge'
  const time = data.time.percent === null && data.time.delta ? decimal(data.time.delta) + ' Sek. mehr Zeit' : change(data.time, 'Zeit')
  return 'Du brauchst ' + moves + ' und ' + time + '.'
}

export function insights(runs: Run[], history: Run[], data: Comparison | null) {
  if (!runs.length) return []
  const notes: string[] = []
  const last = runs.slice(-5)
  const key = getStatsDifficultyKey(last[0].config)
  const record = history.reduce((best, r) => getStatsDifficultyKey(r.config) === key ? Math.min(best, r.time) : best, Infinity)
  if (last.some(r => r.time === record)) {
    notes.push(last.length === 1 ? 'Persönliche Bestzeit auf dieser Stufe.' : 'Deine persönliche Bestzeit liegt unter den letzten ' + last.length + ' Partien.')
  }
  if (last.length === 5 && last.every(r => r.hasDetailedProfile && !usedAssistance(r))) {
    notes.push('Alle fünf letzten Partien der Auswahl ohne Spielhilfen.')
  }
  const [a, b, c] = last.slice(-3)
  if (c && a.moves > b.moves && b.moves > c.moves) notes.push('Drei Partien mit jeweils weniger Zügen.')
  if (data && data.size >= 3) {
    const spread = (group: Run[]) => Math.max(...group.map(r => r.time)) - Math.min(...group.map(r => r.time))
    if (spread(runs.slice(-data.size)) < spread(runs.slice(-2 * data.size, -data.size))) {
      notes.push('Deine Lösungszeiten liegen jetzt näher beieinander.')
    }
  }
  if (data && data.time.delta < 0 && data.moves.delta > 0) notes.push('Du bist schneller, brauchst aber mehr Züge.')
  return notes
}
