import { type CSSProperties, type ReactNode, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ChartColumn,
  ChevronDown,
  Download,
  Info,
  LayoutDashboard,
  LayoutGrid,
  List,
  LineChart as LineChartIcon,
  Medal,
  Table2,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import '../../styles/screens/run-charts.css'
import { RunCharts, RunInspector, charts, type ChartName } from './RunCharts'
import { matchGallery, measure, metrics, type Metric } from './runChartData'
import UploadStatsOverview from './UploadStatsOverview.tsx'
import CursorTooltipPortal from '../../components/CursorTooltipPortal.tsx'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedChipButton from '../../motion/AnimatedChipButton.tsx'
import AnimatedSwapPane from '../../motion/AnimatedSwapPane.tsx'
import SpringNumber from '../../motion/SpringNumber.tsx'
import { useReducedMotionPreference } from '../../motion/useReducedMotionPreference.ts'
import { savePuzzleStatsExportFile } from '../../services/StatsService.ts'
import {
  ChallengeMedal,
  ImageCollection,
  PuzzleCompletionRecord,
  PuzzleDifficultyStats,
  PuzzleStats,
  SolvedGallery,
  SolvedGalleryEntry,
} from '../../types/index'
import { formatChallengeMedalLabel, getChallengeMedalEmoji } from '../../utils/galleryChallenge.ts'
import { formatDifficultyLabel, formatPuzzleSize } from '../../utils/puzzleDifficulty.ts'
import UploadStatsComparisonMatrix from './UploadStatsComparisonMatrix.tsx'
import UploadStatsDifficultyTable from './UploadStatsDifficultyTable.tsx'
import UploadStatsHistorySection from './UploadStatsHistorySection.tsx'
import { filterRuns, type RunFilters } from './historyFilters'
import UploadStatsRunComparison from './UploadStatsRunComparison.tsx'
import UploadCollectionPickerDialog from './UploadCollectionPickerDialog.tsx'
import UploadGalleryDetailDialog from './UploadGalleryDetailDialog.tsx'
import {
  buildGalleryDisplayEntries,
  type GalleryDisplayEntry,
  getSimilarGalleryEntries,
} from './UploadGalleryDisplayUtils.ts'
import UploadStatsMedals, { type MedalSelection } from './UploadStatsMedals.tsx'
import type { GalleryReplayRequestHandler } from './galleryReplayRequest.ts'
import {
  buildGroupedMotifCards,
  buildMedalDistribution,
  MEDAL_STATS_COLORS,
} from './UploadMedalStatsUtils.ts'
import {
  DifficultyReportRow,
  HistoryFilter,
  HistoryFilterDefinition,
  StandardDifficultyStatsEntry,
  STATS_DIFFICULTY_COLORS,
  buildStatsDifficultyColorMap,
  buildDifficultyReportRows,
  formatAssistanceModeLabel,
  formatDate,
  formatExtraMoves,
  formatOptionalDuration,
  formatOptionalMoves,
  formatPercent,
  formatTime,
  formatSeriesTimeDelta,
  getCompletionExtraMoves,
  getStatsDifficultyKey,
} from './uploadUtils.ts'

export type VisualStatsView = 'overview' | 'history' | 'medals' | 'raw'

type TrendMetric = Metric

type HistoryRange = 'recent12' | 'recent30' | 'recent60' | 'days30' | 'all'

type RawStatsView = 'difficulties' | 'history' | 'matrix'

interface AssistanceSummary {
  totalSolved: number
  cleanSolvedCount: number
  hintedSolvedCount: number
  autoAssistedSolvedCount: number
  legacySolvedCount: number
  cleanRate: number | null
  profileCoverage: number | null
}

interface UploadStatsVisualReportProps {
  stats: PuzzleStats | null
  gallery?: SolvedGallery | null
  latestCompletion: PuzzleCompletionRecord | null
  favoriteDifficulty: PuzzleDifficultyStats | null
  fastestDifficulty: PuzzleDifficultyStats | null
  completionHistory: PuzzleCompletionRecord[]
  filteredHistory: PuzzleCompletionRecord[]
  historyFilter: HistoryFilter
  historyFilterOptions: HistoryFilterDefinition[]
  standardDifficultyStats: StandardDifficultyStatsEntry[]
  onHistoryFilterChange: (filter: HistoryFilter) => void
  onReloadView: () => void
  onBackToStart: () => void
  activeView: VisualStatsView
  onActiveViewChange: (view: VisualStatsView) => void
  footer?: ReactNode
  summary?: ReactNode
  primaryFocusRef?: RefObject<HTMLButtonElement>
  collections?: ImageCollection[]
  isLoadingCollections?: boolean
  onReplayGalleryEntry?: GalleryReplayRequestHandler
  onOpenGalleryTagFilter?: (tagLabel: string) => void
  onFetchRandomImage?: (query?: string) => Promise<void> | void
  onEditGalleryEntryTags?: (entryIds: string[], add?: string[], remove?: string[]) => Promise<void>
  onRetryGalleryTagging?: (entryId: string) => Promise<void>
  onCreateCollection?: (name: string, imageIds: string[], description?: string) => Promise<void>
  onAddCollectionImages?: (collectionId: string, imageIds: string[]) => Promise<void>
}

interface KpiCard {
  id: string
  label: string
  value: string
  detail: string
  helpText: string
  springValue?: number | null
  springFormatter?: (value: number) => string
}

interface ScoreBreakdown {
  score: number
  correctionPenalty: number
  hintPenalty: number
  autoPenalty: number
  assistancePenalty: number
  corrections: number
  hints: number
  autoMoves: number
}

interface ScoreBreakdownDatum {
  key: 'score' | 'corrections' | 'hints' | 'auto' | 'assistance'
  label: string
  value: number
  displayValue: string
  detail: string
  color: string
}

interface ScoreBreakdownTickProps {
  x?: string | number
  y?: string | number
  payload?: {
    value?: string | number
  }
}

interface FavoriteDifficultyDatum {
  key: string
  label: string
  solveCount: number
  share: number
  medianTime: number | null
  medianMoves: number | null
  isFavorite: boolean
  color: string
}

interface DonutSegment {
  key: string
  label: string
  value: number
  color: string
}

interface TrendPoint {
  id: string
  index: number
  difficultyKey: string
  date: string
  dayKey: string
  label: string
  difficulty: string
  actions: number | null
  moves: number
  corrections: number | null
  time: number
  quality: number | null
  hints: number | null
  autoMoves: number | null
  runType: string
  challengeMedal: ChallengeMedal | null
}

interface TrendDifficultySeries {
  key: string
  label: string
  color: string
}

interface TrendSeriesChartPoint {
  id: string
  index: number
  value: number
  movingAverage: number | null
  source: TrendPoint
}

interface TrendDotProps {
  cx?: number | string
  cy?: number | string
  r?: number | string
  stroke?: string
  payload?: TrendSeriesChartPoint
}

interface TrendMedalMarker {
  id: string
  index: number
  value: number
  medal: ChallengeMedal
}

interface TrendReferenceStats {
  best: number | null
  median: number | null
  worst: number | null
}

const TREND_REFERENCES = [
  { id: 'best', label: 'Bestwert', color: 'var(--start-accent)' },
  { id: 'median', label: 'Median', color: 'var(--start-muted)' },
  { id: 'worst', label: 'Höchstwert', color: '#cf8827' },
] as const

interface SolveTimeHistogramBreakdown {
  key: string
  label: string
  color: string
  count: number
  shareOfBucket: number
  shareOfDifficulty: number
}

interface SolveTimeHistogramDatum {
  id: string
  label: string
  displayIndex: number
  minSeconds: number
  maxSeconds: number
  total: number
  gapMarker: number
  isGap: boolean
  skippedBucketCount: number
  medianTime: number | null
  averageTime: number | null
  medianActions: number | null
  averageActions: number | null
  averageMoves: number | null
  cleanCount: number
  assistedCount: number
  isPeak: boolean
  breakdown: SolveTimeHistogramBreakdown[]
  [key: string]: unknown
}

interface SolveTimeHistogramSummary {
  data: SolveTimeHistogramDatum[]
  total: number
  median: number | null
  peakLabel: string | null
  axisMaximum: number | null
  compressedGapCount: number
  coreStep: number | null
}

interface ChartTooltipPayload {
  name?: string | number
  value?: unknown
  color?: string
  dataKey?: unknown
  payload?: TrendSeriesChartPoint | DonutSegment | ScoreBreakdownDatum | FavoriteDifficultyDatum | SolveTimeHistogramDatum
}

interface ChartTooltipProps {
  active?: boolean
  label?: string | number
  payload?: readonly ChartTooltipPayload[]
}

const VISUAL_STATS_VIEWS: Array<{
  id: VisualStatsView
  label: string
  description: string
  icon: typeof LayoutDashboard
}> = [
  { id: 'overview', label: 'Dashboard', description: 'Stufen vergleichen und weitere Auswertungen öffnen.', icon: LayoutDashboard },
  { id: 'history', label: 'Diagramme & Trends', description: 'Neun Diagramme zu Leistung, Spielweise und Aktivität.', icon: LineChartIcon },
  { id: 'medals', label: 'Medaillen-Aufstiege', description: 'Challenge-Medaillen und echte Aufstiege pro Motiv anzeigen.', icon: Medal },
  { id: 'raw', label: 'Rohdaten & Details', description: 'Tabellen, Rohdatenansichten und Exporte öffnen.', icon: Table2 },
]

const TREND_METRICS: Array<{
  id: TrendMetric
  label: string
  description: string
}> = [
  {
    id: 'actions',
    label: 'Aktionen',
    description: 'Gesamtaktionen über die Zeit, getrennt nach Schwierigkeit.',
  },
  {
    id: 'time',
    label: 'Zeit',
    description: 'Laufzeiten über die Zeit, getrennt nach Schwierigkeit.',
  },
  { id: 'moves', label: 'Netto-Züge', description: 'Züge ohne Korrekturen.' },
  { id: 'corrections', label: 'Korrekturen', description: 'Zusätzliche Aktionen durch Korrekturen.' },
]

const HISTORY_RANGES: Array<{
  id: HistoryRange
  label: string
}> = [
  { id: 'days30', label: 'Letzte 30 Tage' },
  { id: 'recent60', label: 'Letzte 60' },
  { id: 'recent12', label: 'Letzte 12' },
  { id: 'recent30', label: 'Letzte 30' },
  { id: 'all', label: 'Alle Läufe' },
]

const HISTOGRAM_CORE_BUCKET_STEP = 15
const HISTOGRAM_CORE_SHARE = 0.7
const HISTOGRAM_TAIL_BUCKET_STEPS = [30, 30, 60, 60, 120, 120, 300, 300, 600, 600, 1200, 1200, 1800, 3600]
const ACTION_HISTOGRAM_TARGET_CORE_BUCKETS = 5
const ACTION_HISTOGRAM_TAIL_STEP_FACTORS = [2, 2, 4, 4, 10, 10, 20, 20, 50, 50, 100]
const HISTOGRAM_GAP_POSITION_STEP = 0.5

const RAW_STATS_VIEWS: Array<{
  icon: typeof Table2
  id: RawStatsView
  label: string
  description: string
}> = [
  {
    icon: Table2,
    id: 'difficulties',
    label: 'Stufen-Tabelle',
    description: 'Sortierbare Aggregatwerte je Schwierigkeit.',
  },
  {
    icon: List,
    id: 'history',
    label: 'Einzellauf-Tabelle',
    description: 'Jeder gespeicherte Sieg als filterbare Tabelle.',
  },
  {
    icon: LayoutGrid,
    id: 'matrix',
    label: 'Vergleichsmatrix',
    description: 'Pivot-Ansicht für Gesamtwerte, Stufen und Extremwerte.',
  },
]

const ASSISTANCE_COLORS = {
  clean: '#34d399',
  hinted: '#f59e0b',
  auto: '#60a5fa',
  legacy: '#94a3b8',
}

const SCORE_BREAKDOWN_COLORS = {
  score: '#dc2626',
  corrections: '#ea580c',
  hints: '#b45309',
  auto: '#991b1b',
  assistance: '#78350f',
}

function getCompletionTimestamp(entry: PuzzleCompletionRecord): number {
  const parsed = Date.parse(entry.completedAt)
  return Number.isNaN(parsed) ? 0 : parsed
}

function sortCompletionsAscending(entries: PuzzleCompletionRecord[]): PuzzleCompletionRecord[] {
  return [...entries].sort((left, right) => getCompletionTimestamp(left) - getCompletionTimestamp(right))
}

function getCleanRate(stats: PuzzleStats | null): number | null {
  if (!stats || stats.totalSolved <= 0) return null
  return Math.round((stats.cleanSolvedCount / stats.totalSolved) * 100)
}

function getDerivedAssistanceSummary(
  stats: PuzzleStats | null,
  completionHistory: PuzzleCompletionRecord[]
): AssistanceSummary {
  if (completionHistory.length === 0) {
    const totalSolved = stats?.totalSolved ?? 0
    const profiledSolvedCount = stats?.profiledSolvedCount ?? 0

    return {
      totalSolved,
      cleanSolvedCount: stats?.cleanSolvedCount ?? 0,
      hintedSolvedCount: stats ? Math.max(0, stats.assistedSolvedCount - stats.autoAssistedSolvedCount) : 0,
      autoAssistedSolvedCount: stats?.autoAssistedSolvedCount ?? 0,
      legacySolvedCount: stats?.legacySolvedCount ?? 0,
      cleanRate: getCleanRate(stats),
      profileCoverage: totalSolved > 0 ? Math.round((profiledSolvedCount / totalSolved) * 100) : null,
    }
  }

  const counts = completionHistory.reduce(
    (summary, entry) => {
      if (!entry.hasDetailedProfile) {
        summary.legacySolvedCount += 1
        return summary
      }

      summary.profiledSolvedCount += 1

      if (entry.hintCount > 0) {
        summary.hintedSolvedCount += 1
      } else if (entry.suggestedMoveCount > 0) {
        summary.autoAssistedSolvedCount += 1
      } else if (entry.assistanceMode === 'clean') {
        summary.cleanSolvedCount += 1
      } else {
        summary.hintedSolvedCount += 1
      }

      return summary
    },
    {
      cleanSolvedCount: 0,
      hintedSolvedCount: 0,
      autoAssistedSolvedCount: 0,
      legacySolvedCount: 0,
      profiledSolvedCount: 0,
    }
  )
  const totalSolved = Math.max(stats?.totalSolved ?? 0, completionHistory.length)
  const cleanRate = totalSolved > 0 ? Math.round((counts.cleanSolvedCount / totalSolved) * 100) : null
  const profileCoverage = totalSolved > 0 ? Math.round((counts.profiledSolvedCount / totalSolved) * 100) : null

  return {
    totalSolved,
    cleanSolvedCount: counts.cleanSolvedCount,
    hintedSolvedCount: counts.hintedSolvedCount,
    autoAssistedSolvedCount: counts.autoAssistedSolvedCount,
    legacySolvedCount: Math.max(counts.legacySolvedCount, totalSolved - counts.profiledSolvedCount),
    cleanRate,
    profileCoverage,
  }
}

function getHistoryRangeEntries(entries: PuzzleCompletionRecord[], range: HistoryRange): PuzzleCompletionRecord[] {
  const sortedEntries = sortCompletionsAscending(entries)

  switch (range) {
    case 'days30':
      return filterRuns(sortedEntries, { days: '30' }, new Map())
    case 'recent60':
      return sortedEntries.slice(-60)
    case 'recent12':
      return sortedEntries.slice(-12)
    case 'recent30':
      return sortedEntries.slice(-30)
    case 'all':
    default:
      return sortedEntries
  }
}

function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return '--'
  return parsed.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
  })
}

