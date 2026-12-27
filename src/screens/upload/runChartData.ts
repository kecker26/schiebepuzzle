import type { PuzzleCompletionRecord as Run, SolvedGalleryEntry } from '../../types'
import { getCompletionExtraMoves, getStatsDifficultyKey, formatTime } from './uploadUtils'

export const metrics = { time: 'Zeit', actions: 'Aktionen', moves: 'Netto-Züge', corrections: 'Zusatzaktionen' }
export type Metric = keyof typeof metrics
export type RunIndex = Map<string, SolvedGalleryEntry>

export function measure(r: Run, metric: Metric) {
  if (metric === 'time' || metric === 'moves') return r[metric]
  if (!r.hasDetailedProfile) return null
  return metric === 'actions' ? r.actionMoves : getCompletionExtraMoves(r)
}

export function formatted(value: number, metric: Metric) {
  return metric === 'time' ? formatTime(Math.round(value)) : value.toLocaleString('de-DE', { maximumFractionDigits: 1 })
}

export function middle(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const half = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
}

function signature(r: Run | SolvedGalleryEntry) {
  return [getStatsDifficultyKey(r.config), r.moves, r.time, r.actionMoves, r.assistanceMode, r.hasDetailedProfile].join('|')
}

// Statistics and gallery writes may have different IDs. Reserve exact matches first.
export function matchGallery(runs: Run[], gallery: SolvedGalleryEntry[]): RunIndex {
  const result: RunIndex = new Map()
  const ids = new Set(runs.map(r => r.id))
  const candidates = new Map<string, SolvedGalleryEntry[]>()
  for (const entry of gallery) {
    if (ids.has(entry.id)) {
      result.set(entry.id, entry)
      continue
    }
    const key = signature(entry)
    const group = candidates.get(key) ?? []
    group.push(entry)
    candidates.set(key, group)
  }
  for (const run of runs) {
    if (result.has(run.id)) continue
    const group = candidates.get(signature(run))
    if (!group?.length) continue
    const date = Date.parse(run.completedAt)
    let nearest = -1
    let distance = 60001
    group.forEach((entry, i) => {
      const delta = Math.abs(date - Date.parse(entry.completedAt))
      if (delta < distance) {
        nearest = i
        distance = delta
      } else if (delta === distance) nearest = -1
    })
    if (nearest >= 0) result.set(run.id, group.splice(nearest, 1)[0])
  }
  return result
}

export function compareGroups(runs: Run[], size: number, metric: Metric) {
  if (runs.length < size * 2) return null
  const values = runs.slice(-2 * size).map(r => measure(r, metric))
  if (values.includes(null)) return null
  const mean = (a: (number | null)[]) => a.reduce<number>((sum, v) => sum + (v ?? 0), 0) / size
  const before = mean(values.slice(0, size))
  const after = mean(values.slice(size))
  return { before, after, change: before ? (after - before) / before * 100 : null }
}

export function groupTags(runs: Run[], index: RunIndex) {
  const groups = new Map<string, Run[]>()
  const labels = new Map<string, string>()
  for (const run of runs) {
    const seen = new Set<string>()
    for (const tag of index.get(run.id)?.tags ?? []) {
      const label = tag.label.trim()
      const key = label.toLocaleLowerCase('de')
      if (!key || seen.has(key)) continue
      seen.add(key)
      const name = labels.get(key) ?? label
      labels.set(key, name)
      const group = groups.get(name) ?? []
      group.push(run)
      groups.set(name, group)
    }
  }
  return groups
}

export function monday(date: Date) {
  const first = new Date(date)
  first.setHours(0, 0, 0, 0)
  first.setDate(first.getDate() - (first.getDay() + 6) % 7)
  return first
}

export function shiftDay(day: Date, amount: number) {
  const next = new Date(day)
  next.setDate(next.getDate() + amount)
  return next
}
