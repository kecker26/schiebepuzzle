import { CalendarDays, ClipboardList, LayoutGrid, Lightbulb, Maximize2, Minimize2, Search, SlidersHorizontal } from 'lucide-react'
import { StatsReset } from './StatsControls'
import { type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAccessibilityAnnouncer } from '../../app/accessibilityAnnouncer.tsx'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedChipButton from '../../motion/AnimatedChipButton.tsx'
import AnimatedSwapPane from '../../motion/AnimatedSwapPane.tsx'
import { ChallengeMedal, PuzzleCompletionRecord } from '../../types/index'
import { formatChallengeMedalLabel, getChallengeMedalEmoji } from '../../utils/galleryChallenge'
import { runFilters, type RunFilters } from './historyFilters'
import { formatDifficultyLabel, formatPuzzleSize, getDifficultyOption } from '../../utils/puzzleDifficulty.ts'
import {
  HistoryFilter,
  HistoryFilterDefinition,
  StandardDifficultyStatsEntry,
  buildStatsDifficultyColorMap,
  buildDifficultyReportRows,
  formatAssistanceModeLabel,
  formatDate,
  formatTime,
  getCompletionExtraMoves,
  getStatsDifficultyKey,
} from './uploadUtils.ts'
import UploadStatsSection from './UploadStatsSection.tsx'

type SortDirection = 'asc' | 'desc'

type HistorySortKey =
  | 'completedAt'
  | 'difficulty'
  | 'time'
  | 'moves'
  | 'extraMoves'
  | 'assistanceMode'

type AssistanceBadgeTone = 'clean' | 'hinted' | 'auto' | 'legacy'

interface UploadStatsHistorySectionProps {
  filters?: RunFilters
  onFiltersChange?: (filters: RunFilters) => void
  medals?: ReadonlyMap<string, ChallengeMedal>
  isLoadingStats: boolean
  completionHistory: PuzzleCompletionRecord[]
  filteredHistory: PuzzleCompletionRecord[]
  historyFilter: HistoryFilter
  historyFilterOptions: HistoryFilterDefinition[]
  standardDifficultyStats: StandardDifficultyStatsEntry[]
  onHistoryFilterChange: (value: HistoryFilter) => void
  onReloadView: () => void
  onBackToStart: () => void
  defaultOpen?: boolean
}

interface HistoryDifficultyReportSummary {
  bestTime: number | null
  worstTime: number | null
  bestMoves: number | null
  worstMoves: number | null
}

interface HistoryDisplayEntry {
  entry: PuzzleCompletionRecord
  completedAtValue: number | null
  difficultyRows: number
  difficultyCols: number
  extraMovesValue: number | null
  assistanceRank: number
  isBestTime: boolean
  isWorstTime: boolean
  isBestMoves: boolean
  isWorstMoves: boolean
  timeBadges: string[]
  moveBadges: string[]
}

interface AssistanceBadgeMeta {
  label: string
  tone: AssistanceBadgeTone
  icon: string
  detail: string | null
  title: string
}

const HISTORY_SORT_LABELS: Record<HistorySortKey, string> = {
  completedAt: 'Datum',
  difficulty: 'Stufe',
  time: 'Zeit',
  moves: 'Züge',
  extraMoves: 'Zusatzaktionen',
  assistanceMode: 'Laufart',
}

const HISTORY_COLUMN_HELP: Partial<Record<HistorySortKey, string>> = {
  time: 'Die gespeicherte Laufzeit des einzelnen Siegs.',
  moves: 'Netto-Züge sind die eigentlichen Puzzle-Züge bis zur Lösung.',
  extraMoves: 'Zusatzaktionen sind die Differenz aus Gesamtaktionen und Netto-Zügen. Nur mit Laufprofilen berechenbar.',
  assistanceMode: 'Hinweise, Auto-Züge, Geisterbild und Heatmap zählen als Hilfen. Ältere Läufe können ohne Profil vorliegen.',
}


function getHistoryCellTone(isBest: boolean, isWorst: boolean): string {
  if (isBest && isWorst) return ' is-extreme-dual'
  if (isBest) return ' is-positive'
  if (isWorst) return ' is-negative'
  return ''
}

function getTimeCopyLabel(isBest: boolean, isWorst: boolean): string {
  if (isBest && isWorst) return 'Bestzeit und langsamste Zeit'
  if (isBest) return 'Bestzeit'
  if (isWorst) return 'langsamste Zeit'
  return 'Laufzeit'
}