function getLocalDateKey(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return 'unknown'

  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, '0'),
    String(parsed.getDate()).padStart(2, '0'),
  ].join('-')
}

function formatChartTooltipDate(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return '--'

  return parsed.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatExportStamp(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, '-').replace('T', '_').replace('Z', '')
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''

  const text = String(value)
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function buildCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  return [
    headers.map(escapeCsvCell).join(';'),
    ...rows.map((row) => row.map(escapeCsvCell).join(';')),
  ].join('\r\n')
}

function getMaximum(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((maximum, current) => (current > maximum ? current : maximum), values[0])
}

function buildDifficultyCsv(difficultyRows: DifficultyReportRow[]): string {
  return buildCsv(
    [
      'Stufe',
      'Raster',
      'Siege',
      'Ohne Hilfe',
      'Unterstützt',
      'Auto-Zug',
      'Legacy',
      'Clean %',
      'Datenqualität %',
      'Bestzeit',
      'Langsamste Zeit',
      'Wenigste Netto-Züge',
      'Meiste Netto-Züge',
      'Medianzeit',
      'Median-Züge',
      'Korrekturen Schnitt',
      'Letzter Sieg',
      'Letzte Zeit',
      'Letzte Netto-Züge',
      'Letzte Laufart',
    ],
    difficultyRows.map((row) => [
      row.option.label,
      formatPuzzleSize({ rows: row.option.rows, cols: row.option.cols }),
      row.solveCount,
      row.cleanSolveCount,
      row.assistedSolveCount,
      row.autoAssistedSolveCount,
      row.legacySolveCount,
      formatPercent(row.cleanRate),
      formatPercent(row.profileCoverage),
      formatOptionalDuration(row.bestTime),
      formatOptionalDuration(row.worstTime),
      formatOptionalMoves(row.bestMoves),
      formatOptionalMoves(row.worstMoves),
      formatOptionalDuration(row.medianTime),
      formatOptionalMoves(row.medianMoves),
      formatExtraMoves(row.averageExtraMoves),
      row.lastCompletedAt ? formatDate(row.lastCompletedAt) : '',
      formatOptionalDuration(row.lastTime),
      formatOptionalMoves(row.lastMoves),
      row.lastHasDetailedProfile ? formatAssistanceModeLabel(row.lastAssistanceMode) : row.solveCount > 0 ? 'Legacy' : '',
    ])
  )
}

