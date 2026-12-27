import { loadPreference } from '../app/playerProfile'
import { useRecording, type Frame } from '../components/Recording'
import { AnimatePresence } from 'motion/react'
import { type ChangeEvent, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type AppContextMenuHandler, type AppContextMenuRequest } from '../app/appContextMenu.ts'
import { useAccessibilityAnnouncer } from '../app/accessibilityAnnouncer.tsx'
import { useMedalPracticeNotice } from './puzzle/useMedalPracticeNotice.ts'
import { type HelpContext } from '../app/helpRegistry.ts'
import { getPuzzleHelpContextForTarget, isPuzzleHelpTarget } from '../app/helpContextTargets.ts'
import {
  createLowerBoundStartMoveCountResult,
  createUnavailableStartMoveCountResult,
} from '../services/ExactPuzzleSolver.ts'
import type { ExactStartMoveCountResult } from '../services/ExactPuzzleSolverProtocol.ts'
import { createPersistedPuzzleProgress, normalizePuzzleState } from '../services/PuzzleStateService.ts'
import PuzzleEngine, { PuzzleContextHint } from '../services/PuzzleEngine.ts'
import PuzzleCelebrationRenderer from '../services/PuzzleCelebrationRenderer.ts'
import audioService from '../services/AudioService.ts'
import PuzzleRenderer, {
  HintOverlay,
  type CorrectTilePulseAnimation,
  type HeatmapOverlayOptions,
  type InvalidTileFeedbackAnimation,
  type TileSearchOverlay,
} from '../services/PuzzleRenderer.ts'
import { type PuzzleProgressMetrics } from '../services/PuzzleSolver.ts'
import {
  type GhostPreviewMode,
  type GhostPreviewMotion,
  type GhostPreviewScope,
  type HeatmapMode,
  GalleryChallengeTarget,
  GalleryReplaySetup,
  OptimalStartMoveCountKind,
  PersistedPuzzleProgress,
  PuzzleConfig,
  PuzzleMoveDirection,
  PuzzleRunMetrics,
  PuzzleState,
  SolverProgress,
  Tile,
  TileMoveAnimation,
  WinStats,
} from '../types/index'
import { isGalleryReplaySetupCompatible } from '../utils/galleryReplaySetup.ts'
import { formatDifficultyLabel, shouldUseFastSuggestion } from '../utils/puzzleDifficulty.ts'
import EmptyTileMarker, { readEmptyTileLevel, saveEmptyTileLevel } from './puzzle/EmptyTileMarker.tsx'
import PuzzleLeftPanel from './puzzle/PuzzleLeftPanel.tsx'
import PuzzleContextMenu, { type ContextMenuPosition } from './puzzle/PuzzleContextMenu.tsx'
import PuzzlePauseOverlay from './puzzle/PuzzlePauseOverlay.tsx'
import PuzzleRestartConfirmDialog from './puzzle/PuzzleRestartConfirmDialog.tsx'
import PuzzleRightPanel from './puzzle/PuzzleRightPanel.tsx'
import {
  buildHintPathObjective,
  buildHintPreview,
  advanceHeatmapPathNavigation,
  buildHeatmapDeltaAnalysis,
  buildHeatmapMovePotentialAnalysis,
  buildHeatmapTargetPath,
  buildPuzzleMoveFeedback,
  CORRECT_TILE_PULSE_DURATION_MS,
  createMoveRecordForStates,
  EXACT_SOLUTION_NODE_LIMIT,
  GHOST_PREVIEW_MODE_DEFAULT,
  GHOST_PREVIEW_MOTION_DEFAULT,
  GHOST_PREVIEW_SCOPE_DEFAULT,
  HEATMAP_INTENSITY_DEFAULT,
  HEATMAP_MODE_DEFAULT,
  getKeyboardMoveDirection,
  GHOST_PREVIEW_WEIGHT_DEFAULT,
  HISTORY_LIMIT,
  HOTKEY_HINT_PREVIEW_MS,
  INVALID_TILE_FEEDBACK_DURATION_MS,
  MOVE_ANIMATION_DURATION_MS,
  normalizeGhostPreviewMode,
  normalizeGhostPreviewMotion,
  normalizeGhostPreviewProgressPeak,
  normalizeGhostPreviewScope,
  normalizeHeatmapIntensity,
  normalizeHeatmapMode,
  registerHintForState,
  selectHeatmapMode,
  START_APPROXIMATE_SOLUTION_NODE_LIMIT,
  START_APPROXIMATE_SOLUTION_TIME_LIMIT_5X5_MS,
  START_APPROXIMATE_SOLUTION_TIME_LIMIT_6X6_MS,
  TILE_NUMBER_CORRECTNESS_PULSE_DURATION_MS,
  WIN_CELEBRATION_DURATION_MS,
  START_OPTIMAL_SOLUTION_NODE_LIMIT,
  normalizeGhostPreviewWeight,
  PERSISTED_HISTORY_LIMIT,
  type PuzzleMoveFeedback,
  type HeatmapPathNavigationProgress,
  SuggestedHintPreview,
  TILE_NUMBER_PREVIEW_MS,
  toggleHeatmapDistances,
} from './puzzle/puzzleScreenUtils.ts'
import { useExactPuzzleSolverWorker } from './puzzle/useExactPuzzleSolverWorker.ts'
import { usePuzzleKeyboardShortcuts } from './puzzle/usePuzzleKeyboardShortcuts.ts'
import { usePuzzleSolverWorker } from './puzzle/usePuzzleSolverWorker.ts'
import { shouldPreserveNativeContextMenu } from '../utils/contextWindow.ts'
import '../styles/screens/puzzle.css'
import '../styles/screens/puzzle-layout.css'
interface PuzzleScreenProps {
  image: string
  config: PuzzleConfig
  isHelpOpen: boolean
  onOpenHelp: () => void
  onHelpContextChange: (context: HelpContext) => void
  registerAppContextMenuHandler: (handler: AppContextMenuHandler | null) => void
  initialProgress?: PersistedPuzzleProgress | null
  initialReplaySetup?: GalleryReplaySetup | null
  challengeTarget?: GalleryChallengeTarget | null
  challengeMode?: PersistedPuzzleProgress['challengeMode']
  onProgressChange?: (progress: PersistedPuzzleProgress | null) => void
  registerProgressSnapshotProvider?: (provider: (() => PersistedPuzzleProgress | null) | null) => void
  onWin: (stats: WinStats, frames?: Frame[]) => void
  onQuit: () => void
  onGoToStartScreen: () => void
  onRestart: () => void
}

const EMPTY_RUN_METRICS: PuzzleRunMetrics = {
  actionMoves: 0,
  undoCount: 0,
  redoCount: 0,
  hintCount: 0,
  suggestedMoveCount: 0,
  ghostUsageCount: 0,
  ghostUsageDurationMs: 0,
  ghostUsageByMode: {},
  heatmapUsageCount: 0,
  heatmapUsageDurationMs: 0,
  heatmapUsageByMode: {},
}

const LEGACY_OPTIMAL_START_MOVE_COUNT_SOLVER_VERSION = 'legacy-optimal-start-v0'

type BoardToolHelpTopic =
  | 'hint'
  | 'suggested-move'
  | 'preview'
  | 'ghost-preview'
  | 'heatmap'
  | 'tile-numbers'

const DEFAULT_BOARD_CAPTION = 'Das markierte Leerfeld ist dein Anker für schnelle, saubere Zugfolgen.'
const BOARD_INTRO_ANIMATION_MS = 1180
const MOVE_FEEDBACK_DURATION_MS = 2600

const BOARD_TOOL_HELP_MESSAGES: Record<BoardToolHelpTopic, string> = {
  hint: 'Der Hinweis markiert dir die beste nächste Kachel direkt auf dem Brett, ohne den Zug selbst auszuführen.',
  'suggested-move': 'Zug spielen führt den empfohlenen Schritt direkt aus oder berechnet ihn neu, wenn noch kein Vorschlag bereitsteht.',
  preview: 'Die Vorschau blendet das Zielbild rechts ein oder aus, damit du Bildbereiche schneller mit dem Brett vergleichen kannst.',
  'ghost-preview': 'Die Geisteransicht legt je nach Modus Vollbild, Konturen oder Kanten über das Brett, damit du Formen und Positionen leichter abgleichen kannst.',
  heatmap: 'Die Heatmap bewertet bewegliche Kacheln und markiert die beste nächste Option direkt auf dem Brett.',
  'tile-numbers': 'Nummern zeigt für 5 Sekunden die Soll-Reihenfolge und animiert korrekte Kacheln grün, falsche rot.',
}

type StartOptimalMoveCountState =
  | {
      status: 'loading'
      moveCount: null
      solverVersion: null
    }
  | ExactStartMoveCountResult

function createEmptyRunMetrics(): PuzzleRunMetrics {
  return { ...EMPTY_RUN_METRICS }
}

function normalizeRunMetrics(runMetrics: PuzzleRunMetrics | undefined, moveCount: number): PuzzleRunMetrics {
  return {
    actionMoves: Math.max(moveCount, runMetrics?.actionMoves ?? moveCount),
    undoCount: runMetrics?.undoCount ?? 0,
    redoCount: runMetrics?.redoCount ?? 0,
    hintCount: runMetrics?.hintCount ?? 0,
    suggestedMoveCount: runMetrics?.suggestedMoveCount ?? 0,
    ghostUsageCount: runMetrics?.ghostUsageCount ?? 0,
    ghostUsageDurationMs: runMetrics?.ghostUsageDurationMs ?? 0,
    ghostUsageByMode: { ...(runMetrics?.ghostUsageByMode ?? {}) },
    heatmapUsageCount: runMetrics?.heatmapUsageCount ?? 0,
    heatmapUsageDurationMs: runMetrics?.heatmapUsageDurationMs ?? 0,
    heatmapUsageByMode: { ...(runMetrics?.heatmapUsageByMode ?? {}) },
  }
}

function deriveAssistanceModeFromRunMetrics(runMetrics: PuzzleRunMetrics): WinStats['assistanceMode'] {
  if (runMetrics.suggestedMoveCount > 0) return 'auto-assisted'
  if (
    runMetrics.hintCount > 0
    || (runMetrics.ghostUsageCount ?? 0) > 0
    || (runMetrics.heatmapUsageCount ?? 0) > 0
  ) return 'hinted'
  return 'clean'
}

function normalizeStoredOptimalStartMoveCount(value: unknown): number | null | undefined {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return Math.max(0, Math.round(value))
}

function normalizeStoredOptimalStartMoveCountKind(value: unknown): OptimalStartMoveCountKind | undefined {
  return value === 'exact' || value === 'lower-bound' || value === 'unavailable'
    ? value
    : undefined
}

function normalizeStoredOptimalStartMoveCountSolverVersion(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const normalized = value.trim()
  return normalized.length > 0 ? normalized : undefined
}

function createLoadingStartOptimalMoveCountState(): StartOptimalMoveCountState {
  return {
    status: 'loading',
    moveCount: null,
    solverVersion: null,
  }
}

function normalizeStoredOptimalStartMoveCountResult(
  progress: Pick<PersistedPuzzleProgress,
    'optimalStartMoveCount' | 'optimalStartMoveCountKind' | 'optimalStartMoveCountSolverVersion'
  > | null | undefined
): ExactStartMoveCountResult | undefined {
  if (!progress) return undefined

  const storedCount = normalizeStoredOptimalStartMoveCount(progress.optimalStartMoveCount)
  const storedKind = normalizeStoredOptimalStartMoveCountKind(progress.optimalStartMoveCountKind)
  const solverVersion =
    normalizeStoredOptimalStartMoveCountSolverVersion(progress.optimalStartMoveCountSolverVersion)
    ?? LEGACY_OPTIMAL_START_MOVE_COUNT_SOLVER_VERSION

  if (storedKind === 'exact' && typeof storedCount === 'number') {
    return {
      status: 'exact',
      moveCount: storedCount,
      solverVersion,
    }
  }

  if (storedKind === 'lower-bound' && typeof storedCount === 'number') {
    return {
      status: 'lower-bound',
      moveCount: storedCount,
      solverVersion,
    }
  }

  if (storedKind === 'unavailable') {
    return {
      status: 'unavailable',
      moveCount: null,
      solverVersion,
    }
  }

  if (storedCount === null) {
    return {
      status: 'unavailable',
      moveCount: null,
      solverVersion,
    }
  }

  if (typeof storedCount === 'number') {
    return {
      status: 'exact',
      moveCount: storedCount,
      solverVersion,
    }
  }

  return undefined
}

function createReplaySetupFromStartState(
  startState: PuzzleState | null,
  shuffleMoves: string[],
  optimalState: StartOptimalMoveCountState
): GalleryReplaySetup | undefined {
  if (!startState) return undefined

  return {
    version: 1,
    startBoard: [...startState.board],
    emptyIndex: startState.emptyIndex,
    shuffleMoves: [...shuffleMoves],
    optimalStartMoveCount: optimalState.status === 'loading' ? undefined : optimalState.moveCount,
    optimalStartMoveCountKind: optimalState.status === 'loading' ? undefined : optimalState.status,
    optimalStartMoveCountSolverVersion: optimalState.status === 'loading' ? undefined : optimalState.solverVersion,
  }
}

