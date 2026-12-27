import type { PuzzleCompletionRecord as Run } from '../../types'
import { filterRuns, usedAssistance } from './historyFilters'
import { getStatsDifficultyKey } from './uploadUtils'

export const periods = ['Gesamt', '7 Tage', '30 Tage', 'Dieses Jahr'] as const
export type BalanceFilter = { level: string; period: typeof periods[number]; clean: boolean }
export const allRuns: BalanceFilter = { level: '', period: 'Gesamt', clean: false }

export function selectBalance(history: Run[], filter: BalanceFilter, now = new Date()) {
  const { period, level, clean } = filter
  const days = period === '7 Tage' ? '7' : period === '30 Tage' ? '30' : undefined
  const start = new Date(now.getFullYear(), 0, 1).getTime()
  const rows = filterRuns(history, { days, mode: clean ? 'clean' : undefined }, new Map(), now)
    .filter(r => (!level || getStatsDifficultyKey(r.config) === level)
      && (period !== 'Dieses Jahr' || (Date.parse(r.completedAt) >= start && Date.parse(r.completedAt) <= now.getTime())))
  const profiled = rows.filter(r => r.hasDetailedProfile)
  const unassisted = profiled.filter(r => !usedAssistance(r))
  const assisted = profiled.filter(usedAssistance)
  const legacy = rows.filter(r => !r.hasDetailedProfile)
  const activeDays = new Set(rows.filter(r => Number.isFinite(Date.parse(r.completedAt)))
    .map(r => new Date(r.completedAt).toDateString())).size
  return { rows, profiled, unassisted, assisted, legacy, activeDays }
}

export function total(rows: Run[], read: (r: Run) => number) {
  return rows.reduce((acc, r) => acc + read(r), 0)
}

export function elapsed(seconds: number) {
  const s = Math.round(seconds)
  const hours = Math.floor(s / 3600)
  const minutes = Math.floor(s / 60) % 60
  if (hours) return hours + ' Std. ' + minutes + ' Min.'
  return (minutes ? minutes + ' Min. ' : '') + (s % 60) + ' Sek.'
}

export function decimal(n: number) {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
}