function getExtremeBadges(isBest: boolean, isWorst: boolean, bestLabel: string, worstLabel: string): string[] {
  const badges: string[] = []

  if (isBest) {
    badges.push(bestLabel)
  }

  if (isWorst) {
    badges.push(worstLabel)
  }

  return badges
}

function compareNullableNumbers(left: number | null, right: number | null, direction: SortDirection): number {
  if (left === null && right === null) return 0
  if (left === null) return 1
  if (right === null) return -1
  return direction === 'asc' ? left - right : right - left
}

function parseOptionalTimestamp(timestamp: string | null | undefined): number | null {
  if (!timestamp) return null

  const parsed = Date.parse(timestamp)
  return Number.isNaN(parsed) ? null : parsed
}

function formatHistoryDate(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return '--'

  return parsed.toLocaleDateString('de-DE', {
    day: '2-digit',
    month: '2-digit',
  })
}

function formatHistoryTime(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return '--:--'

  return parsed.toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatHistoryDateTitle(isoDate: string): string {
  return formatDate(isoDate)
}

function compareDifficulty(
  left: Pick<HistoryDisplayEntry, 'difficultyRows' | 'difficultyCols'>,
  right: Pick<HistoryDisplayEntry, 'difficultyRows' | 'difficultyCols'>,
  direction: SortDirection
): number {
  if (left.difficultyRows !== right.difficultyRows) {
    return direction === 'asc'
      ? left.difficultyRows - right.difficultyRows
      : right.difficultyRows - left.difficultyRows
  }

  return direction === 'asc'
    ? left.difficultyCols - right.difficultyCols
    : right.difficultyCols - left.difficultyCols
}

function getAssistanceRank(entry: PuzzleCompletionRecord): number {
  if (!entry.hasDetailedProfile) return 3
  if (entry.assistanceMode === 'clean') return 0
  if (entry.assistanceMode === 'hinted') return 1
  return 2
}

function formatCountLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}

function getAssistanceBadgeMeta(entry: PuzzleCompletionRecord): AssistanceBadgeMeta {
  if (!entry.hasDetailedProfile) {
    return {
      label: 'Ohne Profil',
      tone: 'legacy',
      icon: 'L',
      detail: 'ohne Laufprofil',
      title: 'Ohne Profil: ohne Laufprofil',
    }
  }

  const details = [
    entry.hintCount > 0 ? formatCountLabel(entry.hintCount, 'Hinweis', 'Hinweise') : null,
    entry.suggestedMoveCount > 0 ? `${entry.suggestedMoveCount} Auto` : null,
    (entry.ghostUsageCount ?? 0) > 0
      ? `${entry.ghostUsageCount}x Geisterbild / ${Math.round((entry.ghostUsageDurationMs ?? 0) / 1000)}s`
      : null,
    (entry.heatmapUsageCount ?? 0) > 0
      ? `${entry.heatmapUsageCount}x Heatmap / ${Math.round((entry.heatmapUsageDurationMs ?? 0) / 1000)}s`
      : null,
  ].filter((detail): detail is string => detail !== null)

  if (entry.assistanceMode === 'clean') {
    const detail = details.join(', ')
    return {
      label: formatAssistanceModeLabel('clean'),
      tone: 'clean',
      icon: 'C',
      detail: detail || null,
      title: detail ? `Erfasste Hilfen: ${detail}` : 'Ohne Hilfen',
    }
  }

  if (entry.assistanceMode === 'hinted') {
    const detail = details.join(', ')

    return {
      label: formatAssistanceModeLabel('hinted'),
      tone: 'hinted',
      icon: 'H',
      detail: detail || null,
      title: detail ? `${formatAssistanceModeLabel('hinted')}: ${detail}` : formatAssistanceModeLabel('hinted'),
    }
  }

  const detail = details.join(', ')

  return {
    label: formatAssistanceModeLabel('auto-assisted'),
    tone: 'auto',
    icon: 'A',
    detail: detail || null,
    title: detail ? `${formatAssistanceModeLabel('auto-assisted')}: ${detail}` : formatAssistanceModeLabel('auto-assisted'),
  }
}

function getSortIndicator(key: HistorySortKey, activeKey: HistorySortKey, direction: SortDirection): string {
  if (key !== activeKey) return '\u2195'
  return direction === 'asc' ? '\u2191' : '\u2193'
}