export default function PuzzleScreen({
  image,
  config,
  isHelpOpen,
  onOpenHelp,
  onHelpContextChange,
  registerAppContextMenuHandler,
  initialProgress,
  initialReplaySetup,
  challengeTarget,
  challengeMode = null,
  onProgressChange,
  registerProgressSnapshotProvider,
  onWin,
  onQuit,
  onGoToStartScreen,
  onRestart,
}: PuzzleScreenProps) {
  const announceAccessibility = useAccessibilityAnnouncer()
  const effectiveChallengeMode = challengeMode ?? (challengeTarget ? 'medal' : null)
  const areGameAidsLocked = challengeTarget?.medalRulesVersion !== 2
    && (effectiveChallengeMode === 'qualification' || effectiveChallengeMode === 'medal')
  const puzzleRootRef = useRef<HTMLDivElement>(null)
  const initialProgressRef = useRef(initialProgress)
  const initialReplaySetupRef = useRef(initialReplaySetup)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const celebrationCanvasRef = useRef<HTMLCanvasElement>(null)
  const boardViewportRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<PuzzleEngine | null>(null)
  const rendererRef = useRef<PuzzleRenderer | null>(null)
  const celebrationRendererRef = useRef<PuzzleCelebrationRenderer | null>(null)
  const latestPuzzleHashRef = useRef<string | null>(null)
  const suggestionSequenceRef = useRef(0)
  const heatmapSuggestionSequenceRef = useRef(0)
  const animationFrameRef = useRef<number | null>(null)
  const celebrationFrameRef = useRef<number | null>(null)
  const correctTilePulseFrameRef = useRef<number | null>(null)
  const invalidTileFeedbackFrameRef = useRef<number | null>(null)
  const tileNumberCorrectnessPulseFrameRef = useRef<number | null>(null)
  const boardIntroTimeoutRef = useRef<number | null>(null)
  const winSequenceStartedRef = useRef(false)
  const solutionQueueRef = useRef<string[]>([])
  const hintedStateHashesRef = useRef<Set<string>>(new Set())
  const lastSuggestionMoveRef = useRef<string | null>(null)
  const shuffleMovesRef = useRef<string[]>([])
  const runStartStateRef = useRef<PuzzleState | null>(null)
  const knownSolutionMovesFromStartRef = useRef<string[]>([])
  const knownSolutionPathHashesRef = useRef<string[]>([])
  const knownSolutionPathIndexByHashRef = useRef<Map<string, number>>(new Map())
  const reducedMovePathRef = useRef<string[]>([])
  const reducedPathHashesRef = useRef<string[]>([])
  const reducedPathIndexByHashRef = useRef<Map<string, number>>(new Map())
  const progressReferenceHeuristicRef = useRef<number | null>(null)
  const boardPointerClientPositionRef = useRef<{ clientX: number; clientY: number } | null>(null)
  const ghostUsageStartedAtRef = useRef<number | null>(null)
  const heatmapUsageStartedAtRef = useRef<number | null>(null)
  const isComputingSuggestionRef = useRef(false)
  const tileNumbersTimeoutRef = useRef<number | null>(null)
  const hintAutoHideTimerRef = useRef<number | null>(null)
  const moveFeedbackTimerRef = useRef<number | null>(null)
  const heatmapPathDeviationTimerRef = useRef<number | null>(null)
  const heatmapPathExpectedTileIdRef = useRef<string | null>(null)
  const heatmapPathNeedsResetRef = useRef(false)
  const hasInitialCanvasFocusRef = useRef(false)
  const restartConfirmButtonRef = useRef<HTMLButtonElement | null>(null)
  const hintButtonRef = useRef<HTMLButtonElement | null>(null)
  const suggestedMoveButtonRef = useRef<HTMLButtonElement | null>(null)
  const previewToggleButtonRef = useRef<HTMLButtonElement | null>(null)
  const ghostPreviewButtonRef = useRef<HTMLButtonElement | null>(null)
  const heatmapButtonRef = useRef<HTMLButtonElement | null>(null)
  const tileNumbersButtonRef = useRef<HTMLButtonElement | null>(null)
  const undoButtonRef = useRef<HTMLButtonElement | null>(null)
  const redoButtonRef = useRef<HTMLButtonElement | null>(null)
  const helpTriggerButtonRef = useRef<HTMLButtonElement | null>(null)
  const pauseButtonRef = useRef<HTMLButtonElement | null>(null)
  const quitButtonRef = useRef<HTMLButtonElement | null>(null)

  const { requestSolutionValues } = usePuzzleSolverWorker()
  const { requestExactStartMoveCount } = useExactPuzzleSolverWorker()

  const [puzzleState, setPuzzleState] = useState<PuzzleState | null>(null)
  const [imageRatio, setImageRatio] = useState<number | null>(null)
  const [canvasDisplaySize, setCanvasDisplaySize] = useState<{ width: number; height: number } | null>(null)
  const [moveCount, setMoveCount] = useState(0)
  const [elapsedTime, setElapsedTime] = useState(0)
  const [isPaused, setIsPaused] = useState(Boolean(initialProgressRef.current?.isPaused))
  const [optimalStartMoveCountState, setOptimalStartMoveCountState] = useState<StartOptimalMoveCountState>(
    createLoadingStartOptimalMoveCountState
  )
  const [knownStartSolutionMoveCount, setKnownStartSolutionMoveCount] = useState<number | null>(null)
  const [isImprovingStartSolution, setIsImprovingStartSolution] = useState(false)
  const [boardHoverId, setBoardHoverId] = useState<string | null>(null)
  const [hoveredSearchTileId, setHoveredSearchTileId] = useState<string | null>(null)
  const [runMetrics, setRunMetrics] = useState(() =>
    normalizeRunMetrics(initialProgressRef.current?.runMetrics, initialProgressRef.current?.moveCount ?? 0)
  )
  const assistanceMode = deriveAssistanceModeFromRunMetrics(runMetrics)
  const isMedalPractice = challengeTarget?.medalRulesVersion === 2 && assistanceMode !== 'clean'
  const showPracticeNotice = useMedalPracticeNotice(isMedalPractice)
  const [moveHistory, setMoveHistory] = useState<PuzzleState[]>([])
  const [redoHistory, setRedoHistory] = useState<PuzzleState[]>([])
  const [isPreviewVisible, setIsPreviewVisible] = useState(true)
  const [isGhostPreviewVisible, setIsGhostPreviewVisible] = useState(false)
  const [isHeatmapOverlayVisible, setIsHeatmapOverlayVisible] = useState(false)
  const [ghostPreviewMode, setGhostPreviewMode] = useState<GhostPreviewMode>(GHOST_PREVIEW_MODE_DEFAULT)
  const [ghostPreviewScope, setGhostPreviewScope] = useState<GhostPreviewScope>(GHOST_PREVIEW_SCOPE_DEFAULT)
  const [ghostPreviewMotion, setGhostPreviewMotion] = useState<GhostPreviewMotion>(GHOST_PREVIEW_MOTION_DEFAULT)
  const [isGhostPreviewProgressive, setIsGhostPreviewProgressive] = useState(false)
  const [ghostPreviewProgressPeak, setGhostPreviewProgressPeak] = useState(0)
  const [ghostPreviewPulseFactor, setGhostPreviewPulseFactor] = useState(1)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const [ghostPreviewWeight, setGhostPreviewWeight] = useState(GHOST_PREVIEW_WEIGHT_DEFAULT)
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>(HEATMAP_MODE_DEFAULT)
  const [heatmapIntensity, setHeatmapIntensity] = useState(HEATMAP_INTENSITY_DEFAULT)
  const [areHeatmapDistancesVisible, setAreHeatmapDistancesVisible] = useState(false)
  const [areTileNumbersVisible, setAreTileNumbersVisible] = useState(false)
  const [tileNumberCorrectnessPulseProgress, setTileNumberCorrectnessPulseProgress] = useState<number | null>(null)
  const [showRestoredNotice, setShowRestoredNotice] = useState(Boolean(initialProgressRef.current?.puzzleState))
  const [moveAnimation, setMoveAnimation] = useState<TileMoveAnimation | null>(null)
  const [correctTilePulse, setCorrectTilePulse] = useState<CorrectTilePulseAnimation | null>(null)
  const [invalidTileFeedback, setInvalidTileFeedback] = useState<InvalidTileFeedbackAnimation | null>(null)
  const [isCelebratingWin, setIsCelebratingWin] = useState(false)
  const [isBoardIntroActive, setIsBoardIntroActive] = useState(false)
  const [isComputingSuggestion, setIsComputingSuggestion] = useState(false)
  const [hintPreview, setHintPreview] = useState<SuggestedHintPreview | null>(null)
  const [ghostFocusTileId, setGhostFocusTileId] = useState<string | null>(null)
  const [heatmapSuggestedTileId, setHeatmapSuggestedTileId] = useState<string | null>(null)
  const [heatmapSuggestedQueue, setHeatmapSuggestedQueue] = useState<string[]>([])
  const [isHeatmapTargetPathVisible, setIsHeatmapTargetPathVisible] = useState(false)
  const [heatmapPathProgress, setHeatmapPathProgress] = useState<HeatmapPathNavigationProgress | null>(null)
  const [isHeatmapPathDeviationVisible, setIsHeatmapPathDeviationVisible] = useState(false)
  const [activeFocusRow, setActiveFocusRow] = useState<number | null>(null)
  const [moveFeedback, setMoveFeedback] = useState<PuzzleMoveFeedback | null>(null)
  const [isRestartConfirmOpen, setIsRestartConfirmOpen] = useState(false)
  const [contextMenuPosition, setContextMenuPosition] = useState<ContextMenuPosition | null>(null)
  const [boardCaption, setBoardCaption] = useState(DEFAULT_BOARD_CAPTION)
  const [emptyTileLevel, setEmptyTileLevel] = useState(readEmptyTileLevel)
  const [focusMode, setFocusMode] = useState(false)
  const [hover, setHover] = useState<{ tileId: string; progress: number; reducedMotion?: boolean } | null>(null)
  const [isBoardFocused, setIsBoardFocused] = useState(false)

  const setSuggestionComputingState = (value: boolean) => {
    isComputingSuggestionRef.current = value
    setIsComputingSuggestion(value)
  }

  const showBoardToolHelp = useCallback((topic: BoardToolHelpTopic) => {
    setBoardCaption(BOARD_TOOL_HELP_MESSAGES[topic])
  }, [])

  const clearTileNumbersTimeout = useCallback(() => {
    if (tileNumbersTimeoutRef.current !== null) {
      window.clearTimeout(tileNumbersTimeoutRef.current)
      tileNumbersTimeoutRef.current = null
    }
  }, [])

  const focusActionControl = useCallback((targetRef: RefObject<HTMLElement>) => {
    window.requestAnimationFrame(() => {
      const target = targetRef.current
      if (!target?.isConnected || target.matches(':disabled')) {
        return
      }

      target.focus({ preventScroll: true })
    })
  }, [])

  const focusBoardCanvas = useCallback(() => {
    const focusCanvas = () => {
      const canvasElement = canvasRef.current
      if (!canvasElement?.isConnected) {
        return false
      }

      canvasElement.focus({ preventScroll: true })
      return true
    }

    if (focusCanvas()) {
      return
    }

    window.requestAnimationFrame(() => {
      focusCanvas()
    })
  }, [])

  const focusHotkeyFeedbackTarget = useCallback((targetRef: RefObject<HTMLElement>) => {
    if (document.activeElement === canvasRef.current) {
      focusBoardCanvas()
      return
    }

    focusActionControl(targetRef)
  }, [focusActionControl, focusBoardCanvas])

  const clearHintAutoHideTimeout = useCallback(() => {
    if (hintAutoHideTimerRef.current !== null) {
      window.clearTimeout(hintAutoHideTimerRef.current)
      hintAutoHideTimerRef.current = null
    }
  }, [])

  const scheduleHintAutoHideTimeout = useCallback((durationMs: number) => {
    clearHintAutoHideTimeout()
    hintAutoHideTimerRef.current = window.setTimeout(() => {
      hintAutoHideTimerRef.current = null
      setHintPreview(null)
    }, durationMs)
  }, [clearHintAutoHideTimeout])

  const showMoveFeedback = useCallback((
    feedback: PuzzleMoveFeedback,
    durationMs: number = MOVE_FEEDBACK_DURATION_MS
  ) => {
    if (moveFeedbackTimerRef.current !== null) {
      window.clearTimeout(moveFeedbackTimerRef.current)
    }
    setMoveFeedback(feedback)
    moveFeedbackTimerRef.current = window.setTimeout(() => {
      moveFeedbackTimerRef.current = null
      setMoveFeedback(null)
    }, durationMs)
  }, [])

  useEffect(() => {
    if (hasInitialCanvasFocusRef.current || isHelpOpen || isRestartConfirmOpen || isPaused) {
      return
    }

    const frameId = window.requestAnimationFrame(() => {
      focusBoardCanvas()
      hasInitialCanvasFocusRef.current = true
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [focusBoardCanvas, isHelpOpen, isPaused, isRestartConfirmOpen])

  useEffect(() => {
    const updateHelpContext = (target: EventTarget | null) => {
      onHelpContextChange(getPuzzleHelpContextForTarget(target))
    }

    updateHelpContext(document.activeElement)

    const handleFocusIn = (event: FocusEvent) => {
      if (!isPuzzleHelpTarget(event.target, puzzleRootRef.current)) {
        return
      }

      updateHelpContext(event.target)
    }

    window.addEventListener('focusin', handleFocusIn, true)
    return () => {
      window.removeEventListener('focusin', handleFocusIn, true)
    }
  }, [onHelpContextChange])

  const stopTileNumberCorrectnessPulse = useCallback(() => {
    if (tileNumberCorrectnessPulseFrameRef.current !== null) {
      window.cancelAnimationFrame(tileNumberCorrectnessPulseFrameRef.current)
      tileNumberCorrectnessPulseFrameRef.current = null
    }
  }, [])

  const clearTileNumberCorrectnessPulse = useCallback(() => {
    stopTileNumberCorrectnessPulse()
    setTileNumberCorrectnessPulseProgress(null)
  }, [stopTileNumberCorrectnessPulse])

  const hideTileNumbers = useCallback(() => {
    clearTileNumbersTimeout()
    clearTileNumberCorrectnessPulse()
    setAreTileNumbersVisible(false)
  }, [clearTileNumbersTimeout, clearTileNumberCorrectnessPulse])

  const startTileNumberCorrectnessPulse = useCallback(() => {
    stopTileNumberCorrectnessPulse()
    setTileNumberCorrectnessPulseProgress(0)

    const startedAt = performance.now()
    const animate = (timestamp: number) => {
      const progress = ((timestamp - startedAt) % TILE_NUMBER_CORRECTNESS_PULSE_DURATION_MS) / TILE_NUMBER_CORRECTNESS_PULSE_DURATION_MS
      setTileNumberCorrectnessPulseProgress(progress)
      tileNumberCorrectnessPulseFrameRef.current = window.requestAnimationFrame(animate)
    }

    tileNumberCorrectnessPulseFrameRef.current = window.requestAnimationFrame(animate)
  }, [stopTileNumberCorrectnessPulse])

  const cancelSuggestionFlow = useCallback(({
    clearQueue = true,
    clearLastMove = true,
  }: {
    clearQueue?: boolean
    clearLastMove?: boolean
  } = {}) => {
    suggestionSequenceRef.current += 1
    clearHintAutoHideTimeout()
    setSuggestionComputingState(false)

    if (clearQueue) {
      solutionQueueRef.current = []
    }
    if (clearLastMove) {
      lastSuggestionMoveRef.current = null
    }
    setHintPreview(null)
  }, [clearHintAutoHideTimeout])

  const endActiveBoardHelp = useCallback(() => {
    cancelSuggestionFlow()
    setIsGhostPreviewVisible(false)
    setIsHeatmapOverlayVisible(false)
    hideTileNumbers()
  }, [cancelSuggestionFlow, hideTileNumbers])

  const allowAid = useCallback(() => challengeTarget?.medalRulesVersion !== 2 || isMedalPractice ||
    !loadPreference('askAid', true) || window.confirm('Als Übung fortsetzen? Mit dieser Hilfe ist für diese Partie keine Medaille mehr möglich.'), [challengeTarget?.medalRulesVersion, isMedalPractice])
  const handleShowTileNumbers = useCallback(() => {
    if (!puzzleState || isPaused || areGameAidsLocked) return

    if (!allowAid()) return
    showBoardToolHelp('tile-numbers')
    endActiveBoardHelp()
    setAreTileNumbersVisible(true)
    if (challengeTarget?.medalRulesVersion === 2) {
      setRunMetrics((current) => ({ ...current, hintCount: current.hintCount + 1 }))
    }
    startTileNumberCorrectnessPulse()
    tileNumbersTimeoutRef.current = window.setTimeout(() => {
      tileNumbersTimeoutRef.current = null
      hideTileNumbers()
    }, TILE_NUMBER_PREVIEW_MS)
  }, [allowAid, areGameAidsLocked, challengeTarget?.medalRulesVersion, endActiveBoardHelp, hideTileNumbers, isPaused, puzzleState, showBoardToolHelp, startTileNumberCorrectnessPulse])

  const mapTileValueToId = useCallback((state: PuzzleState, tileValue: number): string | null => {
    const directTile = state.tiles[tileValue]
    if (directTile && directTile.correctIndex === tileValue) {
      return directTile.id
    }

    return state.tiles.find((tile) => tile.correctIndex === tileValue)?.id ?? null
  }, [])

  const mapSolutionValuesToMoves = useCallback((state: PuzzleState, solutionValues: number[]): string[] | null => {
    const solutionMoves: string[] = []

    for (const value of solutionValues) {
      const tileId = mapTileValueToId(state, value)
      if (!tileId) return null
      solutionMoves.push(tileId)
    }

    return solutionMoves
  }, [mapTileValueToId])

  const getPlayableTileById = useCallback((state: PuzzleState, tileId: string | null): Tile | null => {
    if (!tileId) return null
    const tile = state.tiles.find((entry) => entry.id === tileId) ?? null
    if (!tile || tile.isEmpty) return null
    return tile
  }, [])

  const updateHoveredSearchTileId = useCallback((tileId: string | null, boardId: string | null = null) => {
    setBoardHoverId(boardId)
    setHoveredSearchTileId((prev) => (prev === tileId ? prev : tileId))
    if (tileId) {
      setGhostFocusTileId(tileId)
    }
  }, [])

  const findDefaultGhostFocusTileId = useCallback((state: PuzzleState): string | null => {
    const misplacedTile = state.tiles.find(
      (tile) => !tile.isEmpty && (tile.row !== tile.correctRow || tile.col !== tile.correctCol)
    )
    return misplacedTile?.id ?? state.tiles.find((tile) => !tile.isEmpty)?.id ?? null
  }, [])

  const resetTrackedPathToState = useCallback((state: PuzzleState) => {
    const activeEngine = engineRef.current
    if (!activeEngine) return

    const stateHash = activeEngine.getStateHash(state)
    shuffleMovesRef.current = []
    knownSolutionMovesFromStartRef.current = []
    knownSolutionPathHashesRef.current = []
    knownSolutionPathIndexByHashRef.current = new Map()
    reducedMovePathRef.current = []
    reducedPathHashesRef.current = [stateHash]
    reducedPathIndexByHashRef.current = new Map([[stateHash, 0]])
    progressReferenceHeuristicRef.current = null
  }, [])

  const rebuildKnownSolutionPathFromStart = useCallback((startState: PuzzleState, shuffleMoves: string[]) => {
    const activeEngine = engineRef.current
    if (!activeEngine) return

    const normalizedStartState = normalizePuzzleState(startState, config)
    const solutionMovesFromStart = [...shuffleMoves].reverse()
    const solutionPathHashes: string[] = [activeEngine.getStateHash(normalizedStartState)]
    const solutionPathIndexByHash = new Map<string, number>([[solutionPathHashes[0], 0]])
    let currentState = normalizedStartState

    for (const move of solutionMovesFromStart) {
      const nextState = activeEngine.makeMove(currentState, move)
      if (nextState === currentState) {
        knownSolutionMovesFromStartRef.current = []
        knownSolutionPathHashesRef.current = []
        knownSolutionPathIndexByHashRef.current = new Map()
        return
      }

      currentState = normalizePuzzleState(nextState, config)
      const nextHash = activeEngine.getStateHash(currentState)
      solutionPathHashes.push(nextHash)
      solutionPathIndexByHash.set(nextHash, solutionPathHashes.length - 1)
    }

    knownSolutionMovesFromStartRef.current = solutionMovesFromStart
    knownSolutionPathHashesRef.current = solutionPathHashes
    knownSolutionPathIndexByHashRef.current = solutionPathIndexByHash
  }, [config])

  const initializeTrackedPath = useCallback((startState: PuzzleState, shuffleMoves: string[], reducedMovePath: string[] = []) => {
    const activeEngine = engineRef.current
    if (!activeEngine) return

    let currentState = normalizePuzzleState(startState, config)
    const pathHashes: string[] = [activeEngine.getStateHash(currentState)]
    const pathIndexByHash = new Map<string, number>([[pathHashes[0], 0]])
    const pathMoves: string[] = []

    for (const move of reducedMovePath) {
      const nextState = activeEngine.makeMove(currentState, move)
      if (nextState === currentState) {
        resetTrackedPathToState(startState)
        return
      }

      currentState = normalizePuzzleState(nextState, config)
      const nextHash = activeEngine.getStateHash(currentState)
      pathMoves.push(move)
      pathHashes.push(nextHash)
      pathIndexByHash.set(nextHash, pathHashes.length - 1)
    }

    shuffleMovesRef.current = [...shuffleMoves]
    rebuildKnownSolutionPathFromStart(startState, shuffleMoves)
    reducedMovePathRef.current = pathMoves
    reducedPathHashesRef.current = pathHashes
    reducedPathIndexByHashRef.current = pathIndexByHash
    progressReferenceHeuristicRef.current = activeEngine.getHeuristicScore(startState)
  }, [config, rebuildKnownSolutionPathFromStart, resetTrackedPathToState])

  const restoreTrackedPath = useCallback((currentState: PuzzleState, solverProgress?: SolverProgress): PuzzleState => {
    const activeEngine = engineRef.current
    if (!activeEngine || !solverProgress || solverProgress.shuffleMoves.length === 0) {
      resetTrackedPathToState(currentState)
      return currentState
    }

    let shuffledState = normalizePuzzleState(currentState, config)
    for (const move of [...solverProgress.reducedMovePath].reverse()) {
      const previousState = activeEngine.makeMove(shuffledState, move)
      if (previousState === shuffledState) {
        resetTrackedPathToState(currentState)
        return currentState
      }
      shuffledState = normalizePuzzleState(previousState, config)
    }

    initializeTrackedPath(shuffledState, solverProgress.shuffleMoves, solverProgress.reducedMovePath)

    if (activeEngine.getStateHash(currentState) !== reducedPathHashesRef.current[reducedPathHashesRef.current.length - 1]) {
      resetTrackedPathToState(currentState)
      return currentState
    }

    return shuffledState
  }, [config, initializeTrackedPath, resetTrackedPathToState])

  const trimTrackedPathToIndex = (index: number) => {
    const removedHashes = reducedPathHashesRef.current.slice(index + 1)
    for (const hash of removedHashes) {
      reducedPathIndexByHashRef.current.delete(hash)
    }
    reducedPathHashesRef.current = reducedPathHashesRef.current.slice(0, index + 1)
    reducedMovePathRef.current = reducedMovePathRef.current.slice(0, index)
  }

  const recordTrackedMove = (nextState: PuzzleState, tileId: string) => {
    const activeEngine = engineRef.current
    if (!activeEngine) return

    const nextHash = activeEngine.getStateHash(nextState)
    const existingIndex = reducedPathIndexByHashRef.current.get(nextHash)
    if (existingIndex !== undefined) {
      trimTrackedPathToIndex(existingIndex)
      return
    }

    const nextIndex = reducedPathHashesRef.current.length
    reducedMovePathRef.current = [...reducedMovePathRef.current, tileId]
    reducedPathHashesRef.current = [...reducedPathHashesRef.current, nextHash]
    reducedPathIndexByHashRef.current.set(nextHash, nextIndex)
  }

  const syncTrackedPathToState = (state: PuzzleState) => {
    const activeEngine = engineRef.current
    if (!activeEngine) return

    const stateHash = activeEngine.getStateHash(state)
    const existingIndex = reducedPathIndexByHashRef.current.get(stateHash)
    if (existingIndex === undefined) {
      resetTrackedPathToState(state)
      return
    }

    trimTrackedPathToIndex(existingIndex)
  }

  const getTrackedSolutionMoves = useCallback((state: PuzzleState): string[] => {
    const activeEngine = engineRef.current
    if (!activeEngine) return []

    const stateHash = activeEngine.getStateHash(state)
    const existingIndex = reducedPathIndexByHashRef.current.get(stateHash)
    if (existingIndex === undefined) {
      return []
    }

    for (let anchorIndex = existingIndex; anchorIndex >= 0; anchorIndex -= 1) {
      const anchorHash = reducedPathHashesRef.current[anchorIndex]
      const solutionIndex = knownSolutionPathIndexByHashRef.current.get(anchorHash)
      if (solutionIndex === undefined) continue

      const backtrackMoves = reducedMovePathRef.current.slice(anchorIndex, existingIndex).reverse()
      const remainingSolutionMoves = knownSolutionMovesFromStartRef.current.slice(solutionIndex)
      return [...backtrackMoves, ...remainingSolutionMoves]
    }

    return []
  }, [])

  const stopAnimationFrame = () => {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
  }


  const stopCelebrationFrame = useCallback(() => {
    if (celebrationFrameRef.current !== null) {
      window.cancelAnimationFrame(celebrationFrameRef.current)
      celebrationFrameRef.current = null
    }
  }, [])

  const clearWinCelebration = useCallback(() => {
    stopCelebrationFrame()
    audioService.stopWinCelebration()
    celebrationRendererRef.current?.clear()
    setIsCelebratingWin(false)
  }, [stopCelebrationFrame])

  const stopCorrectTilePulse = useCallback(() => {
    if (correctTilePulseFrameRef.current !== null) {
      window.cancelAnimationFrame(correctTilePulseFrameRef.current)
      correctTilePulseFrameRef.current = null
    }
  }, [])

  const clearCorrectTilePulse = useCallback(() => {
    stopCorrectTilePulse()
    audioService.stopCorrectPlacement()
    setCorrectTilePulse(null)
  }, [stopCorrectTilePulse])

  const stopInvalidTileFeedback = useCallback(() => {
    if (invalidTileFeedbackFrameRef.current !== null) {
      window.cancelAnimationFrame(invalidTileFeedbackFrameRef.current)
      invalidTileFeedbackFrameRef.current = null
    }
  }, [])

  const clearInvalidTileFeedback = useCallback(() => {
    stopInvalidTileFeedback()
    setInvalidTileFeedback(null)
  }, [stopInvalidTileFeedback])

  const stopBoardIntro = useCallback(() => {
    if (boardIntroTimeoutRef.current !== null) {
      window.clearTimeout(boardIntroTimeoutRef.current)
      boardIntroTimeoutRef.current = null
    }
    setIsBoardIntroActive(false)
  }, [])

  const startBoardIntro = useCallback(() => {
    if (boardIntroTimeoutRef.current !== null) {
      window.clearTimeout(boardIntroTimeoutRef.current)
    }

    setIsBoardIntroActive(true)
    boardIntroTimeoutRef.current = window.setTimeout(() => {
      boardIntroTimeoutRef.current = null
      setIsBoardIntroActive(false)
    }, BOARD_INTRO_ANIMATION_MS)
  }, [])

  const startInvalidTileFeedback = useCallback((tileId: string) => {
    stopInvalidTileFeedback()
    audioService.activate()
    audioService.playBlockedTile()
    setInvalidTileFeedback({
      tileId,
      progress: 0,
    })

    const startedAt = performance.now()
    const animate = (timestamp: number) => {
      const progress = Math.min(1, (timestamp - startedAt) / INVALID_TILE_FEEDBACK_DURATION_MS)
      setInvalidTileFeedback((prev) => (prev && prev.tileId === tileId ? { ...prev, progress } : prev))

      if (progress < 1) {
        invalidTileFeedbackFrameRef.current = window.requestAnimationFrame(animate)
        return
      }

      invalidTileFeedbackFrameRef.current = null
      setInvalidTileFeedback(null)
    }

    invalidTileFeedbackFrameRef.current = window.requestAnimationFrame(animate)
  }, [stopInvalidTileFeedback])

  const startCorrectTilePulse = useCallback((tileId: string) => {
    stopCorrectTilePulse()
    audioService.playCorrectPlacement(CORRECT_TILE_PULSE_DURATION_MS)
    if (prefersReducedMotion) return
    setCorrectTilePulse({
      tileId,
      progress: 0,
    })

    const startedAt = performance.now()
    const animate = (timestamp: number) => {
      const progress = Math.min(1, (timestamp - startedAt) / CORRECT_TILE_PULSE_DURATION_MS)
      setCorrectTilePulse((prev) => (prev && prev.tileId === tileId ? { ...prev, progress } : prev))

      if (progress < 1) {
        correctTilePulseFrameRef.current = window.requestAnimationFrame(animate)
        return
      }

      correctTilePulseFrameRef.current = null
      setCorrectTilePulse(null)
    }

    correctTilePulseFrameRef.current = window.requestAnimationFrame(animate)
  }, [prefersReducedMotion, stopCorrectTilePulse])

  const frames = useRecording(puzzleState, runMetrics, elapsedTime)
  const startWinCelebration = useCallback((stats: WinStats) => {
    stopCelebrationFrame()
    clearCorrectTilePulse()
    celebrationRendererRef.current?.reset()
    setIsCelebratingWin(true)
    audioService.playWinCelebration(WIN_CELEBRATION_DURATION_MS)

    const startedAt = performance.now()
    const animateCelebration = (timestamp: number) => {
      const progress = Math.min(1, (timestamp - startedAt) / WIN_CELEBRATION_DURATION_MS)
      if (!prefersReducedMotion) celebrationRendererRef.current?.render(progress)

      if (progress < 1) {
        celebrationFrameRef.current = window.requestAnimationFrame(animateCelebration)
        return
      }

      celebrationFrameRef.current = null
      celebrationRendererRef.current?.clear()
      setIsCelebratingWin(false)
      onWin(stats, frames.current)
    }

    celebrationFrameRef.current = window.requestAnimationFrame(animateCelebration)
  }, [frames, clearCorrectTilePulse, onWin, prefersReducedMotion, stopCelebrationFrame])


  useEffect(() => {
    return () => {
      clearTileNumbersTimeout()
      stopTileNumberCorrectnessPulse()
      clearHintAutoHideTimeout()
      if (moveFeedbackTimerRef.current !== null) {
        window.clearTimeout(moveFeedbackTimerRef.current)
        moveFeedbackTimerRef.current = null
      }
      if (heatmapPathDeviationTimerRef.current !== null) {
        window.clearTimeout(heatmapPathDeviationTimerRef.current)
        heatmapPathDeviationTimerRef.current = null
      }
      stopAnimationFrame()
      stopCelebrationFrame()
      stopCorrectTilePulse()
      stopInvalidTileFeedback()
      stopBoardIntro()
      suggestionSequenceRef.current += 1
      setSuggestionComputingState(false)
    }
  }, [clearHintAutoHideTimeout, clearTileNumbersTimeout, stopBoardIntro, stopCelebrationFrame, stopCorrectTilePulse, stopInvalidTileFeedback, stopTileNumberCorrectnessPulse])

  useEffect(() => {
    let isCancelled = false
    winSequenceStartedRef.current = false
    stopAnimationFrame()
    cancelSuggestionFlow()
    shuffleMovesRef.current = []
    runStartStateRef.current = null
    knownSolutionMovesFromStartRef.current = []
    knownSolutionPathHashesRef.current = []
    knownSolutionPathIndexByHashRef.current = new Map()
    reducedMovePathRef.current = []
    reducedPathHashesRef.current = []
    reducedPathIndexByHashRef.current = new Map()
    progressReferenceHeuristicRef.current = null
    latestPuzzleHashRef.current = null
    setImageRatio(null)
    setCanvasDisplaySize(null)
    setOptimalStartMoveCountState(createLoadingStartOptimalMoveCountState())
    setKnownStartSolutionMoveCount(null)
    setIsImprovingStartSolution(false)
    setBoardHoverId(null)
    setHoveredSearchTileId(null)
    setGhostFocusTileId(null)
    setMoveAnimation(null)
    setInvalidTileFeedback(null)
    stopBoardIntro()
    clearWinCelebration()
    clearCorrectTilePulse()
    stopInvalidTileFeedback()
    hideTileNumbers()
    setIsGhostPreviewVisible(false)
    setIsHeatmapOverlayVisible(false)
    setGhostPreviewMode(GHOST_PREVIEW_MODE_DEFAULT)
    setGhostPreviewScope(GHOST_PREVIEW_SCOPE_DEFAULT)
    setGhostPreviewMotion(GHOST_PREVIEW_MOTION_DEFAULT)
    setIsGhostPreviewProgressive(false)
    setGhostPreviewProgressPeak(0)
    setGhostPreviewWeight(GHOST_PREVIEW_WEIGHT_DEFAULT)
    setHeatmapMode(HEATMAP_MODE_DEFAULT)
    setHeatmapIntensity(HEATMAP_INTENSITY_DEFAULT)
    setAreHeatmapDistancesVisible(false)

    const initPuzzle = async () => {
      if (!canvasRef.current) return

      const engine = new PuzzleEngine(image, config)
      engineRef.current = engine

      const initial = await engine.generateInitialState()
      if (isCancelled || !canvasRef.current) return

      const resolveStartOptimalMoveCount = async (
        startState: PuzzleState,
        restoredProgress?: Pick<PersistedPuzzleProgress,
          'optimalStartMoveCount' | 'optimalStartMoveCountKind' | 'optimalStartMoveCountSolverVersion'
        > | null,
        allowFreshComputation: boolean = true
      ) => {
        const persistedOptimalStartMoveCount = normalizeStoredOptimalStartMoveCountResult(restoredProgress)
        if (persistedOptimalStartMoveCount) {
          setOptimalStartMoveCountState(persistedOptimalStartMoveCount)
          return
        }

        const startMoveLowerBound = engine.getHeuristicScore(startState)

        if (!allowFreshComputation) {
          setOptimalStartMoveCountState(
            startMoveLowerBound > 0
              ? createLowerBoundStartMoveCountResult(startMoveLowerBound)
              : createUnavailableStartMoveCountResult()
          )
          return
        }

        setOptimalStartMoveCountState(createLoadingStartOptimalMoveCountState())

        const exactStartMoveCountResult = await requestExactStartMoveCount({
          board: startState.board,
          emptyPos: startState.emptyIndex,
          config,
          maxVisitedNodes: START_OPTIMAL_SOLUTION_NODE_LIMIT,
        })
        if (isCancelled) return

        const resolvedStartMoveCountResult =
          exactStartMoveCountResult
          ?? (startMoveLowerBound > 0
            ? createLowerBoundStartMoveCountResult(startMoveLowerBound)
            : createUnavailableStartMoveCountResult())
        setOptimalStartMoveCountState(resolvedStartMoveCountResult)

        const knownStartSolutionMoves = getTrackedSolutionMoves(startState)
        let bestKnownStartSolutionCount = knownStartSolutionMoves.length

        const maybeUpdateKnownStartSolution = (candidateMoves: string[]) => {
          if (candidateMoves.length === 0) return
          if (bestKnownStartSolutionCount > 0 && candidateMoves.length >= bestKnownStartSolutionCount) return

          bestKnownStartSolutionCount = candidateMoves.length
          shuffleMovesRef.current = [...candidateMoves].reverse()
          rebuildKnownSolutionPathFromStart(startState, shuffleMovesRef.current)
          setKnownStartSolutionMoveCount(candidateMoves.length)
        }

        if (
          resolvedStartMoveCountResult.status === 'lower-bound'
          && knownStartSolutionMoves.length > 0
          && shouldUseFastSuggestion(config)
        ) {
          const timeLimitMs =
            config.rows * config.cols >= 36
              ? START_APPROXIMATE_SOLUTION_TIME_LIMIT_6X6_MS
              : START_APPROXIMATE_SOLUTION_TIME_LIMIT_5X5_MS
          const startedAt = performance.now()
          const checkpointStates: Array<{ state: PuzzleState; prefixMoves: string[] }> = []
          const checkpointStride = Math.max(12, Math.floor(knownStartSolutionMoves.length / 5))
          let checkpointState = normalizePuzzleState(startState, config)
          const checkpointPrefixMoves: string[] = []

          checkpointStates.push({
            state: checkpointState,
            prefixMoves: [],
          })

          for (let index = 0; index < knownStartSolutionMoves.length; index++) {
            const nextState = engine.makeMove(checkpointState, knownStartSolutionMoves[index])
            if (nextState === checkpointState) break

            checkpointState = normalizePuzzleState(nextState, config)
            checkpointPrefixMoves.push(knownStartSolutionMoves[index])

            const reachedStride = (index + 1) % checkpointStride === 0
            const leavesUsefulTail = knownStartSolutionMoves.length - (index + 1) >= 10
            const canStillBeatBest = checkpointPrefixMoves.length < Math.max(0, bestKnownStartSolutionCount - 4)
            if (reachedStride && leavesUsefulTail && canStillBeatBest) {
              checkpointStates.push({
                state: checkpointState,
                prefixMoves: [...checkpointPrefixMoves],
              })
            }
          }

          setIsImprovingStartSolution(true)

          try {
            for (const checkpoint of checkpointStates) {
              if (isCancelled) return
              if (performance.now() - startedAt >= timeLimitMs) {
                break
              }

              if (bestKnownStartSolutionCount > 0) {
                const bestLowerBoundGap = bestKnownStartSolutionCount - resolvedStartMoveCountResult.moveCount
                if (bestLowerBoundGap <= 8) {
                  break
                }
              }

              const approximateSolutionValues = await requestSolutionValues({
                board: checkpoint.state.board,
                emptyPos: checkpoint.state.emptyIndex,
                config,
                maxVisitedNodes: START_APPROXIMATE_SOLUTION_NODE_LIMIT,
              })
              if (isCancelled) return
              if (!approximateSolutionValues || approximateSolutionValues.length === 0) continue

              const approximateSuffixMoves = mapSolutionValuesToMoves(checkpoint.state, approximateSolutionValues)
              if (!approximateSuffixMoves) continue

              maybeUpdateKnownStartSolution([...checkpoint.prefixMoves, ...approximateSuffixMoves])
            }
          } finally {
            if (!isCancelled) {
              setIsImprovingStartSolution(false)
            }
          }
        }
      }

      const boardSize = engine.getBoardSize()
      const ratio = boardSize.width > 0 && boardSize.height > 0 ? boardSize.width / boardSize.height : 1
      setImageRatio(ratio)

      const renderer = new PuzzleRenderer(canvasRef.current, config, image, ratio)
      rendererRef.current = renderer

      const restoredProgress = initialProgressRef.current
      if (restoredProgress?.puzzleState) {
        const restoredState = normalizePuzzleState(restoredProgress.puzzleState, config)
        const restoredMoveHistory = Array.isArray(restoredProgress.moveHistory)
          ? restoredProgress.moveHistory.map((state) => normalizePuzzleState(state, config))
          : []
        const restoredRedoHistory = Array.isArray(restoredProgress.redoHistory)
          ? restoredProgress.redoHistory.map((state) => normalizePuzzleState(state, config))
          : []

        const restoredMoveCount = Math.max(0, restoredProgress.moveCount)
        const restoredStartState = restoreTrackedPath(restoredState, restoredProgress.solverProgress)
        runStartStateRef.current = restoredStartState
        setPuzzleState(restoredState)
        setGhostFocusTileId(findDefaultGhostFocusTileId(restoredState))
        startBoardIntro()
        setMoveCount(restoredMoveCount)
        setElapsedTime(Math.max(0, restoredProgress.elapsedTime))
        setIsPaused(Boolean(restoredProgress.isPaused))
        setRunMetrics(normalizeRunMetrics(restoredProgress.runMetrics, restoredMoveCount))
        setMoveHistory(restoredMoveHistory)
        setRedoHistory(restoredRedoHistory)
        setIsPreviewVisible(areGameAidsLocked ? true : restoredProgress.previewVisible)
        const restoredHeatmapOverlayVisible = areGameAidsLocked
          ? false
          : (restoredProgress.heatmapOverlayVisible ?? false)
        setIsGhostPreviewVisible(
          areGameAidsLocked
            ? false
            : restoredHeatmapOverlayVisible
              ? false
              : (restoredProgress.ghostPreviewVisible ?? false)
        )
        setIsHeatmapOverlayVisible(restoredHeatmapOverlayVisible)
        setGhostPreviewMode(normalizeGhostPreviewMode(restoredProgress.ghostPreviewMode))
        setGhostPreviewScope(normalizeGhostPreviewScope(restoredProgress.ghostPreviewScope))
        setGhostPreviewMotion(normalizeGhostPreviewMotion(restoredProgress.ghostPreviewMotion))
        setIsGhostPreviewProgressive(restoredProgress.ghostPreviewProgressive ?? false)
        setGhostPreviewProgressPeak(normalizeGhostPreviewProgressPeak(restoredProgress.ghostPreviewProgressPeak))
        setGhostPreviewWeight(normalizeGhostPreviewWeight(restoredProgress.ghostPreviewWeight))
        const restoredHeatmapMode = normalizeHeatmapMode(restoredProgress.heatmapMode)
        const restoredHeatmapDistancesVisible = restoredProgress.heatmapDistancesVisible ?? false
        const restoredHeatmapSelection = restoredHeatmapDistancesVisible
          ? toggleHeatmapDistances(restoredHeatmapMode, false)
          : { mode: restoredHeatmapMode, distancesVisible: false }
        setHeatmapMode(restoredHeatmapSelection.mode)
        setHeatmapIntensity(normalizeHeatmapIntensity(restoredProgress.heatmapIntensity))
        setAreHeatmapDistancesVisible(restoredHeatmapSelection.distancesVisible)
        setKnownStartSolutionMoveCount(
          restoredProgress.solverProgress?.shuffleMoves.length
            ? restoredProgress.solverProgress.shuffleMoves.length
            : null
        )
        void resolveStartOptimalMoveCount(
          restoredStartState,
          restoredProgress,
          restoredMoveCount === 0 || Boolean(restoredProgress.solverProgress?.shuffleMoves.length)
        )
        return
      }

      const replaySetup = initialReplaySetupRef.current
      if (replaySetup && isGalleryReplaySetupCompatible(replaySetup, config)) {
        const replayState = engine.createStateFromBoard(initial, replaySetup.startBoard, replaySetup.emptyIndex)
        if (replayState) {
          const normalizedReplayState = normalizePuzzleState(replayState, config)
          initializeTrackedPath(normalizedReplayState, replaySetup.shuffleMoves)
          runStartStateRef.current = normalizedReplayState
          setPuzzleState(normalizedReplayState)
          setGhostFocusTileId(findDefaultGhostFocusTileId(normalizedReplayState))
          startBoardIntro()
          setMoveCount(0)
          setElapsedTime(0)
          setIsPaused(false)
          setKnownStartSolutionMoveCount(replaySetup.shuffleMoves.length > 0 ? replaySetup.shuffleMoves.length : null)
          setRunMetrics(createEmptyRunMetrics())
          setMoveHistory([])
          setRedoHistory([])
          setIsPreviewVisible(true)
          setIsGhostPreviewVisible(false)
          setIsHeatmapOverlayVisible(false)
          setGhostPreviewMode(GHOST_PREVIEW_MODE_DEFAULT)
          setGhostPreviewScope(GHOST_PREVIEW_SCOPE_DEFAULT)
          setGhostPreviewMotion(GHOST_PREVIEW_MOTION_DEFAULT)
          setIsGhostPreviewProgressive(false)
          setGhostPreviewProgressPeak(0)
          setGhostPreviewWeight(GHOST_PREVIEW_WEIGHT_DEFAULT)
          setHeatmapMode(HEATMAP_MODE_DEFAULT)
          setHeatmapIntensity(HEATMAP_INTENSITY_DEFAULT)
          setAreHeatmapDistancesVisible(false)
          void resolveStartOptimalMoveCount(normalizedReplayState, replaySetup)
          return
        }
      }

      const shuffledResult = engine.shuffleWithMoves(initial, 100)
      const shuffledState = normalizePuzzleState(shuffledResult.state, config)
      initializeTrackedPath(shuffledState, shuffledResult.moves)
      runStartStateRef.current = shuffledState
      setPuzzleState(shuffledState)
      setGhostFocusTileId(findDefaultGhostFocusTileId(shuffledState))
      startBoardIntro()
      setMoveCount(0)
      setElapsedTime(0)
      setIsPaused(false)
      setKnownStartSolutionMoveCount(shuffledResult.moves.length > 0 ? shuffledResult.moves.length : null)
      setRunMetrics(createEmptyRunMetrics())
      setMoveHistory([])
      setRedoHistory([])
      setIsPreviewVisible(true)
      setIsGhostPreviewVisible(false)
      setIsHeatmapOverlayVisible(false)
      setGhostPreviewMode(GHOST_PREVIEW_MODE_DEFAULT)
      setGhostPreviewScope(GHOST_PREVIEW_SCOPE_DEFAULT)
      setGhostPreviewMotion(GHOST_PREVIEW_MOTION_DEFAULT)
      setIsGhostPreviewProgressive(false)
      setGhostPreviewProgressPeak(0)
      setGhostPreviewWeight(GHOST_PREVIEW_WEIGHT_DEFAULT)
      setHeatmapMode(HEATMAP_MODE_DEFAULT)
      setHeatmapIntensity(HEATMAP_INTENSITY_DEFAULT)
      setAreHeatmapDistancesVisible(false)
      void resolveStartOptimalMoveCount(shuffledState, undefined)
    }

    void initPuzzle()

    return () => {
      isCancelled = true
      winSequenceStartedRef.current = false
      stopAnimationFrame()
      suggestionSequenceRef.current += 1
      setSuggestionComputingState(false)
      solutionQueueRef.current = []
      lastSuggestionMoveRef.current = null
      shuffleMovesRef.current = []
      runStartStateRef.current = null
      knownSolutionMovesFromStartRef.current = []
      knownSolutionPathHashesRef.current = []
      knownSolutionPathIndexByHashRef.current = new Map()
      reducedMovePathRef.current = []
      reducedPathHashesRef.current = []
      reducedPathIndexByHashRef.current = new Map()
      progressReferenceHeuristicRef.current = null
      latestPuzzleHashRef.current = null
      setImageRatio(null)
      setCanvasDisplaySize(null)
      setMoveAnimation(null)
      setInvalidTileFeedback(null)
      stopBoardIntro()
      clearWinCelebration()
      clearCorrectTilePulse()
      stopInvalidTileFeedback()
      clearTileNumbersTimeout()
      clearHintAutoHideTimeout()
      setHintPreview(null)
      setBoardHoverId(null)
      setHoveredSearchTileId(null)
      setGhostFocusTileId(null)
      setGhostPreviewMode(GHOST_PREVIEW_MODE_DEFAULT)
      setGhostPreviewScope(GHOST_PREVIEW_SCOPE_DEFAULT)
      setGhostPreviewMotion(GHOST_PREVIEW_MOTION_DEFAULT)
      setIsGhostPreviewProgressive(false)
      setGhostPreviewProgressPeak(0)
    }
  }, [
    areGameAidsLocked,
    cancelSuggestionFlow,
    clearCorrectTilePulse,
    clearWinCelebration,
    clearHintAutoHideTimeout,
    clearTileNumbersTimeout,
    config,
    findDefaultGhostFocusTileId,
    getTrackedSolutionMoves,
    hideTileNumbers,
    image,
    initializeTrackedPath,
    mapSolutionValuesToMoves,
    rebuildKnownSolutionPathFromStart,
    requestExactStartMoveCount,
    requestSolutionValues,
    restoreTrackedPath,
    startBoardIntro,
    stopBoardIntro,
    stopInvalidTileFeedback,
  ])

  useEffect(() => {
    if (!boardViewportRef.current || !imageRatio) return

    const boardViewport = boardViewportRef.current
    const updateCanvasDisplaySize = () => {
      if (boardViewport.clientWidth <= 0 || boardViewport.clientHeight <= 0) return

      const availableWidth = Math.max(120, boardViewport.clientWidth)
      const availableHeight = Math.max(120, boardViewport.clientHeight)

      let targetWidth = availableWidth
      let targetHeight = targetWidth / imageRatio

      if (targetHeight > availableHeight) {
        targetHeight = availableHeight
        targetWidth = targetHeight * imageRatio
      }

      const nextSize = {
        width: Math.max(60, Math.floor(targetWidth)),
        height: Math.max(60, Math.floor(targetHeight)),
      }

      setCanvasDisplaySize((prev) => {
        if (prev && prev.width === nextSize.width && prev.height === nextSize.height) {
          return prev
        }
        return nextSize
      })
    }

    updateCanvasDisplaySize()

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          updateCanvasDisplaySize()
        })
      : null

    resizeObserver?.observe(boardViewport)
    window.addEventListener('resize', updateCanvasDisplaySize)

    return () => {
      resizeObserver?.disconnect()
      window.removeEventListener('resize', updateCanvasDisplaySize)
    }
  }, [imageRatio, isPreviewVisible, config.rows, config.cols])

  useEffect(() => {
    if (!showRestoredNotice) return

    const timeout = window.setTimeout(() => {
      setShowRestoredNotice(false)
    }, 3500)

    return () => window.clearTimeout(timeout)
  }, [showRestoredNotice])

  const isTimerActive = puzzleState !== null && !puzzleState.isSolved && !isPaused

  useEffect(() => {
    if (!isTimerActive) return

    const interval = window.setInterval(() => {
      setElapsedTime((prev) => prev + 1)
    }, 1000)

    return () => window.clearInterval(interval)
  }, [isTimerActive])

  useEffect(() => {
    if (isHeatmapOverlayVisible) return
    if (moveFeedbackTimerRef.current !== null) {
      window.clearTimeout(moveFeedbackTimerRef.current)
      moveFeedbackTimerRef.current = null
    }
    setMoveFeedback(null)
  }, [isHeatmapOverlayVisible])

  const isGhostEffectivelyVisible =
    isGhostPreviewVisible && hintPreview === null && !isPaused && Boolean(puzzleState && !puzzleState.isSolved)
  const isHeatmapEffectivelyVisible =
    isHeatmapOverlayVisible && hintPreview === null && !isPaused && Boolean(puzzleState && !puzzleState.isSolved)

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mediaQuery) return

    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches)
    updatePreference()
    mediaQuery.addEventListener?.('change', updatePreference)
    return () => mediaQuery.removeEventListener?.('change', updatePreference)
  }, [])

  useEffect(() => {
    if (!puzzleState) return
    const playableTiles = puzzleState.tiles.filter((tile) => !tile.isEmpty)
    if (playableTiles.length === 0) return
    const correctTiles = playableTiles.filter(
      (tile) => tile.row === tile.correctRow && tile.col === tile.correctCol
    ).length
    const progressPercent = Math.round((correctTiles / playableTiles.length) * 100)
    setGhostPreviewProgressPeak((current) => Math.max(current, progressPercent))
  }, [puzzleState])

  useEffect(() => {
    if (!isGhostEffectivelyVisible) {
      ghostUsageStartedAtRef.current = null
      return
    }

    ghostUsageStartedAtRef.current = performance.now()
    const flushUsageDuration = () => {
      const startedAt = ghostUsageStartedAtRef.current
      if (startedAt === null) return
      const now = performance.now()
      const elapsed = Math.max(0, Math.round(now - startedAt))
      ghostUsageStartedAtRef.current = now
      if (elapsed === 0) return
      setRunMetrics((current) => ({
        ...current,
        ghostUsageDurationMs: (current.ghostUsageDurationMs ?? 0) + elapsed,
      }))
    }
    const interval = window.setInterval(flushUsageDuration, 500)
    return () => {
      window.clearInterval(interval)
      flushUsageDuration()
      ghostUsageStartedAtRef.current = null
    }
  }, [isGhostEffectivelyVisible])

  useEffect(() => {
    if (!isHeatmapEffectivelyVisible) {
      heatmapUsageStartedAtRef.current = null
      return
    }

    heatmapUsageStartedAtRef.current = performance.now()
    const flushUsageDuration = () => {
      const startedAt = heatmapUsageStartedAtRef.current
      if (startedAt === null) return
      const now = performance.now()
      const elapsed = Math.max(0, Math.round(now - startedAt))
      heatmapUsageStartedAtRef.current = now
      if (elapsed === 0) return
      setRunMetrics((current) => ({
        ...current,
        heatmapUsageDurationMs: (current.heatmapUsageDurationMs ?? 0) + elapsed,
      }))
    }
    const interval = window.setInterval(flushUsageDuration, 500)
    return () => {
      window.clearInterval(interval)
      flushUsageDuration()
      heatmapUsageStartedAtRef.current = null
    }
  }, [isHeatmapEffectivelyVisible])

  useEffect(() => {
    if (!isGhostEffectivelyVisible || ghostPreviewMotion !== 'pulse' || prefersReducedMotion) {
      setGhostPreviewPulseFactor(1)
      return
    }

    let animationFrame = 0
    let lastUpdate = 0
    const startTime = performance.now()
    const animatePulse = (now: number) => {
      if (now - lastUpdate >= 50) {
        const phase = ((now - startTime) / 2200) * Math.PI * 2
        setGhostPreviewPulseFactor(0.34 + ((Math.sin(phase) + 1) / 2) * 0.66)
        lastUpdate = now
      }
      animationFrame = window.requestAnimationFrame(animatePulse)
    }
    animationFrame = window.requestAnimationFrame(animatePulse)
    return () => window.cancelAnimationFrame(animationFrame)
  }, [ghostPreviewMotion, isGhostEffectivelyVisible, prefersReducedMotion])

  const activeHoverId = !isPaused && !moveAnimation && puzzleState && !puzzleState.isSolved
    ? boardHoverId : null

  useEffect(() => {
    if (!activeHoverId || prefersReducedMotion) {
      setHover(activeHoverId ? { tileId: activeHoverId, progress: 1, reducedMotion: true } : null)
      return
    }
    const start = performance.now()
    let frame = requestAnimationFrame(function liftTile(now) {
      const t = Math.max(0, Math.min(1, (now - start) / 135))
      setHover({ tileId: activeHoverId, progress: 1 - (1 - t) ** 3 })
      if (t < 1) frame = requestAnimationFrame(liftTile)
    })
    return () => cancelAnimationFrame(frame)
  }, [activeHoverId, prefersReducedMotion])

  useEffect(() => {
    if (!puzzleState || !rendererRef.current) return

    if (canvasDisplaySize) {
      rendererRef.current.resize(canvasDisplaySize.width, canvasDisplaySize.height, config)
    }

    const hintOverlay: HintOverlay | null = hintPreview
      ? {
          tileId: hintPreview.tileId,
          direction: hintPreview.direction,
          finalTargetRow: hintPreview.targetRow,
          finalTargetCol: hintPreview.targetCol,
        }
      : null
    const isConcreteHintVisible = hintPreview !== null
    const tileSearchOverlay: TileSearchOverlay | null =
      !activeHoverId && hoveredSearchTileId && getPlayableTileById(puzzleState, hoveredSearchTileId)
        ? { tileId: hoveredSearchTileId }
        : null
    const heatmapOverlay: HeatmapOverlayOptions | null =
      isHeatmapOverlayVisible && !isConcreteHintVisible
        ? (() => {
          const potentialAnalysis = buildHeatmapMovePotentialAnalysis(
            puzzleState,
            activeFocusRow,
            heatmapSuggestedTileId
          )
          const targetPath = isHeatmapTargetPathVisible && engineRef.current
            ? buildHeatmapTargetPath(
                puzzleState,
                heatmapSuggestedQueue,
                activeFocusRow,
                (state, tileId) => engineRef.current?.makeMove(state, tileId) ?? state
              )
            : null
          const pathStepByTileId = targetPath?.steps.reduce<Record<string, number>>((steps, step) => {
            if (steps[step.tileId] === undefined) {
              steps[step.tileId] = step.step
            }
            return steps
          }, {})
          return {
            mode: heatmapMode,
            intensity: heatmapIntensity / 100,
            showDistances: heatmapMode === 'classic' && areHeatmapDistancesVisible,
            tileDeltas: heatmapMode === 'delta'
              ? buildHeatmapDeltaAnalysis(puzzleState, moveHistory).tileDeltas
              : undefined,
            tilePotentials: potentialAnalysis.tilePotentials,
            bestPotentialTileId: potentialAnalysis.bestMove?.tileId,
            pathStepByTileId,
            pathTargetTileId: targetPath?.targetTileId ?? undefined,
          }
        })()
        : null
    const progressiveFactor = isGhostPreviewProgressive
      ? Math.max(0.28, 1 - (ghostPreviewProgressPeak / 100) * 0.72)
      : 1
    const effectiveGhostWeight = (ghostPreviewWeight / 100) * progressiveFactor * ghostPreviewPulseFactor
    rendererRef.current.render(
      puzzleState,
      moveAnimation,
      prefersReducedMotion ? null : correctTilePulse,
      tileSearchOverlay,
      hintOverlay,
      areTileNumbersVisible,
      tileNumberCorrectnessPulseProgress,
      isGhostPreviewVisible && !isConcreteHintVisible
        ? {
            mode: ghostPreviewMode,
            scope: ghostPreviewScope,
            weight: effectiveGhostWeight,
            focusedTileId: hoveredSearchTileId ?? ghostFocusTileId,
          }
        : null,
      heatmapOverlay,
      invalidTileFeedback,
      hover?.tileId === activeHoverId ? hover : null
    )
  }, [
    areTileNumbersVisible,
    areHeatmapDistancesVisible,
    activeFocusRow,
    canvasDisplaySize,
    config,
    correctTilePulse,
    prefersReducedMotion,
    ghostPreviewWeight,
    ghostPreviewMode,
    ghostPreviewScope,
    ghostPreviewPulseFactor,
    ghostPreviewProgressPeak,
    ghostFocusTileId,
    heatmapIntensity,
    heatmapMode,
    heatmapSuggestedTileId,
    heatmapSuggestedQueue,
    hintPreview,
    hoveredSearchTileId,
    activeHoverId,
    hover,
    invalidTileFeedback,
    isHeatmapOverlayVisible,
    isGhostPreviewVisible,
    isGhostPreviewProgressive,
    isHeatmapTargetPathVisible,
    moveAnimation,
    moveHistory,
    puzzleState,
    tileNumberCorrectnessPulseProgress,
    getPlayableTileById,
  ])

  useEffect(() => {
    const pointerPosition = boardPointerClientPositionRef.current
    if (!pointerPosition || !puzzleState || !canvasRef.current || !engineRef.current) return

    const rect = canvasRef.current.getBoundingClientRect()
    if (
      rect.width <= 0
      || rect.height <= 0
      || pointerPosition.clientX < rect.left
      || pointerPosition.clientX > rect.right
      || pointerPosition.clientY < rect.top
      || pointerPosition.clientY > rect.bottom
    ) {
      updateHoveredSearchTileId(null)
      return
    }

    const boardSize = engineRef.current.getBoardSize()
    const canvasX = (pointerPosition.clientX - rect.left) * (boardSize.width / rect.width)
    const canvasY = (pointerPosition.clientY - rect.top) * (boardSize.height / rect.height)
    const tileId = engineRef.current.getTileAtPosition(puzzleState, canvasX, canvasY)
    const playableTile = getPlayableTileById(puzzleState, tileId)
    updateHoveredSearchTileId(playableTile?.id ?? null, tileId)
  }, [canvasDisplaySize, getPlayableTileById, puzzleState, updateHoveredSearchTileId])

  useEffect(() => {
    if (!celebrationCanvasRef.current || !canvasDisplaySize) return

    if (!celebrationRendererRef.current) {
      celebrationRendererRef.current = new PuzzleCelebrationRenderer(celebrationCanvasRef.current)
    }

    celebrationRendererRef.current.resize(canvasDisplaySize.width, canvasDisplaySize.height)
    if (!isCelebratingWin) {
      celebrationRendererRef.current.clear()
    }
  }, [canvasDisplaySize, isCelebratingWin])

  useEffect(() => {
    if (!puzzleState || !engineRef.current) {
      latestPuzzleHashRef.current = null
      return
    }

    latestPuzzleHashRef.current = engineRef.current.getStateHash(puzzleState)
  }, [puzzleState])

  useEffect(() => {
    if (!hintPreview || !puzzleState || !engineRef.current) return
    if (!engineRef.current.canMoveTile(puzzleState, hintPreview.tileId)) {
      setHintPreview(null)
    }
  }, [hintPreview, puzzleState])

  useEffect(() => {
    if (hintPreview !== null) return
    clearHintAutoHideTimeout()
  }, [clearHintAutoHideTimeout, hintPreview])

  const persistedElapsedTime = elapsedTime
  // Timer ticks can reuse the normalized board and both history snapshots.
  const progressBase = useMemo(() => {
    if (!puzzleState || puzzleState.isSolved) {
      return null
    }

    return createPersistedPuzzleProgress({
      state: puzzleState,
      config,
      moveCount,
      elapsedTime: 0,
      isPaused,
      optimalStartMoveCount:
        optimalStartMoveCountState.status === 'loading'
          ? undefined
          : optimalStartMoveCountState.moveCount,
      optimalStartMoveCountKind:
        optimalStartMoveCountState.status === 'loading'
          ? undefined
          : optimalStartMoveCountState.status,
      optimalStartMoveCountSolverVersion:
        optimalStartMoveCountState.status === 'loading'
          ? undefined
          : optimalStartMoveCountState.solverVersion,
      runMetrics,
      moveHistory,
      redoHistory,
      previewVisible: isPreviewVisible,
      ghostPreviewVisible: isGhostPreviewVisible,
      ghostPreviewWeight,
      ghostPreviewMode,
      ghostPreviewScope,
      ghostPreviewMotion,
      ghostPreviewProgressive: isGhostPreviewProgressive,
      ghostPreviewProgressPeak,
      heatmapOverlayVisible: isHeatmapOverlayVisible,
      heatmapMode,
      heatmapIntensity,
      heatmapDistancesVisible: areHeatmapDistancesVisible,
      challengeTarget,
      challengeMode: effectiveChallengeMode,
      historyLimit: PERSISTED_HISTORY_LIMIT,
    })
  }, [
    challengeTarget,
    effectiveChallengeMode,
    config,
    areHeatmapDistancesVisible,
    ghostPreviewWeight,
    ghostPreviewMode,
    ghostPreviewScope,
    ghostPreviewMotion,
    ghostPreviewProgressPeak,
    heatmapIntensity,
    heatmapMode,
    isHeatmapOverlayVisible,
    isGhostPreviewVisible,
    isGhostPreviewProgressive,
    isPaused,
    isPreviewVisible,
    moveCount,
    moveHistory,
    optimalStartMoveCountState,
    puzzleState,
    redoHistory,
    runMetrics,
  ])

  const createCurrentProgressSnapshot = useCallback((snapshotElapsedTime: number): PersistedPuzzleProgress | null => {
    if (!progressBase) return null
    // Solver paths can change independently of React state.
    return {
      ...progressBase,
      elapsedTime: snapshotElapsedTime,
      solverProgress: {
        shuffleMoves: [...shuffleMovesRef.current],
        reducedMovePath: [...reducedMovePathRef.current],
      },
    }
  }, [progressBase])

  const commitCurrentProgressSnapshot = useCallback((snapshotElapsedTime = elapsedTime) => {
    if (!onProgressChange) return

    if (puzzleState?.isSolved) {
      onProgressChange(null)
      return
    }

    const progress = createCurrentProgressSnapshot(snapshotElapsedTime)
    if (progress) {
      onProgressChange(progress)
    }
  }, [createCurrentProgressSnapshot, elapsedTime, onProgressChange, puzzleState?.isSolved])

  useLayoutEffect(() => {
    if (!registerProgressSnapshotProvider) return

    registerProgressSnapshotProvider(() => createCurrentProgressSnapshot(elapsedTime))
    return () => registerProgressSnapshotProvider(null)
  }, [createCurrentProgressSnapshot, elapsedTime, registerProgressSnapshotProvider])

  useEffect(() => {
    if (!onProgressChange || !puzzleState) return

    if (puzzleState.isSolved) {
      onProgressChange(null)
      return
    }

    const progress = createCurrentProgressSnapshot(persistedElapsedTime)
    if (progress) {
      onProgressChange(progress)
    }
  }, [
    createCurrentProgressSnapshot,
    onProgressChange,
    persistedElapsedTime,
    puzzleState,
  ])

  useEffect(() => {
    if (!puzzleState?.isSolved || winSequenceStartedRef.current) return

    winSequenceStartedRef.current = true
    startWinCelebration({
      moves: moveCount,
      time: elapsedTime,
      ...runMetrics,
      assistanceMode: deriveAssistanceModeFromRunMetrics(runMetrics),
      replaySetup: createReplaySetupFromStartState(
        runStartStateRef.current,
        shuffleMovesRef.current,
        optimalStartMoveCountState
      ),
    })
  }, [elapsedTime, moveCount, optimalStartMoveCountState, puzzleState?.isSolved, runMetrics, startWinCelebration])

  const isMoveAnimating = Boolean(moveAnimation)
  const isInteractionLocked = isMoveAnimating || isCelebratingWin || isComputingSuggestion || isPaused
  const useFastSuggestionOnly = shouldUseFastSuggestion(config)

  const requestExactSolutionMoves = useCallback(async (snapshot: PuzzleState): Promise<string[] | null> => {
    const solutionValues = await requestSolutionValues({
      board: snapshot.board,
      emptyPos: snapshot.emptyIndex,
      config,
      maxVisitedNodes: EXACT_SOLUTION_NODE_LIMIT,
    })

    if (!solutionValues || solutionValues.length === 0) {
      return solutionValues === null ? null : []
    }

    const solutionMoves: string[] = []
    for (const value of solutionValues) {
      const tileId = mapTileValueToId(snapshot, value)
      if (!tileId) return null
      solutionMoves.push(tileId)
    }

    return solutionMoves
  }, [config, mapTileValueToId, requestSolutionValues])

  const optimalMoveSummary =
    optimalStartMoveCountState.status === 'exact'
      ? `Optimal: ${optimalStartMoveCountState.moveCount}`
      : optimalStartMoveCountState.status === 'lower-bound'
        ? knownStartSolutionMoveCount !== null && knownStartSolutionMoveCount > 0
          ? knownStartSolutionMoveCount > optimalStartMoveCountState.moveCount
            ? `Bekannt: ${knownStartSolutionMoveCount} (Min. ${optimalStartMoveCountState.moveCount}${isImprovingStartSolution ? ', Suche läuft' : ''})`
            : `Bekannt: ${knownStartSolutionMoveCount}`
          : `Mindestens: ${optimalStartMoveCountState.moveCount}${isImprovingStartSolution ? ' | Suche läuft' : ''}`
      : optimalStartMoveCountState.status === 'loading'
        ? 'Optimal wird berechnet ...'
        : 'Optimal momentan nicht verfügbar'
  const resolveSuggestedQueue = useCallback(async (
    puzzleSnapshot: PuzzleState
  ): Promise<{ queue: string[]; source: 'exact' | 'tracked' | 'greedy' } | null> => {
    const activeEngine = engineRef.current
    if (!activeEngine || puzzleSnapshot.isSolved) {
      return null
    }

    const trackedSolutionMoves = getTrackedSolutionMoves(puzzleSnapshot)
    const exactSolutionMoves = useFastSuggestionOnly ? null : await requestExactSolutionMoves(puzzleSnapshot)

    if (exactSolutionMoves && exactSolutionMoves.length > 0 && trackedSolutionMoves.length > 0) {
      return exactSolutionMoves.length <= trackedSolutionMoves.length
        ? { queue: exactSolutionMoves, source: 'exact' }
        : { queue: trackedSolutionMoves, source: 'tracked' }
    }

    if (exactSolutionMoves && exactSolutionMoves.length > 0) {
      return { queue: exactSolutionMoves, source: 'exact' }
    }

    if (trackedSolutionMoves.length > 0) {
      return { queue: trackedSolutionMoves, source: 'tracked' }
    }

    const fallbackMove = activeEngine.getGreedySuggestedMove(puzzleSnapshot, lastSuggestionMoveRef.current)
    return fallbackMove ? { queue: [fallbackMove], source: 'greedy' } : null
  }, [getTrackedSolutionMoves, requestExactSolutionMoves, useFastSuggestionOnly])

  useEffect(() => {
    if (!isHeatmapOverlayVisible || !puzzleState || puzzleState.isSolved || isPaused) {
      heatmapSuggestionSequenceRef.current += 1
      setHeatmapSuggestedTileId(null)
      setHeatmapSuggestedQueue([])
      setIsHeatmapTargetPathVisible(false)
      return
    }

    const puzzleSnapshot = normalizePuzzleState(puzzleState, config)
    const snapshotHash = engineRef.current?.getStateHash(puzzleSnapshot) ?? null
    const requestSequence = heatmapSuggestionSequenceRef.current + 1
    heatmapSuggestionSequenceRef.current = requestSequence
    setHeatmapSuggestedTileId(null)
    setHeatmapSuggestedQueue([])

    void resolveSuggestedQueue(puzzleSnapshot).then((resolution) => {
      if (
        heatmapSuggestionSequenceRef.current !== requestSequence
        || latestPuzzleHashRef.current !== snapshotHash
      ) {
        return
      }
      setHeatmapSuggestedTileId(resolution?.queue[0] ?? null)
      setHeatmapSuggestedQueue(resolution?.queue ?? [])
    })
  }, [config, isHeatmapOverlayVisible, isPaused, puzzleState, resolveSuggestedQueue])

  const applyMove = (tileId: string, moveSource: 'manual' | 'suggested' = 'manual'): boolean => {
    if (!puzzleState || !engineRef.current) return false

    const currentState = normalizePuzzleState(puzzleState, config)
    const nextState = engineRef.current.makeMove(currentState, tileId)
    if (nextState === currentState) {
      return false
    }

    const normalizedNextState = normalizePuzzleState(nextState, config)
    const previousFocus = engineRef.current.getContextHint(currentState, activeFocusRow)
    const nextFocus = engineRef.current.getContextHint(normalizedNextState, previousFocus.focusRow)
    const heuristicBefore = engineRef.current.getHeuristicScore(currentState)
    const heuristicAfter = engineRef.current.getHeuristicScore(normalizedNextState)
    const movedTileBefore = currentState.tiles.find((tile) => tile.id === tileId)
    const movedTileAfter = normalizedNextState.tiles.find((tile) => tile.id === tileId)
    const reachedCorrectPlace = Boolean(
      movedTileBefore &&
        movedTileAfter &&
        (movedTileBefore.row !== movedTileBefore.correctRow || movedTileBefore.col !== movedTileBefore.correctCol) &&
        movedTileAfter.row === movedTileAfter.correctRow &&
        movedTileAfter.col === movedTileAfter.correctCol
    )

    const tileDistanceBefore = movedTileBefore
      ? Math.abs(movedTileBefore.correctRow - movedTileBefore.row) + Math.abs(movedTileBefore.correctCol - movedTileBefore.col)
      : 0
    const tileDistanceAfter = movedTileAfter
      ? Math.abs(movedTileAfter.correctRow - movedTileAfter.row) + Math.abs(movedTileAfter.correctCol - movedTileAfter.col)
      : 0

    recordTrackedMove(normalizedNextState, tileId)
    setHintPreview(null)
    setMoveHistory((prev) => [...prev.slice(-(HISTORY_LIMIT - 1)), currentState])
    setRedoHistory([])
    setMoveCount(normalizedNextState.moveCount)
    setRunMetrics((prev) => ({
      ...prev,
      actionMoves: prev.actionMoves + 1,
      suggestedMoveCount: moveSource === 'suggested' ? prev.suggestedMoveCount + 1 : prev.suggestedMoveCount,
    }))
    setPuzzleState(normalizedNextState)
    let heatmapPathFeedback: PuzzleMoveFeedback | null = null
    const expectedHeatmapPathTileId = heatmapPathExpectedTileIdRef.current
    if (isHeatmapTargetPathVisible && expectedHeatmapPathTileId && heatmapPathProgress) {
      const nextPathProgress = advanceHeatmapPathNavigation(
        heatmapPathProgress,
        expectedHeatmapPathTileId,
        tileId
      )
      heatmapPathExpectedTileIdRef.current = null
      heatmapPathNeedsResetRef.current = nextPathProgress.status === 'recalculating'
      setHeatmapPathProgress(nextPathProgress)
      if (nextPathProgress.status === 'recalculating') {
        if (heatmapPathDeviationTimerRef.current !== null) {
          window.clearTimeout(heatmapPathDeviationTimerRef.current)
        }
        setIsHeatmapPathDeviationVisible(true)
        heatmapPathDeviationTimerRef.current = window.setTimeout(() => {
          heatmapPathDeviationTimerRef.current = null
          setIsHeatmapPathDeviationVisible(false)
        }, MOVE_FEEDBACK_DURATION_MS)
      } else {
        heatmapPathFeedback = {
          message: nextPathProgress.message,
          tone: 'positive',
        }
      }
    }
    const feedback = buildPuzzleMoveFeedback({
      previousFocusTitle: previousFocus.title,
      nextFocusTitle: nextFocus.title,
      previousFocusRow: previousFocus.focusRow,
      nextFocusRow: nextFocus.focusRow,
      previousFocusProgress: previousFocus.progressCurrent,
      nextFocusProgress: nextFocus.progressCurrent,
      nextFocusTotal: nextFocus.progressTotal,
      tileLabel: movedTileAfter ? `Kachel ${movedTileAfter.correctIndex + 1}` : 'Die Kachel',
      tileDistanceBefore,
      tileDistanceAfter,
      heuristicBefore,
      heuristicAfter,
      isSuggested: moveSource === 'suggested',
    })
    if (isHeatmapOverlayVisible && (heatmapPathFeedback || feedback)) {
      showMoveFeedback(heatmapPathFeedback ?? feedback!)
    }
    if (reachedCorrectPlace) {
      startCorrectTilePulse(tileId)
    }
    return true
  }

  const startAnimatedMove = (tileId: string, fromSuggestion: boolean = false): boolean => {
    if (!puzzleState || !engineRef.current || puzzleState.isSolved || animationFrameRef.current !== null || isComputingSuggestionRef.current) {
      return false
    }

    if (!fromSuggestion) {
      const blockedTile = puzzleState.tiles.find((entry) => entry.id === tileId)
      if (blockedTile && !blockedTile.isEmpty && !engineRef.current.canMoveTile(puzzleState, tileId)) {
        startInvalidTileFeedback(tileId)
      }
    }

    if (!engineRef.current.canMoveTile(puzzleState, tileId)) {
      return false
    }

    if (!fromSuggestion) {
      cancelSuggestionFlow()
    }

    const tile = puzzleState.tiles.find((entry) => entry.id === tileId)
    if (!tile || tile.isEmpty) return false

    if (boardPointerClientPositionRef.current) {
      updateHoveredSearchTileId(null)
    }
    clearInvalidTileFeedback()
    hideTileNumbers()
    const animation: TileMoveAnimation = {
      tileId,
      fromRow: tile.row,
      fromCol: tile.col,
      toRow: puzzleState.emptyRow,
      toCol: puzzleState.emptyCol,
      progress: 0,
    }

    audioService.activate()
    audioService.playMove()
    stopAnimationFrame()
    clearCorrectTilePulse()
    setPuzzleState((prev) =>
      prev
        ? {
            ...prev,
            isAnimating: true,
            dragState: null,
            tiles: prev.tiles.map((entry) => ({ ...entry, isDragging: false })),
          }
        : null
    )
    setMoveAnimation(animation)

    const startedAt = performance.now()
    const animate = (timestamp: number) => {
      const progress = prefersReducedMotion ? 1 : Math.min(1, (timestamp - startedAt) / MOVE_ANIMATION_DURATION_MS)
      setMoveAnimation((prev) => (prev ? { ...prev, progress } : null))

      if (progress < 1) {
        animationFrameRef.current = window.requestAnimationFrame(animate)
        return
      }

      animationFrameRef.current = null
      setMoveAnimation(null)
      const moved = applyMove(tileId, fromSuggestion ? 'suggested' : 'manual')

      if (moved && fromSuggestion) {
        lastSuggestionMoveRef.current = tileId
        if (solutionQueueRef.current[0] === tileId) {
          solutionQueueRef.current = solutionQueueRef.current.slice(1)
        } else {
          solutionQueueRef.current = []
        }
      }

      if (moved && !fromSuggestion) {
        lastSuggestionMoveRef.current = null
      }

      if (!moved) {
        if (fromSuggestion) {
          solutionQueueRef.current = []
          lastSuggestionMoveRef.current = null
        }

        setPuzzleState((prev) =>
          prev
            ? {
                ...prev,
                isAnimating: false,
                dragState: null,
                tiles: prev.tiles.map((entry) => ({ ...entry, isDragging: false })),
              }
            : null
        )
      }
    }

    animationFrameRef.current = window.requestAnimationFrame(animate)
    return true
  }

  const startHistoryMoveAnimation = (
    fromState: PuzzleState,
    tileId: string,
    onComplete: () => void
  ): boolean => {
    if (animationFrameRef.current !== null) {
      return false
    }

    const tile = fromState.tiles.find((entry) => entry.id === tileId)
    if (!tile || tile.isEmpty) return false

    const animation: TileMoveAnimation = {
      tileId,
      fromRow: tile.row,
      fromCol: tile.col,
      toRow: fromState.emptyRow,
      toCol: fromState.emptyCol,
      progress: 0,
    }

    audioService.activate()
    audioService.playMove()
    stopAnimationFrame()
    setPuzzleState((prev) =>
      prev
        ? {
            ...prev,
            isAnimating: true,
            dragState: null,
            tiles: prev.tiles.map((entry) => ({ ...entry, isDragging: false })),
          }
        : null
    )
    setMoveAnimation(animation)

    const startedAt = performance.now()
    const animate = (timestamp: number) => {
      const progress = prefersReducedMotion ? 1 : Math.min(1, (timestamp - startedAt) / MOVE_ANIMATION_DURATION_MS)
      setMoveAnimation((prev) => (prev ? { ...prev, progress } : null))

      if (progress < 1) {
        animationFrameRef.current = window.requestAnimationFrame(animate)
        return
      }

      animationFrameRef.current = null
      setMoveAnimation(null)
      onComplete()
    }

    animationFrameRef.current = window.requestAnimationFrame(animate)
    return true
  }

  const didTileReachCorrectPlace = (
    fromState: PuzzleState,
    toState: PuzzleState,
    tileId: string
  ): boolean => {
    const movedTileBefore = fromState.tiles.find((tile) => tile.id === tileId)
    const movedTileAfter = toState.tiles.find((tile) => tile.id === tileId)

    return Boolean(
      movedTileBefore &&
        movedTileAfter &&
        !movedTileBefore.isEmpty &&
        !movedTileAfter.isEmpty &&
        (movedTileBefore.row !== movedTileBefore.correctRow || movedTileBefore.col !== movedTileBefore.correctCol) &&
        movedTileAfter.row === movedTileAfter.correctRow &&
        movedTileAfter.col === movedTileAfter.correctCol
    )
  }

  const getTileIdFromCanvasEvent = (event: React.MouseEvent<HTMLCanvasElement>): string | null => {
    if (!canvasRef.current || !puzzleState || !engineRef.current) return null

    const rect = canvasRef.current.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null

    const boardSize = engineRef.current.getBoardSize()
    const canvasX = (event.clientX - rect.left) * (boardSize.width / rect.width)
    const canvasY = (event.clientY - rect.top) * (boardSize.height / rect.height)

    return engineRef.current.getTileAtPosition(puzzleState, canvasX, canvasY)
  }

  const handleCanvasMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!puzzleState) return

    boardPointerClientPositionRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
    }
    const tileId = getTileIdFromCanvasEvent(event)
    const playableTile = getPlayableTileById(puzzleState, tileId)
    updateHoveredSearchTileId(playableTile?.id ?? null, tileId)
  }

  const handleCanvasMouseLeave = () => {
    boardPointerClientPositionRef.current = null
    updateHoveredSearchTileId(null)
  }

  const openContextWindow = useCallback((request: AppContextMenuRequest) => {
    if (shouldPreserveNativeContextMenu(request.target)) return
    if (!puzzleState || isPaused) return

    request.preventDefault?.()
    setContextMenuPosition({ x: request.clientX, y: request.clientY })
  }, [isPaused, puzzleState])

  useEffect(() => {
    registerAppContextMenuHandler(openContextWindow)
    return () => registerAppContextMenuHandler(null)
  }, [openContextWindow, registerAppContextMenuHandler])

  const handleScreenContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    openContextWindow({
      clientX: event.clientX,
      clientY: event.clientY,
      target: event.target,
      preventDefault: () => event.preventDefault(),
    })
  }

  const closeContextMenu = useCallback(() => {
    setContextMenuPosition(null)
  }, [])

  const drag = useRef<{ id: number; x: number; y: number; tile: string | null } | null>(null)
  const suppressClick = useRef(false)
  const finishDrag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    drag.current = null
    const dx = event.clientX - start.x, dy = event.clientY - start.y
    if (Math.hypot(dx,dy) < 9) return
    suppressClick.current = true
    if (!puzzleState || isPaused || isInteractionLocked || !start.tile || !engineRef.current?.canMoveTile(puzzleState,start.tile)) return
    const tile = puzzleState.tiles.find(t => t.id === start.tile)
    if (!tile) return
    const distance = dx * (puzzleState.emptyCol - tile.col) + dy * (puzzleState.emptyRow - tile.row)
    if (distance > Math.hypot(dx,dy) * 0.72) startAnimatedMove(tile.id)
  }
  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (event.detail && suppressClick.current) return
    event.currentTarget.focus({ preventScroll: true })

    if (!puzzleState || !engineRef.current || puzzleState.isSolved || isPaused || isMoveAnimating || isComputingSuggestionRef.current) {
      return
    }

    const tileId = getTileIdFromCanvasEvent(event)
    if (!tileId) return
    startAnimatedMove(tileId)
  }

  const handleReferenceTileHover = useCallback((correctIndex: number | null) => {
    if (correctIndex === null || !puzzleState || isPaused) {
      updateHoveredSearchTileId(null)
      return
    }

    const tileId = mapTileValueToId(puzzleState, correctIndex)
    const playableTile = getPlayableTileById(puzzleState, tileId)
    updateHoveredSearchTileId(playableTile?.id ?? null)
  }, [getPlayableTileById, isPaused, mapTileValueToId, puzzleState, updateHoveredSearchTileId])

  const getTileIdForKeyboardMove = (direction: PuzzleMoveDirection): string | null => {
    if (!puzzleState) return null

    let targetRow = puzzleState.emptyRow
    let targetCol = puzzleState.emptyCol

    switch (direction) {
      case 'up':
        targetRow += 1
        break
      case 'down':
        targetRow -= 1
        break
      case 'left':
        targetCol += 1
        break
      case 'right':
        targetCol -= 1
        break
    }

    if (targetRow < 0 || targetRow >= config.rows || targetCol < 0 || targetCol >= config.cols) {
      return null
    }

    return puzzleState.tiles.find((tile) => tile.row === targetRow && tile.col === targetCol)?.id ?? null
  }

  const handleKeyboardMove = (direction: PuzzleMoveDirection): boolean => {
    if (!puzzleState || puzzleState.isSolved || isInteractionLocked) return false

    const tileId = getTileIdForKeyboardMove(direction)
    if (!tileId) return false

    return startAnimatedMove(tileId)
  }

  const handleCanvasKeyDown = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    const direction = getKeyboardMoveDirection(event.key)
    if (!direction) return

    event.preventDefault()
    event.stopPropagation()
    handleKeyboardMove(direction)
  }

  const runSuggestionResolution = (autoPlay: boolean, hintAutoHideMs: number | null = null) => {
    if (!puzzleState || !engineRef.current || puzzleState.isSolved || isInteractionLocked) return

    if (hintAutoHideMs === null) {
      clearHintAutoHideTimeout()
    }

    hideTileNumbers()
    const puzzleSnapshot = normalizePuzzleState(puzzleState, config)
    const snapshotHash = engineRef.current.getStateHash(puzzleSnapshot)
    const requestSequence = suggestionSequenceRef.current + 1
    suggestionSequenceRef.current = requestSequence
    setSuggestionComputingState(true)

    void (async () => {
      try {
        const resolution = await resolveSuggestedQueue(puzzleSnapshot)
        if (suggestionSequenceRef.current !== requestSequence || latestPuzzleHashRef.current !== snapshotHash) {
          return
        }

        setSuggestionComputingState(false)

        if (!resolution || resolution.queue.length === 0) {
          solutionQueueRef.current = []
          lastSuggestionMoveRef.current = null
          setHintPreview(null)
          return
        }

        solutionQueueRef.current = resolution.queue
        const suggestionFocusRow = engineRef.current?.getContextHint(puzzleSnapshot, activeFocusRow).focusRow ?? null
        const objective = engineRef.current
          ? buildHintPathObjective(
              puzzleSnapshot,
              resolution.queue,
              suggestionFocusRow,
              (state, tileId) => engineRef.current?.makeMove(state, tileId) ?? state
            )
          : null
        const nextHintPreview = buildHintPreview(
          puzzleSnapshot,
          resolution.queue[0],
          resolution.source,
          suggestionFocusRow,
          objective
        )
        setHeatmapSuggestedTileId(nextHintPreview?.tileId ?? null)
        setHeatmapSuggestedQueue(resolution.queue)
        if (!autoPlay && nextHintPreview && registerHintForState(hintedStateHashesRef.current, snapshotHash)) {
          setRunMetrics((prev) => ({
            ...prev,
            hintCount: prev.hintCount + 1,
          }))
        }
        setHintPreview(nextHintPreview)

        if (nextHintPreview && hintAutoHideMs !== null) {
          scheduleHintAutoHideTimeout(hintAutoHideMs)
        } else {
          clearHintAutoHideTimeout()
        }

        if (autoPlay) {
          const nextMove = resolution.queue[0]
          if (!nextMove) return
          startAnimatedMove(nextMove, true)
        }
      } finally {
        if (suggestionSequenceRef.current === requestSequence) {
          setSuggestionComputingState(false)
        }
      }
    })()
  }

  const handleShowHint = () => {
    if (areGameAidsLocked) return
    if (!allowAid()) return
    showBoardToolHelp('hint')
    hideTileNumbers()
    runSuggestionResolution(false)
  }

  const handleShowHintFromHotkey = () => {
    if (areGameAidsLocked) return
    if (!allowAid()) return
    showBoardToolHelp('hint')
    hideTileNumbers()
    runSuggestionResolution(false, HOTKEY_HINT_PREVIEW_MS)
    focusHotkeyFeedbackTarget(hintButtonRef)
  }

  const handleSuggestedMove = () => {
    if (areGameAidsLocked || !puzzleState || !engineRef.current || puzzleState.isSolved || isInteractionLocked) return

    if (!allowAid()) return
    showBoardToolHelp('suggested-move')

    const suggestedMoveFromPreview = hintPreview?.tileId ?? null
    const suggestedMove =
      suggestedMoveFromPreview && engineRef.current.canMoveTile(puzzleState, suggestedMoveFromPreview)
        ? suggestedMoveFromPreview
        : solutionQueueRef.current[0]

    hideTileNumbers()
    if (suggestedMove && engineRef.current.canMoveTile(puzzleState, suggestedMove)) {
      startAnimatedMove(suggestedMove, true)
      return
    }

    runSuggestionResolution(true)
  }

  const togglePersistentPreviewVisibility = useCallback(() => {
    if (isPaused || areGameAidsLocked) return
    showBoardToolHelp('preview')
    hideTileNumbers()
    setIsPreviewVisible((prev) => !prev)
  }, [areGameAidsLocked, hideTileNumbers, isPaused, showBoardToolHelp])

  const toggleGhostPreviewVisibility = useCallback(() => {
    if (isPaused || areGameAidsLocked) return
    showBoardToolHelp('ghost-preview')
    const nextValue = !isGhostPreviewVisible
    if (nextValue) {
      if (!allowAid()) return
      endActiveBoardHelp()
      setIsHeatmapOverlayVisible(false)
      setRunMetrics((current) => ({
        ...current,
        ghostUsageCount: (current.ghostUsageCount ?? 0) + 1,
        ghostUsageByMode: {
          ...(current.ghostUsageByMode ?? {}),
          [ghostPreviewMode]: (current.ghostUsageByMode?.[ghostPreviewMode] ?? 0) + 1,
        },
      }))
    }
    setIsGhostPreviewVisible(nextValue)
  }, [allowAid, areGameAidsLocked, endActiveBoardHelp, ghostPreviewMode, isGhostPreviewVisible, isPaused, showBoardToolHelp])

  const toggleHeatmapOverlayVisibility = useCallback(() => {
    if (isPaused || areGameAidsLocked) return
    showBoardToolHelp('heatmap')
    const nextValue = !isHeatmapOverlayVisible
    if (nextValue) {
      if (!allowAid()) return
      endActiveBoardHelp()
      setIsGhostPreviewVisible(false)
      setRunMetrics((current) => ({
        ...current,
        heatmapUsageCount: (current.heatmapUsageCount ?? 0) + 1,
        heatmapUsageByMode: {
          ...(current.heatmapUsageByMode ?? {}),
          [heatmapMode]: (current.heatmapUsageByMode?.[heatmapMode] ?? 0) + 1,
        },
      }))
    }
    setIsHeatmapOverlayVisible(nextValue)
  }, [allowAid, areGameAidsLocked, endActiveBoardHelp, heatmapMode, isHeatmapOverlayVisible, isPaused, showBoardToolHelp])

  const handleGhostPreviewWeightChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    if (isPaused || areGameAidsLocked) return
    setGhostPreviewWeight(normalizeGhostPreviewWeight(Number(event.target.value)))
  }, [areGameAidsLocked, isPaused])

  const handleGhostPreviewModeChange = useCallback((mode: GhostPreviewMode) => {
    if (isPaused || areGameAidsLocked) return
    setGhostPreviewMode(mode)
  }, [areGameAidsLocked, isPaused])

  const handleGhostPreviewScopeChange = useCallback((scope: GhostPreviewScope) => {
    if (isPaused || areGameAidsLocked) return
    if (scope === 'focus' && !ghostFocusTileId && puzzleState) {
      setGhostFocusTileId(findDefaultGhostFocusTileId(puzzleState))
    }
    setGhostPreviewScope(scope)
  }, [areGameAidsLocked, findDefaultGhostFocusTileId, ghostFocusTileId, isPaused, puzzleState])

  const handleGhostPreviewMotionChange = useCallback((motion: GhostPreviewMotion) => {
    if (isPaused || areGameAidsLocked) return
    setGhostPreviewMotion(motion)
  }, [areGameAidsLocked, isPaused])

  const toggleGhostPreviewProgressive = useCallback(() => {
    if (isPaused || areGameAidsLocked) return
    setIsGhostPreviewProgressive((current) => !current)
  }, [areGameAidsLocked, isPaused])

  const adjustGhostPreviewWeight = useCallback((delta: number) => {
    if (isPaused || areGameAidsLocked || !isGhostPreviewVisible) return
    setGhostPreviewWeight((current) => normalizeGhostPreviewWeight(current + delta))
  }, [areGameAidsLocked, isGhostPreviewVisible, isPaused])

  const cycleGhostPreviewMode = useCallback(() => {
    if (isPaused || areGameAidsLocked) return
    const modes: GhostPreviewMode[] = ['image', 'contours', 'edges']
    const currentIndex = modes.indexOf(ghostPreviewMode)
    setGhostPreviewMode(modes[(currentIndex + 1) % modes.length] ?? GHOST_PREVIEW_MODE_DEFAULT)
  }, [areGameAidsLocked, ghostPreviewMode, isPaused])

  const handleHeatmapIntensityChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    if (isPaused || areGameAidsLocked) return
    setHeatmapIntensity(normalizeHeatmapIntensity(Number(event.target.value)))
  }, [areGameAidsLocked, isPaused])

  const handleHeatmapModeChange = useCallback((mode: HeatmapMode) => {
    if (isPaused || areGameAidsLocked) return
    const selection = selectHeatmapMode(mode, areHeatmapDistancesVisible)
    setHeatmapMode(selection.mode)
    setAreHeatmapDistancesVisible(selection.distancesVisible)
  }, [areGameAidsLocked, areHeatmapDistancesVisible, isPaused])

  const toggleHeatmapDistancesVisibility = useCallback(() => {
    if (isPaused || areGameAidsLocked) return
    const selection = toggleHeatmapDistances(heatmapMode, areHeatmapDistancesVisible)
    setHeatmapMode(selection.mode)
    setAreHeatmapDistancesVisible(selection.distancesVisible)
  }, [areGameAidsLocked, areHeatmapDistancesVisible, heatmapMode, isPaused])

  const toggleHeatmapTargetPathVisibility = useCallback(() => {
    if (isPaused || areGameAidsLocked || heatmapSuggestedQueue.length < 2) return
    setIsHeatmapTargetPathVisible((visible) => !visible)
  }, [areGameAidsLocked, heatmapSuggestedQueue.length, isPaused])

  const closeRestartConfirm = useCallback(() => {
    setIsRestartConfirmOpen(false)
  }, [])

  const confirmRestartPuzzle = useCallback(() => {
    setIsRestartConfirmOpen(false)
    onRestart()
  }, [onRestart])

  const handleRestartPuzzle = useCallback(() => {
    if (isInteractionLocked) return

    const shouldConfirmRestart = moveCount > 0 || elapsedTime > 0 || moveHistory.length > 0 || redoHistory.length > 0
    if (!shouldConfirmRestart) {
      onRestart()
      return
    }

    setIsRestartConfirmOpen(true)
  }, [elapsedTime, isInteractionLocked, moveCount, moveHistory.length, onRestart, redoHistory.length])

  const handleUndoMove = () => {
    if (areGameAidsLocked || !puzzleState || moveHistory.length === 0 || isInteractionLocked) return

    hideTileNumbers()
    cancelSuggestionFlow()
    clearCorrectTilePulse()
    clearInvalidTileFeedback()
    const currentState = normalizePuzzleState(puzzleState, config)
    const previousState = normalizePuzzleState(moveHistory[moveHistory.length - 1], config)
    const moveRecord = createMoveRecordForStates(previousState, currentState, currentState.moveCount)

    const commitUndoMove = () => {
      const recalibratedFocus = engineRef.current?.getContextHint(previousState, null) ?? null
      syncTrackedPathToState(previousState)
      setMoveHistory((prev) => prev.slice(0, -1))
      setRedoHistory((prev) => [...prev.slice(-(HISTORY_LIMIT - 1)), currentState])
      setPuzzleState(previousState)
      setActiveFocusRow(recalibratedFocus?.focusRow ?? null)
      setMoveCount(previousState.moveCount)
      setRunMetrics((prev) => ({
        ...prev,
        undoCount: prev.undoCount + 1,
      }))
      if (moveRecord && didTileReachCorrectPlace(currentState, previousState, moveRecord.tileId)) {
        startCorrectTilePulse(moveRecord.tileId)
      }
      if (recalibratedFocus?.focusRow !== activeFocusRow) {
        showMoveFeedback({
          message: `Fokus nach Rückgängig neu gesetzt: ${recalibratedFocus?.title ?? 'Zielbild vollständig'}.`,
          tone: 'neutral',
        })
      }
    }

    if (moveRecord && startHistoryMoveAnimation(currentState, moveRecord.tileId, commitUndoMove)) {
      return
    }

    commitUndoMove()
  }

  const handleRedoMove = () => {
    if (areGameAidsLocked || !puzzleState || redoHistory.length === 0 || isInteractionLocked) return

    hideTileNumbers()
    cancelSuggestionFlow()
    clearCorrectTilePulse()
    clearInvalidTileFeedback()
    const currentState = normalizePuzzleState(puzzleState, config)
    const nextState = normalizePuzzleState(redoHistory[redoHistory.length - 1], config)
    const moveRecord = createMoveRecordForStates(currentState, nextState, nextState.moveCount)

    const commitRedoMove = () => {
      const recalibratedFocus = engineRef.current?.getContextHint(nextState, null) ?? null
      if (moveRecord) {
        recordTrackedMove(nextState, moveRecord.tileId)
      } else {
        syncTrackedPathToState(nextState)
      }

      setRedoHistory((prev) => prev.slice(0, -1))
      setMoveHistory((prev) => [...prev.slice(-(HISTORY_LIMIT - 1)), currentState])
      setPuzzleState(nextState)
      setActiveFocusRow(recalibratedFocus?.focusRow ?? null)
      setMoveCount(nextState.moveCount)
      setRunMetrics((prev) => ({
        ...prev,
        actionMoves: prev.actionMoves + 1,
        redoCount: prev.redoCount + 1,
      }))
      if (moveRecord && didTileReachCorrectPlace(currentState, nextState, moveRecord.tileId)) {
        startCorrectTilePulse(moveRecord.tileId)
      }
      if (recalibratedFocus?.focusRow !== activeFocusRow) {
        showMoveFeedback({
          message: `Fokus nach Wiederholen neu gesetzt: ${recalibratedFocus?.title ?? 'Zielbild vollständig'}.`,
          tone: 'neutral',
        })
      }
    }

    if (moveRecord && startHistoryMoveAnimation(currentState, moveRecord.tileId, commitRedoMove)) {
      return
    }

    commitRedoMove()
  }

  const handleSuggestedMoveFromHotkey = () => {
    handleSuggestedMove()
    focusHotkeyFeedbackTarget(suggestedMoveButtonRef)
  }

  const togglePreviewFromHotkey = () => {
    togglePersistentPreviewVisibility()
    focusHotkeyFeedbackTarget(previewToggleButtonRef)
  }

  const toggleGhostPreviewFromHotkey = () => {
    toggleGhostPreviewVisibility()
    focusHotkeyFeedbackTarget(ghostPreviewButtonRef)
  }

  const cycleGhostPreviewModeFromHotkey = () => {
    cycleGhostPreviewMode()
    focusHotkeyFeedbackTarget(ghostPreviewButtonRef)
  }

  const adjustGhostPreviewWeightFromHotkey = (delta: number) => {
    adjustGhostPreviewWeight(delta)
    focusHotkeyFeedbackTarget(ghostPreviewButtonRef)
  }

  const toggleHeatmapFromHotkey = () => {
    toggleHeatmapOverlayVisibility()
    focusHotkeyFeedbackTarget(heatmapButtonRef)
  }

  const handleShowTileNumbersFromHotkey = () => {
    handleShowTileNumbers()
    focusHotkeyFeedbackTarget(tileNumbersButtonRef)
  }

  const handleUndoMoveFromHotkey = () => {
    handleUndoMove()
    focusHotkeyFeedbackTarget(undoButtonRef)
  }

  const handleRedoMoveFromHotkey = () => {
    handleRedoMove()
    focusHotkeyFeedbackTarget(redoButtonRef)
  }

  const pausePuzzle = useCallback(() => {
    if (!puzzleState || puzzleState.isSolved || isPaused) return

    endActiveBoardHelp()
    clearCorrectTilePulse()
    clearInvalidTileFeedback()
    setContextMenuPosition(null)
    setIsRestartConfirmOpen(false)
    updateHoveredSearchTileId(null)
    setIsPaused(true)
    setBoardCaption('Pause aktiv. Timer, Brett und Zielbild sind bis zum Weiterspielen gesperrt.')
    announceAccessibility('Puzzle pausiert. Timer, Brett und Zielbild sind verdeckt.')
  }, [
    announceAccessibility,
    clearCorrectTilePulse,
    clearInvalidTileFeedback,
    endActiveBoardHelp,
    isPaused,
    puzzleState,
    updateHoveredSearchTileId,
  ])

  const resumePuzzle = useCallback(() => {
    if (!isPaused) return

    setIsPaused(false)
    setBoardCaption(DEFAULT_BOARD_CAPTION)
    announceAccessibility('Puzzle wird fortgesetzt.')
    focusBoardCanvas()
  }, [announceAccessibility, focusBoardCanvas, isPaused])

  const togglePause = useCallback(() => {
    if (isPaused) {
      resumePuzzle()
      return
    }

    pausePuzzle()
  }, [isPaused, pausePuzzle, resumePuzzle])

  const handleQuitPuzzle = useCallback(() => {
    commitCurrentProgressSnapshot()
    onQuit()
  }, [commitCurrentProgressSnapshot, onQuit])

  const handleGoToStartScreen = useCallback(() => {
    commitCurrentProgressSnapshot()
    onGoToStartScreen()
  }, [commitCurrentProgressSnapshot, onGoToStartScreen])

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        pausePuzzle()
      }
    }

    handleVisibilityChange()
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [pausePuzzle])

  usePuzzleKeyboardShortcuts({
    isRestartConfirmOpen,
    isHelpOpen,
    isPaused,
    areGameAidsLocked,
    puzzleState,
    isInteractionLocked,
    onFocusBoard: focusBoardCanvas,
    onTogglePause: togglePause,
    onQuit: handleQuitPuzzle,
    onTogglePreview: togglePreviewFromHotkey,
    onToggleGhostPreview: toggleGhostPreviewFromHotkey,
    onCycleGhostPreviewMode: cycleGhostPreviewModeFromHotkey,
    onAdjustGhostPreviewWeight: adjustGhostPreviewWeightFromHotkey,
    onToggleHeatmapOverlay: toggleHeatmapFromHotkey,
    onShowTileNumbers: handleShowTileNumbersFromHotkey,
    onSuggestedMove: handleSuggestedMoveFromHotkey,
    onShowHint: handleShowHintFromHotkey,
    onRestart: handleRestartPuzzle,
    onUndo: handleUndoMoveFromHotkey,
    onRedo: handleRedoMoveFromHotkey,
  })

  const progressMetrics: PuzzleProgressMetrics | null =
    puzzleState && engineRef.current
      ? engineRef.current.getProgressMetrics(puzzleState, progressReferenceHeuristicRef.current)
      : null
  const contextHint: PuzzleContextHint | null =
    puzzleState && engineRef.current
      ? engineRef.current.getContextHint(puzzleState, activeFocusRow)
      : null
  const heatmapMovePotential = puzzleState
    ? buildHeatmapMovePotentialAnalysis(
        puzzleState,
        contextHint?.focusRow ?? null,
        heatmapSuggestedTileId
      )
    : null
  const heatmapTargetPath = puzzleState && engineRef.current && heatmapSuggestedQueue.length > 0
    ? buildHeatmapTargetPath(
        puzzleState,
        heatmapSuggestedQueue,
        contextHint?.focusRow ?? null,
        (state, tileId) => engineRef.current?.makeMove(state, tileId) ?? state
      )
    : null
  const heatmapTargetPathFirstTileId = heatmapTargetPath?.steps[0]?.tileId ?? null
  const heatmapTargetPathStepCount = heatmapTargetPath?.steps.length ?? 0
  useEffect(() => {
    if (!isHeatmapTargetPathVisible) {
      heatmapPathExpectedTileIdRef.current = null
      heatmapPathNeedsResetRef.current = false
      setHeatmapPathProgress(null)
      setIsHeatmapPathDeviationVisible(false)
      return
    }
    if (!heatmapTargetPathFirstTileId || heatmapTargetPathStepCount === 0) return

    heatmapPathExpectedTileIdRef.current = heatmapTargetPathFirstTileId
    setHeatmapPathProgress((current) => {
      if (heatmapPathNeedsResetRef.current || !current || current.status === 'completed') {
        heatmapPathNeedsResetRef.current = false
        return {
          completedSteps: 0,
          totalSteps: heatmapTargetPathStepCount,
          status: 'active',
          message: `Schritt 1 von ${heatmapTargetPathStepCount} ist bereit.`,
        }
      }
      return current
    })
  }, [heatmapTargetPathFirstTileId, heatmapTargetPathStepCount, isHeatmapTargetPathVisible])
  useEffect(() => {
    if (contextHint?.focusRow === activeFocusRow) return
    setActiveFocusRow(contextHint?.focusRow ?? null)
  }, [activeFocusRow, contextHint])
  const difficultyLabel = formatDifficultyLabel(config)
  const playableTileCount = Math.max(0, config.rows * config.cols - 1)
  const activeSearchTile = puzzleState
    ? getPlayableTileById(puzzleState, hoveredSearchTileId)
    : null
  const highlightedReferenceIndex = activeSearchTile?.correctIndex ?? null
  const boardCaptionId = 'puzzle-board-caption'
  const boardDescriptionId = 'puzzle-board-description'

  useEffect(() => {
    if (!isBoardFocused) {
      return
    }

    announceAccessibility('Puzzlebrett fokussiert. Pfeile oder WASD bewegen Kacheln. B bringt den Fokus jederzeit zurück.')
  }, [announceAccessibility, isBoardFocused])

  return (
    <div ref={puzzleRootRef} className={`puzzle-screen${focusMode ? ' is-focus-mode' : ''}`} data-page-focus-root="true" onContextMenu={handleScreenContextMenu}>
      {!isPaused && <div className="puzzle-ambient" aria-hidden="true"><img src={image} alt="" /></div>}
      <div className="puzzle-wrapper">
        {(showPracticeNotice || showRestoredNotice) && (
          <div className={`restore-notice${showPracticeNotice ? ' practice-notice' : ''}`} role="status">
            {showPracticeNotice ? 'Spielhilfe verwendet. Diese Partie zählt ab jetzt als Übung.' : 'Spielstand wiederhergestellt.'}
          </div>
        )}

        <div
          className="puzzle-main-layout"
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !(event.target instanceof Element)) return
            const details = event.target.closest('details[open]')
            if (!(details instanceof HTMLDetailsElement)) return
            event.preventDefault()
            event.stopPropagation()
            details.open = false
            details.querySelector('summary')?.focus()
          }}
        >
          <PuzzleLeftPanel
            config={config}
            moveCount={moveCount}
            actionMoves={runMetrics.actionMoves}
            boardCaption={boardCaption}
            optimalMoveSummary={optimalMoveSummary}
            isImprovingStartSolution={isImprovingStartSolution}
            challengeTarget={challengeTarget}
            challengeMode={effectiveChallengeMode}
            assistanceMode={assistanceMode}
            elapsedTime={elapsedTime}
            progressMetrics={progressMetrics}
            hintPreview={hintPreview}
            isComputingSuggestion={isComputingSuggestion}
            isInteractionLocked={isInteractionLocked}
            isPaused={isPaused}
            isPreviewVisible={isPreviewVisible}
            isGhostPreviewVisible={isGhostPreviewVisible}
            isHeatmapOverlayVisible={isHeatmapOverlayVisible}
            areTileNumbersVisible={areTileNumbersVisible}
            ghostPreviewMode={ghostPreviewMode}
            ghostPreviewScope={ghostPreviewScope}
            ghostPreviewMotion={ghostPreviewMotion}
            isGhostPreviewProgressive={isGhostPreviewProgressive}
            ghostPreviewWeight={ghostPreviewWeight}
            ghostUsageCount={runMetrics.ghostUsageCount ?? 0}
            ghostUsageDurationMs={runMetrics.ghostUsageDurationMs ?? 0}
            heatmapUsageCount={runMetrics.heatmapUsageCount ?? 0}
            heatmapMode={heatmapMode}
            heatmapIntensity={heatmapIntensity}
            areHeatmapDistancesVisible={areHeatmapDistancesVisible}
            heatmapMovePotential={heatmapMovePotential}
            heatmapTargetPath={heatmapTargetPath}
            isHeatmapTargetPathVisible={isHeatmapTargetPathVisible}
            heatmapPathProgress={heatmapPathProgress}
            isHeatmapPathDeviationVisible={isHeatmapPathDeviationVisible}
            moveHistoryLength={moveHistory.length}
            redoHistoryLength={redoHistory.length}
            onShowHint={handleShowHint}
            onTogglePause={togglePause}
            onSuggestedMove={handleSuggestedMove}
            onTogglePreview={togglePersistentPreviewVisibility}
            onToggleGhostPreview={toggleGhostPreviewVisibility}
            onToggleHeatmapOverlay={toggleHeatmapOverlayVisibility}
            onShowTileNumbers={handleShowTileNumbers}
            onGhostPreviewModeChange={handleGhostPreviewModeChange}
            onGhostPreviewScopeChange={handleGhostPreviewScopeChange}
            onGhostPreviewMotionChange={handleGhostPreviewMotionChange}
            onToggleGhostPreviewProgressive={toggleGhostPreviewProgressive}
            onGhostPreviewWeightChange={handleGhostPreviewWeightChange}
            onHeatmapModeChange={handleHeatmapModeChange}
            onHeatmapIntensityChange={handleHeatmapIntensityChange}
            onToggleHeatmapDistances={toggleHeatmapDistancesVisibility}
            onToggleHeatmapTargetPath={toggleHeatmapTargetPathVisibility}
            onUndo={handleUndoMove}
            onRedo={handleRedoMove}
            emptyTileLevel={emptyTileLevel}
            onEmptyTileLevelChange={level => {
              setEmptyTileLevel(level)
              saveEmptyTileLevel(level)
            }}
            focusMode={focusMode}
            onToggleFocusMode={() => {
              setFocusMode(value => !value)
              if (!isPaused) focusBoardCanvas()
            }}
            onQuit={handleQuitPuzzle}
            onOpenHelp={onOpenHelp}
            actionButtonRefs={{
              hint: hintButtonRef,
              suggestedMove: suggestedMoveButtonRef,
              preview: previewToggleButtonRef,
              ghostPreview: ghostPreviewButtonRef,
              heatmap: heatmapButtonRef,
              tileNumbers: tileNumbersButtonRef,
              undo: undoButtonRef,
              redo: redoButtonRef,
              helpTrigger: helpTriggerButtonRef,
              pause: pauseButtonRef,
              quit: quitButtonRef,
            }}
          />

          <div className="puzzle-content-area">
            <div className={`puzzle-board-stage${isBoardFocused ? ' is-board-focused' : ''}`}>
              <div className={`puzzle-board-frame${isBoardFocused ? ' is-focused' : ''}${isPaused ? ' is-paused' : ''}`}>
                <div className="puzzle-board-viewport" ref={boardViewportRef}>
                  <div
                    className={`puzzle-board-canvas-stack${isBoardIntroActive ? ' is-intro' : ''}${isCelebratingWin ? ' is-celebrating' : ''}${isPaused ? ' is-paused' : ''}`}
                    style={canvasDisplaySize ? { width: `${canvasDisplaySize.width}px`, height: `${canvasDisplaySize.height}px` } : undefined}
                  >
                    <canvas
                      ref={canvasRef}
                      className={`puzzle-canvas${isInteractionLocked ? ' is-locked' : ''}`}
                      data-page-primary-focus="true"
                      data-tab-actionable={isPaused ? undefined : 'true'}
                      style={{
                        ...(canvasDisplaySize && { width: '100%', height: '100%' }),
                        cursor: !isInteractionLocked && activeHoverId && puzzleState && rendererRef.current?.isTileMovable(puzzleState, activeHoverId)
                          ? 'grab' : undefined,
                      }}
                      onPointerDown={e => {
                        if (!e.isPrimary || e.button !== 0) return
                        suppressClick.current = false
                        e.currentTarget.setPointerCapture(e.pointerId)
                        drag.current = { id:e.pointerId,x:e.clientX,y:e.clientY,tile:getTileIdFromCanvasEvent(e) }
                      }}
                      onPointerCancel={() => { drag.current = null; suppressClick.current = true }}
                      onPointerUp={finishDrag}
                      onClick={handleCanvasClick}
                      onFocus={() => setIsBoardFocused(true)}
                      onBlur={() => setIsBoardFocused(false)}
                      onMouseMove={handleCanvasMouseMove}
                      onMouseLeave={handleCanvasMouseLeave}
                      onKeyDown={handleCanvasKeyDown}
                      tabIndex={isPaused ? -1 : 0}
                      aria-label="Puzzlebrett. Wenn das Brett fokussiert ist, bewegen Pfeiltasten oder WASD benachbarte Kacheln in das Leerfeld."
                      aria-describedby={`${boardDescriptionId} ${boardCaptionId}`}
                      aria-roledescription="Schiebepuzzle-Brett"
                      aria-keyshortcuts={areGameAidsLocked
                        ? 'ArrowUp ArrowDown ArrowLeft ArrowRight W A S D B P R Escape'
                        : 'ArrowUp ArrowDown ArrowLeft ArrowRight W A S D B H Enter Space G M N P Control+Z Control+Y Control+Shift+Z R Escape'}
                    />
                    {puzzleState && (
                      <EmptyTileMarker
                        state={puzzleState}
                        config={config}
                        level={emptyTileLevel}
                        hoverId={activeHoverId}
                        moving={Boolean(moveAnimation)}
                      />
                    )}
                    {hintPreview && (
                      <div className="puzzle-hint-board-legend" aria-hidden="true">
                        <span><i className="is-move" /> Nächster Zug</span>
                        <span><i className="is-target" /> Zielposition</span>
                      </div>
                    )}
                    {isHeatmapOverlayVisible && !hintPreview && (
                        <div className="puzzle-heatmap-board-legend" aria-hidden="true">
                          <strong>
                            Zugpotenzial
                          </strong>
                          <span className="puzzle-heatmap-legend-dot is-improved" />
                          <span>besser</span>
                          <span className="puzzle-heatmap-legend-dot is-unchanged" />
                          <span>vorbereitend</span>
                          <span className="puzzle-heatmap-legend-dot is-worsened" />
                          <span>schlechter</span>
                        </div>
                    )}
                    <AnimatePresence initial={false}>
                      {isHeatmapOverlayVisible && moveFeedback && (
                        <div
                          key={moveFeedback.message}
                          className={`puzzle-move-feedback is-${moveFeedback.tone}`}
                          role="status"
                          aria-live="polite"
                        >
                          {moveFeedback.message}
                        </div>
                      )}
                    </AnimatePresence>
                    {puzzleState?.isSolved && !isPaused && (
                      <img className="puzzle-complete-photo" src={image} alt="" />
                    )}
                    <canvas
                      ref={celebrationCanvasRef}
                      className={`puzzle-celebration-canvas${isCelebratingWin ? ' is-visible' : ''}`}
                      style={canvasDisplaySize ? { width: '100%', height: '100%' } : undefined}
                      aria-hidden="true"
                    />
                  </div>
                  {isPaused && (
                    <PuzzlePauseOverlay
                      trainingBoard={(!challengeTarget || isMedalPractice) && !areGameAidsLocked ? puzzleState?.board : undefined}
                      cols={config.cols}
                      elapsedTime={elapsedTime}
                      onResume={resumePuzzle}
                    />
                  )}
                </div>
              </div>
              <p id={boardDescriptionId} className="visually-hidden">
                {areGameAidsLocked
                  ? 'Das Puzzlebrett ist der zentrale Spielbereich. Pfeiltasten oder WASD bewegen Kacheln und B holt den Fokus zurück auf das Brett. Im Zielmodus sind die Spielhilfen gesperrt.'
                  : 'Das Puzzlebrett ist der zentrale Spielbereich. Pfeiltasten oder WASD bewegen Kacheln, H zeigt einen Hinweis, Enter spielt den empfohlenen Zug und B holt den Fokus zurück auf das Brett.'}
              </p>
              <p id={boardCaptionId} className={'puzzle-board-caption' + (!isPaused && loadPreference('spokenBoard',false)?' readable-board':'')} aria-live="polite">
                {!isPaused && puzzleState && loadPreference('spokenBoard',false)
                  ? 'Leerfeld in Reihe ' + (puzzleState.emptyRow+1) + ', Spalte ' + (puzzleState.emptyCol+1) + '. Beweglich (Zielreihe/Zielspalte): ' +
                    puzzleState.tiles.filter(t => engineRef.current?.canMoveTile(puzzleState,t.id))
                      .map(t => (t.row+1) + '/' + (t.col+1) + ' nach ' + (Math.floor(t.correctIndex/config.cols)+1) + '/' + (t.correctIndex%config.cols+1)).join(', ')
                  : boardCaption}
              </p>
            </div>
          </div>

          <PuzzleRightPanel
            image={image}
            config={config}
            imageRatio={imageRatio}
            difficultyLabel={difficultyLabel}
            playableTileCount={playableTileCount}
            isPreviewVisible={isPreviewVisible}
            isPaused={isPaused}
            progressMetrics={progressMetrics}
            contextHint={contextHint}
            highlightedReferenceIndex={highlightedReferenceIndex}
            hintTargetIndex={hintPreview?.targetIndex ?? null}
            objectiveLabel={hintPreview?.objectiveLabel ?? null}
            objectiveDetail={hintPreview?.objectiveDetail ?? null}
            onReferenceTileHover={handleReferenceTileHover}
          />
        </div>

        <AnimatePresence initial={false}>
          {isRestartConfirmOpen && (
            <PuzzleRestartConfirmDialog
              round={{ label: `${config.rows} × ${config.cols} · ${difficultyLabel}`, moves: moveCount, elapsedTime }}
              onCancel={closeRestartConfirm}
              onConfirm={confirmRestartPuzzle}
              confirmButtonRef={restartConfirmButtonRef}
            />
          )}
        </AnimatePresence>

        {contextMenuPosition && (
          <PuzzleContextMenu
            position={contextMenuPosition}
            isSolved={puzzleState?.isSolved ?? true}
            isInteractionLocked={isInteractionLocked}
            areGameAidsLocked={areGameAidsLocked}
            isPreviewVisible={isPreviewVisible}
            isGhostPreviewVisible={isGhostPreviewVisible}
            isHeatmapOverlayVisible={isHeatmapOverlayVisible}
            onShowHint={handleShowHint}
            onSuggestedMove={handleSuggestedMove}
            onTogglePreview={togglePersistentPreviewVisibility}
            onToggleGhostPreview={toggleGhostPreviewVisibility}
            onToggleHeatmapOverlay={toggleHeatmapOverlayVisibility}
            onShowTileNumbers={handleShowTileNumbers}
            onUndo={handleUndoMove}
            onRedo={handleRedoMove}
            onOpenHelp={onOpenHelp}
            onGoToSelectionScreen={handleQuitPuzzle}
            onGoToStartScreen={handleGoToStartScreen}
            onClose={closeContextMenu}
            canUndo={moveHistory.length > 0}
            canRedo={redoHistory.length > 0}
          />
        )}
      </div>
    </div>
  )
}
























