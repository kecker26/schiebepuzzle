import type { ChallengeMedal, PuzzleCompletionRecord } from '../../types'
import { getCompletionExtraMoves } from './uploadUtils'

export const runFilters = {
  mode: { label: 'Laufart', options: { clean: 'Ohne Hilfe', assisted: 'Mit Hilfe', legacy: 'Ohne Laufprofil' } },
  aid: { label: 'Spielhilfe', options: { hint: 'Hinweis', auto: 'Auto-Zug', ghost: 'Geisterbild', heatmap: 'Heatmap' } },
  days: { label: 'Zeitraum', options: { 7: 'Letzte 7 Tage', 30: 'Letzte 30 Tage', 90: 'Letzte 90 Tage' } },
  medal: { label: 'Medaille', options: { diamond: 'Diamant', gold: 'Gold', silver: 'Silber', bronze: 'Bronze', none: 'Ohne Zuordnung' } },
  corrections: { label: 'Zusatzaktionen', options: { none: 'Ohne Korrektur', some: 'Mit Korrektur' } },
  time: { label: 'Spielzeit', options: { short: 'Unter 3 Min.', medium: '3 bis 5 Min.', long: 'Über 5 Min.' } },
  moves: { label: 'Züge', options: { few: 'Unter 50', medium: '50 bis 100', many: '101 bis 200', most: 'Über 200' } },
}

export type RunFilters = Partial<Record<keyof typeof runFilters, string>>

export function usedAssistance(entry: PuzzleCompletionRecord) {
  return entry.assistanceMode !== 'clean' || entry.hintCount > 0 || entry.suggestedMoveCount > 0
    || (entry.ghostUsageCount ?? 0) > 0 || (entry.heatmapUsageCount ?? 0) > 0
}

export function filterRuns(entries: PuzzleCompletionRecord[], filters: RunFilters,
  index: ReadonlyMap<string, ChallengeMedal>, now = new Date()) {
  const { mode, aid, days, medal, corrections, time, moves } = filters
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  if (!Object.values(filters).some(Boolean)) return entries
  if (days) start.setDate(start.getDate() - Number(days) + 1)
  return entries.filter(entry => {
    if (medal && medal !== (index.get(entry.id) ?? 'none')) return false
    if (days) {
      const date = Date.parse(entry.completedAt)
      if (!(date >= start.getTime() && date <= now.getTime())) return false
    }
    if (time && time !== (entry.time < 180 ? 'short' : entry.time <= 300 ? 'medium' : 'long')) return false
    if (moves && moves !== (entry.moves < 50 ? 'few' : entry.moves <= 100 ? 'medium' : entry.moves <= 200 ? 'many' : 'most')) return false
    if (!entry.hasDetailedProfile) return !aid && !corrections && (!mode || mode === 'legacy')
    if (corrections && corrections !== (getCompletionExtraMoves(entry) ? 'some' : 'none')) return false
    const aids = {
      hint: entry.hintCount, auto: entry.suggestedMoveCount,
      ghost: entry.ghostUsageCount ?? 0, heatmap: entry.heatmapUsageCount ?? 0,
    }
    if (aid && !aids[aid as keyof typeof aids]) return false
    const assisted = usedAssistance(entry)
    return !mode || mode === (assisted ? 'assisted' : 'clean')
  })
}