function renderHistoryHeaderLabel(label: string) {
  return <span className="stats-table-label-text">{label}</span>
}

function getHistoryHelpHeaderProps(key: HistorySortKey) {
  const help = HISTORY_COLUMN_HELP[key]

  return help
    ? {
        className: 'has-stats-column-help',
      }
    : {}
}

function renderHistoryColumnHelpBadge(key: HistorySortKey) {
  const help = HISTORY_COLUMN_HELP[key]

  return help ? (
    <span className="stats-table-help-badge" aria-hidden="true" title={help}>
      ?
    </span>
  ) : null
}

function buildHistoryDisplayEntries(
  entries: PuzzleCompletionRecord[],
  difficultyReportMap: Map<string, HistoryDifficultyReportSummary>
): HistoryDisplayEntry[] {
  return entries.map((entry) => {
    const difficultyReport = difficultyReportMap.get(getStatsDifficultyKey(entry.config))
    const isBestTime = difficultyReport?.bestTime === entry.time
    const isWorstTime = difficultyReport?.worstTime === entry.time
    const isBestMoves = difficultyReport?.bestMoves === entry.moves
    const isWorstMoves = difficultyReport?.worstMoves === entry.moves

    return {
      entry,
      completedAtValue: parseOptionalTimestamp(entry.completedAt),
      difficultyRows: entry.config.rows,
      difficultyCols: entry.config.cols,
      extraMovesValue: entry.hasDetailedProfile ? getCompletionExtraMoves(entry) : null,
      assistanceRank: getAssistanceRank(entry),
      isBestTime,
      isWorstTime,
      isBestMoves,
      isWorstMoves,
      timeBadges: getExtremeBadges(isBestTime, isWorstTime, 'Bestzeit', 'Langsamste Zeit'),
      moveBadges: getExtremeBadges(isBestMoves, isWorstMoves, 'Wenigste Züge', 'Meiste Züge'),
    }
  })
}

function sortHistoryEntries(
  entries: HistoryDisplayEntry[],
  sortKey: HistorySortKey,
  direction: SortDirection
): HistoryDisplayEntry[] {
  return [...entries].sort((left, right) => {
    let result = 0

    switch (sortKey) {
      case 'completedAt':
        result = compareNullableNumbers(left.completedAtValue, right.completedAtValue, direction)
        break
      case 'difficulty':
        result = compareDifficulty(left, right, direction)
        break
      case 'time':
        result = compareNullableNumbers(left.entry.time, right.entry.time, direction)
        break
      case 'moves':
        result = compareNullableNumbers(left.entry.moves, right.entry.moves, direction)
        break
      case 'extraMoves':
        result = compareNullableNumbers(left.extraMovesValue, right.extraMovesValue, direction)
        break
      case 'assistanceMode':
        result = compareNullableNumbers(left.assistanceRank, right.assistanceRank, direction)
        break
      default:
        result = 0
        break
    }

    if (result !== 0) return result
    return compareNullableNumbers(right.completedAtValue, left.completedAtValue, 'asc')
  })
}