function buildHistoryCsv(entries: PuzzleCompletionRecord[]): string {
  const sortedEntries = [...entries].sort((left, right) => getCompletionTimestamp(right) - getCompletionTimestamp(left))

  return buildCsv(
    [
      'Datum',
      'Stufe',
      'Raster',
      'Zeit',
      'Netto-Züge',
      'Aktionen',
      'Korrekturen',
      'Laufart',
      'Hinweise',
      'Auto-Züge',
      'Ghost-Aktivierungen',
      'Ghost-Sekunden',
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
      entry.hasDetailedProfile ? formatAssistanceModeLabel(entry.assistanceMode) : 'Legacy',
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

function buildMatrixCsv(
  stats: PuzzleStats | null,
  latestCompletion: PuzzleCompletionRecord | null,
  completionHistory: PuzzleCompletionRecord[],
  difficultyRows: DifficultyReportRow[]
): string {
  const profiledHistory = completionHistory.filter((entry) => entry.hasDetailedProfile)
  const assistanceSummary = getDerivedAssistanceSummary(stats, completionHistory)
  const totalProfileCoverage = assistanceSummary.totalSolved > 0
    ? Math.round((profiledHistory.length / assistanceSummary.totalSolved) * 100)
    : null
  const totalAverageExtraMoves = profiledHistory.length > 0
    ? Math.round(
      profiledHistory.reduce((sum, entry) => sum + getCompletionExtraMoves(entry), 0) / profiledHistory.length
    )
    : null

  const columns = [
    {
      label: 'Gesamt',
      solveCount: assistanceSummary.totalSolved,
      cleanRate: assistanceSummary.cleanRate,
      bestTime: stats?.bestTime ?? null,
      worstTime: getMaximum(completionHistory.map((entry) => entry.time)),
      bestMoves: stats?.bestMoves ?? null,
      worstMoves: getMaximum(completionHistory.map((entry) => entry.moves)),
      medianTime: stats && stats.totalSolved > 0 ? stats.medianTime : null,
      medianMoves: stats && stats.totalSolved > 0 ? stats.medianMoves : null,
      averageExtraMoves: totalAverageExtraMoves,
      profileCoverage: totalProfileCoverage,
      lastCompletedAt: latestCompletion?.completedAt ?? stats?.lastCompletedAt ?? null,
    },
    ...difficultyRows.map((row) => ({
      label: `${row.option.label} (${formatPuzzleSize({ rows: row.option.rows, cols: row.option.cols })})`,
      solveCount: row.solveCount,
      cleanRate: row.cleanRate,
      bestTime: row.bestTime,
      worstTime: row.worstTime,
      bestMoves: row.bestMoves,
      worstMoves: row.worstMoves,
      medianTime: row.medianTime,
      medianMoves: row.medianMoves,
      averageExtraMoves: row.averageExtraMoves,
      profileCoverage: row.profileCoverage,
      lastCompletedAt: row.lastCompletedAt,
    })),
  ]

  const rows = [
    ['Siege', ...columns.map((column) => column.solveCount)],
    ['Ohne Hilfe', ...columns.map((column) => formatPercent(column.cleanRate))],
    ['Bestzeit', ...columns.map((column) => formatOptionalDuration(column.bestTime))],
    ['Langsamste Zeit', ...columns.map((column) => formatOptionalDuration(column.worstTime))],
    ['Wenigste Netto-Züge', ...columns.map((column) => formatOptionalMoves(column.bestMoves))],
    ['Meiste Netto-Züge', ...columns.map((column) => formatOptionalMoves(column.worstMoves))],
    ['Medianzeit', ...columns.map((column) => formatOptionalDuration(column.medianTime))],
    ['Median-Züge', ...columns.map((column) => formatOptionalMoves(column.medianMoves))],
    ['Korrekturen', ...columns.map((column) => formatExtraMoves(column.averageExtraMoves))],
    ['Datenqualität', ...columns.map((column) => formatPercent(column.profileCoverage))],
    ['Letzter Sieg', ...columns.map((column) => column.lastCompletedAt ? formatDate(column.lastCompletedAt) : '')],
  ]

  return buildCsv(['Kennzahl', ...columns.map((column) => column.label)], rows)
}

function buildRawStatsJson(payload: {
  stats: PuzzleStats | null
  latestCompletion: PuzzleCompletionRecord | null
  favoriteDifficulty: PuzzleDifficultyStats | null
  fastestDifficulty: PuzzleDifficultyStats | null
  completionHistory: PuzzleCompletionRecord[]
  filteredHistory: PuzzleCompletionRecord[]
  historyFilter: HistoryFilter
  difficultyRows: DifficultyReportRow[]
  rawStatsView: RawStatsView
}): string {
  return JSON.stringify({
    exportedAt: new Date().toISOString(),
    activeView: payload.rawStatsView,
    historyFilter: payload.historyFilter,
    summary: {
      totalSolved: payload.stats?.totalSolved ?? 0,
      cleanSolvedCount: payload.stats?.cleanSolvedCount ?? 0,
      assistedSolvedCount: payload.stats?.assistedSolvedCount ?? 0,
      bestTime: payload.stats?.bestTime ?? null,
      bestMoves: payload.stats?.bestMoves ?? null,
      lastCompletedAt: payload.stats?.lastCompletedAt ?? null,
    },
    stats: payload.stats,
    latestCompletion: payload.latestCompletion,
    favoriteDifficulty: payload.favoriteDifficulty,
    fastestDifficulty: payload.fastestDifficulty,
    difficultyRows: payload.difficultyRows,
    completionHistory: payload.completionHistory,
    filteredHistory: payload.filteredHistory,
  }, null, 2)
}

function calculateAverage(values: number[]): number | null {
  const average = calculateAverageValue(values)
  return average === null ? null : Math.round(average)
}

function calculateAverageValue(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function formatAverageCount(value: number | null): string {
  if (value === null) return '--'

  const roundedValue = Math.round(value * 10) / 10
  if (roundedValue === 0 && value > 0) return '<0,1'
  if (Number.isInteger(roundedValue)) return `${roundedValue}`

  return roundedValue.toLocaleString('de-DE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

function calculateMedian(values: number[]): number | null {
  if (values.length === 0) return null
  const sortedValues = [...values].sort((left, right) => left - right)
  const middleIndex = Math.floor(sortedValues.length / 2)

  return sortedValues.length % 2 === 0
    ? Math.round((sortedValues[middleIndex - 1] + sortedValues[middleIndex]) / 2)
    : sortedValues[middleIndex]
}

function calculateQualityBreakdown(entry: PuzzleCompletionRecord): ScoreBreakdown | null {
  if (!entry.hasDetailedProfile) return null

  const corrections = getCompletionExtraMoves(entry)
  const correctionPenalty = Math.min(48, corrections * 4)
  const hintPenalty = Math.min(28, entry.hintCount * 8)
  const autoPenalty = Math.min(36, entry.suggestedMoveCount * 12)
  const assistancePenalty = entry.assistanceMode === 'clean' ? 0 : 8

  return {
    score: Math.max(0, Math.round(100 - correctionPenalty - hintPenalty - autoPenalty - assistancePenalty)),
    correctionPenalty,
    hintPenalty,
    autoPenalty,
    assistancePenalty,
    corrections,
    hints: entry.hintCount,
    autoMoves: entry.suggestedMoveCount,
  }
}

function calculateQualityScore(entry: PuzzleCompletionRecord): number | null {
  return calculateQualityBreakdown(entry)?.score ?? null
}

function getAverageScoreBreakdown(entries: PuzzleCompletionRecord[]): ScoreBreakdown | null {
  const breakdowns = entries
    .map((entry) => calculateQualityBreakdown(entry))
    .filter((breakdown): breakdown is ScoreBreakdown => breakdown !== null)

  if (breakdowns.length === 0) return null

  const average = (selector: (breakdown: ScoreBreakdown) => number): number =>
    breakdowns.reduce((sum, breakdown) => sum + selector(breakdown), 0) / breakdowns.length

  return {
    score: Math.round(average((breakdown) => breakdown.score)),
    correctionPenalty: average((breakdown) => breakdown.correctionPenalty),
    hintPenalty: average((breakdown) => breakdown.hintPenalty),
    autoPenalty: average((breakdown) => breakdown.autoPenalty),
    assistancePenalty: average((breakdown) => breakdown.assistancePenalty),
    corrections: average((breakdown) => breakdown.corrections),
    hints: average((breakdown) => breakdown.hints),
    autoMoves: average((breakdown) => breakdown.autoMoves),
  }
}

function formatPenaltyValue(value: number): string {
  const formattedValue = formatAverageCount(value)
  return value > 0 ? `-${formattedValue}` : '0'
}

function formatShare(part: number, total: number): string {
  if (total <= 0) return '0%'
  return `${Math.round((part / total) * 100)}%`
}

function buildScoreBreakdownData(breakdown: ScoreBreakdown | null): ScoreBreakdownDatum[] {
  if (!breakdown) return []

  return [
    {
      key: 'score',
      label: 'Score',
      value: breakdown.score,
      displayValue: `${breakdown.score}/100`,
      detail: 'Verbleibende Punkte nach allen Abzügen.',
      color: SCORE_BREAKDOWN_COLORS.score,
    },
    {
      key: 'corrections',
      label: 'Korrekturen',
      value: breakdown.correctionPenalty,
      displayValue: formatPenaltyValue(breakdown.correctionPenalty),
      detail: `${formatAverageCount(breakdown.corrections)} Korrekturen, 4 Punkte Abzug je Korrektur, maximal 48.`,
      color: SCORE_BREAKDOWN_COLORS.corrections,
    },
    {
      key: 'hints',
      label: 'Hinweise',
      value: breakdown.hintPenalty,
      displayValue: formatPenaltyValue(breakdown.hintPenalty),
      detail: `${formatAverageCount(breakdown.hints)} Hinweise, 8 Punkte Abzug je Hinweis, maximal 28.`,
      color: SCORE_BREAKDOWN_COLORS.hints,
    },
    {
      key: 'auto',
      label: 'Auto-Züge',
      value: breakdown.autoPenalty,
      displayValue: breakdown.autoPenalty >= 36 ? '-36 max.' : formatPenaltyValue(breakdown.autoPenalty),
      detail: `${formatAverageCount(breakdown.autoMoves)} Auto-Züge, 12 Punkte Abzug je Auto-Zug, maximal 36.`,
      color: SCORE_BREAKDOWN_COLORS.auto,
    },
    {
      key: 'assistance',
      label: 'Hilfe-Modus',
      value: breakdown.assistancePenalty,
      displayValue: formatPenaltyValue(breakdown.assistancePenalty),
      detail: breakdown.assistancePenalty > 0 ? '8 Punkte Abzug, sobald der Lauf nicht clean ist.' : 'Kein Abzug bei cleanem Lauf.',
      color: SCORE_BREAKDOWN_COLORS.assistance,
    },
  ]
}

function buildAverageScoreBreakdownData(
  entries: PuzzleCompletionRecord[],
  breakdown: ScoreBreakdown | null
): ScoreBreakdownDatum[] {
  const data = buildScoreBreakdownData(breakdown)
  const profiledEntries = entries.filter((entry) => entry.hasDetailedProfile)

  if (!breakdown || profiledEntries.length === 0) return data

  const totalActionMoves = profiledEntries.reduce((sum, entry) => sum + entry.actionMoves, 0)
  const totalNetMoves = profiledEntries.reduce((sum, entry) => sum + entry.moves, 0)
  const totalCorrections = profiledEntries.reduce((sum, entry) => sum + getCompletionExtraMoves(entry), 0)
  const totalHints = profiledEntries.reduce((sum, entry) => sum + entry.hintCount, 0)
  const totalAutoMoves = profiledEntries.reduce((sum, entry) => sum + entry.suggestedMoveCount, 0)
  const assistedRuns = profiledEntries.filter((entry) => entry.assistanceMode !== 'clean').length

  return data.map((datum) => {
    switch (datum.key) {
      case 'score':
        return {
          ...datum,
          detail: `Durchschnitt aus ${profiledEntries.length} Laufprofilen mit ${totalActionMoves} Aktionen insgesamt (${totalNetMoves} Netto-Züge).`,
        }
      case 'corrections':
        return {
          ...datum,
          detail: `${totalCorrections} Korrekturen bei ${totalActionMoves} Aktionen insgesamt (${formatShare(totalCorrections, totalActionMoves)}). Im Schnitt ${formatAverageCount(breakdown.corrections)} pro Lauf.`,
        }
      case 'hints':
        return {
          ...datum,
          detail: `${totalHints} Hinweise bei ${totalActionMoves} Aktionen insgesamt (${formatShare(totalHints, totalActionMoves)}). Im Schnitt ${formatAverageCount(breakdown.hints)} pro Lauf.`,
        }
      case 'auto':
        return {
          ...datum,
          detail: `${totalAutoMoves} Auto-Züge bei ${totalActionMoves} Aktionen insgesamt (${formatShare(totalAutoMoves, totalActionMoves)}). Die Score-Strafe ist bei 36 Punkten gedeckelt.`,
        }
      case 'assistance':
        return {
          ...datum,
          detail: `${assistedRuns} von ${profiledEntries.length} Laufprofilen waren nicht clean. Dafür fallen im Schnitt ${formatPenaltyValue(breakdown.assistancePenalty)} Punkte an.`,
        }
      default:
        return datum
    }
  })
}

function buildFavoriteDifficultyData(
  rows: DifficultyReportRow[],
  favoriteDifficultyKey: string | null,
  difficultyColorMap: ReadonlyMap<string, string>
): FavoriteDifficultyDatum[] {
  const solvedRows = rows
    .filter((row) => row.solveCount > 0)
    .sort((left, right) => right.solveCount - left.solveCount || left.option.label.localeCompare(right.option.label))
  const totalSolves = solvedRows.reduce((sum, row) => sum + row.solveCount, 0)
  if (totalSolves === 0) return []

  const favoriteRow = favoriteDifficultyKey
    ? solvedRows.find((row) => `${row.option.rows}x${row.option.cols}` === favoriteDifficultyKey)
    : null
  const featuredRows =
    favoriteRow && solvedRows.slice(0, 4).every((row) => row !== favoriteRow)
      ? [...solvedRows.filter((row) => row !== favoriteRow).slice(0, 3), favoriteRow]
      : solvedRows.slice(0, 4)
  const featuredKeys = new Set(featuredRows.map((row) => `${row.option.rows}x${row.option.cols}`))
  const remainingRows = solvedRows.filter((row) => !featuredKeys.has(`${row.option.rows}x${row.option.cols}`))

  const data: FavoriteDifficultyDatum[] = featuredRows.map((row, index) => {
    const key = getStatsDifficultyKey(row.option)
    const isFavorite = key === favoriteDifficultyKey

    return {
      key,
      label: row.option.label,
      solveCount: row.solveCount,
      share: Math.round((row.solveCount / totalSolves) * 100),
      medianTime: row.medianTime,
      medianMoves: row.medianMoves,
      isFavorite,
      color: difficultyColorMap.get(key) ?? STATS_DIFFICULTY_COLORS[index % STATS_DIFFICULTY_COLORS.length],
    }
  })

  if (remainingRows.length > 0) {
    const remainingSolves = remainingRows.reduce((sum, row) => sum + row.solveCount, 0)
    data.push({
      key: 'other',
      label: 'Weitere',
      solveCount: remainingSolves,
      share: Math.round((remainingSolves / totalSolves) * 100),
      medianTime: null,
      medianMoves: null,
      isFavorite: false,
      color: '#94a3b8',
    })
  }

  return data
}

function buildTrendPoints(
  entries: PuzzleCompletionRecord[],
  medalsByCompletionId: Map<string, ChallengeMedal> = new Map()
): TrendPoint[] {
  return entries.map((entry, index) => {
    const corrections = entry.hasDetailedProfile ? getCompletionExtraMoves(entry) : null
    return {
      id: entry.id,
      index: index + 1,
      difficultyKey: getCompletionDifficultyKey(entry),
      date: entry.completedAt,
      dayKey: getLocalDateKey(entry.completedAt),
      label: formatShortDate(entry.completedAt),
      difficulty: formatDifficultyLabel(entry.config),
      actions: entry.hasDetailedProfile ? entry.actionMoves : null,
      moves: entry.moves,
      corrections,
      time: entry.time,
      quality: calculateQualityScore(entry),
      hints: entry.hasDetailedProfile ? entry.hintCount : null,
      autoMoves: entry.hasDetailedProfile ? entry.suggestedMoveCount : null,
      runType: entry.hasDetailedProfile ? formatAssistanceModeLabel(entry.assistanceMode) : 'Legacy',
      challengeMedal: medalsByCompletionId.get(entry.id) ?? null,
    }
  })
}

function getCompletionDifficultyKey(entry: Pick<PuzzleCompletionRecord, 'config'>): string {
  return getStatsDifficultyKey(entry.config)
}

function getTrendMetricValue(point: TrendPoint, metric: TrendMetric): number | null {
  switch (metric) {
    case 'moves': return point.moves
    case 'corrections': return point.corrections
    case 'time':
      return point.time
    case 'actions':
    default:
      return point.actions
  }
}

function buildTrendSeriesChartPoints(points: TrendPoint[], metric: TrendMetric, windowSize: number): Record<string, TrendSeriesChartPoint[]> {
  const seriesPoints = points.reduce<Record<string, TrendSeriesChartPoint[]>>((result, point) => {
    const metricValue = getTrendMetricValue(point, metric)

    if (metricValue === null) return result

    const existingPoints = result[point.difficultyKey] ?? []
    result[point.difficultyKey] = existingPoints
    existingPoints.push(
      {
        id: point.id,
        index: point.index,
        value: metricValue,
        movingAverage: null,
        source: point,
      }
    )

    return result
  }, {})

  return Object.fromEntries(
    Object.entries(seriesPoints).map(([seriesKey, series]) => [
      seriesKey,
      series.map((point, index) => {
        if (index + 1 < windowSize) return point

        const window = series.slice(index + 1 - windowSize, index + 1)
        const movingAverage = window.reduce((sum, windowPoint) => sum + windowPoint.value, 0) / window.length

        return { ...point, movingAverage }
      }),
    ])
  )
}

function getHistogramSeriesDataKey(difficultyKey: string): string {
  return `difficulty_${difficultyKey.replace('x', '_')}`
}

function formatHistogramBoundary(seconds: number): string {
  const roundedSeconds = Math.max(0, Math.round(seconds))
  const hours = Math.floor(roundedSeconds / 3600)
  const minutes = Math.floor((roundedSeconds % 3600) / 60)
  const remainingSeconds = roundedSeconds % 60

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')} h`
  }

  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
}

function formatHistogramValue(value: number, metric: TrendMetric): string {
  return metric === 'time' ? formatHistogramBoundary(value) : `${Math.round(value)}`
}

function getDenseValueWindow(values: number[]): { firstValue: number; lastValue: number } {
  const sortedValues = [...values].sort((left, right) => left - right)
  const windowSize = Math.max(1, Math.ceil(sortedValues.length * HISTOGRAM_CORE_SHARE))
  let bestStartIndex = 0
  let bestWidth = Number.POSITIVE_INFINITY

  for (let startIndex = 0; startIndex + windowSize - 1 < sortedValues.length; startIndex += 1) {
    const endIndex = startIndex + windowSize - 1
    const width = sortedValues[endIndex] - sortedValues[startIndex]
    if (width < bestWidth) {
      bestWidth = width
      bestStartIndex = startIndex
    }
  }

  const firstValue = sortedValues[bestStartIndex] ?? 0
  return {
    firstValue,
    lastValue: sortedValues[bestStartIndex + windowSize - 1] ?? firstValue,
  }
}

function getNiceActionBucketStep(actions: number[]): number {
  const { firstValue, lastValue } = getDenseValueWindow(actions)
  const rawStep = Math.max(1, (lastValue - firstValue) / ACTION_HISTOGRAM_TARGET_CORE_BUCKETS)
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const normalizedStep = rawStep / magnitude
  const niceNormalizedStep = normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10
  return Math.max(1, niceNormalizedStep * magnitude)
}

function getHistogramDenseRange(values: number[], coreStep: number): { minSeconds: number; maxSeconds: number } {
  const { firstValue, lastValue } = getDenseValueWindow(values)
  const minSeconds = Math.floor(firstValue / coreStep) * coreStep
  const maxSeconds = Math.max(
    minSeconds + coreStep,
    (Math.floor(lastValue / coreStep) + 1) * coreStep
  )

  return { minSeconds, maxSeconds }
}

function buildHistogramBucketRanges(
  values: number[],
  coreStep: number,
  tailSteps: number[]
): Array<{ minSeconds: number; maxSeconds: number }> {
  const maximumValue = Math.max(...values)
  const denseRange = getHistogramDenseRange(values, coreStep)
  const coreRanges: Array<{ minSeconds: number; maxSeconds: number }> = []

  for (
    let minSeconds = denseRange.minSeconds;
    minSeconds < denseRange.maxSeconds;
    minSeconds += coreStep
  ) {
    coreRanges.push({
      minSeconds,
      maxSeconds: minSeconds + coreStep,
    })
  }

  const leftRanges: Array<{ minSeconds: number; maxSeconds: number }> = []
  let leftCursor = denseRange.minSeconds
  let leftStepIndex = 0
  while (leftCursor > 0) {
    const step = tailSteps[leftStepIndex] ?? tailSteps[tailSteps.length - 1]
    const minSeconds = Math.max(0, leftCursor - step)
    leftRanges.unshift({ minSeconds, maxSeconds: leftCursor })
    leftCursor = minSeconds
    leftStepIndex += 1
  }

  const rightRanges: Array<{ minSeconds: number; maxSeconds: number }> = []
  let rightCursor = denseRange.maxSeconds
  let rightStepIndex = 0
  while (rightCursor <= maximumValue) {
    const step = tailSteps[rightStepIndex] ?? tailSteps[tailSteps.length - 1]
    rightRanges.push({ minSeconds: rightCursor, maxSeconds: rightCursor + step })
    rightCursor += step
    rightStepIndex += 1
  }

  return [...leftRanges, ...coreRanges, ...rightRanges]
}

function buildSolveTimeHistogram(
  entries: PuzzleCompletionRecord[],
  visibleSeries: TrendDifficultySeries[],
  metric: TrendMetric,
  equalWidths: boolean
): SolveTimeHistogramSummary {
  const visibleSeriesMap = new Map(visibleSeries.map((series) => [series.key, series]))
  const histogramEntries = entries.filter(entry => {
    const value = measure(entry, metric)
    return visibleSeriesMap.has(getCompletionDifficultyKey(entry)) && value !== null && Number.isFinite(value) && value >= 0
  })

  if (histogramEntries.length === 0) {
    return {
      data: [],
      total: 0,
      median: null,
      peakLabel: null,
      axisMaximum: null,
      compressedGapCount: 0,
      coreStep: null,
    }
  }

  const values = histogramEntries.map((entry) => measure(entry, metric)!)
  const baseStep = metric === 'time' ? HISTOGRAM_CORE_BUCKET_STEP : getNiceActionBucketStep(values)
  const coreStep = equalWidths ? baseStep * Math.max(1, Math.ceil((Math.max(...values) - Math.min(...values)) / (12 * baseStep))) : baseStep
  const tailSteps = metric === 'time'
    ? HISTOGRAM_TAIL_BUCKET_STEPS
    : ACTION_HISTOGRAM_TAIL_STEP_FACTORS.map((factor) => factor * coreStep)
  const first = Math.floor(Math.min(...values) / coreStep) * coreStep
  const bucketRanges = equalWidths
    ? Array.from({ length: 1 + Math.floor((Math.max(...values) - first) / coreStep) }, (_, i) =>
      ({ minSeconds: first + i * coreStep, maxSeconds: first + (i + 1) * coreStep }))
    : buildHistogramBucketRanges(values, coreStep, tailSteps)
  const buckets: SolveTimeHistogramDatum[] = bucketRanges.map(({ minSeconds, maxSeconds }, index) => ({
        id: `solve-${metric}-${index}`,
        label: `${formatHistogramValue(minSeconds, metric)}-${formatHistogramValue(maxSeconds, metric)}`,
        displayIndex: index,
        minSeconds,
        maxSeconds,
        total: 0,
        gapMarker: 0,
        isGap: false,
        skippedBucketCount: 0,
        medianTime: null,
        averageTime: null,
        medianActions: null,
        averageActions: null,
        averageMoves: null,
        cleanCount: 0,
        assistedCount: 0,
        isPeak: false,
        breakdown: [],
  }))
  const bucketEntries = new Map<string, PuzzleCompletionRecord[]>()
  const difficultyTotals = histogramEntries.reduce<Map<string, number>>((totals, entry) => {
    const difficultyKey = getCompletionDifficultyKey(entry)
    totals.set(difficultyKey, (totals.get(difficultyKey) ?? 0) + 1)
    return totals
  }, new Map())

  histogramEntries.forEach((entry) => {
    const value = measure(entry, metric)!
    const bucketIndex = buckets.findIndex((bucket, index) => (
      value >= bucket.minSeconds
      && (value < bucket.maxSeconds || index === buckets.length - 1)
    ))
    if (bucketIndex < 0) return

    const bucket = buckets[bucketIndex]
    const difficultyKey = getCompletionDifficultyKey(entry)
    const dataKey = getHistogramSeriesDataKey(difficultyKey)

    bucket.total += 1
    bucket[dataKey] = (typeof bucket[dataKey] === 'number' ? bucket[dataKey] : 0) + 1
    bucketEntries.set(bucket.id, [...(bucketEntries.get(bucket.id) ?? []), entry])
  })

  buckets.forEach((bucket) => {
    const entriesInBucket = bucketEntries.get(bucket.id) ?? []
    bucket.medianTime = calculateMedian(entriesInBucket.map((entry) => entry.time))
    bucket.averageTime = calculateAverage(entriesInBucket.map((entry) => entry.time))
    bucket.medianActions = calculateMedian(entriesInBucket.map(entry => measure(entry, metric)!))
    bucket.averageActions = calculateAverage(entriesInBucket.map(entry => measure(entry, metric)!))
    bucket.averageMoves = calculateAverage(entriesInBucket.map((entry) => entry.moves))
    bucket.cleanCount = entriesInBucket.filter((entry) => (
      entry.hasDetailedProfile && entry.assistanceMode === 'clean'
    )).length
    bucket.assistedCount = entriesInBucket.filter((entry) => (
      entry.hasDetailedProfile && entry.assistanceMode !== 'clean'
    )).length
    bucket.breakdown = visibleSeries
      .map((series) => ({
        key: series.key,
        label: series.label,
        color: series.color,
        count: typeof bucket[getHistogramSeriesDataKey(series.key)] === 'number'
          ? bucket[getHistogramSeriesDataKey(series.key)] as number
          : 0,
        shareOfBucket: 0,
        shareOfDifficulty: 0,
      }))
      .filter((entry) => entry.count > 0)
      .map((entry) => ({
        ...entry,
        shareOfBucket: Math.round((entry.count / bucket.total) * 100),
        shareOfDifficulty: Math.round((entry.count / (difficultyTotals.get(entry.key) ?? entry.count)) * 100),
      }))
  })

  const peakBucket = buckets.reduce((peak, bucket) => bucket.total > peak.total ? bucket : peak, buckets[0])
  if (peakBucket) peakBucket.isPeak = true
  const compressedBuckets = buckets.reduce<SolveTimeHistogramDatum[]>((result, bucket) => {
    if (equalWidths || bucket.total > 0) {
      result.push(bucket)
      return result
    }

    const previousBucket = result[result.length - 1]
    if (previousBucket?.isGap) {
      previousBucket.maxSeconds = bucket.maxSeconds
      previousBucket.skippedBucketCount += 1
      return result
    }

    result.push({
      ...bucket,
      id: `solve-${metric}-gap-${bucket.id}`,
      label: '...',
      gapMarker: Math.max(1, Math.ceil((peakBucket?.total ?? 1) * 0.12)),
      isGap: true,
      skippedBucketCount: 1,
    })
    return result
  }, [])
  let displayIndex = 0
  compressedBuckets.forEach((bucket, index) => {
    if (index > 0) {
      const previousBucket = compressedBuckets[index - 1]
      displayIndex += bucket.isGap || previousBucket.isGap ? HISTOGRAM_GAP_POSITION_STEP : 1
    }
    bucket.displayIndex = displayIndex
  })

  return {
    data: compressedBuckets,
    total: histogramEntries.length,
    median: calculateMedian(values),
    peakLabel: peakBucket?.label ?? null,
    axisMaximum: buckets[buckets.length - 1]?.maxSeconds ?? null,
    compressedGapCount: compressedBuckets.filter((bucket) => bucket.isGap).length,
    coreStep,
  }
}

function getHistogramChartLayout(bucketCount: number): {
  barCategoryGap: string
  maxBarSize: number
} {
  if (bucketCount >= 8) return { barCategoryGap: '3%', maxBarSize: 44 }
  if (bucketCount >= 7) return { barCategoryGap: '6%', maxBarSize: 50 }
  if (bucketCount >= 6) return { barCategoryGap: '9%', maxBarSize: 56 }
  if (bucketCount >= 5) return { barCategoryGap: '12%', maxBarSize: 62 }
  if (bucketCount >= 4) return { barCategoryGap: '15%', maxBarSize: 68 }
  return { barCategoryGap: '18%', maxBarSize: 72 }
}

function getTrendTicks(points: Array<{ index: number }>): number[] {
  const maximumTicks = 10
  if (points.length <= maximumTicks) return points.map((point) => point.index)

  const lastIndex = points.length - 1
  const step = lastIndex / (maximumTicks - 1)
  return Array.from({ length: maximumTicks }, (_, index) => {
    const pointIndex = Math.round(index * step)
    return points[pointIndex]?.index ?? index + 1
  })
}

function getTrendAxisDomain(points: Array<{ index: number }>): [number, number] {
  if (points.length === 0) return [0, 1]

  const firstIndex = points[0]?.index ?? 1
  const lastIndex = points[points.length - 1]?.index ?? firstIndex

  return [
    Math.max(0, firstIndex - 0.5),
    lastIndex + 0.5,
  ]
}

function getTrendAxisSummary(points: TrendPoint[]): string {
  if (points.length === 0) return ''

  const dayCount = new Set(points.map((point) => point.dayKey)).size
  if (points.length === 1) {
    return 'X-Achse: ein einzelner Lauf; Datum und Uhrzeit stehen im Tooltip.'
  }

  if (dayCount === 1) {
    const dateLabel = points[0]?.label ?? 'diesem Tag'
    return `X-Achse: ${points.length} Einzelläufe am ${dateLabel}, als Lauf 1-${points.length} gezeigt.`
  }

  return `X-Achse: ${points.length} Einzelläufe über ${dayCount} Tage in zeitlicher Reihenfolge.`
}

function getTrendReferenceStats(values: number[]): TrendReferenceStats {
  if (values.length === 0) {
    return { best: null, median: null, worst: null }
  }

  return {
    best: Math.min(...values),
    median: calculateMedian(values),
    worst: Math.max(...values),
  }
}

function getTrendValueFormatter(metric: TrendMetric): (value: unknown) => string {
  return (value) => {
    if (typeof value !== 'number') return '--'
    if (metric === 'time') return formatOptionalDuration(value)
    return `${value}`
  }
}

function formatTrendMovingAverage(value: number | null, metric: TrendMetric): string {
  if (value === null) return '--'
  if (metric === 'time') return formatOptionalDuration(Math.round(value))

  const roundedValue = Math.round(value * 10) / 10
  return `${roundedValue}`
}

function formatTrendDelta(fromValue: number | null, toValue: number | null, metric: TrendMetric): string | null {
  if (fromValue === null || toValue === null) return null

  const delta = toValue - fromValue
  if (metric === 'time') return formatSeriesTimeDelta(delta)
  if (delta === 0) return 'Gleich'

  return `${Math.abs(delta)} ${metrics[metric]} ${delta < 0 ? 'weniger' : 'mehr'}`
}

function getTrendAxis({ best, worst }: TrendReferenceStats) {
  if (best === null || worst === null) return { domain: [0, 1], ticks: [0, 1] }

  // Round outwards to keep the extreme points clear of the chart edges.
  const targetStep = Math.max(1, (worst - best) / 4)
  const scale = 10 ** Math.floor(Math.log10(targetStep))
  const step = ([1, 2, 5].find(factor => factor * scale >= targetStep) ?? 10) * scale
  const start = Math.max(0, Math.floor((best - 1) / step) * step)
  const end = Math.ceil((worst + 1) / step) * step
  const ticks = Array.from({ length: 1 + (end - start) / step }, (_, i) => start + i * step)
  return { domain: [start, end], ticks }
}

function buildKpiCards(
  stats: PuzzleStats | null,
  latestCompletion: PuzzleCompletionRecord | null,
  assistanceSummary: AssistanceSummary,
  completionHistory: PuzzleCompletionRecord[]
): KpiCard[] {
  const profiledHistory = completionHistory.filter((entry) => entry.hasDetailedProfile)
  const averageActionMoves = calculateAverage(profiledHistory.map((entry) => entry.actionMoves))
  const averageCorrections = calculateAverageValue(profiledHistory.map((entry) => getCompletionExtraMoves(entry)))
  const ghostRuns = profiledHistory.filter((entry) => (entry.ghostUsageCount ?? 0) > 0)
  const totalGhostSeconds = Math.round(
    profiledHistory.reduce((sum, entry) => sum + (entry.ghostUsageDurationMs ?? 0), 0) / 1000
  )
  const heatmapRuns = profiledHistory.filter((entry) => (entry.heatmapUsageCount ?? 0) > 0)
  const totalHeatmapSeconds = Math.round(
    profiledHistory.reduce((sum, entry) => sum + (entry.heatmapUsageDurationMs ?? 0), 0) / 1000
  )

  return [
    {
      id: 'games',
      label: 'Spiele',
      value: `${stats?.totalSolved ?? 0}`,
      detail: `${stats?.activeDays ?? 0} aktive Tage`,
      helpText: 'Anzahl aller abgeschlossenen und gespeicherten Puzzle-Siege. Aktive Tage zählen Kalendertage mit mindestens einem Sieg.',
      springValue: stats?.totalSolved ?? 0,
    },
    {
      id: 'success-rate',
      label: 'Erfolgsrate',
      value: (stats?.totalSolved ?? 0) > 0 ? '100%' : '--',
      detail: 'Statistik erfasst abgeschlossene Siege.',
      helpText: 'Aktuell werden nur gelöste Läufe in den Stats gespeichert. Abgebrochene oder nicht gespeicherte Versuche zählen deshalb nicht in diese Quote.',
      springValue: (stats?.totalSolved ?? 0) > 0 ? 100 : null,
      springFormatter: (value) => `${Math.round(value)}%`,
    },
    {
      id: 'best-time',
      label: 'Beste Zeit',
      value: formatOptionalDuration(stats?.bestTime ?? null),
      detail: latestCompletion ? `Zuletzt ${formatDifficultyLabel(latestCompletion.config)}` : 'Noch kein Lauf',
      helpText: 'Schnellste gespeicherte Lösungszeit über alle Puzzle-Stufen hinweg. Der Zusatz zeigt die Stufe des letzten Siegs.',
      springValue: stats?.bestTime ?? null,
      springFormatter: (value) => formatOptionalDuration(Math.round(value)),
    },
    {
      id: 'average-actions',
      label: 'Durchschn. Aktionen',
      value: averageActionMoves === null ? '--' : `${averageActionMoves}`,
      detail: `${formatPercent(assistanceSummary.profileCoverage)} Datenqualität`,
      helpText: 'Durchschnitt der gespeicherten Gesamtaktionen in Läufen mit vollem Laufprofil. Aktionen enthalten auch Korrekturen und wiederholte Schritte.',
      springValue: averageActionMoves,
    },
    {
      id: 'average-corrections',
      label: 'Durchschn. Korrekturen (Undos)',
      value: formatAverageCount(averageCorrections),
      detail: 'Aktionen minus Netto-Züge.',
      helpText: 'Durchschnittliche Differenz aus Gesamtaktionen und Netto-Zügen. Sie zeigt, wie viele zusätzliche Korrekturschritte ein Lauf typischerweise enthält.',
      springValue: averageCorrections,
      springFormatter: formatAverageCount,
    },
    {
      id: 'clean-rate',
      label: 'Clean-Quote',
      value: formatPercent(assistanceSummary.cleanRate),
      detail: `${assistanceSummary.cleanSolvedCount} clean gelöst`,
      helpText: 'Anteil der abgeschlossenen Läufe ohne Hilfen (Hinweise, Ghost, Heatmap, Auto-Züge oder Solver-Unterstützung). Ältere Läufe ohne Detailprofil können als Legacy erscheinen.',
      springValue: assistanceSummary.cleanRate,
      springFormatter: (value) => formatPercent(Math.round(value)),
    },
    {
      id: 'ghost-usage',
      label: 'Ghost-Nutzung',
      value: `${ghostRuns.length}`,
      detail: `${totalGhostSeconds}s Geisterbild`,
      helpText: 'Läufe mit aktivierter Geisteransicht und aufsummierte sichtbare Dauer. Dies wird separat von Hinweisen und Auto-Zügen erfasst.',
      springValue: ghostRuns.length,
    },
    {
      id: 'heatmap-usage',
      label: 'Heatmap-Nutzung',
      value: `${heatmapRuns.length}`,
      detail: `${totalHeatmapSeconds}s Heatmap`,
      helpText: 'Läufe mit aktivierter Heatmap und aufsummierte sichtbare Dauer. Dies wird separat von Hinweisen und Auto-Zügen erfasst.',
      springValue: heatmapRuns.length,
    },
  ]
}

function buildDonutSegments(assistanceSummary: AssistanceSummary): DonutSegment[] {
  return [
    { key: 'clean', label: 'Clean', value: assistanceSummary.cleanSolvedCount, color: ASSISTANCE_COLORS.clean },
    { key: 'hinted', label: 'Mit Hilfen', value: assistanceSummary.hintedSolvedCount, color: ASSISTANCE_COLORS.hinted },
    { key: 'auto', label: 'Auto/Solver', value: assistanceSummary.autoAssistedSolvedCount, color: ASSISTANCE_COLORS.auto },
    { key: 'legacy', label: 'Legacy', value: assistanceSummary.legacySolvedCount, color: ASSISTANCE_COLORS.legacy },
  ].filter((segment) => segment.value > 0)
}

function renderKpiCards(cards: KpiCard[]) {
  return (
    <div className="stats-visual-kpi-grid">
      {cards.map((card) => (
        <article
          key={card.id}
          className="stats-report-card stats-visual-kpi-card"
          tabIndex={0}
          data-app-tooltip={card.helpText}
        >
          <span className="stats-kpi-label-row">
            <span className="saved-games-kicker">{card.label}</span>
            <Info className="stats-kpi-help-icon" aria-hidden="true" />
          </span>
          <strong className="stats-report-card-value">
            <SpringNumber
              value={card.springValue}
              from={0}
              durationMs={1700}
              fallback={card.value}
              formatter={card.springFormatter}
            />
          </strong>
          <p className="stats-report-card-copy">{card.detail}</p>
        </article>
      ))}
    </div>
  )
}

function renderScoreBreakdownChart(data: ScoreBreakdownDatum[], label: string) {
  if (data.length === 0) {
    return (
      <div className="stats-empty-state dashboard-empty-state">
        <span className="empty-icon" aria-hidden="true"><Activity /></span>
        <p>Noch keine Laufprofil-Daten vorhanden.</p>
      </div>
    )
  }

  return (
    <div className="stats-score-breakdown-frame" aria-label={label}>
      <ResponsiveContainer width="100%" height={150}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 10, right: 54, bottom: 8, left: 0 }}
        >
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis
            type="number"
            domain={[0, 100]}
            ticks={[0, 50, 100]}
            tickFormatter={(value) => `${value}`}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={124}
            tick={(tickProps: ScoreBreakdownTickProps) => renderScoreBreakdownTick(tickProps, data)}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <Bar dataKey="value" radius={[0, 999, 999, 0]} barSize={16}>
            {data.map((datum) => (
              <Cell key={datum.key} fill={datum.color} />
            ))}
            <LabelList dataKey="displayValue" position="right" className="stats-score-breakdown-label" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="stats-score-breakdown-note">
        100 Startpunkte minus Abzüge. Die Auto-Zug-Strafe ist bei 36 Punkten gedeckelt.
      </p>
    </div>
  )
}

function renderScoreBreakdownTick({ x = 0, y = 0, payload }: ScoreBreakdownTickProps, data: ScoreBreakdownDatum[]) {
  const tickX = typeof x === 'number' ? x : Number(x)
  const tickY = typeof y === 'number' ? y : Number(y)
  const rawLabel = payload?.value
  const label = rawLabel === undefined ? '' : String(rawLabel)
  const datum = data.find((entry) => entry.label === label)

  return (
    <g className="stats-score-breakdown-tick" transform={`translate(${Number.isFinite(tickX) ? tickX : 0},${Number.isFinite(tickY) ? tickY : 0})`}>
      <text className="stats-score-breakdown-tick-label" x={-22} y={4} textAnchor="end">
        {label}
      </text>
      {datum ? (
        <foreignObject className="stats-score-breakdown-tick-help" x={-17} y={-8} width={17} height={17}>
          <button
            type="button"
            className="stats-score-breakdown-help-badge"
            aria-label={`${datum.label}: ${datum.detail}`}
            data-app-tooltip={`${datum.label}: ${datum.detail} Wert: ${datum.displayValue}.`}
          >
            ?
          </button>
        </foreignObject>
      ) : null}
    </g>
  )
}

function renderFavoriteDifficultyTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  const datum = payload[0]?.payload as FavoriteDifficultyDatum | undefined
  if (!datum) return null

  return (
    <CursorTooltipPortal active>
      <div className="stats-recharts-tooltip">
        <strong>{datum.label}</strong>
        <span>{datum.solveCount} Siege</span>
        <span>{datum.share}% Anteil an allen sichtbaren Siegen</span>
        <div className="stats-recharts-tooltip-list">
          <span>Medianzeit: {formatOptionalDuration(datum.medianTime)}</span>
          <span>Median-Züge: {formatOptionalMoves(datum.medianMoves)}</span>
        </div>
        {datum.isFavorite ? <small>Aktuelle Lieblingsstufe nach Siegzahl.</small> : null}
      </div>
    </CursorTooltipPortal>
  )
}

function renderFavoriteDifficultyChart(data: FavoriteDifficultyDatum[]) {
  if (data.length === 0) {
    return (
      <div className="stats-empty-state dashboard-empty-state">
        <span className="empty-icon" aria-hidden="true"><Activity /></span>
        <p>Noch keine gelösten Stufen vorhanden.</p>
      </div>
    )
  }

  return (
    <div className="stats-favorite-difficulty-frame" aria-label="Siege nach Lieblingsstufe">
      <ResponsiveContainer width="100%" height={150}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 10, right: 46, bottom: 8, left: 0 }}
        >
          <CartesianGrid horizontal={false} strokeDasharray="3 3" />
          <XAxis type="number" allowDecimals={false} tickFormatter={(value) => `${value}`} />
          <YAxis
            type="category"
            dataKey="label"
            width={82}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={renderFavoriteDifficultyTooltip} cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }} />
          <Bar dataKey="solveCount" radius={[0, 999, 999, 0]} barSize={16}>
            {data.map((datum) => (
              <Cell key={datum.key} fill={datum.color} />
            ))}
            <LabelList dataKey="solveCount" position="right" className="stats-favorite-difficulty-label" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="stats-favorite-difficulty-note">
        Balken zeigen Siege je Stufe; der Tooltip zeigt Anteil und Medianwerte.
      </p>
    </div>
  )
}

