import { emptyTileLevels, type EmptyTileLevel } from './EmptyTileMarker.tsx'
import { AnimatePresence } from 'motion/react'
import type { ChangeEvent, RefObject } from 'react'
import {
  ChartNoAxesColumn, ChevronDown, Eye, Grid2X2, LayoutGrid, Lightbulb, LockKeyhole,
  Maximize2, Medal, Minimize2, Play, Puzzle, Redo2, Settings2, SquareDashed, Trophy, Undo2,
} from 'lucide-react'
import PuzzleScreenIcon from '../../components/PuzzleScreenIcon.tsx'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedReveal from '../../motion/AnimatedReveal.tsx'
import AnimatedStateSwap from '../../motion/AnimatedStateSwap.tsx'
import AnimatedStaggerGroup from '../../motion/AnimatedStaggerGroup.tsx'
import BusyIndicator from '../../motion/BusyIndicator.tsx'
import SpringNumber from '../../motion/SpringNumber.tsx'
import { type PuzzleProgressMetrics } from '../../services/PuzzleSolver.ts'
import {
  type GalleryChallengeTarget,
  type GhostPreviewMode,
  type GhostPreviewMotion,
  type GhostPreviewScope,
  type HeatmapMode,
  type PuzzleAssistanceMode,
  type ChallengeMode,
} from '../../types/index'
import {
  deriveLiveChallengeForecast,
  formatChallengeMedalLabel,
  getChallengeGoldTargets,
  getFixedDiamondLimits,
} from '../../utils/galleryChallenge.ts'
import { formatDifficultyLabel, formatPuzzleSize } from '../../utils/puzzleDifficulty.ts'
import {
  formatElapsedTime,
  getProgressStatusLabel,
  MEDAL_RUN_LOCK_MESSAGE,
  type HeatmapMovePotentialAnalysis,
  type HeatmapTargetPath,
  type HeatmapPathNavigationProgress,
  type HintDirection,
  type SuggestedHintPreview,
} from './puzzleScreenUtils.ts'

interface PuzzleLeftPanelProps {
  config: { rows: number; cols: number }
  moveCount: number
  actionMoves: number
  boardCaption?: string
  optimalMoveSummary: string
  isImprovingStartSolution?: boolean
  challengeTarget?: GalleryChallengeTarget | null
  challengeMode?: ChallengeMode | null
  assistanceMode: PuzzleAssistanceMode
  elapsedTime: number
  progressMetrics: PuzzleProgressMetrics | null
  hintPreview: SuggestedHintPreview | null
  isComputingSuggestion: boolean
  isInteractionLocked: boolean
  isPaused: boolean
  isPreviewVisible: boolean
  isGhostPreviewVisible: boolean
  isHeatmapOverlayVisible: boolean
  areTileNumbersVisible: boolean
  ghostPreviewMode: GhostPreviewMode
  ghostPreviewScope: GhostPreviewScope
  ghostPreviewMotion: GhostPreviewMotion
  isGhostPreviewProgressive: boolean
  ghostPreviewWeight: number
  ghostUsageCount: number
  ghostUsageDurationMs: number
  heatmapUsageCount: number
  heatmapMode: HeatmapMode
  heatmapIntensity: number
  areHeatmapDistancesVisible: boolean
  heatmapMovePotential: HeatmapMovePotentialAnalysis | null
  heatmapTargetPath: HeatmapTargetPath | null
  isHeatmapTargetPathVisible: boolean
  heatmapPathProgress: HeatmapPathNavigationProgress | null
  isHeatmapPathDeviationVisible: boolean
  moveHistoryLength: number
  redoHistoryLength: number
  onShowHint: () => void
  onTogglePause: () => void
  onSuggestedMove: () => void
  onTogglePreview: () => void
  onToggleGhostPreview: () => void
  onToggleHeatmapOverlay: () => void
  onShowTileNumbers: () => void
  onGhostPreviewModeChange: (mode: GhostPreviewMode) => void
  onGhostPreviewScopeChange: (scope: GhostPreviewScope) => void
  onGhostPreviewMotionChange: (motion: GhostPreviewMotion) => void
  onToggleGhostPreviewProgressive: () => void
  onGhostPreviewWeightChange: (event: ChangeEvent<HTMLInputElement>) => void
  onHeatmapModeChange: (mode: HeatmapMode) => void
  onHeatmapIntensityChange: (event: ChangeEvent<HTMLInputElement>) => void
  onToggleHeatmapDistances: () => void
  onToggleHeatmapTargetPath: () => void
  onUndo: () => void
  onRedo: () => void
  emptyTileLevel: EmptyTileLevel
  onEmptyTileLevelChange: (level: EmptyTileLevel) => void
  focusMode: boolean
  onToggleFocusMode: () => void
  onQuit: () => void
  onOpenHelp: () => void
  actionButtonRefs: {
    hint: RefObject<HTMLButtonElement>
    suggestedMove: RefObject<HTMLButtonElement>
    preview: RefObject<HTMLButtonElement>
    ghostPreview: RefObject<HTMLButtonElement>
    heatmap: RefObject<HTMLButtonElement>
    tileNumbers: RefObject<HTMLButtonElement>
    undo: RefObject<HTMLButtonElement>
    redo: RefObject<HTMLButtonElement>
    helpTrigger: RefObject<HTMLButtonElement>
    quit: RefObject<HTMLButtonElement>
    pause: RefObject<HTMLButtonElement>
  }
}

const GHOST_PREVIEW_MODE_OPTIONS: Array<{
  value: GhostPreviewMode
  label: string
  sliderLabel: string
  description: string
}> = [
  {
    value: 'image',
    label: 'Vollbild',
    sliderLabel: 'Originalbild',
    description: 'Zeigt das Motiv flächig und halbtransparent über den noch offenen Kacheln.',
  },
  {
    value: 'contours',
    label: 'Konturen',
    sliderLabel: 'Konturen',
    description: 'Hebt größere Formen und Bildübergänge hervor, ohne das ganze Foto voll auszuspielen.',
  },
  {
    value: 'edges',
    label: 'Kanten',
    sliderLabel: 'Kanten',
    description: 'Reduziert die Hilfe auf harte Linien und markante Umrisse für eine sparsame Orientierung.',
  },
]