export default function UploadStatsHistorySection({
  filters = {},
  onFiltersChange,
  medals,
  isLoadingStats,
  completionHistory,
  filteredHistory,
  historyFilter,
  historyFilterOptions,
  standardDifficultyStats,
  onHistoryFilterChange,
  onReloadView,
  onBackToStart,
  defaultOpen = true,
}: UploadStatsHistorySectionProps) {
  const announceAccessibility = useAccessibilityAnnouncer()
  const historyContentRef = useRef<HTMLDivElement>(null)
  const pendingSortFocusRef = useRef<HistorySortKey | null>(null)
  const [sortKey, setSortKey] = useState<HistorySortKey>('completedAt')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [full, setFull] = useState(false)
  const [more, setMore] = useState(false)
  const [anchor, setAnchor] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const pageSize = full ? 16 : 12

  const difficultyRows = useMemo(
    () => buildDifficultyReportRows(standardDifficultyStats, completionHistory),
    [completionHistory, standardDifficultyStats]
  )
  const difficultyReportMap = useMemo(
    () => new Map<string, HistoryDifficultyReportSummary>(
      difficultyRows.map((row) => [getStatsDifficultyKey(row.option), row])
    ),
    [difficultyRows]
  )
  const difficultyColorMap = useMemo(
    () => buildStatsDifficultyColorMap(difficultyRows),
    [difficultyRows]
  )

  const historyDisplayEntries = useMemo(
    () => buildHistoryDisplayEntries(filteredHistory, difficultyReportMap),
    [difficultyReportMap, filteredHistory]
  )

  const sortedHistory = useMemo(
    () => sortHistoryEntries(historyDisplayEntries, sortKey, sortDirection),
    [historyDisplayEntries, sortDirection, sortKey]
  )
  const historyPageCount = Math.max(1, Math.ceil(sortedHistory.length / pageSize))
  const activeHistoryPage = Math.min(Math.floor(anchor / pageSize) + 1, historyPageCount)
  const start = (activeHistoryPage - 1) * pageSize
  const pagedHistory = sortedHistory.slice(start, start + pageSize)
  const historySwapKey = `${historyFilter}:${sortKey}:${sortDirection}:${activeHistoryPage}:${pageSize}`
  const extraCount = Object.values(filters).filter(Boolean).length

  function changeFilters(next: RunFilters) {
    setAnchor(0)
    setExpanded(null)
    onFiltersChange?.(next)
    const scroll = historyContentRef.current?.querySelector('.raw-scroll')
    if (scroll) scroll.scrollTop = 0
  }

  const focusButton = useCallback((button: HTMLButtonElement | undefined) => {
    if (!button) {
      return
    }

    button.focus({ preventScroll: true })
    button.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'auto',
    })
  }, [])

  const handleFilterChipKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const filterRow = event.currentTarget.closest<HTMLElement>('.dashboard-filter-row')
    if (!filterRow) {
      return
    }

    const filterButtons = Array.from(
      filterRow.querySelectorAll<HTMLButtonElement>('.dashboard-filter-chip:not([disabled])')
    )
    const currentIndex = filterButtons.indexOf(event.currentTarget)
    if (currentIndex < 0) {
      return
    }

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        if (currentIndex > 0) {
          event.preventDefault()
          focusButton(filterButtons[currentIndex - 1])
        }
        return
      case 'ArrowRight':
      case 'ArrowDown':
        if (currentIndex < filterButtons.length - 1) {
          event.preventDefault()
          focusButton(filterButtons[currentIndex + 1])
        }
        return
      case 'Home':
        event.preventDefault()
        focusButton(filterButtons[0])
        return
      case 'End':
        event.preventDefault()
        focusButton(filterButtons[filterButtons.length - 1])
        return
    }
  }, [focusButton])

  const handleSortButtonKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const headerRow = event.currentTarget.closest<HTMLTableRowElement>('tr')
    if (!headerRow) {
      return
    }

    const sortButtons = Array.from(
      headerRow.querySelectorAll<HTMLButtonElement>('.stats-table-sort:not([disabled])')
    )
    const currentIndex = sortButtons.indexOf(event.currentTarget)
    if (currentIndex < 0) {
      return
    }

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        if (currentIndex > 0) {
          event.preventDefault()
          focusButton(sortButtons[currentIndex - 1])
        }
        return
      case 'ArrowRight':
      case 'ArrowDown':
        if (currentIndex < sortButtons.length - 1) {
          event.preventDefault()
          focusButton(sortButtons[currentIndex + 1])
        }
        return
      case 'Home':
        event.preventDefault()
        focusButton(sortButtons[0])
        return
      case 'End':
        event.preventDefault()
        focusButton(sortButtons[sortButtons.length - 1])
        return
    }
  }, [focusButton])

  const handleHistoryFilterSelect = useCallback((filterId: HistoryFilter, label: string) => {
    setAnchor(0)
    onHistoryFilterChange(filterId)
    announceAccessibility(`Verlauffilter: ${label}.`)
  }, [announceAccessibility, onHistoryFilterChange])

  const handleSort = useCallback((nextKey: HistorySortKey) => {
    pendingSortFocusRef.current = nextKey
    setAnchor(0)

    if (nextKey === sortKey) {
      const nextDirection = sortDirection === 'asc' ? 'desc' : 'asc'
      setSortDirection(nextDirection)
      announceAccessibility(
        `Verlauf sortiert nach ${HISTORY_SORT_LABELS[nextKey]}, ${nextDirection === 'asc' ? 'aufsteigend' : 'absteigend'}.`
      )
      return
    }

    const nextDirection = nextKey === 'difficulty' ? 'asc' : 'desc'
    setSortKey(nextKey)
    setSortDirection(nextDirection)
    announceAccessibility(
      `Verlauf sortiert nach ${HISTORY_SORT_LABELS[nextKey]}, ${nextDirection === 'asc' ? 'aufsteigend' : 'absteigend'}.`
    )
  }, [announceAccessibility, sortDirection, sortKey])

  function jump(page: number) {
    if (!Number.isInteger(page)) return
    setAnchor((Math.max(1, Math.min(page, historyPageCount)) - 1) * pageSize)
    setExpanded(null)
  }

  useEffect(() => {
    const focusSortKey = pendingSortFocusRef.current
    if (!focusSortKey) {
      return
    }

    let frameId = 0
    let attempts = 0
    let isCancelled = false
    const maxAttempts = 30

    const restoreSortButtonFocus = () => {
      if (isCancelled) {
        return
      }

      const targetButton = historyContentRef.current?.querySelector<HTMLButtonElement>(
        `.stats-history-focus-scope[data-history-swap-key="${historySwapKey}"] .stats-table-sort[data-history-sort-key="${focusSortKey}"]`
      )
      if (targetButton?.isConnected) {
        pendingSortFocusRef.current = null
        focusButton(targetButton)
        return
      }

      attempts += 1
      if (attempts >= maxAttempts) {
        pendingSortFocusRef.current = null
        return
      }

      frameId = window.requestAnimationFrame(restoreSortButtonFocus)
    }

    frameId = window.requestAnimationFrame(() => {
      restoreSortButtonFocus()
    })

    return () => {
      isCancelled = true
      window.cancelAnimationFrame(frameId)
    }
  }, [focusButton, historySwapKey])

  return (
    <UploadStatsSection
      id="stats-report-history"
      kicker="Verlaufstabelle"
      title="Komplette Sieg-Historie"
      copy="Kombiniere Stufe und Filter. Klicke auf eine Zeile, um die Laufdetails einzublenden."
      raw
      summaryMeta={
        <span aria-live="polite">
          {historyPageCount > 1 ? `${start + 1}–${start + pagedHistory.length} von ${sortedHistory.length} Treffern`
            : `${sortedHistory.length} von ${completionHistory.length} Einträgen sichtbar`}
        </span>
      }
      actions={completionHistory.length > 0 && (
        <>
        <div className="dashboard-filter-row" role="group" aria-label="Verlauf filtern">
          <LayoutGrid aria-hidden />
          {historyFilterOptions.map((filterOption) => (
            <AnimatedChipButton
              key={filterOption.id}
              className={`dashboard-filter-chip${historyFilter === filterOption.id ? ' is-active' : ''}`}
              aria-pressed={historyFilter === filterOption.id}
              onClick={() => handleHistoryFilterSelect(filterOption.id, filterOption.label)}
              onKeyDown={handleFilterChipKeyDown}
            >
              {filterOption.label}
            </AnimatedChipButton>
          ))}
        </div>
        {(historyFilter !== 'all' || extraCount > 0) && <StatsReset onReset={() => {
          changeFilters({})
          onHistoryFilterChange('all')
        }} />}
        {!full && <button type="button" className={extraCount ? 'is-active' : ''} aria-expanded={more}
          onClick={() => setMore(!more)}><SlidersHorizontal /> Filter{extraCount ? ` (${extraCount})` : ''}</button>}
        <button type="button" aria-pressed={full} onClick={() => setFull(!full)}>
          {full ? <Minimize2 /> : <Maximize2 />}{full ? 'Kompakt' : 'Vollbild'}
        </button>
        </>
      )}
      collapsible
      defaultOpen={defaultOpen}
      onReloadView={onReloadView}
      onBackToStart={onBackToStart}
    >
      {!isLoadingStats && completionHistory.length === 0 ? (
        <div className="raw-empty" role="status">
          <ClipboardList aria-hidden="true" />
          <p>Noch kein Verlauf vorhanden.</p>
          <p className="empty-hint">
            Nach deinem ersten Sieg wird hier jeder Abschluss mit Zeit, Netto-Zügen und Laufart gelistet.
          </p>
        </div>
      ) : (
        <div className="raw-history" data-full={full} ref={historyContentRef}>
          {(more || full) && (
            <div className="run-filters" role="group" aria-label="Weitere Filter">
              {(Object.keys(runFilters) as (keyof RunFilters)[]).map(key => {
                const { label, options } = runFilters[key]
                return <label key={key}>
                  <span>{label}</span>
                  {key === 'days' && <CalendarDays aria-hidden />}
                  {key === 'aid' && <Lightbulb aria-hidden />}
                  <select aria-label={label} value={filters[key] ?? ''} className={filters[key] ? 'selected' : ''}
                    onChange={event => changeFilters({ ...filters, [key]: event.target.value })}>
                    <option value="">{label}</option>
                    {Object.entries(options).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select>
                </label>
              })}
            </div>
          )}
          <div className="run-results">
          <AnimatedSwapPane swapKey={historySwapKey} className="raw-history-swap">
            <div className="stats-history-focus-scope" data-history-swap-key={historySwapKey}>
              {sortedHistory.length === 0 ? (
                <div className="raw-empty" role="status">
                  <Search aria-hidden="true" />
                  <p>Keine Einträge für diesen Filter.</p>
                  <p className="empty-hint">
                    Ändere die Stufe oder setze die Filter zurück.
                  </p>
                </div>
              ) : (
                <div className="raw-history-table">
                  <div className="raw-scroll" role="region" aria-label="Einzelläufe">
                    <table className="raw-table raw-runs">
                      <thead>
                        <tr>
                        <th
                          scope="col"
                          aria-sort={sortKey === 'completedAt' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                        >
                          <AnimatedButton
                            className="stats-table-sort"
                            data-history-sort-key="completedAt"
                            interaction="chip"
                            data-app-tooltip="Nach Abschlussdatum sortieren."
                            data-app-tooltip-position="top"
                            onClick={() => handleSort('completedAt')}
                            onKeyDown={handleSortButtonKeyDown}
                          >
                            {renderHistoryHeaderLabel('Datum')}
                            <span className="stats-table-sort-indicator" aria-hidden="true">
                              {getSortIndicator('completedAt', sortKey, sortDirection)}
                            </span>
                          </AnimatedButton>
                        </th>
                        <th
                          scope="col"
                          aria-sort={sortKey === 'difficulty' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                        >
                          <AnimatedButton
                            className="stats-table-sort"
                            data-history-sort-key="difficulty"
                            interaction="chip"
                            data-app-tooltip="Nach Schwierigkeitsstufe sortieren."
                            data-app-tooltip-position="top"
                            onClick={() => handleSort('difficulty')}
                            onKeyDown={handleSortButtonKeyDown}
                          >
                            {renderHistoryHeaderLabel('Stufe')}
                            <span className="stats-table-sort-indicator" aria-hidden="true">
                              {getSortIndicator('difficulty', sortKey, sortDirection)}
                            </span>
                          </AnimatedButton>
                        </th>
                        <th
                          scope="col"
                          aria-sort={sortKey === 'time' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                          {...getHistoryHelpHeaderProps('time')}
                        >
                          <AnimatedButton
                            className="stats-table-sort"
                            data-history-sort-key="time"
                            interaction="chip"
                            data-app-tooltip="Nach Abschlusszeit sortieren."
                            data-app-tooltip-position="top"
                            onClick={() => handleSort('time')}
                            onKeyDown={handleSortButtonKeyDown}
                          >
                            {renderHistoryHeaderLabel('Zeit')}
                            <span className="stats-table-sort-indicator" aria-hidden="true">
                              {getSortIndicator('time', sortKey, sortDirection)}
                            </span>
                          </AnimatedButton>
                          {renderHistoryColumnHelpBadge('time')}
                        </th>
                        <th
                          scope="col"
                          aria-sort={sortKey === 'moves' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                          {...getHistoryHelpHeaderProps('moves')}
                        >
                          <AnimatedButton
                            className="stats-table-sort"
                            data-history-sort-key="moves"
                            interaction="chip"
                            data-app-tooltip="Nach Netto-Zügen sortieren."
                            data-app-tooltip-position="top"
                            onClick={() => handleSort('moves')}
                            onKeyDown={handleSortButtonKeyDown}
                          >
                            {renderHistoryHeaderLabel('Züge')}
                            <span className="stats-table-sort-indicator" aria-hidden="true">
                              {getSortIndicator('moves', sortKey, sortDirection)}
                            </span>
                          </AnimatedButton>
                          {renderHistoryColumnHelpBadge('moves')}
                        </th>
                        <th
                          scope="col"
                          aria-sort={sortKey === 'extraMoves' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                          {...getHistoryHelpHeaderProps('extraMoves')}
                        >
                          <AnimatedButton
                            className="stats-table-sort"
                            data-history-sort-key="extraMoves"
                            interaction="chip"
                            data-app-tooltip="Nach Zusatzaktionen sortieren: Aktionen minus Netto-Züge."
                            data-app-tooltip-position="top"
                            onClick={() => handleSort('extraMoves')}
                            onKeyDown={handleSortButtonKeyDown}
                          >
                            {renderHistoryHeaderLabel('Zusatzaktionen')}
                            <span className="stats-table-sort-indicator" aria-hidden="true">
                              {getSortIndicator('extraMoves', sortKey, sortDirection)}
                            </span>
                          </AnimatedButton>
                          {renderHistoryColumnHelpBadge('extraMoves')}
                        </th>
                        <th
                          scope="col"
                          aria-sort={sortKey === 'assistanceMode' ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                          {...getHistoryHelpHeaderProps('assistanceMode')}
                        >
                          <AnimatedButton
                            className="stats-table-sort"
                            data-history-sort-key="assistanceMode"
                            interaction="chip"
                            data-app-tooltip="Nach Laufart sortieren."
                            data-app-tooltip-position="top"
                            onClick={() => handleSort('assistanceMode')}
                            onKeyDown={handleSortButtonKeyDown}
                          >
                            {renderHistoryHeaderLabel('Laufart')}
                            <span className="stats-table-sort-indicator" aria-hidden="true">
                              {getSortIndicator('assistanceMode', sortKey, sortDirection)}
                            </span>
                          </AnimatedButton>
                          {renderHistoryColumnHelpBadge('assistanceMode')}
                        </th>
                        <th scope="col">Medaille</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedHistory.map((historyEntry) => {
                          const medal = medals?.get(historyEntry.entry.id)
                          const open = expanded === historyEntry.entry.id
                          const toggle = () => setExpanded(open ? null : historyEntry.entry.id)
                          const assistanceBadge = getAssistanceBadgeMeta(historyEntry.entry)
                          const difficultyColor = difficultyColorMap.get(getStatsDifficultyKey(historyEntry.entry.config))
                          const difficultyOption = getDifficultyOption(historyEntry.entry.config)
                          const difficultyLabel = difficultyOption?.label ?? formatDifficultyLabel(historyEntry.entry.config)
                          const difficultySize = difficultyOption
                            ? formatPuzzleSize({ rows: difficultyOption.rows, cols: difficultyOption.cols })
                            : null
                          const rowClassName = difficultyColor ? 'has-difficulty-accent' : ''
                          const rowStyle = difficultyColor
                            ? ({ '--stats-difficulty-color': difficultyColor } as CSSProperties)
                            : undefined
                          const difficultyCellClassName = [
                            'stats-history-difficulty-cell',
                            difficultyColor ? 'has-difficulty-color' : '',
                          ].filter(Boolean).join(' ')
                          const assistanceBadgeClassName = [
                            'stats-assistance-badge',
                            `is-${assistanceBadge.tone}`,
                            difficultyColor ? 'has-difficulty-color' : '',
                          ].filter(Boolean).join(' ')
                          const extraMovesBadgeClassName = [
                            'stats-extra-moves-badge',
                            difficultyColor ? 'has-difficulty-color' : '',
                          ].filter(Boolean).join(' ')
                          const difficultyCellStyle = difficultyColor
                            ? ({ '--stats-difficulty-color': difficultyColor } as CSSProperties)
                            : undefined

                          return (
                          <tr key={historyEntry.entry.id} className={rowClassName} style={rowStyle} data-expanded={open}
                            onClick={event => { if (!(event.target as Element).closest('button')) toggle() }}>
                          <td>
                            <button type="button" className="run-detail" aria-expanded={open} onClick={toggle}
                              aria-label={`Laufdetails ${formatHistoryDateTitle(historyEntry.entry.completedAt)}`}>
                              {open ? '▾' : '▸'}
                            </button>
                            <span className="stats-data-cell-main" title={formatHistoryDateTitle(historyEntry.entry.completedAt)}>
                              {open ? formatHistoryDateTitle(historyEntry.entry.completedAt) : formatHistoryDate(historyEntry.entry.completedAt)}
                            </span>
                            {!open && <span className="stats-data-cell-copy">
                              {formatHistoryTime(historyEntry.entry.completedAt)}
                            </span>}
                          </td>
                          <td className={difficultyCellClassName} style={difficultyCellStyle}>
                            <span className="raw-stamp">
                              <span className="raw-level-name">{difficultyLabel}</span>
                              {difficultySize ? (
                                <span className="raw-level-size">{difficultySize}</span>
                              ) : null}
                            </span>
                          </td>
                          <td className={getHistoryCellTone(historyEntry.isBestTime, historyEntry.isWorstTime).trim()}>
                            <span className="stats-data-cell-main">{formatTime(historyEntry.entry.time)}</span>
                            {historyEntry.timeBadges.length > 0 ? (
                              <div className="stats-data-badges">
                                {historyEntry.timeBadges.map((badge) => (
                                  <span
                                    key={badge}
                                    className={`stats-data-badge${badge === 'Bestzeit' ? ' is-positive' : ' is-negative'}`}
                                    title={getTimeCopyLabel(historyEntry.isBestTime, historyEntry.isWorstTime)}
                                  >
                                    {badge}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </td>
                          <td className={getHistoryCellTone(historyEntry.isBestMoves, historyEntry.isWorstMoves).trim()}>
                            <span className="stats-data-cell-main">{historyEntry.entry.moves}</span>
                            {historyEntry.moveBadges.length > 0 ? (
                              <div className="stats-data-badges">
                                {historyEntry.moveBadges.map((badge) => (
                                  <span
                                    key={badge}
                                    className={`stats-data-badge${badge === 'Wenigste Züge' ? ' is-positive' : ' is-negative'}`}
                                  >
                                    {badge}
                                  </span>
                                ))}
                              </div>
                            ) : null}
                          </td>
                          <td>
                            <span className="stats-data-cell-main">
                              {historyEntry.extraMovesValue === null ? '--' : historyEntry.extraMovesValue}
                            </span>
                            {historyEntry.extraMovesValue !== null && historyEntry.extraMovesValue > 0 ? (
                              <div className="stats-data-badges">
                                <span className={extraMovesBadgeClassName} style={difficultyCellStyle} title={historyEntry.entry.undoCount+' Rücknahmen, '+historyEntry.entry.redoCount+' Wiederholungen'}>
                                  {historyEntry.entry.undoCount} zurück · {historyEntry.entry.redoCount} vor
                                </span>
                              </div>
                            ) : (
                              <span className="stats-data-cell-copy">
                                {historyEntry.extraMovesValue === null ? 'kein Laufprofil' : 'Keine Zusatzaktionen'}
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={assistanceBadgeClassName} style={difficultyCellStyle} title={assistanceBadge.title}>
                              <span className="stats-assistance-badge-icon" aria-hidden="true">
                                {assistanceBadge.icon}
                              </span>
                              <span className="stats-assistance-badge-copy">
                                <span>{assistanceBadge.label}</span>
                                {assistanceBadge.detail ? <small>{assistanceBadge.detail}</small> : null}
                              </span>
                            </span>
                          </td>
                          <td data-medal={medal}>
                            {medal ? <><span aria-hidden="true">{getChallengeMedalEmoji(medal)}</span> {formatChallengeMedalLabel(medal)}</> : '–'}
                          </td>
                          </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </AnimatedSwapPane>
          {historyPageCount > 1 && <nav className="run-pages" aria-label="Einzellaufseiten">
            <span aria-live="polite">Seite {activeHistoryPage} von {historyPageCount}</span>
            <button type="button" aria-label="Erste Seite" disabled={activeHistoryPage === 1} onClick={() => jump(1)}>«</button>
            <button type="button" aria-label="Vorherige Seite" disabled={activeHistoryPage === 1} onClick={() => jump(activeHistoryPage - 1)}>‹</button>
            <form onSubmit={event => {
              event.preventDefault()
              jump(Number(new FormData(event.currentTarget).get('page')))
            }}>
              <input key={activeHistoryPage} type="number" name="page" required min={1} max={historyPageCount}
                aria-label="Seitenzahl" defaultValue={activeHistoryPage} />
              <button type="submit">Los</button>
            </form>
            <button type="button" aria-label="Nächste Seite" disabled={activeHistoryPage === historyPageCount} onClick={() => jump(activeHistoryPage + 1)}>›</button>
            <button type="button" aria-label="Letzte Seite" disabled={activeHistoryPage === historyPageCount} onClick={() => jump(historyPageCount)}>»</button>
          </nav>}
          </div>
        </div>
      )}
    </UploadStatsSection>
  )
}
