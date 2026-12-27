import Goals from './components/Goals'
import { storeRecording, type Frame } from './components/Recording'
import { rememberWin, forgetWin, recoverWins, type PendingCompletion } from './app/pendingCompletion'
import { aiAllowed } from './app/playerProfile'
import { useSaveTitles } from './app/useSaveTitles.ts'
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { AnimatePresence } from 'motion/react'
import CommandPalette, { type CommandPaletteCommand } from './components/CommandPalette.tsx'
import AppTooltipLayer from './components/AppTooltipLayer.tsx'
import GlobalHelpOverlay from './components/GlobalHelpOverlay.tsx'
import RecoveryResumeDialog from './components/RecoveryResumeDialog.tsx'
import StatusToast, { type StatusToastPayload } from './components/StatusToast.tsx'
import ThemeSwitcher, { type ThemeSwitcherSaveStatus } from './components/ThemeSwitcher.tsx'
import WinDialog from './components/WinDialog.tsx'
import AccessibilityAnnouncerHost, { useAccessibilityAnnouncer } from './app/accessibilityAnnouncer.tsx'
import {
  clearCropDraftSessionSnapshot,
  readCropDraftSessionSnapshot,
  type CropDraftSnapshot,
  writeCropDraftSessionSnapshot,
} from './app/cropDraftSession.ts'
import { getDefaultHelpContext, getHelpView, type HelpContext } from './app/helpRegistry.ts'
import {
  clearLastSessionSnapshot,
  readLastSessionSnapshot,
  type LastSessionSnapshot,
  writeLastSessionSnapshot,
} from './app/lastSession.ts'
import {
  clearIgnoredRecoverySaveId as clearIgnoredRecoverySavePreference,
  clearRecoverySessionSnapshot,
  readIgnoredRecoverySaveId,
  readRecoverySessionSnapshot,
  writeIgnoredRecoverySaveId,
  writeRecoverySessionSnapshot,
} from './app/recoverySession.ts'
import { useCommandPaletteShortcuts } from './app/useCommandPaletteShortcuts.ts'
import { useGlobalHelpShortcuts } from './app/useGlobalHelpShortcuts.ts'
import { useGlobalPrimaryFocusShortcut } from './app/useGlobalPrimaryFocusShortcut.ts'
import { useStartScreenHero } from './app/useStartScreenHero.ts'
import { useImageThemePalette } from './app/useImageThemePalette.ts'
import { usePuzzleStats } from './app/usePuzzleStats.ts'
import { useSavedGamesCatalog } from './app/useSavedGamesCatalog.ts'
import { useSolvedGallery } from './app/useSolvedGallery.ts'
import { useImageCollections } from './app/useImageCollections.ts'
import { type AppContextMenuHandler } from './app/appContextMenu.ts'
import { useButtonOnlyTabNavigation } from './app/useButtonOnlyTabNavigation.ts'
import { discardMedalRunSave, shouldAutosavePuzzleRun } from './app/medalRunPersistence.ts'
import AnimatedScreen from './motion/AnimatedScreen.tsx'
import BusyIndicator from './motion/BusyIndicator.tsx'
import { useGlobalGlowTracking } from './motion/useGlowTracking.ts'
import {
  createCompletionPreviewImage,
  createGalleryPreviewImage,
  createPreviewImage,
  getErrorMessage,
  scrollViewportToTop,
  upsertSummary,
} from './app/appUtils.ts'
import StartScreen from './screens/StartScreen.tsx'
import {
  createDefaultCropTransform,
  exportCroppedImage,
  exportFullImage,
  getCropViewportSize,
  type CropTransform,
} from './services/CropService.ts'
import {
  createPuzzleDataBackupFile,
  deletePuzzleDataBackupFile,
  importPuzzleDataBackupFile,
} from './services/BackupService.ts'
import { fetchRandomPuzzleImageResult, type RandomImageSourceInfo } from './services/RandomImageService.ts'
import {
  createSavedGame,
  deleteAllSavedGames,
  deleteSavedGame,
  loadSavedGame,
  updateSavedGame,
} from './services/SaveService.ts'
import {
  loadSolvedGallery,
  addSolvedGalleryEntry,
  analyzeSolvedGalleryEntry,
  analyzeWinEffectImage,
  deleteSolvedGalleryEntries,
  editSolvedGalleryEntryTags,
  loadTagCategoryCatalog,
  updateSolvedGalleryTags,
} from './services/GalleryService.ts'
import {
  addImageCollectionImages,
  createImageCollection,
  deleteImageCollection,
  removeImageCollectionImages,
  updateImageCollection,
} from './services/CollectionService.ts'
import audioService from './services/AudioService.ts'
import { recordPuzzleCompletion } from './services/StatsService.ts'
import { THEME_INTENSITIES, useTheme } from './contexts/ThemeContext.tsx'
import { getMusicStyleDefinition, MUSIC_STYLE_DEFINITIONS } from './services/musicStyles.ts'
import { type UploadCommandRequest, type UploadCommandRequestAction } from './screens/upload/uploadCommandRequest.ts'
import { type GalleryReplayMode } from './screens/upload/galleryReplayRequest.ts'
import { type HistoryFilter, type UploadWorkspaceWindow } from './screens/upload/uploadUtils.ts'
import { useUploadImagePalette } from './screens/upload/uploadImagePalette.ts'
import {
  AppState,
  ChallengeMedal,
  ChallengeMode,
  ChallengeResult,
  PersistedPuzzleProgress,
  PuzzleDataBackupFile,
  PuzzleDataImportResult,
  PuzzleConfig,
  GalleryChallengeTarget,
  GalleryImageTag,
  GalleryReplaySetup,
  PuzzleAssistanceMode,
  PuzzleRunMetrics,
  RecordPuzzleCompletionPayload,
  RecordPuzzleCompletionResult,
  RecordSolvedGalleryEntryPayload,
  SavedGameSummary,
  SolvedGalleryEntry,
  TagCategoryCatalog,
  ImageThemePalette,
  ImageCollection,
  ImageCollections,
  WinStats,
} from './types/index'
import {
  deriveChallengeMedal,
  formatChallengeMedalLabel,
  getBestMedalForSeries,
  getNextChallengeMedalGoal,
  getPreviousBestChallengeMedalForMotif,
} from './utils/galleryChallenge.ts'
import { DEFAULT_PUZZLE_CONFIG, getNextDifficultyOption } from './utils/puzzleDifficulty.ts'
import {
  isGalleryReplaySetupCompatible,
} from './utils/galleryReplaySetup.ts'
import {
  createCropKey,
  getFixedMedalTarget,
  getMedalSeriesRecords,
  getMedalTargetForRun,
  isCleanRunBeatingEstimatedTarget,
} from './utils/puzzleEstimates.ts'
import { buildMedalDistribution } from './screens/upload/UploadMedalStatsUtils.ts'
import {
  buildGalleryDisplayEntries,
  getGalleryMotifKey,
  getGalleryMedalHuntStatus,
  matchesGalleryMedalHuntFilter,
  sortGalleryDisplayEntries,
} from './screens/upload/UploadGalleryDisplayUtils.ts'

const DEFAULT_CONFIG: PuzzleConfig = DEFAULT_PUZZLE_CONFIG
const MAX_DISPLAYED_SAVED_GAMES = 30
const SAVE_DEBOUNCE_MS = 3000
const START_SCREEN_MEDAL_ORDER: ChallengeMedal[] = ['bronze', 'silver', 'gold', 'diamond']

function isCleanPersistedChallengeTarget(
  target: GalleryChallengeTarget | null | undefined
): target is GalleryChallengeTarget {
  return Boolean(target && target.assistanceMode === 'clean')
}

function getRunMetricsWithDefaults(save: SavedGameSummary): PuzzleRunMetrics {
  return {
    actionMoves: save.runMetrics?.actionMoves ?? save.moves,
    undoCount: save.runMetrics?.undoCount ?? 0,
    redoCount: save.runMetrics?.redoCount ?? 0,
    hintCount: save.runMetrics?.hintCount ?? 0,
    suggestedMoveCount: save.runMetrics?.suggestedMoveCount ?? 0,
    ghostUsageCount: save.runMetrics?.ghostUsageCount ?? 0,
    ghostUsageDurationMs: save.runMetrics?.ghostUsageDurationMs ?? 0,
    ghostUsageByMode: save.runMetrics?.ghostUsageByMode,
    heatmapUsageCount: save.runMetrics?.heatmapUsageCount ?? 0,
    heatmapUsageDurationMs: save.runMetrics?.heatmapUsageDurationMs ?? 0,
    heatmapUsageByMode: save.runMetrics?.heatmapUsageByMode,
  }
}

function deriveAssistanceModeFromRunMetrics(runMetrics: PuzzleRunMetrics): PuzzleAssistanceMode {
  if (runMetrics.suggestedMoveCount > 0) return 'auto-assisted'
  if (
    runMetrics.hintCount > 0
    || (runMetrics.ghostUsageCount ?? 0) > 0
    || (runMetrics.heatmapUsageCount ?? 0) > 0
  ) return 'hinted'
  return 'clean'
}

function formatResumeChallengeGoalRequirement(label: string): string {
  return /^\d/.test(label) ? `noch ${label}` : label
}

function getSavedGameResumeChallengeDetail(save: SavedGameSummary): string | null {
  if (save.challengeTarget?.assistanceMode !== 'clean') {
    return null
  }

  const runMetrics = getRunMetricsWithDefaults(save)
  const goal = getNextChallengeMedalGoal({
    ...runMetrics,
    moves: save.moves,
    time: save.elapsedTime,
    assistanceMode: deriveAssistanceModeFromRunMetrics(runMetrics),
  }, save.challengeTarget, null)

  if (!goal.medal) {
    return null
  }

  return `${formatChallengeMedalLabel(goal.medal)} möglich - ${formatResumeChallengeGoalRequirement(goal.label)}`
}

function createReplaySetupFromProgress(progress: PersistedPuzzleProgress): GalleryReplaySetup | null {
  const startBoard = progress.puzzleState?.board
  const emptyIndex = progress.puzzleState?.emptyIndex
  if (!Array.isArray(startBoard) || typeof emptyIndex !== 'number') {
    return null
  }

  return {
    version: 1,
    startBoard: [...startBoard],
    emptyIndex,
    shuffleMoves: [...(progress.solverProgress?.shuffleMoves ?? [])],
    optimalStartMoveCount: progress.optimalStartMoveCount,
    optimalStartMoveCountKind: progress.optimalStartMoveCountKind,
    optimalStartMoveCountSolverVersion: progress.optimalStartMoveCountSolverVersion,
  }
}

const SAVE_MAX_INTERVAL_MS = 10000
const CROP_TRANSFORM_MATCH_EPSILON = 0.0001
type GlobalOverlayKind = 'help' | 'commandPalette'

function createClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function areCropTransformsEquivalent(
  left: CropTransform | null | undefined,
  right: CropTransform | null | undefined
): boolean {
  if (!left || !right) {
    return !left && !right
  }

  return Math.abs(left.zoom - right.zoom) <= CROP_TRANSFORM_MATCH_EPSILON
    && Math.abs(left.rotationDeg - right.rotationDeg) <= CROP_TRANSFORM_MATCH_EPSILON
    && Math.abs(left.offsetX - right.offsetX) <= CROP_TRANSFORM_MATCH_EPSILON
    && Math.abs(left.offsetY - right.offsetY) <= CROP_TRANSFORM_MATCH_EPSILON
}

function loadCropSourceImage(imageSrc: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const loadedImage = new Image()
    loadedImage.onload = () => resolve(loadedImage)
    loadedImage.onerror = () => reject(new Error('Bild konnte nicht für den gespeicherten Lauf vorbereitet werden.'))
    loadedImage.src = imageSrc
  })
}

async function createGalleryReplayCroppedImage(
  imageSrc: string,
  cropTransform: CropTransform,
  useFullImage: boolean
): Promise<string> {
  const loadedImage = await loadCropSourceImage(imageSrc)
  return useFullImage
    ? exportFullImage(loadedImage, cropTransform.rotationDeg)
    : exportCroppedImage(loadedImage, 1, cropTransform, getCropViewportSize(1))
}

function formatCommandTime(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) {
    return '--'
  }

  const roundedSeconds = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(roundedSeconds / 60)
  const remainingSeconds = roundedSeconds % 60
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}