const HEATMAP_MODE_OPTIONS: Array<{
  value: HeatmapMode
  label: string
  description: string
}> = [
  {
    value: 'classic',
    label: 'Farbflächen',
    description: 'Färbt falsch platzierte Kacheln entsprechend ihrer Entfernung zum Ziel. X+ zeigt rechts, Y+ zeigt oben.',
  },
  {
    value: 'arrows',
    label: 'Pfeile',
    description: 'Zeigt auf jeder falsch platzierten Kachel die direkte Richtung zur Zielposition.',
  },
  {
    value: 'delta',
    label: 'Verlauf',
    description: 'Vergleicht die Zieldistanz jeder Kachel mit den letzten bis zu fünf Zügen.',
  },
]

function HintDirectionIcon({ direction }: { direction: HintDirection }) {
  const rotation =
    direction === 'up'
      ? 'rotate(0 12 12)'
      : direction === 'right'
        ? 'rotate(90 12 12)'
        : direction === 'down'
          ? 'rotate(180 12 12)'
          : 'rotate(270 12 12)'

  return (
    <svg viewBox="0 0 24 24" focusable="false">
      <g transform={rotation}>
        <path d="M12 4v15" />
        <path d="M7 9l5-5 5 5" />
      </g>
    </svg>
  )
}

function HintPositionGrid({
  config,
  hintPreview,
}: {
  config: { rows: number; cols: number }
  hintPreview: SuggestedHintPreview
}) {
  const cells = Array.from({ length: config.rows * config.cols }, (_, index) => index)

  return (
    <div
      className="puzzle-hint-position-grid"
      style={{
        gridTemplateColumns: `repeat(${config.cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${config.rows}, minmax(0, 1fr))`,
      }}
      aria-hidden="true"
    >
      {cells.map((index) => {
        const row = Math.floor(index / config.cols)
        const col = index % config.cols
        const isCurrent = row === hintPreview.currentRow && col === hintPreview.currentCol
        const isTarget = row === hintPreview.targetRow && col === hintPreview.targetCol

        return (
          <span
            key={index}
            className={
              'puzzle-hint-position-cell'
              + (isCurrent ? ' is-current' : '')
              + (isTarget ? ' is-target' : '')
            }
          />
        )
      })}
    </div>
  )
}