function renderTrendDot({ cx, cy, r, stroke, payload }: TrendDotProps, inspect: (index: number) => void) {
  if (typeof cx !== 'number' || typeof cy !== 'number') return null

  const medal = payload?.source.challengeMedal ?? null
  const parsedRadius = typeof r === 'number' ? r : typeof r === 'string' ? Number.parseFloat(r) : null
  const pointRadius = parsedRadius && Number.isFinite(parsedRadius) ? Math.max(4, parsedRadius) : 4
  const dotColor = stroke ?? 'currentColor'

  return (
    <g onClick={() => payload && inspect(payload.index)} className={`stats-trend-dot${medal ? ` has-medal is-${medal}` : ''}`}>
      <circle
        cx={cx}
        cy={cy}
        r={pointRadius}
        fill={dotColor}
        stroke={dotColor}
        strokeWidth={medal ? 2 : 1}
      />
    </g>
  )
}

function renderRechartsTooltip({ active, payload }: ChartTooltipProps, metric: TrendMetric, windowSize: number) {
  if (!active || !payload || payload.length === 0) return null

  const visiblePayload = payload.filter((item) => typeof item.value === 'number')
  const chartPoint = visiblePayload[0]?.payload as TrendSeriesChartPoint | undefined
  const point = chartPoint?.source ?? null
  if (!point) return null

  const movingAverage = chartPoint?.movingAverage ?? null
  const activeColor = visiblePayload[0]?.color ?? 'currentColor'
  const primaryMetricRow = metric === 'time'
    ? { label: 'Zeit', value: formatOptionalDuration(point.time) }
    : { label: metrics[metric], value: formatOptionalMoves(getTrendMetricValue(point, metric)) }
  const secondaryMetricRow = metric === 'time'
    ? { label: 'Aktionen', value: formatOptionalMoves(point.actions) }
    : { label: 'Zeit', value: formatOptionalDuration(point.time) }

  return (
    <CursorTooltipPortal active>
      <div className="stats-recharts-tooltip">
        <strong>{point.difficulty}</strong>
        <span>{formatChartTooltipDate(point.date)}</span>
        <span>{point.runType}</span>
        {point.challengeMedal ? (
          <span className="stats-recharts-tooltip-medal">
            <i aria-hidden="true">{getChallengeMedalEmoji(point.challengeMedal)}</i>
            {formatChallengeMedalLabel(point.challengeMedal)}-Lauf
          </span>
        ) : null}
        <div className="stats-recharts-tooltip-list">
          <span>
            <i aria-hidden="true" style={{ backgroundColor: activeColor }} />
            {primaryMetricRow.label}: {primaryMetricRow.value}
          </span>
          <span>{secondaryMetricRow.label}: {secondaryMetricRow.value}</span>
          {movingAverage !== null ? (
            <span>{windowSize}er-Trend: {formatTrendMovingAverage(movingAverage, metric)}</span>
          ) : null}
          {metric !== 'moves' && <span>Netto-Züge: {formatOptionalMoves(point.moves)}</span>}
          {metric !== 'corrections' && <span>Korrekturen: {formatExtraMoves(point.corrections)}</span>}
        </div>
        <small>
          {point.hints ?? 0} Hinweise, {point.autoMoves ?? 0} Auto-Züge
        </small>
      </div>
    </CursorTooltipPortal>
  )
}

