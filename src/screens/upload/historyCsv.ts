import type { PuzzleCompletionRecord } from '../../types'
import { formatDifficultyLabel } from '../../utils/puzzleDifficulty'
import { formatDate,formatTime,formatAssistanceModeLabel,getCompletionExtraMoves } from './uploadUtils'
function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''

  const text = String(value)
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function buildCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  return [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((row) => row.map(escapeCsvCell).join(';')),
  ].join('\r\n')
}

export function buildHistoryCsv(entries: PuzzleCompletionRecord[]): string {
  const sortedEntries = [...entries].sort((left, right) => (Date.parse(right.completedAt) || 0) - (Date.parse(left.completedAt) || 0))

  return buildCsv(
    [
      'Datum',
      'Stufe',
      'Raster',
      'Zeit',
      'Netto-Züge',
      'Aktionen',
      'Zusatzaktionen',
      'Rücknahmen',
      'Wiederholungen',
      'Laufart',
      'Hinweise',
      'Auto-Züge',
      'Geisterbild-Aktivierungen',
      'Geisterbild-Sekunden',
      'Heatmap-Aktivierungen',
      'Heatmap-Sekunden',
      'Laufprofil',
    ],
    sortedEntries.map((entry) => [
      formatDate(entry.completedAt),
      formatDifficultyLabel(entry.config),
      `${entry.config.rows}x${entry.config.cols}`,
      formatTime(entry.time),
      entry.moves,
      entry.hasDetailedProfile ? entry.actionMoves : '',
      entry.hasDetailedProfile ? getCompletionExtraMoves(entry) : '',
      entry.hasDetailedProfile ? entry.undoCount : '',
      entry.hasDetailedProfile ? entry.redoCount : '',
      entry.hasDetailedProfile ? formatAssistanceModeLabel(entry.assistanceMode) : 'Ohne Profil',
      entry.hasDetailedProfile ? entry.hintCount : '',
      entry.hasDetailedProfile ? entry.suggestedMoveCount : '',
      entry.hasDetailedProfile ? (entry.ghostUsageCount ?? 0) : '',
      entry.hasDetailedProfile ? Math.round((entry.ghostUsageDurationMs ?? 0) / 1000) : '',
      entry.hasDetailedProfile ? (entry.heatmapUsageCount ?? 0) : '',
      entry.hasDetailedProfile ? Math.round((entry.heatmapUsageDurationMs ?? 0) / 1000) : '',
      entry.hasDetailedProfile ? 'ja' : 'nein',
    ])
  )
}