function formatSaveTime(timestamp: number): string {
  return new Intl.DateTimeFormat('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(timestamp)
}

function describeResumeWindow(activeWindow: UploadWorkspaceWindow, historyFilter: HistoryFilter): string {
  switch (activeWindow) {
    case 'savedGames':
      return 'Spielstände zuletzt geöffnet.'
    case 'stats':
      return historyFilter === 'all'
        ? 'Statistik zuletzt geöffnet.'
        : `Statistik zuletzt geöffnet, Filter ${historyFilter}.`
    case 'gallery':
      return 'Galerie zuletzt geöffnet.'
    case 'collections':
      return 'Sammlungen zuletzt geöffnet.'
    case 'start':
    default:
      return 'Auswahlansicht zuletzt geöffnet.'
  }
}

function describeCropResume(snapshot: CropDraftSnapshot): string {
  if (snapshot.isRandomImage) {
    return snapshot.randomImageSource?.label
      ? `Bildzuschnitt zuletzt geöffnet, Zufallsbild von ${snapshot.randomImageSource.label}.`
      : 'Bildzuschnitt zuletzt mit einem Zufallsbild geöffnet.'
  }

  return 'Bildzuschnitt zuletzt geöffnet.'
}

function hasMeaningfulUploadResume(snapshot: LastSessionSnapshot): boolean {
  return snapshot.uploadWindow !== 'start' || snapshot.historyFilter !== 'all'
}

function useMusicMuted(): boolean {
  const subscribe = useCallback((onStoreChange: () => void) => {
    return audioService.subscribeToMusicMuted(onStoreChange)
  }, [])
  const getSnapshot = useCallback(() => audioService.getMusicMuted(), [])
  return useSyncExternalStore(subscribe, getSnapshot)
}

function useSelectedMusicStyle() {
  const subscribe = useCallback((onStoreChange: () => void) => {
    return audioService.subscribeToSelectedMusicStyle(onStoreChange)
  }, [])
  const getSnapshot = useCallback(() => audioService.getSelectedMusicStyle(), [])
  return useSyncExternalStore(subscribe, getSnapshot)
}

const loadCropScreen = () => import('./screens/CropScreen.tsx')
const loadPuzzleScreen = () => import('./screens/PuzzleScreen.tsx')

const UploadScreen = lazy(() => import('./screens/UploadScreen.tsx'))
const CropScreen = lazy(loadCropScreen)
const PuzzleScreen = lazy(loadPuzzleScreen)
const APP_CONTEXT_MENU_BLOCKERS = '.puzzle-context-menu, [aria-modal="true"], [role="dialog"], [role="alertdialog"]'

interface AppScreenFallbackProps {
  title: string
  copy: string
}

interface PersistSaveOptions {
  keepalive?: boolean
}

interface RecoveryResumePromptState {
  save: SavedGameSummary
  interruptedAt: number
}

interface UploadResumeContext {
  activeWindow: UploadWorkspaceWindow
  historyFilter: HistoryFilter
}

type StartResumeCandidate =
  | {
      kind: 'save'
      save: SavedGameSummary
      label: string
      detail: string
      medalDetail?: string | null
    }
  | {
      kind: 'crop'
      label: string
      detail: string
    }
  | {
      kind: 'upload'
      activeWindow: UploadWorkspaceWindow
      historyFilter: HistoryFilter
      label: string
      detail: string
    }

function AppScreenFallback({ title, copy, className }: AppScreenFallbackProps & { className?: string }) {
  return (
    <div className={`app-screen-fallback${className ? ` ${className}` : ''}`} role="status" aria-live="polite" aria-busy="true">
      <div className="app-screen-fallback-card">
        <BusyIndicator size="large" />
        <span className="app-screen-fallback-kicker">Ansicht wird geladen</span>
        <strong className="app-screen-fallback-title">{title}</strong>
        <p className="app-screen-fallback-copy">{copy}</p>
      </div>
    </div>
  )
}

export default function App() {
  const appRef = useRef<HTMLDivElement | null>(null)
  useGlobalGlowTracking()

  const announceAccessibility = useAccessibilityAnnouncer()
  const {
    imagePalette: themeImagePalette, mode, setImagePalette, toggleMode,
    intensity, setIntensity, emotionThemeEnabled, setEmotionThemeEnabled,
  } = useTheme()
  const isMusicMuted = useMusicMuted()
  const selectedMusicStyle = useSelectedMusicStyle()
  const [appState, setAppState] = useState<AppState>('welcome')
  const [image, setImage] = useState<string | null>(null)
  const [isRandomImage, setIsRandomImage] = useState(false)
  const [config, setConfig] = useState<PuzzleConfig>(DEFAULT_CONFIG)
  const [croppedImage, setCroppedImage] = useState<string | null>(null)
  const [savedProgress, setSavedProgress] = useState<PersistedPuzzleProgress | null>(null)
  const [currentSaveId, setCurrentSaveId] = useState<string | null>(null)
  const [completionResult, setCompletionResult] = useState<RecordPuzzleCompletionResult | null>(null)
  const [completionStatsError, setCompletionStatsError] = useState<string | null>(null)
  const [isRecordingCompletion, setIsRecordingCompletion] = useState(false)
  const pendingWin = useRef<PendingCompletion | null>(null)
  const [winStats, setWinStats] = useState<WinStats | null>(null)
  const [winEffectTags, setWinEffectTags] = useState<GalleryImageTag[]>([])
  const [winGalleryEntryId, setWinGalleryEntryId] = useState<string | null>(null)
  const [winChallengeResult, setWinChallengeResult] = useState<ChallengeResult | null>(null)
  const [winTagCategoryCatalog, setWinTagCategoryCatalog] = useState<TagCategoryCatalog | null>(null)
  const [puzzleRunKey, setPuzzleRunKey] = useState(0)
  const [quitHint, setQuitHint] = useState<string | null>(null)
  const [isFetchingRandom, setIsFetchingRandom] = useState(false)
  const [randomImageError, setRandomImageError] = useState<string | null>(null)
  const [pendingCropImageQuery, setPendingCropImageQuery] = useState<string | null>(null)
  const [randomImageSource, setRandomImageSource] = useState<RandomImageSourceInfo | null>(null)
  const [randomImageQuery, setRandomImageQuery] = useState('')
  const [activeGlobalOverlay, setActiveGlobalOverlay] = useState<GlobalOverlayKind | null>(null)
  const [helpContext, setHelpContext] = useState<HelpContext>(() => getDefaultHelpContext('welcome'))
  const [statusToast, setStatusToast] = useState<StatusToastPayload | null>(null)
  const [backgroundActivity, setBackgroundActivity] = useState({ galleryAi: 0 })
  const [hasPendingSaveChanges, setHasPendingSaveChanges] = useState(false)
  const [isSavePersisting, setIsSavePersisting] = useState(false)
  const [lastSuccessfulSaveAt, setLastSuccessfulSaveAt] = useState<number | null>(null)
  const [saveStatusError, setSaveStatusError] = useState<string | null>(null)
  const [recoveryResumePrompt, setRecoveryResumePrompt] = useState<RecoveryResumePromptState | null>(null)
  const [deferredRecoverySaveId, setDeferredRecoverySaveId] = useState<string | null>(null)
  const [ignoredRecoverySaveId, setIgnoredRecoverySaveId] = useState<string | null>(() => readIgnoredRecoverySaveId())
  const [cropDraftSnapshot, setCropDraftSnapshot] = useState<CropDraftSnapshot | null>(() => readCropDraftSessionSnapshot())
  const [replayCropTransform, setReplayCropTransform] = useState<CropTransform | null>(null)
  const [pendingGalleryReplayConfig, setPendingGalleryReplayConfig] = useState<PuzzleConfig | null>(null)
  const [pendingGalleryReplayUseFullImage, setPendingGalleryReplayUseFullImage] = useState<boolean | null>(null)
  const [pendingGalleryReplaySetup, setPendingGalleryReplaySetup] = useState<GalleryReplaySetup | null>(null)
  const [pendingGalleryChallengeTarget, setPendingGalleryChallengeTarget] = useState<GalleryChallengeTarget | null>(null)
  const [pendingGalleryChallengeMode, setPendingGalleryChallengeMode] = useState<ChallengeMode | null>(null)
  const [activeGalleryReplaySetup, setActiveGalleryReplaySetup] = useState<GalleryReplaySetup | null>(null)
  const [activeGalleryChallengeTarget, setActiveGalleryChallengeTarget] = useState<GalleryChallengeTarget | null>(null)
  const [activeGalleryChallengeMode, setActiveGalleryChallengeMode] = useState<ChallengeMode | null>(null)
  const [lastSessionSnapshot, setLastSessionSnapshot] = useState<LastSessionSnapshot | null>(() => readLastSessionSnapshot())
  const [workspaceToolbar, setWorkspaceToolbar] = useState<HTMLDivElement | null>(null)
  const hasStartHeader = workspaceToolbar !== null || appState === 'welcome'
    || (appState === 'imageLoaded' && Boolean(image))
    || (appState === 'idle' && (lastSessionSnapshot?.uploadWindow ?? 'start') === 'start')
  const [uploadCommandRequest, setUploadCommandRequest] = useState<UploadCommandRequest | null>(null)
  const wasHelpOpenRef = useRef(false)
  const uploadCommandRequestIdRef = useRef(0)
  const statusToastIdRef = useRef(0)

  const changeBackgroundActivity = useCallback((kind: keyof typeof backgroundActivity, delta: number) => {
    setBackgroundActivity((current) => ({
      ...current,
      [kind]: Math.max(0, current[kind] + delta),
    }))
  }, [])

  const {
    savedGames,
    isLoadingSavedGames,
    savedGamesError,
    setSavedGames,
    setSavedGamesError,
    refreshSavedGames,
  } = useSavedGamesCatalog()
  const saveTitles = useSaveTitles(savedGames, setSavedGames)
  const { startAutomatic } = saveTitles
  const generatingTitle = saveTitles.pending.size > 0 && !saveTitles.progress
  const {
    statsOverview,
    isLoadingStats,
    isResettingStats,
    statsError,
    setStatsOverview,
    setStatsError,
    resetStats,
  } = usePuzzleStats()
  const {
    gallery,
    isLoadingGallery,
    isResettingGallery,
    galleryError,
    setGallery,
    setGalleryError,
    refreshGallery,
    resetGallery,
  } = useSolvedGallery(appState === 'welcome' ||
    (appState === 'idle' && ['start','savedGames'].includes(lastSessionSnapshot?.uploadWindow ?? 'start')))
  useEffect(() => {
    void recoverWins().then(recovered => {
      if (recovered) {
        void refreshSavedGames(false)
        void refreshGallery(false)
        setStatsOverview(recovered.stats)
      }
    }).catch(() => setStatsError('Ausstehende Abschlüsse werden beim nächsten Start erneut gesichert.'))
  }, [refreshGallery, refreshSavedGames, setStatsError, setStatsOverview])
  const winGalleryEntry = useMemo(
    () => gallery?.entries.find((entry) => entry.id === winGalleryEntryId) ?? null,
    [gallery, winGalleryEntryId]
  )
  const {
    collections,
    isLoadingCollections,
    collectionsError,
    setCollections,
    setCollectionsError,
    refreshCollections,
  } = useImageCollections()

  const declineArchive = useRef(-1)
  const createSavePromiseRef = useRef<Promise<string> | null>(null)
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve())
  const currentSaveIdRef = useRef<string | null>(null)
  const deferredRecoverySaveIdRef = useRef<string | null>(deferredRecoverySaveId)
  const ignoredRecoverySaveIdRef = useRef<string | null>(ignoredRecoverySaveId)
  const cropDraftSnapshotRef = useRef<CropDraftSnapshot | null>(cropDraftSnapshot)
  const confirmedCropSnapshotRef = useRef<CropDraftSnapshot | null>(null)
  const lastSessionSnapshotRef = useRef<LastSessionSnapshot | null>(lastSessionSnapshot)
  const activeSessionRef = useRef(0)
  const saveDebounceTimerRef = useRef<number | null>(null)
  const pendingSaveProgressRef = useRef<PersistedPuzzleProgress | null>(null)
  const pendingSaveTargetIdRef = useRef<string | null>(null)
  const pendingSaveStartedAtRef = useRef(0)
  const ignorePuzzleProgressRef = useRef(false)
  const progressSnapshotProviderRef = useRef<(() => PersistedPuzzleProgress | null) | null>(null)
  const cropDraftPersistTimerRef = useRef<number | null>(null)
  const appContextMenuHandlerRef = useRef<AppContextMenuHandler | null>(null)
  const lastPersistedSaveAtRef = useRef(0)
  const selectedMusicStyleDefinition = useMemo(
    () => getMusicStyleDefinition(selectedMusicStyle),
    [selectedMusicStyle]
  )
  const isHelpOpen = activeGlobalOverlay === 'help'
  const isCommandPaletteOpen = activeGlobalOverlay === 'commandPalette'
  const isSaveStatusBusy = hasPendingSaveChanges || isSavePersisting
  const visibleSaveStatus = useMemo<ThemeSwitcherSaveStatus | null>(() => {
    if (appState !== 'playing') {
      return null
    }

    if (saveStatusError) {
      return {
        kind: 'error',
        label: 'Speichern fehlgeschlagen',
        detail: saveStatusError,
      }
    }

    if (isSaveStatusBusy) {
      return {
        kind: 'saving',
        label: 'Speichert...',
        detail: 'Spielstand wird automatisch gesichert.',
      }
    }

    if (lastSuccessfulSaveAt) {
      return {
        kind: 'saved',
        label: 'Gespeichert',
        detail: `Zuletzt um ${formatSaveTime(lastSuccessfulSaveAt)}`,
      }
    }

    if (currentSaveId) {
      return {
        kind: 'active',
        label: 'Spielstand aktiv',
        detail: 'Autosave bereit.',
      }
    }

    return null
  }, [appState, currentSaveId, isSaveStatusBusy, lastSuccessfulSaveAt, saveStatusError])

  const analyzedImageThemePalette = useImageThemePalette(image, croppedImage)
  const activeImageThemePalette = analyzedImageThemePalette ?? themeImagePalette
  useButtonOnlyTabNavigation(appRef)
  useGlobalPrimaryFocusShortcut({ scopeRef: appRef })
  const openHelp = useCallback(() => {
    setActiveGlobalOverlay('help')
  }, [])

  const closeHelp = useCallback(() => {
    setActiveGlobalOverlay((current) => (current === 'help' ? null : current))
  }, [])

  const openCommandPalette = useCallback(() => {
    setActiveGlobalOverlay('commandPalette')
  }, [])

  const closeCommandPalette = useCallback(() => {
    setActiveGlobalOverlay((current) => (current === 'commandPalette' ? null : current))
  }, [])

  useGlobalHelpShortcuts({
    isHelpOpen,
    onOpenHelp: openHelp,
    onCloseHelp: closeHelp,
  })
  useCommandPaletteShortcuts({
    isOpen: isCommandPaletteOpen,
    onOpen: openCommandPalette,
    onClose: closeCommandPalette,
  })

  useEffect(() => {
    audioService.activate()

    const activateAudio = () => {
      audioService.activate()
    }

    window.addEventListener('pointerdown', activateAudio, { passive: true })
    window.addEventListener('click', activateAudio, { passive: true })
    window.addEventListener('touchend', activateAudio, { passive: true })
    window.addEventListener('keydown', activateAudio)

    return () => {
      window.removeEventListener('pointerdown', activateAudio)
      window.removeEventListener('click', activateAudio)
      window.removeEventListener('touchend', activateAudio)
      window.removeEventListener('keydown', activateAudio)
    }
  }, [])

  useEffect(() => {
    if (appState !== 'playing') return
    audioService.noteGameStarted()
  }, [appState, puzzleRunKey])

  useEffect(() => {
    if (appState !== 'playing' && appState !== 'imageLoaded') return
    const effectImage = croppedImage ?? image
    if (!effectImage) return

    const sessionId = activeSessionRef.current
    const queryTag = randomImageQuery.trim()
    if (queryTag) {
      setWinEffectTags((current) => current.some((tag) => (
        tag.label.toLocaleLowerCase('de-DE') === queryTag.toLocaleLowerCase('de-DE')
      ))
        ? current
        : [{ label: queryTag, confidence: 1, source: 'manual' }, ...current])
    }

    if (!aiAllowed('effects')) return
    void createGalleryPreviewImage(effectImage)
      .then((previewImage) => analyzeWinEffectImage({ image: previewImage, config }))
      .then((result) => {
        if (activeSessionRef.current !== sessionId) return
        setWinEffectTags((current) => {
          const tagsByKey = new Map(current.map((tag) => [tag.label.toLocaleLowerCase('de-DE'), tag]))
          for (const tag of result.tags) {
            const key = tag.label.toLocaleLowerCase('de-DE')
            if (!tagsByKey.has(key)) tagsByKey.set(key, tag)
          }
          return [...tagsByKey.values()]
        })
      })
      .catch(() => {
        // Search and replay tags remain usable when early image analysis is unavailable.
      })
  }, [appState, config, croppedImage, image, randomImageQuery])

  useEffect(() => {
    if (appState === 'idle') {
      void loadCropScreen()
    }
  }, [appState])

  useEffect(() => {
    if (appState === 'imageLoaded') {
      void loadPuzzleScreen()
    }
  }, [appState])

  useEffect(() => {
    if (appState !== 'idle') {
      setHelpContext(getDefaultHelpContext(appState))
    }
  }, [appState])

  useEffect(() => {
    if (isHelpOpen && !wasHelpOpenRef.current) {
      announceAccessibility(`Hilfe geöffnet: ${getHelpView(helpContext).kicker}.`)
    }

    wasHelpOpenRef.current = isHelpOpen
  }, [announceAccessibility, helpContext, isHelpOpen])

  useEffect(() => {
    if (!isCommandPaletteOpen) {
      return
    }

    announceAccessibility('Schnellaktionen geöffnet.')
  }, [announceAccessibility, isCommandPaletteOpen])

  const startScreenHeroImage = useStartScreenHero({
    appState,
    gallery,
    savedGames,
    isLoadingGallery,
    isLoadingSavedGames,
  })

  const commitLastSessionSnapshot = useCallback((nextSnapshot: LastSessionSnapshot | null) => {
    lastSessionSnapshotRef.current = nextSnapshot
    setLastSessionSnapshot(nextSnapshot)
    if (nextSnapshot) {
      writeLastSessionSnapshot(nextSnapshot)
      return
    }

    clearLastSessionSnapshot()
  }, [])

  const showStatusToast = useCallback((message: string, title?: string) => {
    statusToastIdRef.current += 1
    setStatusToast({
      id: statusToastIdRef.current,
      title,
      message,
    })
  }, [])

  const handleDismissStatusToast = useCallback((toastId: number) => {
    setStatusToast((currentToast) => (
      currentToast?.id === toastId ? null : currentToast
    ))
  }, [])

  const rememberIgnoredRecoverySave = useCallback((saveId: string) => {
    ignoredRecoverySaveIdRef.current = saveId
    setIgnoredRecoverySaveId(saveId)
    writeIgnoredRecoverySaveId(saveId)
  }, [])

  const clearIgnoredRecoverySave = useCallback((saveId?: string | null) => {
    const currentIgnoredSaveId = ignoredRecoverySaveIdRef.current
    if (typeof saveId === 'string' && saveId.length > 0 && currentIgnoredSaveId !== saveId) {
      return
    }

    ignoredRecoverySaveIdRef.current = null
    setIgnoredRecoverySaveId(null)
    clearIgnoredRecoverySavePreference(saveId)
  }, [])

  const flushCropDraftSnapshot = useCallback(() => {
    if (cropDraftPersistTimerRef.current !== null) {
      window.clearTimeout(cropDraftPersistTimerRef.current)
      cropDraftPersistTimerRef.current = null
    }

    const currentDraft = cropDraftSnapshotRef.current
    if (currentDraft) {
      writeCropDraftSessionSnapshot(currentDraft)
      return
    }

    clearCropDraftSessionSnapshot()
  }, [])

  const commitCropDraftSnapshot = useCallback((
    nextSnapshot: CropDraftSnapshot | null,
    options?: {
      syncState?: boolean
      immediate?: boolean
    }
  ) => {
    cropDraftSnapshotRef.current = nextSnapshot

    if (options?.syncState ?? true) {
      setCropDraftSnapshot(nextSnapshot)
    }

    if (cropDraftPersistTimerRef.current !== null) {
      window.clearTimeout(cropDraftPersistTimerRef.current)
      cropDraftPersistTimerRef.current = null
    }

    if (!nextSnapshot) {
      clearCropDraftSessionSnapshot()
      return
    }

    if (options?.immediate) {
      writeCropDraftSessionSnapshot(nextSnapshot)
      return
    }

    cropDraftPersistTimerRef.current = window.setTimeout(() => {
      const latestDraft = cropDraftSnapshotRef.current
      if (latestDraft) {
        writeCropDraftSessionSnapshot(latestDraft)
      } else {
        clearCropDraftSessionSnapshot()
      }
      cropDraftPersistTimerRef.current = null
    }, 120)
  }, [])

  const clearScheduledSave = useCallback(() => {
    if (saveDebounceTimerRef.current !== null) {
      window.clearTimeout(saveDebounceTimerRef.current)
      saveDebounceTimerRef.current = null
    }
    pendingSaveProgressRef.current = null
    pendingSaveTargetIdRef.current = null
    pendingSaveStartedAtRef.current = 0
    setHasPendingSaveChanges(false)
  }, [])

  const resetCompletionFeedback = useCallback(() => {
    setCompletionResult(null)
    setCompletionStatsError(null)
    setIsRecordingCompletion(false)
  }, [])

  const releaseAppFocus = useCallback(() => {
    const activeElement = document.activeElement
    if (activeElement instanceof HTMLElement && appRef.current?.contains(activeElement)) {
      activeElement.blur()
    }
  }, [])

  const resetRunArtifacts = useCallback(() => {
    currentSaveIdRef.current = null
    setCurrentSaveId(null)
    setSavedProgress(null)
    setWinStats(null)
    setWinEffectTags([])
    setWinGalleryEntryId(null)
    setWinChallengeResult(null)
    setRandomImageError(null)
    resetCompletionFeedback()
  }, [resetCompletionFeedback])

  const clearGalleryChallengeState = useCallback(() => {
    setPendingGalleryReplayConfig(null)
    setPendingGalleryReplayUseFullImage(null)
    setPendingGalleryReplaySetup(null)
    setPendingGalleryChallengeTarget(null)
    setPendingGalleryChallengeMode(null)
    setActiveGalleryReplaySetup(null)
    setActiveGalleryChallengeTarget(null)
    setActiveGalleryChallengeMode(null)
  }, [])

  const restartPuzzleRun = useCallback(() => {
    setPuzzleRunKey((prev) => prev + 1)
  }, [])

  useEffect(() => {
    deferredRecoverySaveIdRef.current = deferredRecoverySaveId
  }, [deferredRecoverySaveId])

  useEffect(() => {
    ignoredRecoverySaveIdRef.current = ignoredRecoverySaveId
  }, [ignoredRecoverySaveId])

  useEffect(() => {
    const persistCropDraftOnHide = () => {
      flushCropDraftSnapshot()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushCropDraftSnapshot()
      }
    }

    window.addEventListener('pagehide', persistCropDraftOnHide)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('pagehide', persistCropDraftOnHide)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [flushCropDraftSnapshot])

  const buildCropDraftSnapshot = useCallback((overrides?: Partial<{
    image: string
    config: PuzzleConfig
    isRandomImage: boolean
    randomImageSource: RandomImageSourceInfo | null
    randomImageQuery: string
    transform: CropDraftSnapshot['transform']
    useFullImage: boolean
  }>): CropDraftSnapshot | null => {
    const nextImage = overrides?.image ?? image
    if (!nextImage) {
      return null
    }

    const currentDraft = cropDraftSnapshotRef.current
    return {
      version: 1,
      updatedAt: Date.now(),
      image: nextImage,
      config: overrides?.config ?? config,
      isRandomImage: overrides?.isRandomImage ?? isRandomImage,
      randomImageSource: overrides?.randomImageSource ?? randomImageSource,
      randomImageQuery: overrides?.randomImageQuery ?? randomImageQuery,
      transform: overrides?.transform ?? currentDraft?.transform ?? createDefaultCropTransform(),
      useFullImage: overrides?.useFullImage ?? currentDraft?.useFullImage ?? false,
    }
  }, [config, image, isRandomImage, randomImageQuery, randomImageSource])

  useEffect(() => {
    if (appState !== 'playing' || !currentSaveId) {
      return
    }

    const currentSnapshot = lastSessionSnapshotRef.current
    commitLastSessionSnapshot(writeLastSessionSnapshot({
      target: 'save',
      saveId: currentSaveId,
      uploadWindow: currentSnapshot?.uploadWindow ?? 'start',
      historyFilter: currentSnapshot?.historyFilter ?? 'all',
    }))
  }, [appState, commitLastSessionSnapshot, currentSaveId])

  useEffect(() => {
    if (appState !== 'imageLoaded') {
      return
    }

    const nextCropDraft = buildCropDraftSnapshot()
    if (nextCropDraft) {
      commitCropDraftSnapshot(nextCropDraft, {
        syncState: cropDraftSnapshotRef.current === null,
      })
    }

    const currentSnapshot = lastSessionSnapshotRef.current
    commitLastSessionSnapshot(writeLastSessionSnapshot({
      target: 'crop',
      saveId: null,
      uploadWindow: currentSnapshot?.uploadWindow ?? 'start',
      historyFilter: currentSnapshot?.historyFilter ?? 'all',
    }))
  }, [appState, buildCropDraftSnapshot, commitCropDraftSnapshot, commitLastSessionSnapshot])

  useEffect(() => {
    if (isLoadingSavedGames) {
      return
    }

    const currentSnapshot = lastSessionSnapshotRef.current
    if (!currentSnapshot?.saveId) {
      return
    }

    if (savedGames.some((entry) => entry.id === currentSnapshot.saveId)) {
      return
    }

    if (currentSnapshot.target === 'upload') {
      commitLastSessionSnapshot(writeLastSessionSnapshot({
        target: 'upload',
        saveId: null,
        uploadWindow: currentSnapshot.uploadWindow,
        historyFilter: currentSnapshot.historyFilter,
      }))
      return
    }

    if (hasMeaningfulUploadResume(currentSnapshot)) {
      commitLastSessionSnapshot(writeLastSessionSnapshot({
        target: 'upload',
        saveId: null,
        uploadWindow: currentSnapshot.uploadWindow,
        historyFilter: currentSnapshot.historyFilter,
      }))
      return
    }

    commitLastSessionSnapshot(null)
  }, [commitLastSessionSnapshot, isLoadingSavedGames, savedGames])

  useEffect(() => {
    if (appState !== 'playing' || !currentSaveId) {
      return
    }

    if (deferredRecoverySaveIdRef.current === currentSaveId) {
      setDeferredRecoverySaveId(null)
    }
    clearIgnoredRecoverySave(currentSaveId)
    writeRecoverySessionSnapshot(currentSaveId)
  }, [appState, clearIgnoredRecoverySave, currentSaveId, savedProgress?.elapsedTime, savedProgress?.moveCount])

  useEffect(() => {
    if (appState === 'playing' || isLoadingSavedGames || recoveryResumePrompt) {
      return
    }

    const recoverySnapshot = readRecoverySessionSnapshot()
    if (!recoverySnapshot) {
      return
    }

    if (deferredRecoverySaveIdRef.current === recoverySnapshot.saveId) {
      return
    }

    if (ignoredRecoverySaveIdRef.current === recoverySnapshot.saveId) {
      return
    }

    const matchingSave = savedGames.find((entry) => entry.id === recoverySnapshot.saveId)
    if (!matchingSave) {
      clearRecoverySessionSnapshot()
      clearIgnoredRecoverySavePreference(recoverySnapshot.saveId)
      return
    }

    setRecoveryResumePrompt({
      save: matchingSave,
      interruptedAt: recoverySnapshot.interruptedAt,
    })
    announceAccessibility('Unterbrochene Runde gefunden. Wiederherstellen ist möglich.')
  }, [
    announceAccessibility,
    appState,
    isLoadingSavedGames,
    recoveryResumePrompt,
    savedGames,
  ])

  useEffect(() => {
    return () => {
      flushCropDraftSnapshot()
      clearScheduledSave()
    }
  }, [clearScheduledSave, flushCropDraftSnapshot])

  useEffect(() => {
    if (appState !== 'idle') return

    const frameId = window.requestAnimationFrame(() => {
      scrollViewportToTop()
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [appState])

  useEffect(() => {
    releaseAppFocus()

    let nestedFrameId: number | null = null
    let timeoutId: number | null = null
    const frameId = window.requestAnimationFrame(() => {
      scrollViewportToTop()
      nestedFrameId = window.requestAnimationFrame(() => {
        scrollViewportToTop()
      })

      timeoutId = window.setTimeout(() => {
        scrollViewportToTop()
      }, 0)
    })

    return () => {
      window.cancelAnimationFrame(frameId)
      if (nestedFrameId !== null) {
        window.cancelAnimationFrame(nestedFrameId)
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId)
      }
    }
  }, [appState, releaseAppFocus])

  const beginSession = useCallback(() => {
    activeSessionRef.current += 1
    clearRecoverySessionSnapshot()
    createSavePromiseRef.current = null
    lastPersistedSaveAtRef.current = 0
    setHasPendingSaveChanges(false)
    setIsSavePersisting(false)
    setLastSuccessfulSaveAt(null)
    setSaveStatusError(null)
    setRecoveryResumePrompt(null)
    clearScheduledSave()
    return activeSessionRef.current
  }, [clearScheduledSave])

  const handleUploadSessionContextChange = useCallback((context: UploadResumeContext) => {
    const currentSnapshot = lastSessionSnapshotRef.current
    commitLastSessionSnapshot(writeLastSessionSnapshot({
      target: 'upload',
      saveId: currentSnapshot?.saveId ?? null,
      uploadWindow: context.activeWindow,
      historyFilter: context.historyFilter,
    }))
  }, [commitLastSessionSnapshot])

  const handleCropSessionDraftChange = useCallback((draft: {
    transform: CropDraftSnapshot['transform']
    useFullImage: boolean
  }) => {
    const nextCropDraft = buildCropDraftSnapshot({
      transform: draft.transform,
      useFullImage: draft.useFullImage,
    })
    if (!nextCropDraft) {
      return
    }

    commitCropDraftSnapshot(nextCropDraft, {
      syncState: false,
    })
  }, [buildCropDraftSnapshot, commitCropDraftSnapshot])

  const clearDeletedSaveFromLastSession = useCallback((deletedSaveId: string | null) => {
    const currentSnapshot = lastSessionSnapshotRef.current
    if (!currentSnapshot) {
      return
    }

    if (deletedSaveId !== null && currentSnapshot.saveId !== deletedSaveId) {
      return
    }

    if (currentSnapshot.target === 'upload' || hasMeaningfulUploadResume(currentSnapshot)) {
      commitLastSessionSnapshot(writeLastSessionSnapshot({
        target: 'upload',
        saveId: null,
        uploadWindow: currentSnapshot.uploadWindow,
        historyFilter: currentSnapshot.historyFilter,
      }))
      return
    }

    commitLastSessionSnapshot(null)
  }, [commitLastSessionSnapshot])

  const enqueueSaveTask = useCallback((task: () => Promise<void>) => {
    const queuedTask = saveQueueRef.current.then(task).catch((error) => {
      setSavedGamesError(`Spielstand konnte nicht gespeichert werden: ${getErrorMessage(error)}`)
    })
    saveQueueRef.current = queuedTask
    return queuedTask
  }, [setSavedGamesError])

  const ensureSaveId = useCallback(
    async (
      progress: PersistedPuzzleProgress,
      sessionId: number,
      options: PersistSaveOptions = {}
    ): Promise<string> => {
      if (currentSaveIdRef.current) return currentSaveIdRef.current

      const pendingCreation = createSavePromiseRef.current
      if (pendingCreation) return pendingCreation

      if (!image || !croppedImage) {
        throw new Error('Es gibt kein aktives Bild zum Speichern.')
      }

      const creationPromise = (async () => {
        const previewImage = await createPreviewImage(croppedImage)
        if (activeSessionRef.current === sessionId) {
          lastPersistedSaveAtRef.current = Date.now()
        }
        const oldest = savedGames.length >= MAX_DISPLAYED_SAVED_GAMES ? savedGames.filter(s => !s.pinned).pop() : null
        if (savedGames.length >= MAX_DISPLAYED_SAVED_GAMES && (!oldest || declineArchive.current === sessionId || !window.confirm(
          'Alle 30 Plätze sind belegt. Ein lokales Backup erstellen und „' + oldest.name + '“ ersetzen? Die älteste von drei Sicherungen kann entfallen.'
        ))) {
          declineArchive.current=sessionId
          throw Error('Kein freier Speicherplatz. Die neue Runde ist noch nicht gespeichert.')
        }
        const created = await createSavedGame({
          archiveId: oldest?.id,
          image,
          croppedImage,
          previewImage,
          config,
          progress,
          imageTheme: activeImageThemePalette,
        }, {
          keepalive: options.keepalive,
        })

        setSavedGames((prev) => upsertSummary(prev.filter(s => s.id !== oldest?.id), created).slice(0, MAX_DISPLAYED_SAVED_GAMES))
        if (aiAllowed('titles') && created.titleSource !== 'reused') void startAutomatic(created.id)

        if (activeSessionRef.current === sessionId) {
          // Beim Schließen kann der nächste React-Effekt bereits ausfallen.
          writeRecoverySessionSnapshot(created.id)
          currentSaveIdRef.current = created.id
          setCurrentSaveId(created.id)
        }

        return created.id
      })()

      createSavePromiseRef.current = creationPromise
      try {
        return await creationPromise
      } finally {
        if (createSavePromiseRef.current === creationPromise) {
          createSavePromiseRef.current = null
        }
      }
    },
    [activeImageThemePalette, config, croppedImage, image, setSavedGames, startAutomatic, savedGames]
  )

  const persistSaveProgress = useCallback(
    async (
      progress: PersistedPuzzleProgress,
      sessionId: number,
      options: PersistSaveOptions = {},
      targetSaveId: string | null = null
    ): Promise<void> => {
      const existingSaveId = targetSaveId ?? currentSaveIdRef.current
      if (!existingSaveId) {
        await ensureSaveId(progress, sessionId, options)
        return
      }

      try {
        if (activeSessionRef.current === sessionId) {
          lastPersistedSaveAtRef.current = Date.now()
        }
        const updated = await updateSavedGame(existingSaveId, { progress }, {
          keepalive: options.keepalive,
        })
        setSavedGames((prev) => upsertSummary(prev, updated).slice(0, MAX_DISPLAYED_SAVED_GAMES))
        if (
          activeSessionRef.current === sessionId
        ) {
          currentSaveIdRef.current = existingSaveId
          setCurrentSaveId(existingSaveId)
          setSaveStatusError(null)
        }
      } catch (error) {
        // If the save was deleted between scheduling and execution, skip silently
        if (!targetSaveId && currentSaveIdRef.current !== existingSaveId) return
        throw error
      }
    },
    [ensureSaveId, setSavedGames]
  )

  const flushPendingSave = useCallback(
    (
      sessionId: number,
      options: PersistSaveOptions = {}
    ): Promise<void> => {
      const latestProgress = pendingSaveProgressRef.current
      const targetSaveId = pendingSaveTargetIdRef.current
      if (saveDebounceTimerRef.current !== null) {
        window.clearTimeout(saveDebounceTimerRef.current)
        saveDebounceTimerRef.current = null
      }
      pendingSaveProgressRef.current = null
      pendingSaveTargetIdRef.current = null
      pendingSaveStartedAtRef.current = 0

      if (!shouldAutosavePuzzleRun(activeGalleryChallengeTarget, activeGalleryChallengeMode)) {
        setHasPendingSaveChanges(false)
        return Promise.resolve()
      }

      if (!latestProgress) {
        setHasPendingSaveChanges(false)
        return Promise.resolve()
      }

      return enqueueSaveTask(async () => {
        if (activeSessionRef.current !== sessionId) {
          return
        }

        setIsSavePersisting(true)
        setSaveStatusError(null)

        try {
          await persistSaveProgress(latestProgress, sessionId, options, targetSaveId)
          if (activeSessionRef.current === sessionId) {
            setLastSuccessfulSaveAt(Date.now())
            setSaveStatusError(null)
          }
        } catch (error) {
          if (activeSessionRef.current === sessionId) {
            pendingSaveProgressRef.current = latestProgress
            pendingSaveTargetIdRef.current = targetSaveId
            if (pendingSaveStartedAtRef.current === 0) {
              pendingSaveStartedAtRef.current = Date.now()
            }
            setHasPendingSaveChanges(true)
            setSaveStatusError(getErrorMessage(error))
          }
          throw error
        } finally {
          if (activeSessionRef.current === sessionId) {
            setIsSavePersisting(false)
            setHasPendingSaveChanges(pendingSaveProgressRef.current !== null)
          }
        }
      })
    },
    [activeGalleryChallengeMode, activeGalleryChallengeTarget, enqueueSaveTask, persistSaveProgress]
  )

  const discardActiveMedalRunSave = useCallback(async (): Promise<boolean> => {
    clearScheduledSave()
    await saveQueueRef.current

    const saveId = currentSaveIdRef.current
    currentSaveIdRef.current = null
    setCurrentSaveId(null)
    setSavedProgress(null)
    clearRecoverySessionSnapshot()
    setDeferredRecoverySaveId(null)

    if (!saveId) {
      return true
    }

    const discardResult = await discardMedalRunSave(saveId, deleteSavedGame)
    if (discardResult.ok) {
      setSavedGames((prev) => prev.filter((entry) => entry.id !== saveId))
      clearDeletedSaveFromLastSession(saveId)
      clearIgnoredRecoverySave(saveId)
      setSavedGamesError(null)
      return true
    }

    currentSaveIdRef.current = saveId
    setCurrentSaveId(saveId)
    setSavedGamesError(`Medaillenlauf konnte nicht verworfen werden: ${getErrorMessage(discardResult.error)}`)
    return false
  }, [
    clearDeletedSaveFromLastSession,
    clearIgnoredRecoverySave,
    clearScheduledSave,
    setSavedGames,
    setSavedGamesError,
  ])

  const prepareToLeavePlayingRun = useCallback(async (options: PersistSaveOptions = {}): Promise<boolean> => {
    if (appState !== 'playing') {
      return true
    }

    if (!shouldAutosavePuzzleRun(activeGalleryChallengeTarget, activeGalleryChallengeMode)) {
      return discardActiveMedalRunSave()
    }

    const latestProgressSnapshot = progressSnapshotProviderRef.current?.() ?? null
    if (latestProgressSnapshot) {
      pendingSaveProgressRef.current = latestProgressSnapshot
      pendingSaveTargetIdRef.current = currentSaveIdRef.current
      if (pendingSaveStartedAtRef.current === 0) {
        pendingSaveStartedAtRef.current = Date.now()
      }
      setSavedProgress(latestProgressSnapshot)
      setHasPendingSaveChanges(true)
    }

    await flushPendingSave(activeSessionRef.current, {
      keepalive: options.keepalive,
    })
    await saveQueueRef.current
    return true
  }, [activeGalleryChallengeMode, activeGalleryChallengeTarget, appState, discardActiveMedalRunSave, flushPendingSave])

  const handleRestoreCropSession = useCallback(async () => {
    const snapshot = cropDraftSnapshotRef.current ?? cropDraftSnapshot
    if (!snapshot) {
      return
    }

    if (!await prepareToLeavePlayingRun()) return

    releaseAppFocus()
    scrollViewportToTop()
    beginSession()
    audioService.stopTransientEffects()
    resetRunArtifacts()
    clearGalleryChallengeState()
    setQuitHint(null)
    commitCropDraftSnapshot(snapshot, {
      immediate: true,
    })
    confirmedCropSnapshotRef.current = null
    setReplayCropTransform(null)
    setConfig(snapshot.config)
    setImagePalette(null)
    setImage(snapshot.image)
    setIsRandomImage(snapshot.isRandomImage)
    setRandomImageSource(snapshot.randomImageSource)
    setRandomImageQuery(snapshot.randomImageQuery)
    setCroppedImage(null)
    setAppState('imageLoaded')
  }, [
    beginSession,
    clearGalleryChallengeState,
    commitCropDraftSnapshot,
    cropDraftSnapshot,
    prepareToLeavePlayingRun,
    releaseAppFocus,
    resetRunArtifacts,
    setImagePalette,
  ])

  const scheduleSaveProgress = useCallback(
    (progress: PersistedPuzzleProgress, sessionId: number) => {
      const now = Date.now()
      pendingSaveProgressRef.current = progress
      pendingSaveTargetIdRef.current = currentSaveIdRef.current
      if (pendingSaveStartedAtRef.current === 0) {
        pendingSaveStartedAtRef.current = now
      }

      if (saveDebounceTimerRef.current !== null) {
        window.clearTimeout(saveDebounceTimerRef.current)
      }

      const idleSaveAt = now + SAVE_DEBOUNCE_MS
      const earliestAllowedSaveAt = lastPersistedSaveAtRef.current + SAVE_MAX_INTERVAL_MS
      const forcedSaveAt = pendingSaveStartedAtRef.current + SAVE_MAX_INTERVAL_MS
      const targetSaveAt = Math.min(Math.max(idleSaveAt, earliestAllowedSaveAt), forcedSaveAt)
      // Den ersten Stand nach der Initialisierung sofort anlegen. Nur Updates bündeln.
      const needsInitialSave = !currentSaveIdRef.current && !createSavePromiseRef.current && !lastPersistedSaveAtRef.current
      const delay = needsInitialSave ? 0 : Math.max(0, targetSaveAt - now)

      saveDebounceTimerRef.current = window.setTimeout(() => {
        saveDebounceTimerRef.current = null
        void flushPendingSave(sessionId)
      }, delay)
    },
    [flushPendingSave]
  )

  const registerProgressSnapshotProvider = useCallback((provider: (() => PersistedPuzzleProgress | null) | null) => {
    progressSnapshotProviderRef.current = provider
  }, [])

  useEffect(() => {
    const flushSaveOnHide = () => {
      if (appState !== 'playing') {
        return
      }

      void flushPendingSave(activeSessionRef.current, {
        keepalive: currentSaveIdRef.current !== null,
      })
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushSaveOnHide()
      }
    }

    window.addEventListener('pagehide', flushSaveOnHide)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('pagehide', flushSaveOnHide)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [appState, flushPendingSave])

  const handleImageLoaded = useCallback((
    imgSrc: string,
    isRandom = false,
    source: RandomImageSourceInfo | null = null,
    query = ''
  ) => {
    const nextRandomImageQuery = isRandom ? query.trim() : ''
    const initialCropDraft = writeCropDraftSessionSnapshot({
      image: imgSrc,
      config,
      isRandomImage: isRandom,
      randomImageSource: isRandom ? source : null,
      randomImageQuery: nextRandomImageQuery,
      transform: createDefaultCropTransform(),
      useFullImage: false,
    })

    beginSession()
    resetRunArtifacts()
    clearGalleryChallengeState()
    commitCropDraftSnapshot(initialCropDraft, {
      immediate: true,
    })
    confirmedCropSnapshotRef.current = null
    setReplayCropTransform(null)
    setImagePalette(null)
    setImage(imgSrc)
    setIsRandomImage(isRandom)
    setRandomImageSource(isRandom ? source : null)
    setRandomImageQuery(nextRandomImageQuery)
    setPendingCropImageQuery(null)
    setIsFetchingRandom(false)
    setRandomImageError(null)
    setCroppedImage(null)
    setUploadCommandRequest(null)
    setAppState('imageLoaded')
  }, [beginSession, clearGalleryChallengeState, commitCropDraftSnapshot, config, resetRunArtifacts, setImagePalette])

  const handleLoadSavedGame = useCallback(async (saveId: string): Promise<void> => {
    try {
      const loaded = await loadSavedGame(saveId)
      beginSession()
      restartPuzzleRun()
      clearGalleryChallengeState()
      commitCropDraftSnapshot(null, {
        immediate: true,
      })
      confirmedCropSnapshotRef.current = null
      setReplayCropTransform(null)
      setDeferredRecoverySaveId(null)
      clearIgnoredRecoverySave(saveId)

      currentSaveIdRef.current = loaded.id
      setCurrentSaveId(loaded.id)
      setImagePalette(loaded.imageTheme ?? null)
      setImage(loaded.image)
      setCroppedImage(loaded.croppedImage)
      setConfig(loaded.config)
      setSavedProgress({
        ...loaded.progress,
        isPaused: true,
      })
      setActiveGalleryChallengeTarget(
        isCleanPersistedChallengeTarget(loaded.progress.challengeTarget)
          ? loaded.progress.challengeTarget
          : null
      )
      setActiveGalleryChallengeMode(
        isCleanPersistedChallengeTarget(loaded.progress.challengeTarget)
          ? loaded.progress.challengeMode ?? (loaded.progress.challengeTarget.synthetic ? 'soft' : 'medal')
          : null
      )
      setIsRandomImage(false)
      setRandomImageSource(null)
      setRandomImageQuery('')
      setWinStats(null)
      setRandomImageError(null)
      resetCompletionFeedback()
      setUploadCommandRequest(null)
      ignorePuzzleProgressRef.current = false
      setAppState('playing')
      setSavedGamesError(null)
    } catch (error) {
      setSavedGamesError(`Spielstand konnte nicht geladen werden: ${getErrorMessage(error)}`)
    }
  }, [beginSession, clearGalleryChallengeState, clearIgnoredRecoverySave, commitCropDraftSnapshot, resetCompletionFeedback, restartPuzzleRun, setImagePalette, setSavedGamesError])

  const handleDismissRecoveryResumePrompt = useCallback(() => {
    setDeferredRecoverySaveId(recoveryResumePrompt?.save.id ?? null)
    setRecoveryResumePrompt(null)
  }, [recoveryResumePrompt])

  const handleDeclineRecoveryResumePrompt = useCallback(() => {
    const declinedSaveId = recoveryResumePrompt?.save.id ?? null

    clearRecoverySessionSnapshot()
    if (declinedSaveId) {
      rememberIgnoredRecoverySave(declinedSaveId)
    }
    setDeferredRecoverySaveId(null)

    const currentSnapshot = lastSessionSnapshotRef.current
    if (declinedSaveId && currentSnapshot?.saveId === declinedSaveId) {
      if (hasMeaningfulUploadResume(currentSnapshot)) {
        commitLastSessionSnapshot(writeLastSessionSnapshot({
          target: 'upload',
          saveId: null,
          uploadWindow: currentSnapshot.uploadWindow,
          historyFilter: currentSnapshot.historyFilter,
        }))
      } else {
        commitLastSessionSnapshot(null)
      }
    }

    setRecoveryResumePrompt(null)
    showStatusToast('Nicht fortgesetzt. Der Spielstand bleibt unter Spielstände erhalten.', 'Spielstand behalten')
  }, [commitLastSessionSnapshot, recoveryResumePrompt, rememberIgnoredRecoverySave, showStatusToast])

  const handleResumeRecoveredSave = useCallback(async () => {
    if (!recoveryResumePrompt) {
      return
    }

    clearRecoverySessionSnapshot()
    clearIgnoredRecoverySave(recoveryResumePrompt.save.id)
    setDeferredRecoverySaveId(null)
    setRecoveryResumePrompt(null)
    await handleLoadSavedGame(recoveryResumePrompt.save.id)
  }, [clearIgnoredRecoverySave, handleLoadSavedGame, recoveryResumePrompt])

  const handleDeleteSavedGame = async (saveId: string): Promise<void> => {
    try {
      await deleteSavedGame(saveId)
      setSavedGames((prev) => prev.filter((entry) => entry.id !== saveId))
      clearDeletedSaveFromLastSession(saveId)
      clearIgnoredRecoverySave(saveId)

      if (currentSaveIdRef.current === saveId) {
        currentSaveIdRef.current = null
        setCurrentSaveId(null)
      }

      setSavedGamesError(null)
    } catch (error) {
      setSavedGamesError(`Spielstand konnte nicht gelöscht werden: ${getErrorMessage(error)}`)
    }
  }

  const handleDeleteAllSavedGames = async (): Promise<void> => {
    try {
      await deleteAllSavedGames()
      currentSaveIdRef.current = null
      setCurrentSaveId(null)
      setSavedProgress(null)
      setSavedGames([])
      clearDeletedSaveFromLastSession(null)
      clearIgnoredRecoverySave()
      setSavedGamesError(null)
    } catch (error) {
      setSavedGamesError(`Spielstände konnten nicht gelöscht werden: ${getErrorMessage(error)}`)
    }
  }

  const handleResetStats = async (): Promise<void> => {
    try {
      await resetStats()
      setCompletionResult(null)
      setCompletionStatsError(null)
    } catch {
      // Hook already exposes the error state.
    }
  }

  const handleResetGallery = async (): Promise<void> => {
    try {
      await resetGallery()
      setGalleryError(null)
      await refreshCollections(false)
    } catch {
      // Hook already exposes the error state.
    }
  }

  const handleDeleteGalleryEntries = useCallback(async (entryIds: string[]): Promise<void> => {
    if (entryIds.length === 0) return

    try {
      const nextGallery = await deleteSolvedGalleryEntries(entryIds)
      setGallery(nextGallery)
      setGalleryError(null)
      await refreshCollections(false)
    } catch (error) {
      setGalleryError(`Galerie-Bild konnte nicht gelöscht werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [refreshCollections, setGallery, setGalleryError])

  const handleUpdateGalleryTags = useCallback(async (
    action: 'rename' | 'remove',
    sourceLabel: string,
    targetLabel?: string
  ): Promise<void> => {
    try {
      const nextGallery = await updateSolvedGalleryTags({ action, sourceLabel, targetLabel })
      setGallery(nextGallery)
      setGalleryError(null)
    } catch (error) {
      setGalleryError(`Galerie-Tags konnten nicht aktualisiert werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setGallery, setGalleryError])

  const handleEditGalleryEntryTags = useCallback(async (
    entryIds: string[],
    add: string[] = [],
    remove: string[] = []
  ): Promise<void> => {
    try {
      const nextGallery = await editSolvedGalleryEntryTags({ entryIds, add, remove })
      setGallery(nextGallery)
      setGalleryError(null)
    } catch (error) {
      setGalleryError(`Manuelle Galerie-Tags konnten nicht aktualisiert werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setGallery, setGalleryError])

  const handleRetryGalleryTagging = useCallback(async (entryId: string): Promise<void> => {
    try {
      const result = await analyzeSolvedGalleryEntry(entryId)
      setGallery(result.gallery)
      setGalleryError(null)
    } catch (error) {
      setGalleryError(`KI-Tags konnten nicht erneut erstellt werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setGallery, setGalleryError])

  const handleCreateImageCollection = useCallback(async (
    name: string,
    imageIds: string[],
    description?: string
  ): Promise<ImageCollections> => {
    try {
      const nextCollections = await createImageCollection({ name, description, imageIds })
      setCollections(nextCollections)
      setCollectionsError(null)
      return nextCollections
    } catch (error) {
      setCollectionsError(`Sammlung konnte nicht erstellt werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setCollections, setCollectionsError])

  const handleUpdateImageCollection = useCallback(async (
    collectionId: string,
    updates: Pick<ImageCollection, 'name'> & Partial<Pick<ImageCollection, 'description'>>
  ): Promise<ImageCollections> => {
    try {
      const nextCollections = await updateImageCollection(collectionId, updates)
      setCollections(nextCollections)
      setCollectionsError(null)
      return nextCollections
    } catch (error) {
      setCollectionsError(`Sammlung konnte nicht aktualisiert werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setCollections, setCollectionsError])

  const handleDeleteImageCollection = useCallback(async (collectionId: string): Promise<ImageCollections> => {
    try {
      const nextCollections = await deleteImageCollection(collectionId)
      setCollections(nextCollections)
      setCollectionsError(null)
      return nextCollections
    } catch (error) {
      setCollectionsError(`Sammlung konnte nicht gelöscht werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setCollections, setCollectionsError])

  const handleAddImageCollectionImages = useCallback(async (
    collectionId: string,
    imageIds: string[]
  ): Promise<ImageCollections> => {
    try {
      const nextCollections = await addImageCollectionImages(collectionId, { imageIds })
      setCollections(nextCollections)
      setCollectionsError(null)
      return nextCollections
    } catch (error) {
      setCollectionsError(`Bild konnte nicht zur Sammlung hinzugefügt werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setCollections, setCollectionsError])

  const handleRemoveImageCollectionImages = useCallback(async (
    collectionId: string,
    imageIds: string[]
  ): Promise<ImageCollections> => {
    try {
      const nextCollections = await removeImageCollectionImages(collectionId, { imageIds })
      setCollections(nextCollections)
      setCollectionsError(null)
      return nextCollections
    } catch (error) {
      setCollectionsError(`Bild konnte nicht aus der Sammlung entfernt werden: ${getErrorMessage(error)}`)
      throw error
    }
  }, [setCollections, setCollectionsError])

  const handleCreateBackupFile = useCallback(async (): Promise<PuzzleDataBackupFile> => {
    return createPuzzleDataBackupFile()
  }, [])

  const handleImportBackupFile = useCallback(async (fileName: string): Promise<PuzzleDataImportResult> => {
    const result = await importPuzzleDataBackupFile(fileName)

    beginSession()
    resetRunArtifacts()
    commitCropDraftSnapshot(null, {
      immediate: true,
    })
    confirmedCropSnapshotRef.current = null
    setDeferredRecoverySaveId(null)
    setImage(null)
    setIsRandomImage(false)
    setRandomImageSource(null)
    setRandomImageQuery('')
    setCroppedImage(null)
    setSavedGames(result.savedGames)
    setSavedGamesError(null)
    setStatsOverview(result.stats)
    setStatsError(null)
    setGallery(result.gallery)
    setGalleryError(null)
    setCollections(result.collections)
    setCollectionsError(null)
    setAppState('idle')

    return result
  }, [
    beginSession,
    commitCropDraftSnapshot,
    resetRunArtifacts,
    setGallery,
    setGalleryError,
    setCollections,
    setCollectionsError,
    setSavedGames,
    setSavedGamesError,
    setStatsError,
    setStatsOverview,
  ])

  const handleDeleteBackupFile = useCallback(async (fileName: string): Promise<void> => {
    await deletePuzzleDataBackupFile(fileName)
  }, [])

  const handleConfigChange = useCallback((rows: number, cols: number) => {
    const nextConfig = { rows, cols }
    setConfig(nextConfig)

    if (
      pendingGalleryReplaySetup
      && (
        !isGalleryReplaySetupCompatible(pendingGalleryReplaySetup, nextConfig)
        || pendingGalleryReplayConfig?.rows !== nextConfig.rows
        || pendingGalleryReplayConfig?.cols !== nextConfig.cols
      )
    ) {
      clearGalleryChallengeState()
    }

    if (appState !== 'imageLoaded') {
      return
    }

    const nextCropDraft = buildCropDraftSnapshot({
      config: nextConfig,
    })
    if (nextCropDraft) {
      commitCropDraftSnapshot(nextCropDraft, {
        syncState: false,
      })
    }
  }, [
    appState,
    buildCropDraftSnapshot,
    clearGalleryChallengeState,
    commitCropDraftSnapshot,
    pendingGalleryReplayConfig,
    pendingGalleryReplaySetup,
  ])

  const handleEnterApp = useCallback(() => {
    releaseAppFocus()
    scrollViewportToTop()
    setQuitHint(null)
    setUploadCommandRequest(null)
    audioService.activate()
    setAppState('idle')
  }, [releaseAppFocus])

  const handleQuitApp = useCallback(async () => {
    setQuitHint(null)
    if (!await prepareToLeavePlayingRun({
      keepalive: currentSaveIdRef.current !== null,
    })) return

    window.close()

    window.setTimeout(() => {
      if (!window.closed) {
        setQuitHint('Der Browser blockiert das automatische Beenden. Bitte schließe das Tab oder Fenster manuell.')
      }
    }, 180)
  }, [prepareToLeavePlayingRun])

  const handleCropConfirmed = (croppedSrc: string, confirmedCropDraft?: {
    transform: CropDraftSnapshot['transform']
    useFullImage: boolean
  }) => {
    const preparedWinEffectTags = winEffectTags
    const completedCropSnapshot = confirmedCropDraft
      ? buildCropDraftSnapshot(confirmedCropDraft)
      : cropDraftSnapshotRef.current
    const canStartGalleryChallenge = Boolean(
      pendingGalleryReplaySetup
      && pendingGalleryChallengeTarget
      && isCleanPersistedChallengeTarget(pendingGalleryChallengeTarget)
      && isGalleryReplaySetupCompatible(pendingGalleryReplaySetup, config)
      && pendingGalleryReplayConfig?.rows === config.rows
      && pendingGalleryReplayConfig?.cols === config.cols
      && (completedCropSnapshot?.useFullImage ?? false) === pendingGalleryReplayUseFullImage
      && areCropTransformsEquivalent(completedCropSnapshot?.transform ?? null, replayCropTransform)
    )

    confirmedCropSnapshotRef.current = completedCropSnapshot
    beginSession()
    resetRunArtifacts()
    setWinEffectTags(preparedWinEffectTags)
    commitCropDraftSnapshot(null, {
      immediate: true,
    })
    setCroppedImage(croppedSrc)
    setActiveGalleryReplaySetup(canStartGalleryChallenge ? pendingGalleryReplaySetup : null)
    setActiveGalleryChallengeTarget(canStartGalleryChallenge ? pendingGalleryChallengeTarget : null)
    setActiveGalleryChallengeMode(canStartGalleryChallenge ? pendingGalleryChallengeMode ?? 'medal' : null)
    setPendingGalleryReplayConfig(null)
    setPendingGalleryReplayUseFullImage(null)
    setPendingGalleryReplaySetup(null)
    setPendingGalleryChallengeTarget(null)
    setPendingGalleryChallengeMode(null)
    restartPuzzleRun()
    ignorePuzzleProgressRef.current = false
    setAppState('playing')
  }

  const handleProgressChange = useCallback(
    (progress: PersistedPuzzleProgress | null) => {
      if (ignorePuzzleProgressRef.current) {
        return
      }

      if (
        progress
        && progress.moveCount === 0
        && !activeGalleryChallengeTarget
        && !activeGalleryChallengeMode
        && !activeGalleryReplaySetup
        && !currentSaveIdRef.current
      ) {
        const replaySetup = createReplaySetupFromProgress(progress)
        const completedCropSnapshot = confirmedCropSnapshotRef.current ?? cropDraftSnapshotRef.current
        const motifKey = completedCropSnapshot?.image ?? image ?? croppedImage ?? ''
        if (
          replaySetup
          && motifKey
          && isGalleryReplaySetupCompatible(replaySetup, config)
        ) {
          const target = getFixedMedalTarget({
            config,
            motifKey,
            cropKey: createCropKey({
              cropTransform: completedCropSnapshot?.transform ?? null,
              useFullImage: completedCropSnapshot?.useFullImage ?? false,
            }),
            replaySetup,
            medalCrop: {
              cropTransform: completedCropSnapshot?.transform ?? null,
              useFullImage: completedCropSnapshot?.useFullImage ?? false,
            },
            galleryEntries: gallery?.entries ?? [],
          })
          setActiveGalleryChallengeTarget(target)
          setActiveGalleryChallengeMode('medal')
          progress = { ...progress, challengeTarget: target, challengeMode: 'medal' }
        }
      }
      setSavedProgress(progress)
      if (!progress || !shouldAutosavePuzzleRun(activeGalleryChallengeTarget, activeGalleryChallengeMode)) {
        clearScheduledSave()
        return
      }

      setSaveStatusError(null)
      setHasPendingSaveChanges(true)
      const sessionId = activeSessionRef.current
      scheduleSaveProgress(progress, sessionId)
    },
    [
      activeGalleryChallengeMode,
      activeGalleryChallengeTarget,
      activeGalleryReplaySetup,
      clearScheduledSave,
      config,
      croppedImage,
      gallery,
      image,
      scheduleSaveProgress,
    ]
  )

  const createCompletionPayload = useCallback(
    async (stats: WinStats, completedConfig: PuzzleConfig): Promise<RecordPuzzleCompletionPayload> => ({
      config: completedConfig,
      moves: stats.moves,
      time: stats.time,
      actionMoves: stats.actionMoves,
      undoCount: stats.undoCount,
      redoCount: stats.redoCount,
      hintCount: stats.hintCount,
      suggestedMoveCount: stats.suggestedMoveCount,
      ghostUsageCount: stats.ghostUsageCount,
      ghostUsageDurationMs: stats.ghostUsageDurationMs,
      ghostUsageByMode: stats.ghostUsageByMode,
      heatmapUsageCount: stats.heatmapUsageCount,
      heatmapUsageDurationMs: stats.heatmapUsageDurationMs,
      heatmapUsageByMode: stats.heatmapUsageByMode,
      previewImage: croppedImage ? await createCompletionPreviewImage(croppedImage).catch(()=>null) : null,
    }),
    [croppedImage]
  )

  const createGalleryEntryPayload = useCallback(
    async (
      stats: WinStats,
      completedConfig: PuzzleConfig,
      challengeResult: ChallengeResult | null = null
    ): Promise<RecordSolvedGalleryEntryPayload> => {
      const completedCropSnapshot = confirmedCropSnapshotRef.current ?? cropDraftSnapshotRef.current
      const medalCrop = challengeResult?.estimatedTarget?.medalCrop

      return {
        id: createClientId('gallery'),
        config: completedConfig,
        moves: stats.moves,
        time: stats.time,
        actionMoves: stats.actionMoves,
        assistanceMode: stats.assistanceMode,
        hasDetailedProfile: true,
        previewImage: croppedImage ? await createGalleryPreviewImage(croppedImage).catch(()=>null) : null,
        sourceImage: completedCropSnapshot?.image ?? image ?? croppedImage ?? null,
        cropTransform: medalCrop ? medalCrop.cropTransform : completedCropSnapshot?.transform ?? null,
        useFullImage: medalCrop?.useFullImage ?? completedCropSnapshot?.useFullImage ?? false,
        replaySetup: stats.replaySetup,
        imageTheme: activeImageThemePalette,
        ...(challengeResult
          ? {
              challengeTargetId: challengeResult.targetId,
              ...(challengeResult.mode === 'medal' && challengeResult.medal
                ? { challengeMedal: challengeResult.medal }
                : {}),
              ...(challengeResult.estimatedTarget
                ? { estimatedChallengeTarget: challengeResult.estimatedTarget }
                : {}),
              ...(challengeResult.mode === 'medal'
                ? { challengeRunKind: 'medal' as const }
                : challengeResult.mode === 'qualification'
                  ? { challengeRunKind: 'qualification' as const }
                  : {}),
              ...(challengeResult.qualificationResult
                ? { qualificationResult: challengeResult.qualificationResult }
                : {}),
            }
          : {}),
      }
    },
    [activeImageThemePalette, croppedImage, image]
  )

  const scheduleGalleryAiAnalysis = useCallback((entryId: string, sessionId: number) => {
    if (!aiAllowed('tags')) return
    changeBackgroundActivity('galleryAi', 1)
    void analyzeSolvedGalleryEntry(entryId)
      .then((result) => {
        if (activeSessionRef.current !== sessionId) {
          // Fallback: If session changed, we still want to ensure the UI has the latest tags from the background task
          void refreshGallery(false)
          return
        }

        setGallery(result.gallery)
        setGalleryError(null)
      })
      .catch((error) => {
        if (activeSessionRef.current !== sessionId) {
          return
        }

        setGalleryError(`KI-Tags konnten nicht erstellt werden: ${getErrorMessage(error)}`)
      })
      .finally(() => {
        changeBackgroundActivity('galleryAi', -1)
      })
  }, [changeBackgroundActivity, refreshGallery, setGallery, setGalleryError])

  const handleWin = useCallback(
    (stats: WinStats, frames?: Frame[]) => {
      const completedConfig = { rows: config.rows, cols: config.cols }
      const completedSaveId = currentSaveIdRef.current
      const forecastMedal = activeGalleryChallengeTarget
        ? deriveChallengeMedal(stats, activeGalleryChallengeTarget)
        : null
      const createsTemplate =
        Boolean(
          activeGalleryChallengeTarget
          && activeGalleryChallengeTarget.synthetic
          && activeGalleryChallengeTarget.medalRulesVersion !== 2
          && (activeGalleryChallengeMode === 'soft' || activeGalleryChallengeMode === 'qualification')
          && isCleanRunBeatingEstimatedTarget(stats, activeGalleryChallengeTarget)
        )
      const challengeResult: ChallengeResult | null = activeGalleryChallengeTarget
        ? activeGalleryChallengeMode === 'medal'
          ? {
              targetId: activeGalleryChallengeTarget.entryId,
              medal: forecastMedal,
              previousBestMedal: activeGalleryChallengeTarget.medalRulesVersion === 2
                ? getBestMedalForSeries(gallery?.entries ?? [], activeGalleryChallengeTarget.entryId)
                : getPreviousBestChallengeMedalForMotif(gallery?.entries ?? [], activeGalleryChallengeTarget.entryId),
              ...(activeGalleryChallengeTarget.medalRulesVersion === 2 && {
                estimatedTarget: activeGalleryChallengeTarget,
                previousRecords: getMedalSeriesRecords(gallery?.entries ?? [], activeGalleryChallengeTarget.entryId),
              }),
              mode: 'medal',
            }
          : {
              targetId: activeGalleryChallengeTarget.entryId,
              medal: null,
              previousBestMedal: null,
              mode: activeGalleryChallengeMode ?? (activeGalleryChallengeTarget.synthetic ? 'soft' : 'qualification'),
              qualificationResult: createsTemplate
                ? 'created-template'
                : activeGalleryChallengeMode === 'qualification'
                  ? 'failed'
                  : null,
              estimatedTarget: activeGalleryChallengeTarget.synthetic ? activeGalleryChallengeTarget : null,
            }
        : null
      const sessionId = beginSession()

      currentSaveIdRef.current = null
      setCurrentSaveId(null)
      setSavedProgress(null)
      pendingWin.current = null
      setWinStats(stats)
      setWinChallengeResult(challengeResult)
      setCompletionResult(null)
      setCompletionStatsError(null)
      setIsRecordingCompletion(true)
      setAppState('solved')
      void loadTagCategoryCatalog()
        .then(setWinTagCategoryCatalog)
        .catch(() => setWinTagCategoryCatalog(null))

      void (async () => {
        try {
          const [completionPayload, galleryPayload] = await Promise.all([
            createCompletionPayload(stats, completedConfig),
            createGalleryEntryPayload(stats, completedConfig, challengeResult),
          ])
          const id = galleryPayload.id!
          if (frames?.length) storeRecording(id,frames)
          galleryPayload.completedAt = new Date().toISOString()
          completionPayload.id = id
          completionPayload.completedAt = galleryPayload.completedAt
          const pending: PendingCompletion = { id, stats: completionPayload, gallery: galleryPayload, saveId: completedSaveId ?? null }
          pendingWin.current = pending
          await rememberWin(pending).catch(() => undefined)
          if (activeSessionRef.current === sessionId) {
            setWinGalleryEntryId(galleryPayload.id ?? null)
          }

          const [statsOutcome, galleryOutcome] = await Promise.allSettled([
            recordPuzzleCompletion(completionPayload),
            addSolvedGalleryEntry(galleryPayload),
          ])

          if (statsOutcome.status === 'fulfilled') {
            setStatsOverview(statsOutcome.value.stats)
            setStatsError(null)

            if (activeSessionRef.current === sessionId) {
              setCompletionResult(statsOutcome.value)
            }
          } else if (activeSessionRef.current === sessionId) {
            setCompletionStatsError(
              `Bestzeiten konnten nicht aktualisiert werden: ${getErrorMessage(statsOutcome.reason)}`
            )
          }

          let gallerySaved = galleryOutcome.status === 'fulfilled'
          if (galleryOutcome.status === 'fulfilled') {
            setGallery(galleryOutcome.value)
            setGalleryError(null)
            if (galleryPayload.id) {
              scheduleGalleryAiAnalysis(galleryPayload.id, sessionId)
            }
          } else {
            // Silent retry: transient failures should not permanently lose the gallery entry
            try {
              const retryResult = await addSolvedGalleryEntry(galleryPayload)
              gallerySaved = true
              setGallery(retryResult)
              setGalleryError(null)
              if (galleryPayload.id) {
                scheduleGalleryAiAnalysis(galleryPayload.id, sessionId)
              }
            } catch (retryError) {
              setGalleryError(`Galerie konnte nicht aktualisiert werden: ${getErrorMessage(retryError)}`)
            }
          }

          pending.hasStats = statsOutcome.status === 'fulfilled'
          pending.hasGallery = gallerySaved
          if (!gallerySaved || !pending.hasStats) await rememberWin(pending).catch(()=>undefined)
          if (!gallerySaved || statsOutcome.status !== 'fulfilled') {
            if (activeSessionRef.current === sessionId) setCompletionStatsError('Abschluss noch nicht vollständig gespeichert. Bitte erneut versuchen.')
            return
          }
          if (completedSaveId) {
            try {
              await deleteSavedGame(completedSaveId)
              setSavedGames((prev) => prev.filter((entry) => entry.id !== completedSaveId))
              clearDeletedSaveFromLastSession(completedSaveId)
            } catch (error) {
              setSavedGamesError(
                `Spielstand konnte nach dem Sieg nicht entfernt werden: ${getErrorMessage(error)}`
              )
              return
            }
          }
          await forgetWin(id).catch(() => undefined)
        } catch (error) {
          setCompletionStatsError(getErrorMessage(error))
        } finally {
          if (activeSessionRef.current === sessionId) {
            setIsRecordingCompletion(false)
          }
        }
      })()
    },
    [
      beginSession,
      activeGalleryChallengeMode,
      activeGalleryChallengeTarget,
      gallery,
      config,
      createCompletionPayload,
      createGalleryEntryPayload,
      setGallery,
      setGalleryError,
      setSavedGames,
      setSavedGamesError,
      setStatsError,
      setStatsOverview,
      scheduleGalleryAiAnalysis,
      clearDeletedSaveFromLastSession,
    ]
  )

  const handleRetryStats = useCallback(() => {
    if (!winStats) return

    setCompletionResult(null)
    setCompletionStatsError(null)
    setIsRecordingCompletion(true)

    const retryConfig = { rows: config.rows, cols: config.cols }
    const sessionId = activeSessionRef.current

    void (async () => {
      try {
        const pending = pendingWin.current
        const result = await recordPuzzleCompletion(pending?.stats ?? await createCompletionPayload(winStats, retryConfig))
        if (pending) {
          if (!pending.hasGallery) setGallery(await addSolvedGalleryEntry(pending.gallery))
          if (pending.saveId) {
            await deleteSavedGame(pending.saveId)
            setSavedGames(prev => prev.filter(s => s.id !== pending.saveId))
            clearDeletedSaveFromLastSession(pending.saveId)
          }
          await forgetWin(pending.id).catch(() => undefined)
          setGalleryError(null)
        }

        setStatsOverview(result.stats)
        setStatsError(null)

        if (activeSessionRef.current === sessionId) {
          setCompletionResult(result)
        }
      } catch (error) {
        if (activeSessionRef.current === sessionId) {
          setCompletionStatsError(
            `Bestzeiten konnten nicht aktualisiert werden: ${getErrorMessage(error)}`
          )
        }
      } finally {
        if (activeSessionRef.current === sessionId) {
          setIsRecordingCompletion(false)
        }
      }
    })()
  }, [config, createCompletionPayload, setStatsError, setStatsOverview, winStats, setGallery, setSavedGames, clearDeletedSaveFromLastSession, setGalleryError])

  const handleFetchRandomImage = useCallback(async (query?: string, signal?: AbortSignal) => {
    const cancel = () => { setIsFetchingRandom(false); setPendingCropImageQuery(null) }
    signal?.addEventListener('abort',cancel,{once:true})
    const searchQuery = typeof query === 'string' ? query.trim() : ''

    setRandomImageError(null)
    setIsFetchingRandom(true)
    setRandomImageQuery(searchQuery)
    setPendingCropImageQuery(searchQuery || null)

    try {
      const randomImage = await fetchRandomPuzzleImageResult(searchQuery || undefined,signal)
      if (signal?.aborted) return
      handleImageLoaded(randomImage.imageSrc, true, randomImage.source, searchQuery)
    } catch (error) {
      if (signal?.aborted) return
      setRandomImageError(`${searchQuery ? `Bildsuche für "${searchQuery}"` : 'Zufälliges Bild'} konnte nicht geladen werden: ${getErrorMessage(error)}`)
      setPendingCropImageQuery(null)
    } finally {
      signal?.removeEventListener('abort',cancel)
      if (!signal?.aborted) setIsFetchingRandom(false)
    }
  }, [handleImageLoaded])

  const handleReplayGalleryEntry = useCallback(async (entry: SolvedGalleryEntry, mode: GalleryReplayMode = 'motif') => {
    let source = gallery
    if (source?.overview) {
      try {
        source = await loadSolvedGallery()
        const original = source.entries.find(e=>e.id===entry.id)
        if (!original) throw Error('Motiv nicht mehr vorhanden.')
        entry = original
        setGallery(source)
      } catch(error) { setGalleryError(getErrorMessage(error)); return }
    }
    const replayImage = entry.sourceImage ?? entry.previewImage
    if (!replayImage) {
      setGalleryError('Dieses Galerie-Bild kann nicht erneut gespielt werden, weil kein Bild gespeichert ist.')
      return
    }

    const replayTransform = entry.cropTransform ?? createDefaultCropTransform()
    const replaySetup = isGalleryReplaySetupCompatible(entry.replaySetup, entry.config)
      ? entry.replaySetup
      : null
    const medalTarget = replaySetup && mode !== 'practice' && mode !== 'motif'
      ? getMedalTargetForRun(entry, source?.entries ?? [])
      : null

    if ((mode === 'run' || mode === 'practice' || mode === 'qualification') && replaySetup) {
      scrollViewportToTop()
      const sessionId = beginSession()
      resetRunArtifacts()
      clearGalleryChallengeState()
      setGalleryError(null)

      void (async () => {
        try {
          const directCroppedImage = await createGalleryReplayCroppedImage(
            replayImage,
            replayTransform,
            entry.useFullImage ?? false
          )
          if (activeSessionRef.current !== sessionId) {
            return
          }

          confirmedCropSnapshotRef.current = {
            version: 1,
            updatedAt: Date.now(),
            image: replayImage,
            config: entry.config,
            isRandomImage: false,
            randomImageSource: null,
            randomImageQuery: '',
            transform: replayTransform,
            useFullImage: entry.useFullImage ?? false,
          }
          commitCropDraftSnapshot(null, {
            immediate: true,
          })
          setReplayCropTransform(null)
          setPendingGalleryReplayConfig(null)
          setPendingGalleryReplayUseFullImage(null)
          setPendingGalleryReplaySetup(null)
          setPendingGalleryChallengeTarget(null)
          setPendingGalleryChallengeMode(null)
          setActiveGalleryReplaySetup(replaySetup)
          setActiveGalleryChallengeTarget(medalTarget)
          setActiveGalleryChallengeMode(medalTarget ? 'medal' : null)
          setWinEffectTags(entry.tags ?? [])
          setConfig(entry.config)
          setImagePalette(entry.imageTheme ?? null)
          setImage(replayImage)
          setCroppedImage(directCroppedImage)
          setIsRandomImage(false)
          setRandomImageSource(null)
          setRandomImageQuery('')
          restartPuzzleRun()
          setUploadCommandRequest(null)
          ignorePuzzleProgressRef.current = false
          setAppState('playing')
        } catch (error) {
          if (activeSessionRef.current === sessionId) {
            setGalleryError(`Gespeicherter Lauf konnte nicht gestartet werden: ${getErrorMessage(error)}`)
            clearGalleryChallengeState()
          }
        }
      })()
      return
    }

    scrollViewportToTop()
    beginSession()
    resetRunArtifacts()
    if (mode === 'motif') {
      clearGalleryChallengeState()
    }
    commitCropDraftSnapshot(writeCropDraftSessionSnapshot({
      image: replayImage,
      config: entry.config,
      isRandomImage: false,
      randomImageSource: null,
      randomImageQuery: '',
      transform: mode === 'run' ? replayTransform : createDefaultCropTransform(),
      useFullImage: mode === 'run' ? (entry.useFullImage ?? false) : false,
    }), {
      immediate: true,
    })
    confirmedCropSnapshotRef.current = null
    setReplayCropTransform(mode === 'run' ? (entry.cropTransform ?? null) : null)
    setPendingGalleryReplayConfig(mode === 'run' ? entry.config : null)
    setPendingGalleryReplayUseFullImage(mode === 'run' ? (entry.useFullImage ?? false) : null)
    setPendingGalleryReplaySetup(mode === 'run' ? replaySetup : null)
    setPendingGalleryChallengeTarget(medalTarget)
    setPendingGalleryChallengeMode(medalTarget ? 'medal' : null)
    setActiveGalleryReplaySetup(null)
    setActiveGalleryChallengeTarget(null)
    setActiveGalleryChallengeMode(null)
    setWinEffectTags(entry.tags ?? [])
    setConfig(entry.config)
    setImagePalette(entry.imageTheme ?? null)
    setImage(replayImage)
    setCroppedImage(null)
    setIsRandomImage(false)
    setRandomImageSource(null)
    setRandomImageQuery('')
    setGalleryError(null)
    setUploadCommandRequest(null)
    setAppState('imageLoaded')
  }, [
    beginSession,
    clearGalleryChallengeState,
    commitCropDraftSnapshot,
    gallery,
    setGallery,
    resetRunArtifacts,
    restartPuzzleRun,
    setImagePalette,
    setGalleryError,
  ])

  const navigateToTopLevelScreen = useCallback(async (targetState: AppState) => {
    if (!await prepareToLeavePlayingRun()) return

    releaseAppFocus()
    scrollViewportToTop()
    ignorePuzzleProgressRef.current = true
    beginSession()
    audioService.stopTransientEffects()
    resetRunArtifacts()
    clearGalleryChallengeState()
    setQuitHint(null)
    confirmedCropSnapshotRef.current = null
    setReplayCropTransform(null)
    setImage(null)
    setIsRandomImage(false)
    setRandomImageSource(null)
    setRandomImageQuery('')
    setCroppedImage(null)
    setAppState(targetState)
    void refreshSavedGames(false)
  }, [beginSession, clearGalleryChallengeState, prepareToLeavePlayingRun, refreshSavedGames, releaseAppFocus, resetRunArtifacts])

  const handleReset = useCallback(() => {
    navigateToTopLevelScreen('idle')
  }, [navigateToTopLevelScreen])

  const handleGoToStartScreen = useCallback(() => {
    navigateToTopLevelScreen('welcome')
  }, [navigateToTopLevelScreen])

  const issueUploadCommand = useCallback((request: Omit<UploadCommandRequest, 'id'>) => {
    uploadCommandRequestIdRef.current += 1
    setUploadCommandRequest({
      id: uploadCommandRequestIdRef.current,
      ...request,
    })
  }, [])

  const handleOpenUploadSurface = useCallback(async (
    request: UploadCommandRequestAction | Omit<UploadCommandRequest, 'id'>
  ) => {
    const commandRequest = typeof request === 'string' ? { action: request } : request

    if (appState === 'welcome') {
      handleEnterApp()
      issueUploadCommand(commandRequest)
      return
    }

    if (appState !== 'idle') {
      await navigateToTopLevelScreen('idle')
    }

    issueUploadCommand(commandRequest)
  }, [appState, handleEnterApp, issueUploadCommand, navigateToTopLevelScreen])

  const handleGoToSelectionScreen = useCallback(() => {
    void handleOpenUploadSurface('focus-start')
  }, [handleOpenUploadSurface])

  const handleRestoreUploadSession = useCallback(async (
    activeWindow: UploadWorkspaceWindow,
    historyFilter: HistoryFilter
  ) => {
    if (appState === 'welcome') {
      handleEnterApp()
      issueUploadCommand({
        action: 'restore-session',
        window: activeWindow,
        historyFilter,
      })
      return
    }

    if (appState !== 'idle') {
      await navigateToTopLevelScreen('idle')
    }

    issueUploadCommand({
      action: 'restore-session',
      window: activeWindow,
      historyFilter,
    })
  }, [appState, handleEnterApp, issueUploadCommand, navigateToTopLevelScreen])

  const handleOpenCropScreen = useCallback(async () => {
    if (!image) {
      return
    }

    if (!await prepareToLeavePlayingRun()) return

    releaseAppFocus()
    scrollViewportToTop()
    beginSession()
    audioService.stopTransientEffects()
    resetRunArtifacts()
    clearGalleryChallengeState()
    setQuitHint(null)
    commitCropDraftSnapshot(writeCropDraftSessionSnapshot({
      image,
      config,
      isRandomImage,
      randomImageSource,
      randomImageQuery,
      transform: createDefaultCropTransform(),
      useFullImage: false,
    }), {
      immediate: true,
    })
    confirmedCropSnapshotRef.current = null
    setReplayCropTransform(null)
    setCroppedImage(null)
    setAppState('imageLoaded')
  }, [
    beginSession,
    clearGalleryChallengeState,
    commitCropDraftSnapshot,
    config,
    image,
    isRandomImage,
    randomImageQuery,
    randomImageSource,
    prepareToLeavePlayingRun,
    releaseAppFocus,
    resetRunArtifacts,
  ])

  const latestSavedGame = useMemo(() => (
    savedGames.reduce<typeof savedGames[number] | null>((latest, entry) => {
      if (entry.id === ignoredRecoverySaveId) {
        return latest
      }

      if (!latest) {
        return entry
      }

      return Date.parse(entry.updatedAt) > Date.parse(latest.updatedAt) ? entry : latest
    }, null)
  ), [ignoredRecoverySaveId, savedGames])

  const startResumeCandidate = useMemo<StartResumeCandidate | null>(() => {
    if (recoveryResumePrompt) {
      return null
    }

    const snapshot = lastSessionSnapshot
    const resumeSave = snapshot?.saveId
      ? savedGames.find((entry) => entry.id === snapshot.saveId) ?? null
      : null
    const isResumeSaveIgnored = resumeSave?.id === ignoredRecoverySaveId

    if (snapshot?.target === 'save' && resumeSave && !isResumeSaveIgnored) {
      return {
        kind: 'save',
        save: resumeSave,
        label: 'Letzte Sitzung fortsetzen',
        detail: `${resumeSave.name} - ${resumeSave.config.rows}x${resumeSave.config.cols} - ${formatCommandTime(resumeSave.elapsedTime)}`,
        medalDetail: getSavedGameResumeChallengeDetail(resumeSave),
      }
    }

    if (snapshot?.target === 'crop' && cropDraftSnapshot) {
      return {
        kind: 'crop',
        label: 'Letzte Sitzung fortsetzen',
        detail: describeCropResume(cropDraftSnapshot),
      }
    }

    if (snapshot?.target === 'upload') {
      return {
        kind: 'upload',
        activeWindow: snapshot.uploadWindow,
        historyFilter: snapshot.historyFilter,
        label: 'Letzte Sitzung fortsetzen',
        detail: describeResumeWindow(snapshot.uploadWindow, snapshot.historyFilter),
      }
    }

    if (snapshot?.target === 'save' && hasMeaningfulUploadResume(snapshot)) {
      return {
        kind: 'upload',
        activeWindow: snapshot.uploadWindow,
        historyFilter: snapshot.historyFilter,
        label: 'Letzte Sitzung fortsetzen',
        detail: describeResumeWindow(snapshot.uploadWindow, snapshot.historyFilter),
      }
    }

    if (snapshot?.target === 'crop' && hasMeaningfulUploadResume(snapshot)) {
      return {
        kind: 'upload',
        activeWindow: snapshot.uploadWindow,
        historyFilter: snapshot.historyFilter,
        label: 'Letzte Sitzung fortsetzen',
        detail: describeResumeWindow(snapshot.uploadWindow, snapshot.historyFilter),
      }
    }

    if (latestSavedGame) {
      return {
        kind: 'save',
        save: latestSavedGame,
        label: 'Letzte Sitzung fortsetzen',
        detail: `${latestSavedGame.name} - ${latestSavedGame.config.rows}x${latestSavedGame.config.cols} - ${formatCommandTime(latestSavedGame.elapsedTime)}`,
        medalDetail: getSavedGameResumeChallengeDetail(latestSavedGame),
      }
    }

    return null
  }, [cropDraftSnapshot, ignoredRecoverySaveId, lastSessionSnapshot, latestSavedGame, recoveryResumePrompt, savedGames])

  const latestGalleryEntry = useMemo(() => (
    gallery?.entries.reduce<SolvedGalleryEntry | null>((latest, entry) => {
      if (!latest) {
        return entry
      }

      return Date.parse(entry.completedAt) > Date.parse(latest.completedAt) ? entry : latest
    }, null) ?? null
  ), [gallery])

  const startScreenMedalCounts = useMemo(() => {
    const distribution = buildMedalDistribution(gallery?.entries ?? [])
    const countsByMedal = new Map(distribution.map((item) => [item.key, item.value]))

    return START_SCREEN_MEDAL_ORDER.map((medal) => ({
      medal,
      count: countsByMedal.get(medal) ?? 0,
    }))
  }, [gallery])

  const startScreenMedalHuntAction = useMemo(() => {
    const entries = gallery?.entries ?? []
    if (entries.length === 0) return null

    const upgradeCandidates = sortGalleryDisplayEntries(
      buildGalleryDisplayEntries(entries, {
        difficultyFilter: 'all',
        assistanceFilter: 'all',
      }).filter((entry) => matchesGalleryMedalHuntFilter(entry, 'upgradeable')),
      'upgrade-potential'
    )
    const candidate = upgradeCandidates[0]
    if (!candidate) return null

    const status = getGalleryMedalHuntStatus(candidate)
    if (!status.nextMedal) return null

    const targetMedal = status.nextMedal
    const countsByNextMedal = new Map<ChallengeMedal, number>()
    upgradeCandidates.forEach((entry) => {
      const nextMedal = getGalleryMedalHuntStatus(entry).nextMedal
      if (!nextMedal) return
      countsByNextMedal.set(nextMedal, (countsByNextMedal.get(nextMedal) ?? 0) + 1)
    })
    const totalCount = upgradeCandidates.length

    return {
      medal: targetMedal,
      label: `${totalCount} ${totalCount === 1 ? 'upgradefähiges Motiv' : 'upgradefähige Motive'}`,
      detail: `Beste Chance: ${formatChallengeMedalLabel(targetMedal)}, sortiert nach Nähe zum nächsten Ziel.`,
      medalCounts: START_SCREEN_MEDAL_ORDER.map((medal) => ({
        medal,
        count: countsByNextMedal.get(medal) ?? 0,
      })).filter((item) => item.count > 0),
    }
  }, [gallery])

  const handleResumeLastSession = useCallback(async () => {
    if (!startResumeCandidate) {
      return
    }

    audioService.activate()

    if (startResumeCandidate.kind === 'save') {
      if (!await prepareToLeavePlayingRun()) return

      await handleLoadSavedGame(startResumeCandidate.save.id)
      return
    }

    if (startResumeCandidate.kind === 'crop') {
      await handleRestoreCropSession()
      return
    }

    await handleRestoreUploadSession(startResumeCandidate.activeWindow, startResumeCandidate.historyFilter)
  }, [handleLoadSavedGame, handleRestoreCropSession, handleRestoreUploadSession, prepareToLeavePlayingRun, startResumeCandidate])

  const handleContinueLatestSavedGame = useCallback(async () => {
    if (!latestSavedGame) {
      return
    }

    if (!await prepareToLeavePlayingRun()) return

    await handleLoadSavedGame(latestSavedGame.id)
  }, [handleLoadSavedGame, latestSavedGame, prepareToLeavePlayingRun])

  const handleReplayLatestGalleryEntry = useCallback(async () => {
    if (!latestGalleryEntry) {
      return
    }

    if (!await prepareToLeavePlayingRun()) return

    handleReplayGalleryEntry(latestGalleryEntry)
  }, [handleReplayGalleryEntry, latestGalleryEntry, prepareToLeavePlayingRun])

  const handleOpenStartScreenMedalFilter = useCallback((medal: ChallengeMedal) => {
    void handleOpenUploadSurface({
      action: 'open-gallery',
      medalFilter: medal,
    })
  }, [handleOpenUploadSurface])

  const handleOpenStartScreenMedalHunt = useCallback(() => {
    void handleOpenUploadSurface('open-medal-hunt')
  }, [handleOpenUploadSurface])

  const latestPlayedPaletteCandidate = useMemo<{
    palette: ImageThemePalette | null
    source: string | null
  }>(() => {
    const latestSaveTime = latestSavedGame ? Date.parse(latestSavedGame.updatedAt) : Number.NEGATIVE_INFINITY
    const latestGalleryTime = latestGalleryEntry ? Date.parse(latestGalleryEntry.completedAt) : Number.NEGATIVE_INFINITY

    if (latestSavedGame && latestSaveTime >= latestGalleryTime) {
      return {
        palette: latestSavedGame.imageTheme ?? null,
        source: latestSavedGame.previewImage,
      }
    }

    if (latestGalleryEntry) {
      return {
        palette: latestGalleryEntry.imageTheme ?? null,
        source: latestGalleryEntry.previewImage ?? latestGalleryEntry.sourceImage,
      }
    }

    return {
      palette: null,
      source: null,
    }
  }, [latestGalleryEntry, latestSavedGame])
  const startScreenPaletteCandidate = startScreenHeroImage
    ? { palette: null, source: startScreenHeroImage }
    : latestPlayedPaletteCandidate
  const globalOverlayPaletteCandidate = useMemo<{
    palette: ImageThemePalette | null
    source: string | null
  }>(() => {
    if (appState === 'welcome' && startScreenHeroImage) {
      return { palette: null, source: startScreenHeroImage }
    }

    if (analyzedImageThemePalette) {
      return {
        palette: analyzedImageThemePalette,
        source: croppedImage ?? image,
      }
    }

    if (latestPlayedPaletteCandidate.palette || latestPlayedPaletteCandidate.source) {
      return latestPlayedPaletteCandidate
    }

    if (themeImagePalette?.source !== 'fallback') {
      return {
        palette: themeImagePalette,
        source: croppedImage ?? image ?? startScreenHeroImage,
      }
    }

    return {
      palette: null,
      source: startScreenHeroImage,
    }
  }, [
    analyzedImageThemePalette,
    appState,
    croppedImage,
    image,
    latestPlayedPaletteCandidate,
    startScreenHeroImage,
    themeImagePalette,
  ])
  const { paletteStyle: globalOverlayPaletteStyle } = useUploadImagePalette({
    paletteSource: globalOverlayPaletteCandidate.source,
    storedPalette: globalOverlayPaletteCandidate.palette,
  })

  const handleStartRandomImageFromPalette = useCallback(async () => {
    if (!await prepareToLeavePlayingRun()) return

    await handleFetchRandomImage()
  }, [handleFetchRandomImage, prepareToLeavePlayingRun])

  const commandPaletteCommands = useMemo<CommandPaletteCommand[]>(() => {
    const commands: CommandPaletteCommand[] = []

    if (appState === 'welcome') {
      commands.push({
        id: 'nav-selection',
        title: 'Zur Auswahl',
        detail: 'Upload, Zufallsbild und Datenbereiche der App öffnen.',
        section: 'Navigation',
        icon: 'navigation',
        keywords: ['upload', 'auswahl', 'bild laden'],
        onSelect: handleEnterApp,
      })
    } else {
      commands.push({
        id: 'nav-selection',
        title: 'Zur Auswahl',
        detail: 'Upload-Karte und Datenbereiche wieder oben ausrichten.',
        section: 'Navigation',
        icon: 'navigation',
        keywords: ['upload', 'auswahl', 'bild laden'],
        onSelect: () => handleOpenUploadSurface('focus-start'),
      })
    }

    if (appState !== 'welcome') {
      commands.push({
        id: 'nav-start',
        title: 'Zur Startseite',
        detail: 'Zur ruhigen Startseite mit Einstieg und Beenden zurückkehren.',
        section: 'Navigation',
        icon: 'grid',
        keywords: ['start', 'willkommen', 'home'],
        onSelect: handleGoToStartScreen,
      })
    }

    commands.push(
      {
        id: 'nav-saved-games',
        title: 'Spielstände öffnen',
        detail: `${savedGames.length} offene Partien direkt im Workspace-Fenster anzeigen.`,
        section: 'Navigation',
        icon: 'archive',
        keywords: ['save', 'fortsetzen', 'offene partien'],
        onSelect: () => handleOpenUploadSurface('open-saved-games'),
      },
      {
        id: 'nav-stats',
        title: 'Statistik öffnen',
        detail: `${statsOverview?.totalSolved ?? 0} Siege, Rekorde und Verlauf in den Fokus holen.`,
        section: 'Navigation',
        icon: 'grid',
        keywords: ['rekorde', 'verlauf', 'bestzeiten'],
        onSelect: () => handleOpenUploadSurface('open-stats'),
      },
      {
        id: 'nav-gallery',
        title: 'Galerie öffnen',
        detail: `${gallery?.entries.length ?? 0} gelöste Einträge und Motivkarten ansehen.`,
        section: 'Navigation',
        icon: 'image',
        keywords: ['motive', 'bilder', 'gelöst'],
        onSelect: () => handleOpenUploadSurface('open-gallery'),
      },
      {
        id: 'nav-medal-stats',
        title: 'Medaillen-Aufstiege öffnen',
        detail: 'Direkt zu deinen besten Challenge-Medaillen und echten Aufstiegen pro Motiv springen.',
        section: 'Medaillen',
        icon: 'medal',
        keywords: ['medaillen', 'medaille', 'aufstiege', 'bronze', 'silber', 'gold', 'diamant'],
        onSelect: () => handleOpenUploadSurface('open-medal-stats'),
      },
      {
        id: 'nav-medal-hunt',
        title: 'Medaillen-Jagd öffnen',
        detail: 'Upgradefähige Galerie-Motive nach ihrem besten Medaillen-Potenzial anzeigen.',
        section: 'Medaillen',
        icon: 'medal',
        keywords: ['medaillen', 'medaille', 'jagd', 'challenge', 'upgrade', 'nächstes ziel'],
        onSelect: () => handleOpenUploadSurface('open-medal-hunt'),
      },
      {
        id: 'nav-collections',
        title: 'Sammlungen öffnen',
        detail: `${collections?.totalCollections ?? 0} eigene Kollektionen für Lieblingsmotive ansehen.`,
        section: 'Navigation',
        icon: 'archive',
        keywords: ['sammlungen', 'kollektionen', 'favoriten'],
        onSelect: () => handleOpenUploadSurface('open-collections'),
      }
    )

    if (image && appState !== 'imageLoaded') {
      commands.push({
        id: 'nav-crop',
        title: 'Zum Bildzuschnitt',
        detail: 'Mit dem aktuellen Motiv wieder in den Crop-Bereich springen.',
        section: 'Navigation',
        icon: 'move',
        keywords: ['crop', 'zuschnitt', 'bildausschnitt'],
        onSelect: handleOpenCropScreen,
      })
    }

    if (latestSavedGame) {
      commands.push({
        id: 'quick-latest-save',
        title: 'Neuester Spielstand fortsetzen',
        detail: `${latestSavedGame.name} - ${latestSavedGame.config.rows}x${latestSavedGame.config.cols} - ${formatCommandTime(latestSavedGame.elapsedTime)}`,
        section: 'Schnellstart',
        icon: 'archive',
        keywords: ['letzter save', 'weiterspielen', 'fortsetzen'],
        onSelect: handleContinueLatestSavedGame,
      })
    }

    if (latestGalleryEntry) {
      commands.push({
        id: 'quick-latest-gallery',
        title: 'Letztes Galerie-Motiv erneut spielen',
        detail: `${latestGalleryEntry.config.rows}x${latestGalleryEntry.config.cols} - ${formatCommandTime(latestGalleryEntry.time)} - zuletzt gelöstes Motiv.`,
        section: 'Schnellstart',
        icon: 'image',
        keywords: ['galerie motiv', 'nochmal spielen', 'zuletzt gelöst'],
        onSelect: handleReplayLatestGalleryEntry,
      })
    }

    commands.push({
      id: 'quick-random-image',
      title: 'Zufallsbild starten',
      detail: 'Direkt ein neues Motiv laden und in den Zuschnitt springen.',
      section: 'Schnellstart',
      icon: 'zap',
      keywords: ['zufall', 'random', 'neues motiv'],
      onSelect: handleStartRandomImageFromPalette,
    })

    commands.push(
      {
        id: 'data-export-backup',
        title: 'Backup exportieren',
        detail: 'Spielstände, Statistik, Galerie und Sammlungen als lokales Backup sichern.',
        section: 'Daten',
        icon: 'archive',
        keywords: ['backup', 'export', 'sichern'],
        onSelect: () => handleOpenUploadSurface('export-backup'),
      },
      {
        id: 'data-import-backup',
        title: 'Backup importieren',
        detail: 'Vorhandene lokale Backups anzeigen und gezielt wiederherstellen.',
        section: 'Daten',
        icon: 'refreshCw',
        keywords: ['backup', 'import', 'wiederherstellen'],
        onSelect: () => handleOpenUploadSurface('import-backup'),
      }
    )

    if (appState === 'playing' || appState === 'solved') {
      commands.push(
        {
          id: 'round-restart',
          title: 'Runde neu starten',
          detail: 'Dasselbe Motiv mit aktueller Schwierigkeit sofort neu beginnen.',
          section: 'Aktuelle Runde',
          icon: 'refreshCw',
          keywords: ['neustart', 'restart', 'runde'],
          onSelect: () => {
            if (!croppedImage) {
              return
            }

            beginSession()
            restartPuzzleRun()
            resetRunArtifacts()
            ignorePuzzleProgressRef.current = false
            setAppState('playing')
          },
        },
        {
          id: 'round-quit',
          title: 'Runde beenden und zur Auswahl',
          detail: 'Die aktuelle Runde verlassen; der Spielstand bleibt erhalten.',
          section: 'Aktuelle Runde',
          icon: 'navigation',
          keywords: ['abbrechen', 'zurück', 'auswahl'],
          onSelect: handleReset,
        }
      )
    }

    commands.push(
      {
        id: isHelpOpen ? 'help-close' : 'help-open',
        title: isHelpOpen ? 'Hilfe schließen' : 'Hilfe öffnen',
        detail: 'Shortcut-Hilfe und Bedienhinweise über der aktuellen Ansicht anzeigen.',
        section: 'Werkzeuge',
        icon: 'helpCircle',
        shortcut: 'F1',
        keywords: ['hilfe', 'shortcuts', 'bedienung'],
        onSelect: isHelpOpen ? closeHelp : openHelp,
      },
      {
        id: 'theme-toggle',
        title: mode === 'light' ? 'Dunkelmodus aktivieren' : 'Hellmodus aktivieren',
        detail: `Aktueller Modus: ${mode === 'light' ? 'Hell' : 'Dunkel'}.`,
        section: 'Musik und Ansicht',
        icon: 'zap',
        keywords: ['theme', 'licht', 'dark', 'light'],
        onSelect: toggleMode,
      },
      {
        id: 'music-toggle',
        title: isMusicMuted ? 'Musik einschalten' : 'Musik ausschalten',
        detail: `Aktueller Stil: ${selectedMusicStyleDefinition.label}.`,
        section: 'Musik und Ansicht',
        icon: 'command',
        keywords: ['musik', 'audio', 'sound'],
        onSelect: () => {
          audioService.setMusicMuted(!isMusicMuted)
        },
      }
    )

    THEME_INTENSITIES.forEach(({ id, label, percent }) => {
      commands.push({
        id: 'theme-intensity-' + id,
        title: 'Motivfarben · ' + label,
        detail: percent + ' %' + (!emotionThemeEnabled ? ' · Schaltet Motivfarben ein' : intensity === id ? ' · Aktiv' : ''),
        section: 'Musik und Ansicht',
        icon: 'zap',
        keywords: ['intensität', 'farbintensität', 'palette', 'emotion', 'theme', 'leuchten'],
        onSelect: () => {
          setIntensity(id)
          if (!emotionThemeEnabled) setEmotionThemeEnabled(true)
        },
      })
    })

    MUSIC_STYLE_DEFINITIONS.forEach((style) => {
      commands.push({
        id: `music-style-${style.id}`,
        title: `Musikstil: ${style.label}`,
        detail:
          style.id === selectedMusicStyle
            ? `${style.description} Aktuell aktiv.`
            : style.description,
        section: 'Musikstile',
        icon: 'command',
        keywords: [style.shortLabel, style.label, 'musikstil', 'playlist'],
        onSelect: () => {
          audioService.setSelectedMusicStyle(style.id)
          audioService.setMusicMuted(false)
        },
      })
    })

    return commands
  }, [
    appState,
    beginSession,
    closeHelp,
    collections?.totalCollections,
    croppedImage,
    gallery,
    handleContinueLatestSavedGame,
    handleEnterApp,
    handleGoToStartScreen,
    handleOpenCropScreen,
    handleOpenUploadSurface,
    handleReplayLatestGalleryEntry,
    handleReset,
    handleStartRandomImageFromPalette,
    image,
    isHelpOpen,
    isMusicMuted,
    latestGalleryEntry,
    latestSavedGame,
    mode,
    openHelp,
    selectedMusicStyle,
    selectedMusicStyleDefinition,
    statsOverview?.totalSolved,
    toggleMode,
    intensity,
    setIntensity,
    emotionThemeEnabled,
    setEmotionThemeEnabled,
    restartPuzzleRun,
    resetRunArtifacts,
    savedGames.length,
  ])

  const registerAppContextMenuHandler = useCallback((handler: AppContextMenuHandler | null) => {
    appContextMenuHandlerRef.current = handler
  }, [])

  const handleAppContextMenu = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return
    if (event.target instanceof Element && event.target.closest(APP_CONTEXT_MENU_BLOCKERS)) return

    appContextMenuHandlerRef.current?.({
      clientX: event.clientX,
      clientY: event.clientY,
      target: event.target,
      preventDefault: () => event.preventDefault(),
    })
  }, [])

  const handleReplaySameImage = () => {
    if (!croppedImage) return

    const sameStart = appState === 'solved' && activeGalleryChallengeTarget?.medalRulesVersion === 2
      ? winStats?.replaySetup
      : null
    beginSession()
    restartPuzzleRun()
    resetRunArtifacts()
    if (sameStart && isGalleryReplaySetupCompatible(sameStart, config)) {
      setActiveGalleryReplaySetup(sameStart)
    } else if (activeGalleryChallengeTarget && !activeGalleryReplaySetup) {
      clearGalleryChallengeState()
    }
    ignorePuzzleProgressRef.current = false
    setAppState('playing')
  }

  const handleChallengeFollowUp = useCallback(() => {
    if (!winGalleryEntry) {
      setGalleryError('Die neue Vorlage ist noch nicht in der Galerie verfügbar. Bitte kurz erneut versuchen.')
      return
    }

    handleReplayGalleryEntry(winGalleryEntry, 'run')
  }, [handleReplayGalleryEntry, setGalleryError, winGalleryEntry])

  const handleNextDifficulty = () => {
    const nextDifficulty = getNextDifficultyOption(config)
    if (!croppedImage || !nextDifficulty) return

    beginSession()
    restartPuzzleRun()
    resetRunArtifacts()
    setConfig({ rows: nextDifficulty.rows, cols: nextDifficulty.cols })
    clearGalleryChallengeState()
    ignorePuzzleProgressRef.current = false
    setAppState('playing')
  }

  const nextDifficultyOption = getNextDifficultyOption(config)
  const activeScreen =
    appState === 'welcome'
      ? {
          key: 'welcome',
          content: (
            <StartScreen
              goals={<Goals entries={gallery?.entries ?? []} collections={collections?.collections ?? []} history={statsOverview?.completionHistory ?? []} replay={handleReplayGalleryEntry} />}
              onStart={handleEnterApp}
              onResumeSession={startResumeCandidate ? handleResumeLastSession : undefined}
              onOpenGalleryMedalFilter={handleOpenStartScreenMedalFilter}
              onOpenMedalHuntRecommendation={startScreenMedalHuntAction ? handleOpenStartScreenMedalHunt : undefined}
              onQuit={handleQuitApp}
              onOpenHelp={openHelp}
              quitHint={quitHint}
              heroImage={startScreenHeroImage}
              startPalette={startScreenPaletteCandidate.palette}
              startPaletteSource={startScreenPaletteCandidate.source}
              registerAppContextMenuHandler={registerAppContextMenuHandler}
              resumeGame={startResumeCandidate?.kind === 'save' ? {
                id: startResumeCandidate.save.id,
                name: startResumeCandidate.save.name,
                previewImage: startResumeCandidate.save.previewImage,
                config: startResumeCandidate.save.config,
                time: formatCommandTime(startResumeCandidate.save.elapsedTime),
              } : undefined}
              resumeActionLabel={startResumeCandidate?.label ?? null}
              resumeActionDetail={startResumeCandidate?.detail ?? null}
              resumeActionMedalDetail={startResumeCandidate?.kind === 'save' ? startResumeCandidate.medalDetail ?? null : null}
              medalCounts={startScreenMedalCounts}
              medalHuntAction={startScreenMedalHuntAction}
              savedGamesCount={savedGames.length}
              solvedCount={statsOverview?.totalSolved ?? 0}
              galleryCount={new Set(gallery?.entries.map(getGalleryMotifKey)).size}
            />
          ),
        }
      : appState === 'idle'
        ? {
          key: 'idle',
          content: (
            <Suspense
              fallback={
                <AppScreenFallback
                  title="Auswahlansicht wird vorbereitet"
                  copy="Spielstände, Galerie und Statistik werden geladen."
                />
              }
            >
                <UploadScreen
                  onImageLoaded={handleImageLoaded}
                  onGoToStartScreen={handleGoToStartScreen}
                  onOpenHelp={openHelp}
                  onHelpContextChange={setHelpContext}
                  onSessionContextChange={handleUploadSessionContextChange}
                  workspaceToolbarRef={setWorkspaceToolbar}
                  commandRequest={uploadCommandRequest}
                  registerAppContextMenuHandler={registerAppContextMenuHandler}
                  savedGames={savedGames}
                  saveTitles={saveTitles}
                isLoadingSavedGames={isLoadingSavedGames}
                savedGamesError={savedGamesError}
                stats={statsOverview}
                isLoadingStats={isLoadingStats}
                isResettingStats={isResettingStats}
                statsError={statsError}
                gallery={gallery?.overview && ['stats','gallery','collections'].includes(lastSessionSnapshot?.uploadWindow ?? '') ? null : gallery}
                isLoadingGallery={isLoadingGallery}
                isResettingGallery={isResettingGallery}
                galleryError={galleryError}
                collections={collections}
                isLoadingCollections={isLoadingCollections}
                collectionsError={collectionsError}
                isFetchingRandom={isFetchingRandom}
                randomImageError={randomImageError}
                randomImageQuery={randomImageQuery}
                onFetchRandomImage={handleFetchRandomImage}
                onRandomImageQueryChange={setRandomImageQuery}
                onLoadSavedGame={handleLoadSavedGame}
                onDeleteSavedGame={handleDeleteSavedGame}
                onDeleteAllSavedGames={handleDeleteAllSavedGames}
                onResetStats={handleResetStats}
                onResetGallery={handleResetGallery}
                onReplayGalleryEntry={handleReplayGalleryEntry}
                onDeleteGalleryEntries={handleDeleteGalleryEntries}
                onUpdateGalleryTags={handleUpdateGalleryTags}
                onEditGalleryEntryTags={handleEditGalleryEntryTags}
                onRetryGalleryTagging={handleRetryGalleryTagging}
                onCreateImageCollection={handleCreateImageCollection}
                onUpdateImageCollection={handleUpdateImageCollection}
                onDeleteImageCollection={handleDeleteImageCollection}
                onAddImageCollectionImages={handleAddImageCollectionImages}
                onRemoveImageCollectionImages={handleRemoveImageCollectionImages}
                onCreateBackupFile={handleCreateBackupFile}
                onDeleteBackupFile={handleDeleteBackupFile}
                onImportBackupFile={handleImportBackupFile}
              />
            </Suspense>
          ),
        }
        : appState === 'imageLoaded'
          ? image
            ? {
                key: 'imageLoaded',
                content: (
                  <Suspense
                    fallback={
                      <AppScreenFallback
                        title="Bildzuschnitt wird vorbereitet"
                        copy="Werkzeuge und Vorschau werden für dein Motiv geladen."
                      />
                    }
                  >
                    <CropScreen
                      image={image}
                      config={config}
                      onOpenHelp={openHelp}
                      registerAppContextMenuHandler={registerAppContextMenuHandler}
                      isRandomImage={isRandomImage}
                      isFetchingRandom={isFetchingRandom}
                      randomImageError={randomImageError}
                      randomImageSource={randomImageSource}
                      randomImageQuery={randomImageQuery}
                      onRandomImageQueryChange={setRandomImageQuery}
                      onFetchNewRandomImage={handleFetchRandomImage}
                      initialTransform={cropDraftSnapshotRef.current?.transform ?? cropDraftSnapshot?.transform ?? null}
                      initialUseFullImage={cropDraftSnapshotRef.current?.useFullImage ?? cropDraftSnapshot?.useFullImage ?? false}
                      replayCropTransform={replayCropTransform}
                      onSessionDraftChange={handleCropSessionDraftChange}
                      onConfigChange={handleConfigChange}
                      onCropConfirmed={handleCropConfirmed}
                      onBack={handleReset}
                      onGoToStartScreen={handleGoToStartScreen}
                    />
                  </Suspense>
                ),
              }
            : {
                key: 'imageLoading',
                content: (
                  <AppScreenFallback
                    className="app-screen-fallback--screen-center"
                    title="Online-Motiv wird gesucht"
                    copy={
                      pendingCropImageQuery
                        ? `Die Bildsuche für #${pendingCropImageQuery} läuft. Danach geht es direkt in den Zuschnitt.`
                        : 'Die Bildsuche läuft. Danach geht es direkt in den Zuschnitt.'
                    }
                  />
                ),
              }
          : (appState === 'playing' || appState === 'solved') && croppedImage
            ? {
                key: 'puzzle',
                content: (
                  <Suspense
                    fallback={
                      <AppScreenFallback
                        title="Puzzle wird vorbereitet"
                        copy="Board, Hinweise und Steuerung werden geladen."
                      />
                    }
                  >
                    <PuzzleScreen
                      key={puzzleRunKey}
                      image={croppedImage}
                      config={config}
                      isHelpOpen={isHelpOpen}
                      onOpenHelp={openHelp}
                      onHelpContextChange={setHelpContext}
                      registerAppContextMenuHandler={registerAppContextMenuHandler}
                      initialProgress={savedProgress}
                      initialReplaySetup={activeGalleryReplaySetup}
                      challengeTarget={activeGalleryChallengeTarget}
                      challengeMode={activeGalleryChallengeMode}
                      onProgressChange={handleProgressChange}
                      registerProgressSnapshotProvider={registerProgressSnapshotProvider}
                      onWin={handleWin}
                      onQuit={handleReset}
                      onGoToStartScreen={handleGoToStartScreen}
                      onRestart={handleReplaySameImage}
                    />
                  </Suspense>
                ),
              }
            : null

  return (
    <div className="app" ref={appRef} onContextMenu={handleAppContextMenu}>
      <ThemeSwitcher
        toolbarHost={workspaceToolbar}
        layout={hasStartHeader ? 'welcome' : appState === 'playing' || appState === 'solved' ? 'puzzle' : 'floating'}
        onGoToStartScreen={hasStartHeader ? undefined : handleGoToStartScreen}
        onOpenCommandPalette={openCommandPalette}
        onOpenHelp={openHelp}
        saveStatus={visibleSaveStatus}
        paletteStyle={globalOverlayPaletteStyle}
      />
      <AnimatePresence initial={false} mode="wait">
        {activeScreen && <AnimatedScreen key={activeScreen.key}>{activeScreen.content}</AnimatedScreen>}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {appState === 'solved' && winStats && (
          <WinDialog
            stats={winStats}
            image={croppedImage}
            config={config}
            nextDifficultyLabel={
              nextDifficultyOption
                ? `${nextDifficultyOption.label} ${nextDifficultyOption.rows}x${nextDifficultyOption.cols}`
                : null
            }
            completionResult={completionResult}
            completionStatsError={completionStatsError}
            isRecordingStats={isRecordingCompletion}
            imageTags={winEffectTags.length > 0 ? winEffectTags : winGalleryEntry?.tags}
            rejectedAiTags={winGalleryEntry?.rejectedAiTags}
            tagCategoryCatalog={winTagCategoryCatalog}
            challengeTarget={activeGalleryChallengeTarget}
            challengeMode={activeGalleryChallengeMode}
            challengeMedal={winChallengeResult?.medal}
            challengePreviousBestMedal={winChallengeResult?.previousBestMedal}
            challengePreviousRecords={winChallengeResult?.previousRecords}
            challengeQualificationResult={winChallengeResult?.qualificationResult}
            onRetryStats={handleRetryStats}
            onReplaySameImage={handleReplaySameImage}
            onChallengeFollowUp={handleChallengeFollowUp}
            onGoToSelectionScreen={handleGoToSelectionScreen}
            onChooseNewImage={handleGoToStartScreen}
            onNextDifficulty={handleNextDifficulty}
          />
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {recoveryResumePrompt && (
              <RecoveryResumeDialog
                save={recoveryResumePrompt.save}
                interruptedAt={recoveryResumePrompt.interruptedAt}
                onDismiss={handleDismissRecoveryResumePrompt}
                onDecline={handleDeclineRecoveryResumePrompt}
                onResume={handleResumeRecoveredSave}
              />
        )}
      </AnimatePresence>

      <AnimatePresence initial={false} mode="wait">
        {activeGlobalOverlay === 'help' ? (
          <GlobalHelpOverlay
            key="global-help"
            helpContext={helpContext}
            paletteStyle={globalOverlayPaletteStyle}
            onClose={closeHelp}
          />
        ) : activeGlobalOverlay === 'commandPalette' ? (
          <CommandPalette
            key="command-palette"
            commands={commandPaletteCommands}
            contextLabel={getHelpView(helpContext).kicker}
            paletteStyle={globalOverlayPaletteStyle}
            onClose={closeCommandPalette}
          />
        ) : null}
      </AnimatePresence>

      <StatusToast toast={statusToast} onDismiss={handleDismissStatusToast} paletteStyle={globalOverlayPaletteStyle} />

      {(backgroundActivity.galleryAi > 0 || generatingTitle) ? (
        <div className="app-background-activity" role="status" aria-live="polite" aria-busy="true">
          <BusyIndicator />
          <span>
            {backgroundActivity.galleryAi > 0 && generatingTitle
              ? 'KI-Tags und Spielstandstitel werden im Hintergrund erstellt.'
              : backgroundActivity.galleryAi > 0
                ? 'KI-Tags werden im Hintergrund erstellt.'
                : 'Ein Spielstandstitel wird im Hintergrund erstellt.'}
          </span>
        </div>
      ) : null}

      <AppTooltipLayer />
      <AccessibilityAnnouncerHost />
    </div>
  )
}