function renderSolveTimeHistogramTooltip(
  { active, payload }: ChartTooltipProps,
  total: number,
  overallMedian: number | null,
  metric: TrendMetric
) {
  if (!active || !payload || payload.length === 0) return null

  const bucket = payload[0]?.payload as SolveTimeHistogramDatum | undefined
  if (!bucket) return null

  if (bucket.isGap) {
    return (
      <CursorTooltipPortal active>
        <div className="stats-recharts-tooltip stats-histogram-tooltip stats-histogram-gap-tooltip">
          <strong>Leeres Intervall · {metrics[metric]}</strong>
          <span>{formatHistogramValue(bucket.minSeconds, metric)}-{formatHistogramValue(bucket.maxSeconds, metric)}</span>
          <small>
            {bucket.skippedBucketCount} {bucket.skippedBucketCount === 1 ? 'leeres Intervall wurde' : 'leere Intervalle wurden'} kompakt zusammengefasst.
          </small>
        </div>
      </CursorTooltipPortal>
    )
  }

  if (bucket.total <= 0) return null

  const percentage = total > 0 ? Math.round((bucket.total / total) * 100) : 0
  const legacyCount = bucket.total - bucket.cleanCount - bucket.assistedCount
  const medianRelation = overallMedian === null
    ? null
    : bucket.maxSeconds <= overallMedian
      ? 'Dieser Bereich liegt unter dem Gesamtmedian.'
      : bucket.minSeconds >= overallMedian
        ? 'Dieser Bereich liegt über dem Gesamtmedian.'
        : 'Der Gesamtmedian liegt in diesem Bereich.'

  return (
    <CursorTooltipPortal active>
        <div className="stats-recharts-tooltip stats-histogram-tooltip">
          <strong>{bucket.label}</strong>
          <span>{bucket.total} {bucket.total === 1 ? 'Lauf' : 'Läufe'} · {percentage}% aller sichtbaren Läufe</span>
          <span>
            Intervallbreite: {metric === 'time'
              ? formatOptionalDuration(bucket.maxSeconds - bucket.minSeconds)
              : `${bucket.maxSeconds - bucket.minSeconds} ${metrics[metric]}`}
          </span>
          {bucket.isPeak ? <small className="stats-histogram-tooltip-highlight">Häufigster Bereich</small> : null}
        <div className="stats-recharts-tooltip-list stats-histogram-tooltip-summary">
          <span>
            Median im Bereich: {metric === 'time'
              ? formatOptionalDuration(bucket.medianTime)
              : formatOptionalMoves(bucket.medianActions)}
          </span>
          <span>
            Durchschnitt: {metric === 'time'
              ? formatOptionalDuration(bucket.averageTime)
              : formatOptionalMoves(bucket.averageActions)}
          </span>
          {metric === 'actions' ? <span>Durchschn. Zeit: {formatOptionalDuration(bucket.averageTime)}</span> : null}
          <span>Durchschn. Netto-Züge: {formatOptionalMoves(bucket.averageMoves)}</span>
          <span>
            Laufarten: {bucket.cleanCount} clean · {bucket.assistedCount} unterstützt
            {legacyCount > 0 ? ` · ${legacyCount} Legacy` : ''}
          </span>
        </div>
        <div className="stats-recharts-tooltip-list">
          {bucket.breakdown.map((entry) => (
            <span key={entry.key}>
              <i aria-hidden="true" style={{ backgroundColor: entry.color }} />
              {entry.label}: {entry.count} · {entry.shareOfBucket}% des Balkens · {entry.shareOfDifficulty}% der Stufe
            </span>
          ))}
        </div>
        {medianRelation ? <small>{medianRelation}</small> : null}
      </div>
    </CursorTooltipPortal>
  )
}

function renderDonutTooltip({ active, payload }: ChartTooltipProps, total: number) {
  if (!active || !payload || payload.length === 0) return null

  const segment = payload[0]?.payload as DonutSegment | undefined
  if (!segment) return null
  const percentage = total > 0 ? Math.round((segment.value / total) * 100) : 0

  return (
    <CursorTooltipPortal active>
      <div className="stats-recharts-tooltip">
        <strong>{segment.label}</strong>
        <span>{segment.value} Läufe</span>
        <span>{percentage}% der erfassten Siege</span>
      </div>
    </CursorTooltipPortal>
  )
}

function renderMedalDonutTooltip({ active, payload }: ChartTooltipProps, total: number) {
  if (!active || !payload || payload.length === 0) return null

  const segment = payload[0]?.payload as DonutSegment | undefined
  if (!segment) return null
  const percentage = total > 0 ? Math.round((segment.value / total) * 100) : 0

  return (
    <CursorTooltipPortal active>
      <div className="stats-recharts-tooltip">
        <strong>{segment.label}</strong>
        <span>{segment.value} {segment.value === 1 ? 'Motiv' : 'Motive'}</span>
        <span>{percentage}% der Motive mit Challenge-Medaille</span>
        <small>Pro Motiv zählt ausschließlich die beste erreichte Medaille.</small>
      </div>
    </CursorTooltipPortal>
  )
}