export default function PuzzleLeftPanel({
  config,
  moveCount,
  actionMoves,
  boardCaption,
  optimalMoveSummary,
  isImprovingStartSolution = false,
  challengeTarget,
  challengeMode = null,
  assistanceMode,
  elapsedTime,
  progressMetrics,
  hintPreview,
  isComputingSuggestion,
  isInteractionLocked,
  isPaused,
  isPreviewVisible,
  isGhostPreviewVisible,
  isHeatmapOverlayVisible,
  areTileNumbersVisible,
  ghostPreviewMode,
  ghostPreviewScope,
  ghostPreviewMotion,
  isGhostPreviewProgressive,
  ghostPreviewWeight,
  ghostUsageCount,
  ghostUsageDurationMs,
  heatmapUsageCount,
  heatmapMode,
  heatmapIntensity,
  areHeatmapDistancesVisible,
  heatmapMovePotential,
  heatmapTargetPath,
  isHeatmapTargetPathVisible,
  heatmapPathProgress,
  isHeatmapPathDeviationVisible,
  moveHistoryLength,
  redoHistoryLength,
  onShowHint,
  onTogglePause,
  onSuggestedMove,
  onTogglePreview,
  onToggleGhostPreview,
  onToggleHeatmapOverlay,
  onShowTileNumbers,
  onGhostPreviewModeChange,
  onGhostPreviewScopeChange,
  onGhostPreviewMotionChange,
  onToggleGhostPreviewProgressive,
  onGhostPreviewWeightChange,
  onHeatmapModeChange,
  onHeatmapIntensityChange,
  onToggleHeatmapDistances,
  onToggleHeatmapTargetPath,
  onUndo,
  onRedo,
  emptyTileLevel,
  onEmptyTileLevelChange,
  focusMode,
  onToggleFocusMode,
  onQuit,
  onOpenHelp,
  actionButtonRefs,
}: PuzzleLeftPanelProps) {
  const difficultyLabel = formatDifficultyLabel(config)
  const playableTileCount = Math.max(0, config.rows * config.cols - 1)
  const remainingCorrectableTiles = progressMetrics
    ? Math.max(0, progressMetrics.totalTiles - progressMetrics.correctTiles)
    : playableTileCount
  const progressStatusLabel = getProgressStatusLabel(progressMetrics?.progressPercent)
  const effectiveChallengeMode = challengeMode ?? (challengeTarget ? 'medal' : null)
  const fixedMedals = challengeTarget?.medalRulesVersion === 2
  const areGameAidsLocked = !fixedMedals && (effectiveChallengeMode === 'qualification' || effectiveChallengeMode === 'medal')
  const canUseBoardTools = progressMetrics !== null && !isPaused && !areGameAidsLocked
  const canTriggerSuggestion = canUseBoardTools && !isInteractionLocked
  const activeGhostPreviewMode =
    GHOST_PREVIEW_MODE_OPTIONS.find((option) => option.value === ghostPreviewMode) ?? GHOST_PREVIEW_MODE_OPTIONS[0]
  const activeHeatmapMode =
    HEATMAP_MODE_OPTIONS.find((option) => option.value === heatmapMode) ?? HEATMAP_MODE_OPTIONS[0]
  const challengeMovesDelta = challengeTarget ? moveCount - challengeTarget.moves : 0
  const challengeTimeDelta = challengeTarget ? elapsedTime - challengeTarget.time : 0
  const challengeMovesBudgetLabel = challengeMovesDelta <= 0
    ? `${Math.abs(challengeMovesDelta)} Züge verbleiben`
    : `${challengeMovesDelta} Züge über dem Ziel`
  const challengeTimeBudgetLabel = challengeTimeDelta <= 0
    ? `${formatElapsedTime(Math.abs(challengeTimeDelta))} verbleiben`
    : `${formatElapsedTime(challengeTimeDelta)} über dem Ziel`
  const challengeForecast = challengeTarget
    ? deriveLiveChallengeForecast({
        moves: moveCount,
        time: elapsedTime,
        assistanceMode,
        ghostUsageCount,
        heatmapUsageCount,
      }, challengeTarget)
    : null
  const isMedalPractice = fixedMedals && challengeForecast?.isClean === false
  const challengeGoldTargets = challengeTarget && !fixedMedals ? getChallengeGoldTargets(challengeTarget) : null
  const diamondLimits = challengeTarget && fixedMedals ? getFixedDiamondLimits(challengeTarget) : null
  const challengeForecastLabel = challengeForecast?.medal
    ? formatChallengeMedalLabel(challengeForecast.medal)
    : 'Keine Medaille'
  const challengeModeLabel =
    fixedMedals ? 'Medaillenziel' : effectiveChallengeMode === 'soft'
      ? 'Geschätzter Vergleich'
      : effectiveChallengeMode === 'qualification'
        ? 'Qualifikation'
        : 'Medaillenlauf'
  const challengeModeCopy =
    fixedMedals ? 'Bronze für einen Abschluss ohne Spielhilfen.'
      : effectiveChallengeMode === 'soft'
      ? challengeForecast?.isClean
        ? challengeForecast.medal
          ? 'Ohne Hilfen weiterspielen, um diese Prognose zu sichern.'
          : 'Aktuell keine Einstufung; mindestens ein Ziel muss strikt unterboten werden.'
        : 'Mit Hilfe bleibt der Vergleich informativ und zählt als unterstützt.'
      : effectiveChallengeMode === 'qualification'
        ? 'Ziel: echte Vorlage erstellen. Dieser Lauf vergibt noch keine Medaille.'
        : challengeForecast?.isClean
          ? challengeForecast.medal
            ? `${challengeForecastLabel} bleibt erreichbar, solange der Lauf clean bleibt.`
            : 'Keine Medaille mehr erreichbar; Lauf wird Übung.'
          : 'Keine Medaille mehr erreichbar; Lauf wird Übung.'
  const challengeAccessibilityLabel = fixedMedals
    ? (challengeForecast?.isClean ? `Medaillenziel. Aktuell im Bereich für ${challengeForecastLabel}.` : 'Übungslauf. Spielhilfe verwendet.')
    : areGameAidsLocked
    ? effectiveChallengeMode === 'qualification'
      ? `${MEDAL_RUN_LOCK_MESSAGE} Qualifikation für eine echte Vorlage.`
      : `${MEDAL_RUN_LOCK_MESSAGE} Beste noch erreichbare Medaille: ${challengeForecastLabel}.`
    : `Geschätzter Vergleich. Spielhilfen sind erlaubt; mit Hilfe zählt der Lauf als unterstützt. Prognose: ${challengeForecastLabel}.`

  return (
    <>
      <header className="puzzle-gamebar">
        <h2><Puzzle aria-hidden="true" />Schiebepuzzle</h2>
        <AnimatedButton
          className="secondary puzzle-focus-mode"
          aria-pressed={focusMode}
          aria-label={focusMode ? 'Fokus beenden' : 'Fokusmodus'}
          onClick={onToggleFocusMode}
        >
          {focusMode ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
          <span>{focusMode ? 'Fokus beenden' : 'Fokusmodus'}</span>
        </AnimatedButton>
        <AnimatedButton
          className="secondary puzzle-back"
          ref={actionButtonRefs.quit}
          onClick={onQuit}
          aria-keyshortcuts="Escape"
          data-puzzle-allow-hotkeys="true"
          data-app-tooltip="Runde abbrechen und zur Auswahl zurückkehren."
        >
          <LayoutGrid aria-hidden="true" /> Zur Auswahl
        </AnimatedButton>
      </header>

      <AnimatedStaggerGroup as="aside" className="round-panel" aria-label="Rundenstatus und Spielzüge">
        <details className="round-info" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget) && window.matchMedia('(max-width: 900px), (max-height: 560px)').matches) {
            event.currentTarget.open = false
          }
        }}>
          <summary data-tab-actionable="true" aria-label={`${difficultyLabel} – Rundendetails`} data-app-tooltip="Rundenstatus, Zielvergleich und Hinweisdetails anzeigen.">
            <Grid2X2 aria-hidden="true" />
            <span className="round-difficulty">{difficultyLabel}</span>
            <span className="round-size">{formatPuzzleSize(config)}</span>
            <ChevronDown aria-hidden="true" />
          </summary>
          <div className="round-info-body" tabIndex={0} data-tab-actionable="true">
            <p className="puzzle-subtitle">
              {progressMetrics
                ? `${progressStatusLabel}. Noch ${remainingCorrectableTiles} Kacheln offen.`
                : `${difficultyLabel} mit ${playableTileCount} Kacheln.`}
            </p>
            <details>
              <summary data-tab-actionable="true">Wichtige Tastaturbefehle</summary>
              <div className="puzzle-header-shortcuts" aria-label="Wichtige Tastaturbefehle">
                <span className="puzzle-header-shortcut">
                  <span className="puzzle-header-shortcut-key" aria-hidden="true">P</span>
                  <span className="puzzle-header-shortcut-copy">Pause</span>
                </span>
                <span className="puzzle-header-shortcut">
                  <span className="puzzle-header-shortcut-key" aria-hidden="true">B</span>
                  <span className="puzzle-header-shortcut-copy">Brettfokus</span>
                </span>
                <span className="puzzle-header-shortcut">
                  <span className="puzzle-header-shortcut-key" aria-hidden="true">Pfeile / WASD</span>
                  <span className="puzzle-header-shortcut-copy">Bewegen</span>
                </span>
                <span className="puzzle-header-shortcut">
                  <span className="puzzle-header-shortcut-key" aria-hidden="true">F1 / ?</span>
                  <span className="puzzle-header-shortcut-copy">Hilfe</span>
                </span>
              </div>
            </details>
            {challengeTarget && !isMedalPractice && (
              <div
                className={`puzzle-challenge-badge is-${challengeForecast?.medal ?? 'none'}`}
                aria-label={challengeAccessibilityLabel}
              >
                <span className="puzzle-challenge-badge-label">
                  <Trophy aria-hidden="true" size={14} strokeWidth={2.3} />
                  {challengeModeLabel}
                </span>
                <AnimatedStateSwap
                  stateKey={challengeForecast?.medal ?? 'none'}
                  className="puzzle-challenge-forecast-swap"
                >
                  <span className="puzzle-challenge-badge-status">
                    <Medal aria-hidden="true" size={18} strokeWidth={2.4} />
                    {fixedMedals ? `${challengeForecastLabel} im Blick`
                      : effectiveChallengeMode === 'qualification'
                      ? 'Vorlage möglich'
                      : effectiveChallengeMode === 'soft'
                        ? `Prognose: ${challengeForecastLabel}`
                        : `Beste noch erreichbar: ${challengeForecastLabel}`}
                  </span>
                </AnimatedStateSwap>
                <span className={`puzzle-challenge-badge-detail${challengeForecast?.movesReached ? ' is-positive' : ' is-negative'}`}>
                    {fixedMedals ? `Züge ${moveCount} / ${challengeTarget.moves}` : `Netto-Züge: ${challengeMovesBudgetLabel}`}
                </span>
                <span className={`puzzle-challenge-badge-detail${challengeForecast?.timeReached ? ' is-positive' : ' is-negative'}`}>
                    {fixedMedals ? `Zeit ${formatElapsedTime(elapsedTime)} / ${formatElapsedTime(challengeTarget.time)}` : `Zeit: ${challengeTimeBudgetLabel}`}
                </span>
                {challengeGoldTargets && challengeForecast?.medal !== 'diamond' ? (
                  <span className="puzzle-challenge-badge-detail is-muted">
                    Gold: höchstens {formatElapsedTime(challengeGoldTargets.time)} und {challengeGoldTargets.moves} Züge
                  </span>
                ) : null}
                {diamondLimits && challengeForecast?.isClean && (
                  <span className="puzzle-challenge-badge-detail is-muted">
                    Silber für ein Ziel, Gold für beide. Für Diamant zusätzlich höchstens {formatElapsedTime(diamondLimits.time)}
                    {diamondLimits.moves !== null ? ` oder ${diamondLimits.moves} Züge` : ''}.
                  </span>
                )}
                <span className={`puzzle-challenge-badge-detail${challengeForecast?.isClean ? ' is-positive' : ' is-negative'}`}>
                  {challengeModeCopy}
                </span>
                {challengeForecast?.goldAvailable && !challengeForecast.diamondAvailable ? (
                  <span className="puzzle-challenge-badge-detail is-muted">
                    Diamant braucht Zeit und Züge mindestens 40 % unter der Vorlage.
                  </span>
                ) : null}
                {!fixedMedals && <span className="puzzle-challenge-badge-detail is-muted">
                  Aktionen: {actionMoves} / {challengeTarget.actionMoves}
                </span>}
              </div>
            )}
            <span className="puzzle-stat-detail" data-app-tooltip="Deine Netto-Züge im Vergleich zum berechneten Optimalweg." data-app-tooltip-align="start">
              {isImprovingStartSolution ? <BusyIndicator /> : null}
              {optimalMoveSummary}
            </span>
            <AnimatePresence initial={false}>
              {progressMetrics && (
                <AnimatedReveal
                  key="puzzle-progress"
                  className="puzzle-progress-panel"
                  interaction="surface"
                  level="medium"
                  aria-live="polite"
                >
                  <div className="puzzle-progress-copy">
                    <div className="puzzle-progress-topline">
                      <span className="puzzle-panel-kicker">
                        <span className="puzzle-panel-kicker-icon-shell" aria-hidden="true">
                          <PuzzleScreenIcon name="crosshair" className="puzzle-panel-kicker-icon" />
                        </span>
                        <span className="puzzle-progress-kicker">Lösungsnähe</span>
                      </span>
                      <span className="puzzle-progress-state">{progressStatusLabel}</span>
                    </div>
                    <div className="puzzle-progress-values">
                      <strong className="puzzle-progress-value">{progressMetrics.progressPercent}%</strong>
                      <span className="puzzle-progress-detail">
                        {progressMetrics.correctTiles} von {progressMetrics.totalTiles} Kacheln korrekt
                      </span>
                    </div>
                  </div>
                  <div className="puzzle-progress-track-wrap">
                    <div className="puzzle-progress-track" aria-hidden="true">
                      <div
                        className="puzzle-progress-fill"
                        style={{ width: `${progressMetrics.progressPercent}%` }}
                      />
                    </div>
                    <div className="puzzle-progress-scale" aria-hidden="true">
                      <span>Start</span>
                      <span>Mitte</span>
                      <span>Ziel</span>
                    </div>
                  </div>
                </AnimatedReveal>
              )}
            </AnimatePresence>
            {boardCaption && <p>{boardCaption}</p>}
            {hintPreview || isComputingSuggestion ? (
              <div className="round-hint-details">
                <div className="puzzle-hint-header">
                  <span className="puzzle-panel-kicker">
                    <span className="puzzle-panel-kicker-icon-shell" aria-hidden="true">
                      <PuzzleScreenIcon name="lightbulb" className="puzzle-panel-kicker-icon" />
                    </span>
                    <span className="puzzle-hint-kicker">Nächster Hinweis</span>
                  </span>
                  {hintPreview && (
                    <span
                      className="puzzle-hint-details"
                      data-app-tooltip={`${hintPreview.sourceLabel}. Sicherheit ${hintPreview.confidenceLabel}.`}
                      data-app-tooltip-align="start"
                    >
                      Hinweisdetails
                    </span>
                  )}
                </div>

                {hintPreview ? (
                  <>
                    <div className="puzzle-hint-direction-row">
                      <span className="puzzle-hint-arrow" aria-hidden="true">
                        <HintDirectionIcon direction={hintPreview.direction} />
                      </span>
                      <div className="puzzle-hint-copy">
                        <strong>{hintPreview.actionLabel}</strong>
                        <span>{hintPreview.description}</span>
                        <span className="puzzle-hint-strategy-label">{hintPreview.strategyLabel}</span>
                      </div>
                    </div>
                    {hintPreview.objectiveLabel && (
                      <div className="puzzle-hint-objective">
                        <span className="puzzle-hint-objective-kicker">Teilziel</span>
                        <strong>{hintPreview.objectiveLabel}</strong>
                        {hintPreview.objectiveDetail && <span>{hintPreview.objectiveDetail}</span>}
                      </div>
                    )}
                    <div className="puzzle-hint-position-card">
                      <HintPositionGrid config={config} hintPreview={hintPreview} />
                      <div className="puzzle-hint-position-copy">
                        <span><strong>Aktuell:</strong> {hintPreview.currentPositionLabel}</span>
                        <span><strong>Ziel:</strong> {hintPreview.targetPositionLabel}</span>
                        <span>
                          <strong>Entfernung:</strong>{' '}
                          {hintPreview.distance} {hintPreview.distance === 1 ? 'Feld' : 'Felder'}
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="puzzle-hint-empty puzzle-hint-empty--computing" aria-live="polite">
                    <span className="puzzle-hint-spinner" aria-hidden="true" />
                    <span>Berechne den nächsten Zug ...</span>
                  </div>
                )}
              </div>
            ) : !areGameAidsLocked && (
              <details>
                <summary data-tab-actionable="true">Nächster Hinweis</summary>
                <p className="puzzle-hint-empty">Markiert die beste Kachel direkt auf dem Brett. Nutze den Hinweis, wenn du kurz festhängst.</p>
              </details>
            )}
            <button type="button" className="secondary" ref={actionButtonRefs.helpTrigger} onClick={onOpenHelp}>
              Hilfe und Tastenkürzel
            </button>
          </div>
        </details>

        <div className="round-numbers" aria-label="Aktuelle Spielstatistik">
          <div>
            <span><PuzzleScreenIcon name="timer" /> Zeit</span>
            <strong><SpringNumber value={elapsedTime} formatter={(value) => formatElapsedTime(Math.round(value))} /></strong>
          </div>
          <div>
            <span><PuzzleScreenIcon name="route" /> Züge</span>
            <strong><SpringNumber value={moveCount} /></strong>
          </div>
        </div>
        {isMedalPractice ? (
          <div className="round-budget round-practice">
            <strong>Übungslauf</strong>
            <span>Medaillenwertung beendet</span>
          </div>
        ) : challengeTarget && (
          <div className="round-budget" aria-label={challengeAccessibilityLabel}>
            {fixedMedals && diamondLimits ? <details>
              <summary>Aktuell erreichbar: {challengeForecastLabel}</summary>
              Gold und zusätzlich höchstens {formatElapsedTime(diamondLimits.time)}{diamondLimits.moves !== null ? ' oder ' + diamondLimits.moves + ' Züge' : ''} für Diamant.
            </details> : <span>{effectiveChallengeMode === 'soft' ? 'Schätzung' : challengeModeLabel}{effectiveChallengeMode !== 'qualification' && <> · {challengeForecastLabel}</>}</span>}
            <span>{fixedMedals ? 'Gold bis' : 'Ziel'} {formatElapsedTime(challengeTarget.time)} und {challengeTarget.moves} Züge</span>
          </div>
        )}
        {!isPaused ? (
          <AnimatedButton
            ref={actionButtonRefs.pause}
            onClick={onTogglePause}
            className="secondary puzzle-pause-toggle"
            aria-keyshortcuts="P"
            data-puzzle-allow-hotkeys="true"
            data-app-tooltip="Timer anhalten und Brett verdecken."
            data-app-tooltip-position="top"
            reveal
            revealLevel="subtle"
          >
            <PuzzleScreenIcon name="pause" />
            <span className="puzzle-button-label">Pause</span>
            <span className="puzzle-button-hotkey" aria-hidden="true">P</span>
          </AnimatedButton>
        ) : null}
        <div className={`round-hint puzzle-hint-panel${areGameAidsLocked ? ' is-game-aids-locked' : ''}`}>
          <AnimatedStaggerGroup className="puzzle-hint-actions" level="subtle">
            <AnimatedButton
              ref={actionButtonRefs.hint}
              className="secondary"
              onClick={onShowHint}
              disabled={!canTriggerSuggestion}
              aria-busy={isComputingSuggestion}
              aria-keyshortcuts="H"
              data-puzzle-allow-hotkeys="true"
              data-app-tooltip={areGameAidsLocked
                ? 'Im Zielmodus gesperrt.'
                : 'Berechnet und markiert eine hilfreiche nächste Kachel. Zählt als Hilfe im Laufprofil.'}
              data-app-tooltip-align="start"
              reveal
              revealLevel="subtle"
            >
              <Lightbulb aria-hidden="true" />
              <span className="puzzle-button-label">
                {isComputingSuggestion
                  ? 'Suche Hinweis ...'
                  : hintPreview
                    ? 'Hinweis erneuern'
                    : 'Hinweis zeigen'}
              </span>
              <span className="puzzle-button-hotkey" aria-hidden="true">H</span>
            </AnimatedButton>
            <AnimatedButton
              ref={actionButtonRefs.suggestedMove}
              className="puzzle-tool-primary"
              onClick={onSuggestedMove}
              disabled={!canTriggerSuggestion}
              aria-busy={isComputingSuggestion}
              aria-keyshortcuts="Enter"
              data-puzzle-allow-hotkeys="true"
              data-app-tooltip={areGameAidsLocked
                ? 'Im Zielmodus gesperrt.'
                : 'Führt den empfohlenen Zug aus. Wird als Auto-Zug in der Statistik erfasst.'}
              data-app-tooltip-align="end"
              reveal
              revealLevel="subtle"
            >
              <Play aria-hidden="true" />
              <span className="puzzle-button-label">
                {isComputingSuggestion
                  ? 'Berechne Zug ...'
                  : hintPreview
                    ? 'Zug ausführen'
                    : 'Zug spielen'}
              </span>
              <span className="puzzle-button-hotkey" aria-hidden="true">Enter</span>
            </AnimatedButton>
          </AnimatedStaggerGroup>
          {hintPreview && !isPaused && <span role="status">{hintPreview.actionLabel}</span>}
        </div>
        {areGameAidsLocked ? (
          <AnimatedReveal
            className="puzzle-medal-run-lock-note"
            interaction="surface"
            level="subtle"
            role="status"
          >
            <LockKeyhole aria-hidden="true" size={15} strokeWidth={2.4} />
            <span>{MEDAL_RUN_LOCK_MESSAGE}</span>
          </AnimatedReveal>
        ) : null}
        <AnimatedStaggerGroup className="round-history" level="subtle">
          <AnimatedButton
            ref={actionButtonRefs.undo}
            className="secondary puzzle-tool-secondary"
            onClick={onUndo}
            disabled={areGameAidsLocked || moveHistoryLength === 0 || isInteractionLocked}
            aria-keyshortcuts="Control+Z"
            data-puzzle-allow-hotkeys="true"
            data-app-tooltip={areGameAidsLocked ? 'Im Zielmodus gesperrt.' : 'Letzten Zug rückgängig machen.'}
            data-app-tooltip-align="start"
            reveal
            revealLevel="subtle"
          >
            <Undo2 aria-hidden="true" />
            <span className="puzzle-button-label">Zug zurück</span>
            <span className="puzzle-button-hotkey" aria-hidden="true">Strg+Z</span>
          </AnimatedButton>
          <AnimatedButton
            ref={actionButtonRefs.redo}
            className="secondary puzzle-tool-secondary"
            onClick={onRedo}
            disabled={areGameAidsLocked || redoHistoryLength === 0 || isInteractionLocked}
            aria-keyshortcuts="Control+Y"
            data-puzzle-allow-hotkeys="true"
            data-app-tooltip={areGameAidsLocked ? 'Im Zielmodus gesperrt.' : 'Rückgängig gemachten Zug wiederholen.'}
            data-app-tooltip-align="end"
            reveal
            revealLevel="subtle"
          >
            <Redo2 aria-hidden="true" />
            <span className="puzzle-button-label">Zug vor</span>
            <span className="puzzle-button-hotkey" aria-hidden="true">Strg+Y</span>
          </AnimatedButton>
        </AnimatedStaggerGroup>
      </AnimatedStaggerGroup>

      <section
        className={`round-views puzzle-tools-shell${areGameAidsLocked ? ' is-game-aids-locked' : ''}`}
        aria-label="Ansicht und Hilfen"
      >
        {areGameAidsLocked && (
          <div className="round-lock-note">
            <LockKeyhole aria-hidden="true" />{challengeModeLabel} · Spielhilfen gesperrt
          </div>
        )}
        <AnimatedStaggerGroup className="round-view-actions" level="subtle">
          <AnimatedButton
            ref={actionButtonRefs.preview}
            aria-label={isPreviewVisible ? 'Vorschau aus' : 'Vorschau ein'}
            aria-pressed={isPreviewVisible}
            className="secondary puzzle-tool-toggle"
            onClick={onTogglePreview}
            disabled={isPaused || areGameAidsLocked}
            aria-keyshortcuts="Space"
            data-puzzle-allow-hotkeys="true"
            data-app-tooltip={areGameAidsLocked
              ? 'Im Zielmodus gesperrt.'
              : isPreviewVisible
                ? 'Referenzbild rechts ausblenden.'
                : 'Referenzbild rechts anzeigen.'}
            data-app-tooltip-align="start"
            reveal
            revealLevel="subtle"
          >
            <Eye aria-hidden="true" />
            <span className="puzzle-button-label">Vorschau</span>
            <span className="puzzle-button-hotkey" aria-hidden="true">Leertaste</span>
          </AnimatedButton>
          <AnimatedButton
            ref={actionButtonRefs.ghostPreview}
            aria-label={isGhostPreviewVisible ? 'Geisterbild aus' : 'Geisterbild ein'}
            className={'secondary puzzle-tool-overlay-toggle' + (isGhostPreviewVisible ? ' is-active' : '')}
            onClick={onToggleGhostPreview}
            disabled={!canUseBoardTools}
            aria-pressed={isGhostPreviewVisible}
            aria-keyshortcuts="G"
            data-puzzle-allow-hotkeys="true"
            data-app-tooltip={areGameAidsLocked
              ? 'Im Zielmodus gesperrt.'
              : isGhostPreviewVisible
                ? 'Geisterbild vom Brett ausblenden.'
                : 'Zielbild transparent über das Brett legen.'}
            data-app-tooltip-align="start"
            reveal
            revealLevel="subtle"
          >
            <SquareDashed aria-hidden="true" />
            <span className="puzzle-button-label">Geisterbild</span>
            <span className="puzzle-button-hotkey" aria-hidden="true">G</span>
          </AnimatedButton>
          <AnimatedButton
            ref={actionButtonRefs.heatmap}
            aria-label={isHeatmapOverlayVisible ? 'Heatmap aus' : 'Heatmap ein'}
            className={'secondary puzzle-tool-overlay-toggle' + (isHeatmapOverlayVisible ? ' is-active' : '')}
            onClick={onToggleHeatmapOverlay}
            disabled={!canUseBoardTools}
            aria-pressed={isHeatmapOverlayVisible}
            aria-keyshortcuts="M"
            data-puzzle-allow-hotkeys="true"
            data-app-tooltip={areGameAidsLocked
              ? 'Im Zielmodus gesperrt.'
              : isHeatmapOverlayVisible
                ? 'Zugpotenzial und Heatmap ausblenden.'
                : 'Bewegliche Kacheln nach ihrem Zugpotenzial bewerten.'}
            data-app-tooltip-align="start"
            reveal
            revealLevel="subtle"
          >
            <ChartNoAxesColumn aria-hidden="true" />
            <span className="puzzle-button-label">Heatmap</span>
            <span className="puzzle-button-hotkey" aria-hidden="true">M</span>
          </AnimatedButton>
          <AnimatedButton
            ref={actionButtonRefs.tileNumbers}
            aria-label={areTileNumbersVisible ? 'Nummern an' : 'Nummern 5s'}
            className={'secondary puzzle-tool-overlay-toggle' + (areTileNumbersVisible ? ' is-active' : '')}
            onClick={onShowTileNumbers}
            disabled={!canUseBoardTools}
            aria-pressed={areTileNumbersVisible}
            aria-keyshortcuts="N"
            data-puzzle-allow-hotkeys="true"
            data-app-tooltip={areGameAidsLocked
              ? 'Im Zielmodus gesperrt.'
              : 'Kachelnummern kurz einblenden, um Positionen schneller abzugleichen.'}
            data-app-tooltip-align="end"
            reveal
            revealLevel="subtle"
          >
            <Grid2X2 aria-hidden="true" />
            <span className="puzzle-button-label">Nummern</span>
            <span className="puzzle-button-hotkey" aria-hidden="true">N</span>
          </AnimatedButton>
        </AnimatedStaggerGroup>
        {!isPaused && (
          <details className="round-options">
            <summary data-tab-actionable="true"><Settings2 aria-hidden="true" /> Darstellung anpassen <ChevronDown aria-hidden="true" /></summary>
            <div className="round-options-body">
              <label className="empty-tile-option">
                Leerfeld
                <select
                  data-tab-actionable="true"
                  value={emptyTileLevel}
                  onChange={event => {
                    const level = emptyTileLevels[event.currentTarget.selectedIndex]
                    if (level) onEmptyTileLevelChange(level)
                  }}
                >
                  {emptyTileLevels.map(level => <option key={level}>{level}</option>)}
                </select>
              </label>
              <AnimatePresence initial={false}>
                {canUseBoardTools && isGhostPreviewVisible && (
                  <AnimatedReveal
                    key="puzzle-ghost-slider"
                    className="puzzle-ghost-slider"
                    interaction="surface"
                    level="medium"
                    aria-live="polite"
                    data-app-tooltip={`${activeGhostPreviewMode.sliderLabel}: ${ghostPreviewWeight}% gegenüber Puzzle ${100 - ghostPreviewWeight}%.`}
                    data-app-tooltip-align="start"
                  >
                    <div className="puzzle-ghost-slider-header">
                      <span className="puzzle-panel-kicker">
                        <span className="puzzle-panel-kicker-icon-shell" aria-hidden="true">
                          <PuzzleScreenIcon name="layers" className="puzzle-panel-kicker-icon" />
                        </span>
                        <span className="puzzle-ghost-slider-kicker">Geisteransicht</span>
                      </span>
                      <strong>{activeGhostPreviewMode.sliderLabel} {ghostPreviewWeight}%</strong>
                    </div>
                    <div className="puzzle-ghost-mode-selector" role="group" aria-label="Darstellung der Geisteransicht">
                      {GHOST_PREVIEW_MODE_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          className={`puzzle-ghost-mode-button${ghostPreviewMode === option.value ? ' is-active' : ''}`}
                          onClick={() => onGhostPreviewModeChange(option.value)}
                          aria-pressed={ghostPreviewMode === option.value}
                          data-app-tooltip={option.description}
                          data-app-tooltip-position="top"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <div className="puzzle-ghost-mode-selector puzzle-ghost-mode-selector--two" role="group" aria-label="Bereich der Geisteransicht">
                      <button
                        type="button"
                        className={`puzzle-ghost-mode-button${ghostPreviewScope === 'misplaced' ? ' is-active' : ''}`}
                        onClick={() => onGhostPreviewScopeChange('misplaced')}
                        aria-pressed={ghostPreviewScope === 'misplaced'}
                        data-app-tooltip="Zeigt das Zielbild auf allen noch falsch platzierten Kacheln."
                      >
                        Falsche Kacheln
                      </button>
                      <button
                        type="button"
                        className={`puzzle-ghost-mode-button${ghostPreviewScope === 'focus' ? ' is-active' : ''}`}
                        onClick={() => onGhostPreviewScopeChange('focus')}
                        aria-pressed={ghostPreviewScope === 'focus'}
                        data-app-tooltip="Zeigt das Zielbild gezielt auf der Kachel unter Mauszeiger oder Referenzfokus."
                      >
                        Fokus-Kachel
                      </button>
                    </div>
                    <div className="puzzle-ghost-mode-selector puzzle-ghost-mode-selector--two" role="group" aria-label="Verhalten der Geisteransicht">
                      <button
                        type="button"
                        className={`puzzle-ghost-mode-button${ghostPreviewMotion === 'pulse' ? ' is-active' : ''}`}
                        onClick={() => onGhostPreviewMotionChange(ghostPreviewMotion === 'pulse' ? 'static' : 'pulse')}
                        aria-pressed={ghostPreviewMotion === 'pulse'}
                        data-app-tooltip="Lässt das Zielbild sanft pulsieren. Bei reduzierter Bewegung bleibt es statisch."
                      >
                        Pulsieren
                      </button>
                      <button
                        type="button"
                        className={`puzzle-ghost-mode-button${isGhostPreviewProgressive ? ' is-active' : ''}`}
                        onClick={onToggleGhostPreviewProgressive}
                        aria-pressed={isGhostPreviewProgressive}
                        data-app-tooltip="Schwächt das Geisterbild mit dem höchsten erreichten Spielfortschritt ab."
                      >
                        Progressiv
                      </button>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={ghostPreviewWeight}
                      onChange={onGhostPreviewWeightChange}
                      className="puzzle-ghost-slider-input"
                      aria-label={`Gewichtung von ${activeGhostPreviewMode.sliderLabel} in der Geisteransicht`}
                    />
                    <div className="puzzle-ghost-slider-scale" aria-hidden="true">
                      <span>Puzzle {100 - ghostPreviewWeight}%</span>
                      <span>{activeGhostPreviewMode.sliderLabel} {ghostPreviewWeight}%</span>
                    </div>
                    <details>
                      <summary>Darstellung und Nutzung</summary>
                      <p className="puzzle-ghost-mode-copy">{activeGhostPreviewMode.description}</p>
                      <p className="puzzle-ghost-mode-copy">
                        Diese Runde: {ghostUsageCount} Aktivierungen, {Math.round(ghostUsageDurationMs / 1000)}s sichtbar.
                        Shift+G wechselt die Darstellung, + / - ändert die Stärke.
                      </p>
                    </details>
                  </AnimatedReveal>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {canUseBoardTools && isHeatmapOverlayVisible && (
                  <AnimatedReveal
                    key="puzzle-heatmap-controls"
                    className="puzzle-ghost-slider puzzle-heatmap-controls"
                    interaction="surface"
                    level="medium"
                    aria-live="polite"
                    data-app-tooltip={`Heatmap-Intensität: ${heatmapIntensity}%.`}
                    data-app-tooltip-align="start"
                  >
                    <div className="puzzle-ghost-slider-header">
                      <span className="puzzle-panel-kicker">
                        <span className="puzzle-panel-kicker-icon-shell" aria-hidden="true">
                          <PuzzleScreenIcon name="activity" className="puzzle-panel-kicker-icon" />
                        </span>
                        <span className="puzzle-ghost-slider-kicker">Heatmap</span>
                      </span>
                      <strong>{activeHeatmapMode.label} {heatmapIntensity}%</strong>
                    </div>
                    <div className="puzzle-ghost-mode-selector" role="group" aria-label="Darstellung der Heatmap">
                      {HEATMAP_MODE_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          className={`puzzle-ghost-mode-button${heatmapMode === option.value ? ' is-active' : ''}`}
                          onClick={() => onHeatmapModeChange(option.value)}
                          aria-pressed={heatmapMode === option.value}
                          data-app-tooltip={option.description}
                          data-app-tooltip-position="top"
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min="25"
                      max="100"
                      step="1"
                      value={heatmapIntensity}
                      onChange={onHeatmapIntensityChange}
                      className="puzzle-ghost-slider-input"
                      aria-label="Intensität der Heatmap"
                    />
                    <div className="puzzle-ghost-slider-scale" aria-hidden="true">
                      <span>Dezent</span>
                      <span>Intensiv</span>
                    </div>
                    <button
                      type="button"
                      className={`puzzle-heatmap-distance-toggle${areHeatmapDistancesVisible ? ' is-active' : ''}`}
                      onClick={onToggleHeatmapDistances}
                      aria-pressed={areHeatmapDistancesVisible}
                    >
                      X/Y-Distanzen {areHeatmapDistancesVisible ? 'ausblenden' : 'anzeigen'}
                    </button>
                    {heatmapMovePotential?.bestMove && (
                      <div className={`puzzle-heatmap-potential-card is-${heatmapMovePotential.bestMove.tone}`}>
                        <span className="puzzle-heatmap-potential-rank" aria-hidden="true">1</span>
                        <div className="puzzle-heatmap-potential-copy">
                          <span className="puzzle-heatmap-potential-kicker">Beste Option</span>
                          <strong>
                            {heatmapMovePotential.bestMove.tileLabel} {heatmapMovePotential.bestMove.directionLabel}
                          </strong>
                          <span>
                            {heatmapMovePotential.bestMove.distanceChange > 0
                              ? `Gesamtdistanz -${heatmapMovePotential.bestMove.distanceChange}`
                              : heatmapMovePotential.bestMove.distanceChange < 0
                                ? `Vorbereitender Zug · Gesamtdistanz +${Math.abs(heatmapMovePotential.bestMove.distanceChange)}`
                                : 'Vorbereitender Zug · Gesamtdistanz bleibt gleich'}
                            {heatmapMovePotential.bestMove.worksOnFocus ? ' · arbeitet am Fokus' : ''}
                          </span>
                        </div>
                        <div className="puzzle-heatmap-potential-legend" aria-label="Bewertung beweglicher Kacheln">
                          <span><i className="is-positive" /> verbessert</span>
                          <span><i className="is-neutral" /> vorbereitet</span>
                          <span><i className="is-negative" /> verschlechtert</span>
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      className={`puzzle-heatmap-path-toggle${isHeatmapTargetPathVisible ? ' is-active' : ''}`}
                      onClick={onToggleHeatmapTargetPath}
                      aria-pressed={isHeatmapTargetPathVisible}
                      disabled={!heatmapTargetPath || heatmapTargetPath.steps.length < 2}
                    >
                      Zielpfad {isHeatmapTargetPathVisible ? 'ausblenden' : 'anzeigen'}
                    </button>
                    {isHeatmapTargetPathVisible && heatmapTargetPath && (
                      <div className="puzzle-heatmap-path-card">
                        <span className="puzzle-heatmap-potential-kicker">Warum dieser Zug?</span>
                        <strong>{heatmapTargetPath.objective?.label ?? 'Nächste Zugfolge vorbereiten'}</strong>
                        {heatmapPathProgress && (
                          <div
                            className={
                              `puzzle-heatmap-path-progress is-${heatmapPathProgress.status}`
                              + (heatmapPathProgress.completedSteps > 0 ? ' has-progress' : '')
                            }
                            role="status"
                          >
                            <span>
                              {heatmapPathProgress.status === 'recalculating'
                                ? 'Neue Route'
                                : `Schritt ${Math.min(heatmapPathProgress.completedSteps + 1, heatmapPathProgress.totalSteps)} von ${heatmapPathProgress.totalSteps}`}
                            </span>
                            <strong>
                              {heatmapPathProgress.completedSteps > 0 && heatmapPathProgress.status !== 'recalculating' ? '✓ ' : ''}
                              {heatmapPathProgress.message}
                            </strong>
                            <i>
                              <b style={{ width: `${Math.round((heatmapPathProgress.completedSteps / Math.max(1, heatmapPathProgress.totalSteps)) * 100)}%` }} />
                            </i>
                          </div>
                        )}
                        <span>
                          {heatmapTargetPath.objective?.detail
                            ?? `Die nächsten ${heatmapTargetPath.steps.length} Solver-Züge sind am Brett nummeriert.`}
                        </span>
                        {isHeatmapPathDeviationVisible && (
                          <div className="puzzle-heatmap-path-warning" role="alert">
                            <strong>Pfad verlassen</strong>
                            <span>Neue Route wird berechnet.</span>
                          </div>
                        )}
                        <ol>
                          {heatmapTargetPath.steps.map((step) => (
                            <li key={`${step.step}-${step.tileId}`}>
                              <b>{step.step}</b>
                              <span className="puzzle-heatmap-path-step-copy">
                                <strong>{step.compactTileLabel} {step.directionSymbol}</strong>
                                <small className={`is-${step.reasonTone}`}>{step.reasonLabel}</small>
                              </span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {heatmapMovePotential && !heatmapMovePotential.bestMove && (
                      <div className="puzzle-heatmap-potential-card is-loading" role="status">
                        <span className="puzzle-heatmap-potential-rank" aria-hidden="true">...</span>
                        <div className="puzzle-heatmap-potential-copy">
                          <span className="puzzle-heatmap-potential-kicker">Beste Option</span>
                          <strong>Wird mit dem Hinweis abgeglichen</strong>
                          <span>Die lokale Zugbewertung ist bereits am Brett sichtbar.</span>
                        </div>
                      </div>
                    )}
                    <details>
                      <summary>Darstellung erklären</summary>
                      <p className="puzzle-ghost-mode-copy">{activeHeatmapMode.description}</p>
                    </details>
                  </AnimatedReveal>
                )}
              </AnimatePresence>
            </div>
          </details>
        )}
      </section>
    </>
  )
}