export default function UploadStatsVisualReport({
  stats,
  gallery = null,
  latestCompletion,
  favoriteDifficulty,
  fastestDifficulty,
  completionHistory,
  filteredHistory,
  historyFilter,
  historyFilterOptions,
  standardDifficultyStats,
  onHistoryFilterChange,
  onReloadView,
  onBackToStart,
  activeView,
  onActiveViewChange,
  footer,
  summary,
  primaryFocusRef,
  collections = [],
  isLoadingCollections = false,
  onReplayGalleryEntry = () => undefined,
  onOpenGalleryTagFilter = () => undefined,
  onFetchRandomImage = async () => undefined,
  onEditGalleryEntryTags = async () => undefined,
  onRetryGalleryTagging = async () => undefined,
  onCreateCollection = async () => undefined,
  onAddCollectionImages = async () => undefined,
}: UploadStatsVisualReportProps) {
  const shouldReduceMotion = useReducedMotionPreference()
  const [selectedLevel, setSelectedLevel] = useState<string | null>(() =>
    latestCompletion ? getStatsDifficultyKey(latestCompletion.config) : null
  )
  const [analysis, setAnalysis] = useState<'metrics' | 'charts' | null>(null)
  const analysisBackRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (analysis) {
      const back = analysisBackRef.current
      back?.focus({ preventScroll: true })
      back?.closest('.stats-visual-panel-swap')?.scrollTo?.(0, 0)
    }
  }, [analysis])
  const reportRef = useRef<HTMLElement>(null)
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('actions')
  const [trendRange, setTrendRange] = useState<HistoryRange>('all')
  const [histogramMetric, setHistogramMetric] = useState<TrendMetric>('time')
  const [equalWidths, setEqualWidths] = useState(false)
  const [histogramRange, setHistogramRange] = useState<HistoryRange>('all')
  const [chart, setChart] = useState<ChartName>('Verlauf')
  const [aid, setAid] = useState('')
  const [windowSize, setWindowSize] = useState(5)
  const [inspection, setInspection] = useState<PuzzleCompletionRecord[]>([])
  const [chartFull, setChartFull] = useState(false)
  const showHistogram = chart === 'Verteilung'
  const originalChart = showHistogram || chart === 'Verlauf'
  const chartRange = showHistogram ? histogramRange : trendRange
  const [showMovingAverage, setShowMovingAverage] = useState(true)
  const [referenceLines, setReferenceLines] = useState<Array<keyof TrendReferenceStats>>([])
  const [medalSelection, setMedalSelection] = useState<MedalSelection>({
    filter: 'all', sort: 'recent', page: 1, motifKey: null, series: {},
  })
  const [selectedMedalDetail, setSelectedMedalDetail] = useState<GalleryDisplayEntry | null>(null)
  const [collectingMedalEntry, setCollectingMedalEntry] = useState<GalleryDisplayEntry | null>(null)
  const [isSavingMedalCollection, setIsSavingMedalCollection] = useState(false)
  const [retryingMedalTagEntryId, setRetryingMedalTagEntryId] = useState<string | null>(null)
  const [isEditingMedalTags, setIsEditingMedalTags] = useState(false)
  const [focusedTrendDifficultyKey, setFocusedTrendDifficultyKey] = useState<string | null>(null)
  const [overviewDifficultyKey, setOverviewDifficultyKey] = useState<string | null>(null)
  const [rawStatsView, setRawStatsView] = useState<RawStatsView>('difficulties')
  const [isSavingRawExport, setIsSavingRawExport] = useState(false)
  const [rawExportStatus, setRawExportStatus] = useState<string | null>(null)

  const difficultyRows = useMemo(
    () => buildDifficultyReportRows(standardDifficultyStats, completionHistory),
    [completionHistory, standardDifficultyStats]
  )
  const solvedDifficultyRows = useMemo(
    () => difficultyRows.filter((row) => row.solveCount > 0),
    [difficultyRows]
  )
  const runGallery = useMemo(() => matchGallery(completionHistory, gallery?.entries ?? []), [completionHistory, gallery])
  const trendMedalsByCompletionId = useMemo(() => {
    const medals = new Map<string, ChallengeMedal>()
    runGallery.forEach((entry, id) => { if (entry.challengeMedal) medals.set(id, entry.challengeMedal) })
    return medals
  }, [runGallery])
  const [filters, setFilters] = useState<RunFilters>({})
  const matchingRuns = useMemo(
    () => filterRuns(filteredHistory, filters, trendMedalsByCompletionId),
    [filteredHistory, filters, trendMedalsByCompletionId]
  )
  const assistanceSummary = useMemo(
    () => getDerivedAssistanceSummary(stats, completionHistory),
    [completionHistory, stats]
  )
  const trendSeriesOptions = useMemo<TrendDifficultySeries[]>(
    () => {
      const difficultyColorMap = buildStatsDifficultyColorMap(solvedDifficultyRows)

      return solvedDifficultyRows.map((row, index) => {
        const key = getStatsDifficultyKey(row.option)

        return {
          key,
          label: row.option.label,
          color: difficultyColorMap.get(key) ?? STATS_DIFFICULTY_COLORS[index % STATS_DIFFICULTY_COLORS.length],
        }
      })
    },
    [solvedDifficultyRows]
  )
  const trendSeriesColorMap = useMemo(
    () => new Map(trendSeriesOptions.map((series) => [series.key, series.color])),
    [trendSeriesOptions]
  )
  const effectiveOverviewDifficultyKey = trendSeriesOptions.some((series) => series.key === overviewDifficultyKey)
    ? overviewDifficultyKey
    : null
  const effectiveFocusedTrendKey = trendSeriesOptions.some((series) => series.key === focusedTrendDifficultyKey)
    ? focusedTrendDifficultyKey
    : null
  const focusedTrendSeries = trendSeriesOptions.find((series) => series.key === effectiveFocusedTrendKey) ?? null
  const chartRuns = useMemo(() => {
    const level = effectiveFocusedTrendKey
      ? completionHistory.filter(r => getCompletionDifficultyKey(r) === effectiveFocusedTrendKey)
      : completionHistory
    return getHistoryRangeEntries(filterRuns(level, { mode: aid }, trendMedalsByCompletionId), chartRange)
  }, [completionHistory, effectiveFocusedTrendKey, aid, chartRange, trendMedalsByCompletionId])
  const trendChartPoints = useMemo(
    () => buildTrendPoints(chartRuns, trendMedalsByCompletionId),
    [chartRuns, trendMedalsByCompletionId]
  )
  const trendChartSeries = useMemo(
    () => focusedTrendSeries ? [focusedTrendSeries] : trendSeriesOptions,
    [focusedTrendSeries, trendSeriesOptions]
  )
  const trendSeriesChartPoints = useMemo(
    () => buildTrendSeriesChartPoints(trendChartPoints, trendMetric, windowSize),
    [trendChartPoints, trendMetric, windowSize]
  )
  const trendTicks = useMemo(() => getTrendTicks(trendChartPoints), [trendChartPoints])
  const trendXAxisDomain = useMemo(() => getTrendAxisDomain(trendChartPoints), [trendChartPoints])
  const trendAxisSummary = useMemo(() => getTrendAxisSummary(trendChartPoints), [trendChartPoints])
  const canShowMovingAverage = trendChartSeries.some((series) =>
    (trendSeriesChartPoints[series.key] ?? []).some((point) => point.movingAverage !== null)
  )
  const isMovingAverageVisible = showMovingAverage && canShowMovingAverage
  const selectedDifficultyEntries = useMemo(() => {
    if (effectiveOverviewDifficultyKey === null) {
      return completionHistory
    }

    return completionHistory.filter((entry) => getCompletionDifficultyKey(entry) === effectiveOverviewDifficultyKey)
  }, [completionHistory, effectiveOverviewDifficultyKey])
  const selectedOverviewDifficulty = trendSeriesOptions.find((series) => series.key === effectiveOverviewDifficultyKey) ?? null
  const selectedAssistanceSummary = useMemo(
    () => getDerivedAssistanceSummary(null, selectedDifficultyEntries),
    [selectedDifficultyEntries]
  )
  const kpiCards = useMemo(
    () => buildKpiCards(stats, latestCompletion, assistanceSummary, completionHistory),
    [assistanceSummary, completionHistory, latestCompletion, stats]
  )
  const donutSegments = useMemo(() => buildDonutSegments(selectedAssistanceSummary), [selectedAssistanceSummary])
  const medalDistribution = useMemo(
    () => buildMedalDistribution(gallery?.entries ?? []),
    [gallery]
  )
  const visibleMedalDistribution = useMemo(
    () => medalDistribution.filter((segment) => segment.value > 0),
    [medalDistribution]
  )
  const groupedMotifCards = useMemo(() => buildGroupedMotifCards(gallery?.entries ?? []), [gallery])
  const galleryDisplayEntries = useMemo(
    () => buildGalleryDisplayEntries(gallery?.entries ?? [], { difficultyFilter: 'all', assistanceFilter: 'all' }),
    [gallery]
  )
  const allGalleryTagLabels = useMemo(
    () => Array.from(new Set((gallery?.entries ?? []).flatMap((entry) => (entry.tags ?? []).map((tag) => tag.label))))
      .sort((left, right) => left.localeCompare(right, 'de')),
    [gallery]
  )
  const similarMedalEntries = useMemo(
    () => selectedMedalDetail ? getSimilarGalleryEntries(selectedMedalDetail, galleryDisplayEntries) : [],
    [galleryDisplayEntries, selectedMedalDetail]
  )
  const totalMedalMotifs = medalDistribution.reduce((sum, segment) => sum + segment.value, 0)
  const latestScoreBreakdown = useMemo(
    () => latestCompletion ? calculateQualityBreakdown(latestCompletion) : null,
    [latestCompletion]
  )
  const averageScoreBreakdown = useMemo(
    () => getAverageScoreBreakdown(selectedDifficultyEntries),
    [selectedDifficultyEntries]
  )
  const latestScoreBreakdownData = useMemo(
    () => buildScoreBreakdownData(latestScoreBreakdown),
    [latestScoreBreakdown]
  )
  const averageScoreBreakdownData = useMemo(
    () => buildAverageScoreBreakdownData(selectedDifficultyEntries, averageScoreBreakdown),
    [averageScoreBreakdown, selectedDifficultyEntries]
  )
  const favoriteDifficultyKey = favoriteDifficulty ? getCompletionDifficultyKey(favoriteDifficulty) : null
  const favoriteDifficultyChartData = useMemo(
    () => buildFavoriteDifficultyData(solvedDifficultyRows, favoriteDifficultyKey, trendSeriesColorMap),
    [favoriteDifficultyKey, solvedDifficultyRows, trendSeriesColorMap]
  )
  const visibleTrendValues = trendChartSeries.flatMap((series) =>
    (trendSeriesChartPoints[series.key] ?? []).map((point) => point.value)
  )
  const focusedTrendStats = getTrendReferenceStats(visibleTrendValues)
  const trendAxis = getTrendAxis(focusedTrendStats)
  const medalTrendMarkers = trendChartSeries.flatMap<TrendMedalMarker>((series) =>
    (trendSeriesChartPoints[series.key] ?? [])
      .filter((point) => point.source.challengeMedal !== null)
      .map((point) => ({
        id: point.id,
        index: point.index,
        value: point.value,
        medal: point.source.challengeMedal as ChallengeMedal,
      }))
  )
  const trendFormatter = getTrendValueFormatter(trendMetric)
  const lastTrendPoint = trendChartPoints[trendChartPoints.length - 1]
  const lastValue = lastTrendPoint ? getTrendMetricValue(lastTrendPoint, trendMetric) : null
  const chartMetric = showHistogram ? histogramMetric : trendMetric
  const compactTrendDelta = trendChartPoints.length >= 2 && trendChartPoints.length <= 3
    ? formatTrendDelta(
      getTrendMetricValue(trendChartPoints[0], trendMetric),
      getTrendMetricValue(trendChartPoints[trendChartPoints.length - 1], trendMetric),
      trendMetric
    )
    : null
  const averageQuality = averageScoreBreakdown?.score ?? null
  const solveTimeHistogram = useMemo(
    () => buildSolveTimeHistogram(chartRuns, trendChartSeries, histogramMetric, equalWidths),
    [histogramMetric, chartRuns, trendChartSeries, equalWidths]
  )
  const solveTimeHistogramLayout = getHistogramChartLayout(solveTimeHistogram.data.length)
  const solveTimeHistogramTickLabels = useMemo(
    () => new Map(solveTimeHistogram.data.map((bucket) => [bucket.displayIndex, bucket.label])),
    [solveTimeHistogram.data]
  )
  // Gap markers keep their space but must not displace a range label on narrow axes.
  const solveTimeHistogramTicks = solveTimeHistogram.data.filter(bucket => !bucket.isGap).map(bucket => bucket.displayIndex)
  const solveTimeHistogramLastIndex = solveTimeHistogram.data[solveTimeHistogram.data.length - 1]?.displayIndex ?? 0

  const renderDifficultyFilterControls = () => {
    if (trendSeriesOptions.length === 0) return null

    return (
      <div className="stats-visual-series-legend" aria-label="Schwierigkeiten filtern" onKeyDown={handleDirectionalFocusNavigation}>
        <AnimatedChipButton
          className={`dashboard-filter-chip stats-visual-series-chip${effectiveOverviewDifficultyKey === null ? ' is-active' : ''}`}
          onClick={() => setOverviewDifficultyKey(null)}
          disabled={effectiveOverviewDifficultyKey === null}
          aria-pressed={effectiveOverviewDifficultyKey === null}
          data-app-tooltip="Alle Schwierigkeitsstufen anzeigen."
          data-app-tooltip-position="top"
        >
          Alle
        </AnimatedChipButton>
        {trendSeriesOptions.map((series) => {
          const isSelected = effectiveOverviewDifficultyKey === series.key
          return (
            <AnimatedChipButton
              key={series.key}
              className={`dashboard-filter-chip stats-visual-series-chip${isSelected ? ' is-active' : ''}`}
              style={{ '--series-color': series.color } as CSSProperties}
              onClick={() => setOverviewDifficultyKey(series.key)}
              disabled={isSelected}
              aria-pressed={isSelected}
              data-app-tooltip={`Nur ${series.label} anzeigen.`}
              data-app-tooltip-position="top"
            >
              <i aria-hidden="true" />
              {series.label}
            </AnimatedChipButton>
          )
        })}
      </div>
    )
  }

  const histogramInfo = [
    equalWidths ? 'Gleiche Intervalle · ' + formatHistogramValue(solveTimeHistogram.coreStep ?? 0, histogramMetric) :
    `Hauptbereich: ${histogramMetric === 'time' ? '15-Sekunden-Intervalle' : `${solveTimeHistogram.coreStep ?? '--'}-Intervalle für ${metrics[histogramMetric]}`}, danach zunehmend größer`,
    `${histogramMetric === 'time' ? 'Zeitleiste' : metrics[histogramMetric]} bis: ${histogramMetric === 'time'
      ? formatOptionalDuration(solveTimeHistogram.axisMaximum) : formatOptionalMoves(solveTimeHistogram.axisMaximum)}`,
    solveTimeHistogram.compressedGapCount > 0
      ? `${solveTimeHistogram.compressedGapCount} ${solveTimeHistogram.compressedGapCount === 1 ? 'Leerlücke' : 'Leerlücken'} durch schmale Balken markiert`
      : '',
  ].filter(Boolean).join(' · ')
  const chartIsEmpty = showHistogram ? solveTimeHistogram.data.length === 0 : visibleTrendValues.length === 0
  const runCount = chartRuns.length
  const missingActions = runCount > 0
  const chartInfo = showHistogram ? `${solveTimeHistogram.total} Werte · ${histogramInfo}` : [
    trendAxisSummary,
    `${trendChartSeries.length} von ${trendSeriesOptions.length} Stufen sichtbar`,
    medalTrendMarkers.length > 0
      ? `${medalTrendMarkers.length} ${medalTrendMarkers.length === 1 ? 'Medaillenlauf' : 'Medaillenläufe'} im Diagramm markiert`
      : '',
  ].filter(Boolean).join(' · ')

  const handleExportActiveRawCsv = async () => {
    if (isSavingRawExport) return

    const stamp = formatExportStamp()
    const csv = rawStatsView === 'history'
      ? buildHistoryCsv(matchingRuns)
      : rawStatsView === 'matrix'
        ? buildMatrixCsv(stats, latestCompletion, completionHistory, difficultyRows)
        : buildDifficultyCsv(difficultyRows)
    const viewName = rawStatsView === 'history'
      ? 'verlauf'
      : rawStatsView === 'matrix'
        ? 'matrix'
        : 'stufen'
    const fileName = `schiebepuzzle-statistik-${viewName}-${stamp}.csv`

    setIsSavingRawExport(true)
    setRawExportStatus(null)

    try {
      const savedFile = await savePuzzleStatsExportFile({
        fileName,
        contents: csv,
        mimeType: 'text/csv;charset=utf-8',
      })
      setRawExportStatus(`Gespeichert: ${savedFile.relativePath}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Export konnte nicht gespeichert werden.'
      setRawExportStatus(message)
    } finally {
      setIsSavingRawExport(false)
    }
  }

  const handleExportRawJson = async () => {
    if (isSavingRawExport) return

    const stamp = formatExportStamp()
    const json = buildRawStatsJson({
      stats,
      latestCompletion,
      favoriteDifficulty,
      fastestDifficulty,
      completionHistory,
      filteredHistory: matchingRuns,
      historyFilter,
      difficultyRows,
      rawStatsView,
    })
    const fileName = `schiebepuzzle-statistik-rohdaten-${stamp}.json`

    setIsSavingRawExport(true)
    setRawExportStatus(null)

    try {
      const savedFile = await savePuzzleStatsExportFile({
        fileName,
        contents: json,
        mimeType: 'application/json;charset=utf-8',
      })
      setRawExportStatus(`Gespeichert: ${savedFile.relativePath}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Export konnte nicht gespeichert werden.'
      setRawExportStatus(message)
    } finally {
      setIsSavingRawExport(false)
    }
  }

  const scrollToStatisticsTop = (source?: HTMLElement | null) => {
    const scrollSource = source ?? reportRef.current
    const overlay = reportRef.current?.querySelector<HTMLElement>('.stats-visual-panel-swap')
      ?? scrollSource?.closest<HTMLElement>('.workspace-window-overlay')
    const statsScrollContainer = scrollSource?.closest<HTMLElement>('.dashboard-panel-scroll')
    const behavior = shouldReduceMotion ? 'auto' : 'smooth'

    if (overlay) {
      overlay.scrollTo({ top: 0, left: 0, behavior })
    } else if (statsScrollContainer) {
      statsScrollContainer.scrollTo({ top: 0, left: 0, behavior })
    } else {
      window.scrollTo({ top: 0, left: 0, behavior })
    }
  }
  const scrollRawStatisticsToTop = () => {
    reportRef.current?.querySelector<HTMLElement>('.raw-scroll')?.scrollTo?.({
      top: 0, left: 0, behavior: shouldReduceMotion ? 'auto' : 'smooth',
    })
    scrollToStatisticsTop()
  }
  const handleOpenMedalDetail = useCallback((motifKey: string, bestEntryId: string) => {
    const displayEntry = galleryDisplayEntries.find((entry) => entry.motifId === motifKey)
    const bestEntry = displayEntry?.allEntries.find((entry) => entry.id === bestEntryId)
    if (!displayEntry || !bestEntry) return

    setSelectedMedalDetail({ ...displayEntry, representativeEntry: bestEntry })
  }, [galleryDisplayEntries])

  const handleMedalTagFilter = useCallback((tagLabel: string) => {
    setSelectedMedalDetail(null)
    onOpenGalleryTagFilter(tagLabel)
  }, [onOpenGalleryTagFilter])

  const handleMedalTagImageSearch = useCallback((tagLabel: string) => {
    setSelectedMedalDetail(null)
    void onFetchRandomImage(tagLabel)
  }, [onFetchRandomImage])

  const handleRetryMedalTagging = useCallback(async (entry: SolvedGalleryEntry) => {
    setRetryingMedalTagEntryId(entry.id)
    try {
      await onRetryGalleryTagging(entry.id)
    } finally {
      setRetryingMedalTagEntryId((current) => current === entry.id ? null : current)
    }
  }, [onRetryGalleryTagging])

  const handleEditMedalTags = useCallback(async (entryIds: string[], add: string[] = [], remove: string[] = []) => {
    setIsEditingMedalTags(true)
    try {
      await onEditGalleryEntryTags(entryIds, add, remove)
    } finally {
      setIsEditingMedalTags(false)
    }
  }, [onEditGalleryEntryTags])

  const handleCreateMedalCollection = useCallback(async (name: string, imageIds: string[]) => {
    setIsSavingMedalCollection(true)
    try {
      await onCreateCollection(name, imageIds)
      setCollectingMedalEntry(null)
    } finally {
      setIsSavingMedalCollection(false)
    }
  }, [onCreateCollection])

  const handleAddMedalCollectionImages = useCallback(async (collectionId: string, imageIds: string[]) => {
    setIsSavingMedalCollection(true)
    try {
      await onAddCollectionImages(collectionId, imageIds)
      setCollectingMedalEntry(null)
    } finally {
      setIsSavingMedalCollection(false)
    }
  }, [onAddCollectionImages])

  const changeView = (view: VisualStatsView) => {
    setAnalysis(null)
    onActiveViewChange(view)
    reportRef.current?.querySelector<HTMLButtonElement>(`#stats-tab-${view}`)?.focus({ preventScroll: true })
  }

  return (
    <section ref={reportRef} className="stats-visual-report" aria-label="Statistik visualisieren">
      <AnimatedSwapPane swapKey={activeView} className="stats-visual-panel-swap">
        <div
          id={`stats-visual-panel-${activeView}`}
          className="stats-visual-panel"
          data-view={activeView}
          role="tabpanel"
          aria-labelledby={`stats-tab-${activeView}`}
        >
          {activeView === 'overview' && !analysis ? (
            <UploadStatsOverview
              rows={difficultyRows}
              history={completionHistory}
              totals={assistanceSummary}
              selectedKey={selectedLevel}
              onSelect={setSelectedLevel}
              onHistory={(key) => {
                setChart('Verlauf')
                setAid('')
                setInspection([])
                setFocusedTrendDifficultyKey(key)
                setTrendRange('all')
                changeView('history')
              }}
              onMatrix={() => {
                setRawStatsView('matrix')
                changeView('raw')
              }}
              onAnalysis={() => {
                setAnalysis('metrics')
                setOverviewDifficultyKey(null)
              }}
            />
          ) : null}
          {activeView === 'overview' && analysis === 'metrics' ? (
            <>
              <button type="button" ref={analysisBackRef} className="stats-analysis-back" onClick={() => changeView('overview')}>
                <ArrowLeft aria-hidden="true" />Zurück zum Stufenvergleich
              </button>
              {summary}
              {renderKpiCards(kpiCards)}
              <button type="button" className="stats-analysis-back" onClick={() => setAnalysis('charts')}>
                <ChartColumn aria-hidden="true" />Diagramme und Verteilungen
              </button>
            </>
          ) : null}
          {activeView === 'overview' && analysis === 'charts' ? (
            <>
              <button type="button" ref={analysisBackRef} className="stats-analysis-back" onClick={() => setAnalysis('metrics')}>
                <ArrowLeft aria-hidden="true" />Zurück zu den Kennzahlen
              </button>
              {summary}
              <div className="stats-visual-dashboard-grid">
                <article className="stats-report-card stats-visual-donut-card">
                  <div className="stats-visual-card-head">
                    <span className="saved-games-kicker">Laufarten</span>
                    <strong className="stats-report-card-value">
                      <SpringNumber
                        value={selectedAssistanceSummary.cleanRate}
                        from={0}
                        durationMs={1700}
                        fallback={formatPercent(selectedAssistanceSummary.cleanRate)}
                        formatter={(value) => formatPercent(Math.round(value))}
                      />
                    </strong>
                    <p className="stats-report-card-copy">
                      Clean-Quote nach Laufprofilen und sichtbaren Schwierigkeitsstufen. Legacy-Läufe bleiben sichtbar, werden aber nicht umgerechnet.
                    </p>
                  </div>
                  {donutSegments.length === 0 ? (
                    <div className="stats-empty-state dashboard-empty-state">
                      <span className="empty-icon" aria-hidden="true"><Activity /></span>
                      <p>Noch keine Laufarten vorhanden.</p>
                    </div>
                  ) : (
                    <div className="stats-recharts-donut-frame">
                      <ResponsiveContainer width="100%" height={150}>
                        <PieChart>
                          <Pie
                            data={donutSegments}
                            dataKey="value"
                            nameKey="label"
                            innerRadius="58%"
                            outerRadius="82%"
                            paddingAngle={3}
                            stroke="transparent"
                          >
                            {donutSegments.map((segment) => (
                              <Cell key={segment.key} fill={segment.color} />
                            ))}
                          </Pie>
                          <Tooltip content={(props) => renderDonutTooltip(props, selectedAssistanceSummary.totalSolved)} />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  {renderDifficultyFilterControls()}
                </article>

                <article className="stats-report-card stats-visual-donut-card stats-visual-medal-card">
                  <div className="stats-visual-card-head">
                    <span className="saved-games-kicker">Challenge-Erfolge</span>
                    <strong className="stats-report-card-value">
                      <SpringNumber
                        value={totalMedalMotifs}
                        from={0}
                        durationMs={1700}
                        formatter={(value) => `${Math.round(value)} Motive`}
                      />
                    </strong>
                    <p className="stats-report-card-copy">
                      Verteilung der besten Challenge-Medaille pro Motiv. Niedrigere bereits erreichte Stufen werden nicht doppelt gezählt.
                    </p>
                  </div>
                  {visibleMedalDistribution.length === 0 ? (
                    <div className="stats-empty-state dashboard-empty-state">
                      <span className="empty-icon" aria-hidden="true"><Medal /></span>
                      <p>Noch keine Challenge-Medaillen vorhanden.</p>
                    </div>
                  ) : (
                    <div className="stats-recharts-donut-frame">
                      <ResponsiveContainer width="100%" height={150}>
                        <PieChart>
                          <Pie
                            data={visibleMedalDistribution}
                            dataKey="value"
                            nameKey="label"
                            innerRadius="58%"
                            outerRadius="82%"
                            paddingAngle={3}
                            stroke="transparent"
                          >
                            {visibleMedalDistribution.map((segment) => (
                              <Cell key={segment.key} fill={segment.color} />
                            ))}
                          </Pie>
                          <Tooltip content={(props) => renderMedalDonutTooltip(props, totalMedalMotifs)} />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </article>

                <article className="stats-report-card stats-visual-focus-card stats-visual-latest-card">
                  <div className="stats-visual-card-head">
                    <span className="saved-games-kicker">Letzter Lauf</span>
                    <strong className="stats-report-card-value">
                      <SpringNumber
                        value={latestScoreBreakdown?.score ?? null}
                        from={0}
                        durationMs={1700}
                        formatter={(value) => `${Math.round(value)}/100`}
                      />
                    </strong>
                    <p className="stats-report-card-copy">
                      {latestCompletion
                        ? `${formatDifficultyLabel(latestCompletion.config)}, ${formatOptionalDuration(latestCompletion.time)}, ${latestCompletion.moves} Netto-Züge, ${formatAssistanceModeLabel(latestCompletion.assistanceMode)}.`
                        : 'Nach dem nächsten Sieg erscheint hier die direkte Einordnung.'}
                    </p>
                  </div>
                  <div className="stats-visual-card-visual">
                    {renderScoreBreakdownChart(
                      latestScoreBreakdownData,
                      'Score-Aufschlüsselung für den letzten Lauf'
                    )}
                  </div>
                </article>

                <article className="stats-report-card stats-visual-focus-card stats-visual-favorite-card">
                  <div className="stats-visual-card-head">
                    <span className="saved-games-kicker">Lieblingsstufe</span>
                    <strong className="stats-report-card-value">
                      {favoriteDifficulty ? formatDifficultyLabel(favoriteDifficulty.config) : '--'}
                    </strong>
                    <p className="stats-report-card-copy">
                      {favoriteDifficulty ? `${favoriteDifficulty.solveCount} Siege` : 'Noch kein Favorit'}
                    </p>
                  </div>
                  <div className="stats-visual-card-visual">
                    {renderFavoriteDifficultyChart(favoriteDifficultyChartData)}
                  </div>
                </article>

                <article className="stats-report-card stats-visual-focus-card stats-visual-quality-card">
                  <div className="stats-visual-card-head">
                    <span className="saved-games-kicker">Durchschn. Laufanalyse</span>
                    <strong className="stats-report-card-value">
                      <SpringNumber
                        value={averageQuality}
                        from={0}
                        durationMs={1700}
                        formatter={(value) => `${Math.round(value)}/100`}
                      />
                    </strong>
                    <p className="stats-report-card-copy">
                      {selectedOverviewDifficulty
                        ? `Durchschnittlicher Score für ${selectedOverviewDifficulty.label} mit sichtbaren Abzügen. Niedrige Abzüge bedeuten sauberere Läufe.`
                        : 'Durchschnittlicher Score über alle Schwierigkeitsstufen mit sichtbaren Abzügen. Niedrige Abzüge bedeuten sauberere Läufe.'}
                    </p>
                  </div>
                  <div className="stats-visual-card-visual">
                    {renderScoreBreakdownChart(
                      averageScoreBreakdownData,
                      selectedOverviewDifficulty
                        ? `Durchschnittliche Score-Aufschlüsselung für ${selectedOverviewDifficulty.label}`
                        : 'Durchschnittliche Score-Aufschlüsselung über alle Schwierigkeitsstufen'
                    )}
                  </div>
                </article>
              </div>
              {latestCompletion ? (
                <div className="stats-visual-latest-run">
                  <UploadStatsRunComparison
                    stats={stats}
                    latestCompletion={latestCompletion}
                    completionHistory={completionHistory}
                    onReloadView={onReloadView}
                    onBackToStart={onBackToStart}
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {activeView === 'history' ? (
            <div className="chart-workspace" data-full={chartFull}>
              <nav className="chart-nav" aria-label="Diagramm wählen" onKeyDown={handleDirectionalFocusNavigation}>
                {charts.map(([name, Icon]) => (
                  <button type="button" key={name} aria-pressed={name === chart} onClick={() => {
                    if (!focusedTrendSeries && ['Fortschritt', 'Rekorde', 'Motive'].includes(name)) {
                      const mostPlayed = solvedDifficultyRows.reduce<typeof solvedDifficultyRows[number] | undefined>(
                        (largest, row) => !largest || row.solveCount > largest.solveCount ? row : largest, undefined)
                      if (mostPlayed) setFocusedTrendDifficultyKey(getStatsDifficultyKey(mostPlayed.option))
                    }
                    setChart(name)
                    setInspection([])
                  }}>
                    <Icon aria-hidden="true" />{name}
                  </button>
                ))}
              </nav>
            <section className="trend-view" aria-label={chart}>
              <div className="trend-toolbar" onChange={() => setInspection([])}>
                {(originalChart || chart === 'Rekorde' || chart === 'Motive') &&
                <div className="trend-metric" role="group" onKeyDown={handleDirectionalFocusNavigation}
                  aria-label={showHistogram ? 'Verteilungsmetrik wählen' : 'Verlaufsmetrik wählen'}>
                  {TREND_METRICS.map(metric => (
                    <button type="button" key={metric.id} aria-pressed={chartMetric === metric.id}
                      onClick={() => {
                        setInspection([])
                        if (showHistogram) setHistogramMetric(metric.id)
                        else setTrendMetric(metric.id)
                      }}
                      data-app-tooltip={showHistogram ? `Häufigkeit nach ${metric.label} anzeigen.` : metric.description}>
                      {metric.label}
                    </button>
                  ))}
                </div>}
                <select className="chart-select" aria-label="Laufart im Diagramm" value={aid} onChange={event => setAid(event.target.value)}>
                  <option value="">Alle Laufarten</option>
                  <option value="clean">Ohne Hilfe</option>
                  <option value="assisted">Mit Hilfe</option>
                  <option value="legacy">Ohne Laufprofil</option>
                </select>
                <label className="trend-period">
                  <select aria-label={showHistogram ? 'Verteilungszeitraum wählen' : 'Verlaufszeitraum wählen'}
                    value={chartRange}
                    onChange={event => {
                      const range = event.target.value as HistoryRange
                      if (showHistogram) setHistogramRange(range)
                      else setTrendRange(range)
                    }}>
                    {HISTORY_RANGES.map(range => <option key={range.id} value={range.id}>{range.label}</option>)}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </label>
                {showHistogram && <select className="chart-select" aria-label="Intervallbreite" value={equalWidths ? 'equal' : 'auto'}
                  onChange={event => setEqualWidths(event.target.value === 'equal')}>
                  <option value="auto">Automatische Intervalle</option>
                  <option value="equal">Gleiche Intervalle</option>
                </select>}
                {chart === 'Verlauf' && <>
                  <select className="chart-select" value={windowSize} aria-label="Trendfenster" onChange={e => setWindowSize(Number(e.target.value))}>
                    {[5, 10, 20].map(n => <option key={n} value={n}>{n} Läufe</option>)}
                  </select>
                  <button type="button" className="trend-average" role="switch" aria-label={windowSize + 'er-Trend'} aria-checked={isMovingAverageVisible}
                    disabled={!canShowMovingAverage}
                    onClick={() => setShowMovingAverage(current => !current)}
                    data-app-tooltip={'Gleitender Durchschnitt ab ' + windowSize + ' Läufen derselben Stufe.'}>
                    Trend <i aria-hidden="true" />
                  </button>
                </>}
                <button className="chart-expand" aria-pressed={chartFull} onClick={() => setChartFull(!chartFull)}>
                  {chartFull ? 'Verkleinern' : 'Vollbild'}
                </button>
              </div>

              <div className="trend-selection">
                <div className="trend-levels" onClick={() => setInspection([])} role="group" aria-label="Schwierigkeitsstufe fokussieren"
                  onKeyDown={handleDirectionalFocusNavigation}>
                  <button type="button" aria-pressed={!focusedTrendSeries} onClick={() => setFocusedTrendDifficultyKey(null)}>
                    Alle vergleichen
                  </button>
                  {trendSeriesOptions.map(series => (
                    <button type="button" key={series.key} aria-pressed={focusedTrendSeries?.key === series.key}
                      onClick={() => setFocusedTrendDifficultyKey(series.key)}>
                      {!focusedTrendSeries && <i aria-hidden="true" style={{ backgroundColor: series.color }} />}
                      {series.label}
                    </button>
                  ))}
                </div>
                <span className="chart-run-tools">
                {chartRuns.length > 0 && <button className="chart-browse" type="button" onClick={() => setInspection(chartRuns)}>Läufe ansehen</button>}
                <span className="trend-count" tabIndex={0} data-app-tooltip={originalChart ? chartInfo : undefined} data-app-tooltip-align="end">
                  {runCount} {runCount === 1 ? 'Lauf' : 'Läufe'}
                  {originalChart && <span className="visually-hidden">{chartInfo}</span>}
                </span>
                </span>
              </div>

              {!originalChart ? (
                <RunCharts key={[chart, aid, chartRange, effectiveFocusedTrendKey].join(':')}
                  chart={chart} rows={chartRuns} gallery={runGallery} colors={trendSeriesColorMap}
                  metric={chartMetric} single={Boolean(focusedTrendSeries)} inspect={setInspection} />
              ) : chartIsEmpty ? (
                <div className="trend-empty" role="status">
                  <Activity aria-hidden="true" />
                  {missingActions ? (
                    <>
                      <strong>Für diese Läufe wurden keine {metrics[chartMetric]} erfasst.</strong>
                      <span>Wähle „Zeit“, um die Laufzeiten zu sehen.</span>
                    </>
                  ) : (
                    <>
                      <strong>Keine Läufe für diese Auswahl.</strong>
                      <span>Wähle einen anderen Zeitraum oder eine andere Stufe.</span>
                    </>
                  )}
                </div>
              ) : !showHistogram ? (
                <>
                  {trendChartPoints.length <= 3 ? (
                    <div className="stats-trend-compact-runs" aria-label="Kompakter Einzellaufvergleich">
                      <div className="stats-trend-compact-runs-list">
                        {trendChartPoints.map((point) => {
                          const metricValue = getTrendMetricValue(point, trendMetric)
                          const seriesColor = trendSeriesColorMap.get(point.difficultyKey)

                          return (
                            <button type="button"
                              key={point.id}
                              onClick={() => setInspection([chartRuns[point.index - 1]])}
                              className="stats-trend-compact-run"
                              style={{ '--series-color': seriesColor } as CSSProperties}
                            >
                              <i aria-hidden="true" />
                              <strong>Lauf {point.index}</strong>
                              <span>{point.label}</span>
                              <span>{trendFormatter(metricValue)}</span>
                            </button>
                          )
                        })}
                      </div>
                      {compactTrendDelta ? (
                        <p>
                          <strong>Seit Lauf 1:</strong> {compactTrendDelta}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div
                    className="stats-recharts-line-frame"
                    data-visible-series-count={trendChartSeries.length}
                    data-trend-point-count={trendChartPoints.length}
                    data-y-domain={trendAxis.domain.join(':')}
                    data-reference-worst={focusedTrendStats.worst ?? ''}
                  >
                    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 200 }}>
                      <LineChart margin={{ top: medalTrendMarkers.length ? 28 : 14, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="index"
                          type="number"
                          tickLine={false}
                          axisLine={false}
                          allowDecimals={false}
                          domain={trendXAxisDomain}
                          ticks={trendTicks}
                          tickFormatter={value => `Lauf ${value}`}
                          minTickGap={12}
                          interval="preserveStartEnd"
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          width={trendMetric === 'time' ? 65 : 48}
                          allowDecimals={false}
                          domain={trendAxis.domain}
                          ticks={trendAxis.ticks}
                          tickFormatter={(value) => trendFormatter(typeof value === 'number' ? value : null)}
                        />
                        <Tooltip
                          content={(props) => renderRechartsTooltip(props, trendMetric, windowSize)}
                          shared={false}
                        />
                        {TREND_REFERENCES.map(({ id, color }) => {
                          const value = focusedTrendStats[id]
                          return value !== null && referenceLines.includes(id)
                            ? <ReferenceLine key={id} y={value} stroke={color} strokeDasharray="5 5" />
                            : null
                        })}
                        {trendChartSeries.map(line => (
                          <Line
                            key={`${line.key}-raw`}
                            type="linear"
                            data={trendSeriesChartPoints[line.key] ?? []}
                            dataKey="value"
                            name={line.label}
                            stroke={line.color}
                            strokeWidth={focusedTrendSeries ? 3 : 2}
                            dot={props => renderTrendDot(props, index => setInspection([chartRuns[index - 1]]))}
                            activeDot={{ r: 6, strokeWidth: 2 }}
                            isAnimationActive={!shouldReduceMotion}
                            animationDuration={520}
                            animationEasing="ease-out"
                          />
                        ))}
                        {isMovingAverageVisible && trendChartSeries.map(line => (
                          <Line
                            key={`${line.key}-moving-average`}
                            type="linear"
                            data={trendSeriesChartPoints[line.key] ?? []}
                            dataKey="movingAverage"
                            name={`${line.label} ${windowSize}er-Trend`}
                            stroke={line.color}
                            strokeWidth={2.5}
                            strokeDasharray="8 6"
                            dot={trendSeriesChartPoints[line.key]?.length === windowSize ? { r: 4 } : false}
                            activeDot={{ r: 5, strokeWidth: 2 }}
                            connectNulls={false}
                            legendType="none"
                            isAnimationActive={!shouldReduceMotion}
                            animationDuration={560}
                            animationEasing="ease-out"
                          />
                        ))}
                        {medalTrendMarkers.map((marker) => (
                          <ReferenceDot
                            key={`trend-medal-${marker.id}-${marker.medal}`}
                            onClick={() => setInspection([chartRuns[marker.index - 1]])}
                            x={marker.index}
                            y={marker.value}
                            r={7}
                            fill={MEDAL_STATS_COLORS[marker.medal]}
                            stroke="rgba(255, 255, 255, 0.82)"
                            strokeWidth={1.5}
                            className={`stats-trend-medal-reference is-${marker.medal}`}
                            ifOverflow="visible"
                            label={{
                              value: getChallengeMedalEmoji(marker.medal),
                              position: 'top',
                              fill: 'var(--text-main)',
                              fontSize: 13,
                              fontWeight: 900,
                              className: 'stats-trend-medal-reference-label',
                            }}
                          />
                        ))}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="trend-key" aria-label="Farblegende Trenddiagramm"
                    style={{ '--series-color': focusedTrendSeries?.color ?? 'var(--start-muted)' } as CSSProperties}>
                    <span><i />{metrics[trendMetric]}</span>
                    {isMovingAverageVisible && <span><i />{windowSize}er-Trend</span>}
                  </div>
                  <div className="trend-summary" aria-label="Referenzlinien wählen" role="group" onKeyDown={handleDirectionalFocusNavigation}>
                    {TREND_REFERENCES.map(({ id, label, color }) => (
                      <button key={id} type="button" disabled={focusedTrendStats[id] === null}
                        aria-pressed={referenceLines.includes(id)}
                        style={{ '--reference-color': color } as CSSProperties}
                        data-app-tooltip={`${label} als Linie im Diagramm ein- oder ausblenden.`}
                        onClick={() => setReferenceLines(current => current.includes(id)
                          ? current.filter(item => item !== id) : [...current, id])}>
                        {label} <strong>{trendFormatter(focusedTrendStats[id])}</strong>
                      </button>
                    ))}
                    <span>Letzter Lauf <strong>{trendFormatter(lastValue)}{lastValue !== null && trendMetric === 'actions'
                      ? lastValue === 1 ? ' Aktion' : ' Aktionen' : ''}</strong></span>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="stats-recharts-line-frame stats-recharts-histogram-frame"
                    data-bucket-count={solveTimeHistogram.data.length}
                    data-gap-count={solveTimeHistogram.compressedGapCount}
                    data-gap-position-step={HISTOGRAM_GAP_POSITION_STEP}
                    data-core-bucket-step={solveTimeHistogram.coreStep}
                    data-bar-category-gap={solveTimeHistogramLayout.barCategoryGap}
                  >
                    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 640, height: 200 }}>
                      <BarChart
                        data={solveTimeHistogram.data}
                        margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                        barCategoryGap={solveTimeHistogramLayout.barCategoryGap}
                        barGap={0}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis
                          dataKey="displayIndex"
                          type="number"
                          tickLine={false}
                          axisLine={false}
                          domain={[-0.5, solveTimeHistogramLastIndex + 0.5]}
                          ticks={solveTimeHistogramTicks}
                          tickFormatter={(value) => solveTimeHistogramTickLabels.get(Number(value)) ?? ''}
                          interval="preserveStartEnd"
                          minTickGap={6}
                          tickMargin={3}
                          height={36}
                        />
                        <YAxis
                          tickLine={false}
                          axisLine={false}
                          allowDecimals={false}
                          width={42}
                        />
                        <Tooltip
                          content={(props) => renderSolveTimeHistogramTooltip(
                            props,
                            solveTimeHistogram.total,
                            solveTimeHistogram.median,
                            histogramMetric
                          )}
                          cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                        />
                        {trendChartSeries.map((series) => (
                          <Bar
                            key={series.key}
                            dataKey={getHistogramSeriesDataKey(series.key)}
                            name={series.label}
                            stackId="solve-times"
                            onClick={item => {
                              const bucket = solveTimeHistogram.data[item.originalDataIndex]
                              if (!bucket || bucket.isGap) return
                              setInspection(chartRuns.filter(r => {
                                const v = measure(r, histogramMetric)
                                return getCompletionDifficultyKey(r) === series.key && v !== null && v >= bucket.minSeconds &&
                                  (v < bucket.maxSeconds || item.originalDataIndex === solveTimeHistogram.data.length - 1)
                              }))
                            }}
                            fill={series.color}
                            radius={[4, 4, 0, 0]}
                            maxBarSize={solveTimeHistogramLayout.maxBarSize}
                          />
                        ))}
                        <Bar
                          dataKey="gapMarker"
                          name={histogramMetric === 'time' ? 'Leerer Zeitbereich' : 'Leerer Aktionsbereich'}
                          stackId="solve-times"
                          fill="var(--text-muted)"
                          radius={[999, 999, 0, 0]}
                          maxBarSize={8}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="trend-summary trend-distribution">
                    <span>Verteilung der {histogramMetric === 'time' ? 'Lösungszeiten' : metrics[histogramMetric]}</span>
                    <span>Median <strong>{histogramMetric === 'time'
                      ? formatOptionalDuration(solveTimeHistogram.median)
                      : formatOptionalMoves(solveTimeHistogram.median)}</strong></span>
                    <span>Häufigster Bereich <strong>{solveTimeHistogram.peakLabel ?? '–'}</strong></span>
                  </div>
                </>
              )}
              {inspection.length > 0 && <RunInspector key={inspection[0].id + ':' + inspection.length}
                rows={inspection} gallery={runGallery} close={() => setInspection([])} />}
            </section>
            </div>
          ) : null}

          {activeView === 'medals' ? (
            <UploadStatsMedals
              cards={groupedMotifCards}
              distribution={medalDistribution}
              selection={medalSelection}
              onChange={setMedalSelection}
              onOpen={handleOpenMedalDetail}
              onTop={scrollToStatisticsTop}
            />
          ) : null}

          {activeView === 'raw' ? (
            <div className="raw-view">
              <div className="raw-toolbar">
                <div className="raw-tabs" role="group" aria-label="Rohdatenansicht wählen" onKeyDown={handleDirectionalFocusNavigation}>
                  {RAW_STATS_VIEWS.map(view => (
                    <AnimatedChipButton
                      key={view.id}
                      className={rawStatsView === view.id ? 'is-active' : ''}
                      aria-pressed={rawStatsView === view.id}
                      onClick={() => {
                        setRawStatsView(view.id)
                        setRawExportStatus(null)
                      }}
                      data-app-tooltip={view.description}
                    >
                      <view.icon aria-hidden="true" />
                      {view.label}
                    </AnimatedChipButton>
                  ))}
                </div>
                <div className="raw-exports" role="group" aria-label="Rohdaten exportieren" onKeyDown={handleDirectionalFocusNavigation}>
                  <AnimatedButton
                    className="raw-save-csv"
                    interaction="chip"
                    onClick={() => {
                      void handleExportActiveRawCsv()
                    }}
                    disabled={rawStatsView === 'history' ? matchingRuns.length === 0 : completionHistory.length === 0}
                    busy={isSavingRawExport}
                    busyLabel="Speichere CSV ..."
                    data-app-tooltip="Aktuelle Rohdatenansicht als CSV in statistik-exporte speichern."
                    data-app-tooltip-position="top"
                  >
                    <Download size={16} aria-hidden="true" />
                    CSV speichern
                  </AnimatedButton>
                  <AnimatedButton
                    interaction="chip"
                    onClick={() => {
                      void handleExportRawJson()
                    }}
                    disabled={!stats && completionHistory.length === 0}
                    busy={isSavingRawExport}
                    busyLabel="Speichere JSON ..."
                    data-app-tooltip="Alle Statistik-Rohdaten als JSON in statistik-exporte speichern."
                    data-app-tooltip-position="top"
                  >
                    <Download size={16} aria-hidden="true" />
                    JSON speichern
                  </AnimatedButton>
                </div>

                {rawExportStatus ? (
                  <p className="raw-status" role="status">
                    {rawExportStatus}
                  </p>
                ) : null}
              </div>

              <AnimatedSwapPane swapKey={rawStatsView} className="raw-swap">
                <div className="raw-content" data-raw-view={rawStatsView}>
                  {rawStatsView === 'difficulties' ? (
                    <UploadStatsDifficultyTable
                      stats={stats}
                      completionHistory={completionHistory}
                      standardDifficultyStats={standardDifficultyStats}
                      onReloadView={scrollRawStatisticsToTop}
                      onBackToStart={onBackToStart}
                    />
                  ) : null}

                  {rawStatsView === 'history' ? (
                    <UploadStatsHistorySection
                      isLoadingStats={false}
                      completionHistory={completionHistory}
                      filteredHistory={matchingRuns}
                      filters={filters}
                      onFiltersChange={setFilters}
                      medals={trendMedalsByCompletionId}
                      historyFilter={historyFilter}
                      historyFilterOptions={historyFilterOptions}
                      standardDifficultyStats={standardDifficultyStats}
                      onHistoryFilterChange={onHistoryFilterChange}
                      onReloadView={scrollRawStatisticsToTop}
                      onBackToStart={onBackToStart}
                    />
                  ) : null}

                  {rawStatsView === 'matrix' ? (
                    <UploadStatsComparisonMatrix
                      stats={stats}
                      latestCompletion={latestCompletion}
                      favoriteDifficulty={favoriteDifficulty}
                      fastestDifficulty={fastestDifficulty}
                      completionHistory={completionHistory}
                      standardDifficultyStats={standardDifficultyStats}
                      onReloadView={scrollRawStatisticsToTop}
                      onBackToStart={onBackToStart}
                    />
                  ) : null}
                </div>
              </AnimatedSwapPane>
            </div>
          ) : null}
        </div>
      </AnimatedSwapPane>

      {footer}
      <div className="stats-visual-nav" role="tablist" aria-label="Statistikansicht wählen" onKeyDown={handleDirectionalFocusNavigation}>
        {VISUAL_STATS_VIEWS.map((view) => {
          const Icon = view.icon
          const isActive = activeView === view.id

          return (
            <AnimatedButton
              key={view.id}
              ref={isActive ? primaryFocusRef : undefined}
              className={`stats-visual-tab${isActive ? ' is-active' : ''}`}
              interaction="chip"
              id={`stats-tab-${view.id}`}
              role="tab"
              aria-selected={isActive}
              aria-controls={`stats-visual-panel-${view.id}`}
              onClick={() => changeView(view.id)}
              data-app-tooltip={view.description}
              data-app-tooltip-position="top"
            >
              <Icon className="stats-visual-tab-icon" aria-hidden="true" />
              <span>{view.label}</span>
            </AnimatedButton>
          )
        })}
      </div>

      {selectedMedalDetail ? (
        <UploadGalleryDetailDialog
          entry={selectedMedalDetail}
          onReplayEntry={onReplayGalleryEntry}
          onCollectEntry={(entry) => {
            setSelectedMedalDetail(null)
            setCollectingMedalEntry(entry)
          }}
          onTagFilter={handleMedalTagFilter}
          onFetchRandomImage={handleMedalTagImageSearch}
          onOpenSimilarEntry={setSelectedMedalDetail}
          similarEntries={similarMedalEntries}
          onRetryTagging={handleRetryMedalTagging}
          isRetryingTagging={retryingMedalTagEntryId === selectedMedalDetail.representativeEntry.id}
          allTagLabels={allGalleryTagLabels}
          onEditTags={handleEditMedalTags}
          isEditingTags={isEditingMedalTags}
          onClose={() => setSelectedMedalDetail(null)}
        />
      ) : null}

      {collectingMedalEntry ? (
        <UploadCollectionPickerDialog
          collections={collections}
          entry={collectingMedalEntry.representativeEntry}
          galleryEntries={gallery?.entries ?? []}
          isBusy={isSavingMedalCollection || isLoadingCollections}
          onCreateCollection={handleCreateMedalCollection}
          onAddToCollection={handleAddMedalCollectionImages}
          onClose={() => {
            if (!isSavingMedalCollection) {
              setCollectingMedalEntry(null)
            }
          }}
        />
      ) : null}
    </section>
  )
}
