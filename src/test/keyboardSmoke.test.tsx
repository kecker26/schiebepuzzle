import * as React from 'react'
import { AnimatePresence } from 'motion/react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { listPuzzleDataBackupFiles } from '../services/BackupService.ts'
import * as ClipboardService from '../services/ClipboardService.ts'
import type { AppContextMenuHandler } from '../app/appContextMenu.ts'
import AccessibilityAnnouncerHost, { useAccessibilityAnnouncer } from '../app/accessibilityAnnouncer.tsx'
import { getDefaultHelpContext, getHelpView } from '../app/helpRegistry.ts'
import { getPuzzleHelpContextForTarget, getUploadHelpContextForTarget } from '../app/helpContextTargets.ts'
import { useButtonOnlyTabNavigation } from '../app/useButtonOnlyTabNavigation.ts'
import { useCommandPaletteShortcuts } from '../app/useCommandPaletteShortcuts.ts'
import { useGlobalHelpShortcuts } from '../app/useGlobalHelpShortcuts.ts'
import { useGlobalPrimaryFocusShortcut } from '../app/useGlobalPrimaryFocusShortcut.ts'
import { usePuzzleKeyboardShortcuts } from '../screens/puzzle/usePuzzleKeyboardShortcuts.ts'
import {
  clearCropDraftSessionSnapshot,
  readCropDraftSessionSnapshot,
  writeCropDraftSessionSnapshot,
} from '../app/cropDraftSession.ts'
import {
  clearLastSessionSnapshot,
  readLastSessionSnapshot,
  writeLastSessionSnapshot,
} from '../app/lastSession.ts'
import {
  clearIgnoredRecoverySaveId,
  clearRecoverySessionSnapshot,
  readIgnoredRecoverySaveId,
  readRecoverySessionSnapshot,
  writeIgnoredRecoverySaveId,
  writeRecoverySessionSnapshot,
} from '../app/recoverySession.ts'
import CommandPalette from '../components/CommandPalette.tsx'
import GlobalHelpOverlay from '../components/GlobalHelpOverlay.tsx'
import RecoveryResumeDialog from '../components/RecoveryResumeDialog.tsx'
import StatusToast from '../components/StatusToast.tsx'
import ThemeSwitcher from '../components/ThemeSwitcher.tsx'
import { ThemeProvider } from '../contexts/ThemeContext.tsx'
import CropScreen from '../screens/CropScreen.tsx'
import StartScreen from '../screens/StartScreen.tsx'
import UploadScreen from '../screens/UploadScreen.tsx'
import UploadBackupBrowserDialog from '../screens/upload/UploadBackupBrowserDialog.tsx'
import UploadCollectionPickerDialog from '../screens/upload/UploadCollectionPickerDialog.tsx'
import UploadGalleryCard from '../screens/upload/UploadGalleryCard.tsx'
import GalleryChallengeStartDialog from '../screens/upload/GalleryChallengeStartDialog.tsx'
import UploadGalleryDetailDialog from '../screens/upload/UploadGalleryDetailDialog.tsx'
import UploadGalleryTagManagerDialog from '../screens/upload/UploadGalleryTagManagerDialog.tsx'
import UploadGalleryPanel from '../screens/upload/UploadGalleryPanel.tsx'
import UploadCollectionsPanel from '../screens/upload/UploadCollectionsPanel.tsx'
import UploadMenuCards from '../screens/upload/UploadMenuCards.tsx'
import WinDialog from '../components/WinDialog.tsx'
import type { GalleryDisplayEntry } from '../screens/upload/UploadGalleryDisplayUtils.ts'
import UploadConfirmDialog from '../screens/upload/UploadConfirmDialog.tsx'
import UploadDashboard from '../screens/upload/UploadDashboard.tsx'
import UploadSavedGamesPanel from '../screens/upload/UploadSavedGamesPanel.tsx'
import UploadStatsComparisonMatrix from '../screens/upload/UploadStatsComparisonMatrix.tsx'
import UploadStatsHistorySection from '../screens/upload/UploadStatsHistorySection.tsx'
import UploadStatsSection from '../screens/upload/UploadStatsSection.tsx'
import UploadStatsVisualReport from '../screens/upload/UploadStatsVisualReport.tsx'
import UploadWorkspaceLauncher from '../screens/upload/UploadWorkspaceLauncher.tsx'
import PuzzleRestartConfirmDialog from '../screens/puzzle/PuzzleRestartConfirmDialog.tsx'
import { DIFFICULTY_OPTIONS } from '../utils/puzzleDifficulty.ts'
import type {
  PuzzleCompletionRecord,
  PuzzleDataBackupFile,
  PuzzleStats,
  RecordPuzzleCompletionResult,
  SavedGameSummary,
  SolvedGallery,
  SolvedGalleryEntry,
  ImageThemePalette,
  PuzzleState,
} from '../types/index'

vi.mock('../services/BackupService.ts', async () => {
  const actual = await vi.importActual<typeof import('../services/BackupService.ts')>('../services/BackupService.ts')

  return {
    ...actual,
    listPuzzleDataBackupFiles: vi.fn(),
  }
})

function createSavedGame(id: string, updatedAt: string): SavedGameSummary {
  return {
    id,
    name: `Spielstand ${id}`,
    createdAt: updatedAt,
    updatedAt,
    previewImage: 'data:image/png;base64,test',
    config: { rows: 4, cols: 4 },
    moves: Number.parseInt(id, 10),
    elapsedTime: 60 + Number.parseInt(id, 10),
  }
}

function createSolvedGalleryEntry(id: string, completedAt: string): SolvedGalleryEntry {
  return {
    id,
    completedAt,
    previewImage: 'data:image/png;base64,test',
    sourceImage: 'data:image/png;base64,source',
    config: { rows: 4, cols: 4 },
    moves: 20 + Number.parseInt(id, 10),
    time: 90 + Number.parseInt(id, 10),
    actionMoves: 25 + Number.parseInt(id, 10),
    assistanceMode: 'hinted',
    hasDetailedProfile: true,
  }
}

function createGalleryDisplayEntry(id: string, completedAt: string): GalleryDisplayEntry {
  const representativeEntry = createSolvedGalleryEntry(id, completedAt)
  const motifId = representativeEntry.sourceImage ?? representativeEntry.previewImage ?? `missing:${representativeEntry.id}`
  return {
    id: `gallery-${id}`,
    motifId,
    allEntries: [representativeEntry],
    visibleEntries: [representativeEntry],
    representativeEntry,
    totalSolveCount: 1,
    visibleSolveCount: 1,
    latestCompletedAt: completedAt,
    earliestVisibleCompletedAt: completedAt,
    bestVisibleTime: representativeEntry.time,
    bestVisibleMoves: representativeEntry.moves,
    bestVisibleActionMoves: representativeEntry.actionMoves,
    bestVisibleDetours: representativeEntry.actionMoves - representativeEntry.moves,
    motifReplaySummary: {
      motifId,
      allEntries: [representativeEntry],
      totalSolveCount: 1,
      replayableSolveCount: 1,
      difficultyVariants: [representativeEntry.config],
      latestCompletedAt: completedAt,
      lastReplayableEntry: representativeEntry,
      bestTimeEntry: representativeEntry,
      bestMovesEntry: representativeEntry,
      bestCleanTimeEntry: null,
      bestChallengeMedal: null,
      challengeSolveCount: 0,
    },
  }
}

function createImageThemePalette(): ImageThemePalette {
  return {
    accentSolid: 'rgb(220, 38, 38)',
    accentSoft: 'rgba(220, 38, 38, 0.18)',
    accentStrong: 'rgba(220, 38, 38, 0.34)',
    glow: 'rgba(248, 113, 113, 0.48)',
    primaryColor: '#dc2626',
    primaryHover: '#b91c1c',
    primaryShadow: 'rgba(220, 38, 38, 0.28)',
    primaryShadowHover: 'rgba(220, 38, 38, 0.38)',
    mood: 'energetic',
    moodLabel: 'Energie',
    confidence: 0.84,
    source: 'local-color',
    reason: null,
    analyzedAt: '2026-04-11T10:00:00.000Z',
  }
}

function createSolvedGallery(id: string, completedAt: string): SolvedGallery {
  return {
    entries: [createSolvedGalleryEntry(id, completedAt)],
    totalEntries: 1,
    lastCompletedAt: completedAt,
    lastUpdatedAt: completedAt,
  }
}

function createDistinctSolvedGallery(entries: Array<{
  id: string
  completedAt: string
  rows: number
  cols: number
}>): SolvedGallery {
  const galleryEntries = entries.map((entry) => ({
    ...createSolvedGalleryEntry(entry.id, entry.completedAt),
    previewImage: `data:image/png;base64,preview-${entry.id}`,
    sourceImage: `data:image/png;base64,source-${entry.id}`,
    config: { rows: entry.rows, cols: entry.cols },
  }))

  return {
    entries: galleryEntries,
    totalEntries: galleryEntries.length,
    lastCompletedAt: galleryEntries[0]?.completedAt ?? null,
    lastUpdatedAt: galleryEntries[0]?.completedAt ?? null,
  }
}

function createCompletionRecord(id: string, completedAt: string): PuzzleCompletionRecord {
  return {
    id,
    completedAt,
    previewImage: 'data:image/png;base64,test',
    config: { rows: 4, cols: 4 },
    moves: 40 + Number.parseInt(id, 10),
    time: 120 + Number.parseInt(id, 10),
    actionMoves: 46 + Number.parseInt(id, 10),
    undoCount: 1,
    redoCount: 0,
    hintCount: 1,
    suggestedMoveCount: 0,
    assistanceMode: 'hinted',
    hasDetailedProfile: true,
  }
}

function createBackup(fileName: string): PuzzleDataBackupFile {
  return {
    fileName,
    exportedAt: '2026-04-11T10:00:00.000Z',
    savedGamesCount: 3,
    totalSolved: 7,
    galleryEntriesCount: 5,
    size: 1024,
    modifiedAt: '2026-04-11T10:30:00.000Z',
    alreadyCurrent: false,
    deletedBackupFileNames: [],
    retentionLimit: 10,
  }
}

function createCompletionResult(): RecordPuzzleCompletionResult {
  return {
    stats: {
      totalSolved: 20,
      cleanSolvedCount: 8,
      assistedSolvedCount: 9,
      autoAssistedSolvedCount: 3,
      profiledSolvedCount: 18,
      legacySolvedCount: 2,
      totalMoves: 500,
      totalTime: 1260,
      averageMoves: 25,
      averageTime: 63,
      medianMoves: 24,
      medianTime: 61,
      currentStreak: 4,
      bestStreak: 7,
      activeDays: 5,
      bestMoves: 18,
      bestCleanMoves: 18,
      bestTime: 14,
      bestCleanTime: 14,
      byDifficulty: [],
      recentCompletions: [],
      completionHistory: [],
      lastCompletedAt: '2026-04-11T12:00:00.000Z',
      lastUpdatedAt: '2026-04-11T12:00:00.000Z',
    },
    completion: createCompletionRecord('7', '2026-04-11T12:00:00.000Z'),
    difficultyStats: {
      config: { rows: 4, cols: 4 },
      solveCount: 7,
      cleanSolveCount: 3,
      assistedSolveCount: 3,
      autoAssistedSolveCount: 1,
      profiledSolveCount: 7,
      legacySolveCount: 0,
      totalMoves: 180,
      totalActionMoves: 198,
      totalTime: 470,
      averageMoves: 24,
      averageActionMoves: 27,
      bestTime: 42,
      bestMoves: 18,
      bestCleanMoves: 18,
      bestCleanTime: 42,
      averageTime: 67,
      medianMoves: 23,
      medianActionMoves: 25,
      medianTime: 63,
      averageExtraMoves: 3,
      medianExtraMoves: 3,
      recentMedianMoves: 21,
      recentMedianTime: 58,
      lastMoves: 19,
      lastActionMoves: 22,
      lastExtraMoves: 3,
      lastTime: 44,
      lastAssistanceMode: 'clean',
      lastHasDetailedProfile: true,
      lastCompletedAt: '2026-04-11T12:00:00.000Z',
    },
    previousCompletion: createCompletionRecord('6', '2026-04-10T12:00:00.000Z'),
    previousRecentMedianMoves: 22,
    previousRecentMedianTime: 60,
    isNewBestTime: false,
    isNewBestMoves: false,
    isNewBestCleanMoves: false,
    isNewBestCleanTime: false,
  }
}

function mockElementRect(
  element: Element,
  {
    left,
    top,
    width = 160,
    height = 48,
  }: {
    left: number
    top: number
    width?: number
    height?: number
  }
) {
  const right = left + width
  const bottom = top + height

  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    writable: true,
    value: () => ({
      x: left,
      y: top,
      top,
      left,
      right,
      bottom,
      width,
      height,
      toJSON: () => ({}),
    }),
  })
}

function mockScrollableContainer(
  element: HTMLElement,
  {
    left = 0,
    top = 0,
    width = 720,
    height = 360,
    scrollTop = 0,
    scrollHeight = 1200,
  }: {
    left?: number
    top?: number
    width?: number
    height?: number
    scrollTop?: number
    scrollHeight?: number
  } = {}
) {
  const scrollTo = vi.fn(({ top: nextTop }: { top?: number }) => {
    if (typeof nextTop === 'number') {
      Object.defineProperty(element, 'scrollTop', {
        configurable: true,
        writable: true,
        value: nextTop,
      })
    }
  })

  element.style.overflowY = 'auto'
  element.style.overflowX = 'hidden'
  element.style.paddingTop = '0px'
  element.style.paddingBottom = '0px'
  element.style.scrollPaddingTop = '0px'
  element.style.scrollPaddingBottom = '0px'

  Object.defineProperty(element, 'clientHeight', {
    configurable: true,
    value: height,
  })
  Object.defineProperty(element, 'clientWidth', {
    configurable: true,
    value: width,
  })
  Object.defineProperty(element, 'scrollHeight', {
    configurable: true,
    value: scrollHeight,
  })
  Object.defineProperty(element, 'scrollWidth', {
    configurable: true,
    value: width,
  })
  Object.defineProperty(element, 'scrollTop', {
    configurable: true,
    writable: true,
    value: scrollTop,
  })
  Object.defineProperty(element, 'scrollLeft', {
    configurable: true,
    writable: true,
    value: 0,
  })
  Object.defineProperty(element, 'scrollTo', {
    configurable: true,
    writable: true,
    value: scrollTo,
  })

  mockElementRect(element, { left, top, width, height })

  return scrollTo
}

describe('keyboard smoke tests', () => {
  it('shows page-specific help content for upload subviews', () => {
    expect(getDefaultHelpContext('idle')).toBe('upload-start')

    const savedGamesView = getHelpView('upload-savedGames')
    expect(savedGamesView.kicker).toBe('Spielstände')
    expect(savedGamesView.sections[0]?.title).toBe('Im Fenster navigieren')

    const statsView = getHelpView('upload-stats')
    expect(statsView.kicker).toBe('Statistik')
    expect(statsView.sections[0]?.title).toBe('Statistikabschnitte')
    expect(statsView.sections.some((section) => section.title === 'Dialoge und Fenster')).toBe(true)

    const galleryView = getHelpView('upload-gallery')
    expect(galleryView.kicker).toBe('Galerie')
    expect(galleryView.sections[0]?.title).toBe('Filter und Einträge')
    expect(galleryView.sections.some((section) => section.title === 'Sammlungen erstellen & verwalten')).toBe(true)
    expect(galleryView.sections.some((section) => section.title === 'Tags und Tag-Manager')).toBe(true)

    const backupSection = getHelpView('upload-start').sections.find(
      (section) => section.title === 'Datenbereiche und Backups'
    )
    expect(backupSection?.items.some((item) => item.label.includes('3 neuesten lokalen Backups'))).toBe(true)
    expect(backupSection?.items.some((item) => item.label.includes('ersetzt den aktuellen Datenstand komplett'))).toBe(true)

    const appearanceSection = galleryView.sections.find((section) => section.title === 'Musik und Darstellung')
    expect(appearanceSection?.items.some((item) => item.label.includes('direkt auf deinem Gerät'))).toBe(true)
    expect(appearanceSection?.items.some((item) => item.label.includes('keine Bilddaten an die KI'))).toBe(true)

    const playingView = getHelpView('playing')
    expect(playingView.kicker).toBe('Puzzle')
    expect(playingView.sections[0]?.title).toBe('Brett und Bewegung')
  })

  it('derives focus-specific help contexts for upload and puzzle areas', () => {
    const statsFilterButton = document.createElement('button')
    const statsFilterRow = document.createElement('div')
    statsFilterRow.className = 'dashboard-filter-row'
    statsFilterRow.appendChild(statsFilterButton)

    const statsSummaryButton = document.createElement('button')
    statsSummaryButton.className = 'stats-report-section-summary'

    const galleryToolbarSelect = document.createElement('select')
    const galleryToolbar = document.createElement('div')
    galleryToolbar.className = 'gallery-toolbar'
    galleryToolbar.appendChild(galleryToolbarSelect)

    const galleryCardButton = document.createElement('button')
    const galleryCard = document.createElement('article')
    galleryCard.className = 'gallery-card'
    galleryCard.appendChild(galleryCardButton)

    const boardCanvas = document.createElement('canvas')
    boardCanvas.className = 'puzzle-canvas'

    const toolButton = document.createElement('button')
    const toolShell = document.createElement('div')
    toolShell.className = 'puzzle-tools-shell'
    toolShell.appendChild(toolButton)

    const referenceButton = document.createElement('button')
    const referencePanel = document.createElement('aside')
    referencePanel.className = 'puzzle-side-panel-right'
    referencePanel.appendChild(referenceButton)

    expect(getUploadHelpContextForTarget('stats', statsFilterButton)).toBe('upload-stats')
    expect(getUploadHelpContextForTarget('stats', statsSummaryButton)).toBe('upload-stats')
    expect(getUploadHelpContextForTarget('gallery', galleryToolbarSelect)).toBe('upload-gallery')
    expect(getUploadHelpContextForTarget('gallery', galleryCardButton)).toBe('upload-gallery')
    expect(getPuzzleHelpContextForTarget(boardCanvas)).toBe('playing')
    expect(getPuzzleHelpContextForTarget(toolButton)).toBe('playing')
    expect(getPuzzleHelpContextForTarget(referenceButton)).toBe('playing')
  })

  it('stores and clears recovery snapshots defensively', () => {
    clearRecoverySessionSnapshot()
    expect(readRecoverySessionSnapshot()).toBeNull()

    writeRecoverySessionSnapshot('save-42')
    const snapshot = readRecoverySessionSnapshot()
    expect(snapshot?.saveId).toBe('save-42')
    expect(typeof snapshot?.interruptedAt).toBe('number')

    window.localStorage.setItem('schiebepuzzle.recovery-session.v1', '{"broken":true}')
    expect(readRecoverySessionSnapshot()).toBeNull()

    clearRecoverySessionSnapshot()
    expect(readRecoverySessionSnapshot()).toBeNull()
  })

  it('stores and clears ignored recovery save ids defensively', () => {
    clearIgnoredRecoverySaveId()
    expect(readIgnoredRecoverySaveId()).toBeNull()

    writeIgnoredRecoverySaveId('save-42')
    expect(readIgnoredRecoverySaveId()).toBe('save-42')

    clearIgnoredRecoverySaveId('save-7')
    expect(readIgnoredRecoverySaveId()).toBe('save-42')

    clearIgnoredRecoverySaveId('save-42')
    expect(readIgnoredRecoverySaveId()).toBeNull()

    writeIgnoredRecoverySaveId('save-9')
    window.localStorage.setItem('schiebepuzzle.recovery-session.ignore.v1', '{"broken":true}')
    expect(readIgnoredRecoverySaveId()).toBeNull()

    clearIgnoredRecoverySaveId()
    expect(readIgnoredRecoverySaveId()).toBeNull()
  })

  it('stores and clears last session snapshots defensively', () => {
    clearLastSessionSnapshot()
    expect(readLastSessionSnapshot()).toBeNull()

    writeLastSessionSnapshot({
      target: 'upload',
      saveId: 'save-7',
      uploadWindow: 'stats',
      historyFilter: '4x4',
    })
    const snapshot = readLastSessionSnapshot()
    expect(snapshot?.target).toBe('upload')
    expect(snapshot?.saveId).toBe('save-7')
    expect(snapshot?.uploadWindow).toBe('stats')
    expect(snapshot?.historyFilter).toBe('4x4')

    window.localStorage.setItem('schiebepuzzle.last-session.v1', '{"broken":true}')
    expect(readLastSessionSnapshot()).toBeNull()

    clearLastSessionSnapshot()
    expect(readLastSessionSnapshot()).toBeNull()
  })

  it('stores and clears crop draft snapshots defensively', () => {
    clearCropDraftSessionSnapshot()
    expect(readCropDraftSessionSnapshot()).toBeNull()

    writeCropDraftSessionSnapshot({
      image: 'data:image/png;base64,test',
      config: { rows: 4, cols: 4 },
      isRandomImage: true,
      randomImageSource: {
        label: 'Lorem Picsum',
        url: 'https://picsum.photos/',
      },
      randomImageQuery: 'Wald',
      transform: {
        zoom: 1.5,
        rotationDeg: 90,
        offsetX: 24,
        offsetY: -12,
      },
      useFullImage: true,
    })

    const snapshot = readCropDraftSessionSnapshot()
    expect(snapshot?.image).toBe('data:image/png;base64,test')
    expect(snapshot?.config).toEqual({ rows: 4, cols: 4 })
    expect(snapshot?.isRandomImage).toBe(true)
    expect(snapshot?.randomImageSource?.label).toBe('Lorem Picsum')
    expect(snapshot?.randomImageQuery).toBe('Wald')
    expect(snapshot?.transform.zoom).toBe(1.5)
    expect(snapshot?.useFullImage).toBe(true)

    window.localStorage.setItem('schiebepuzzle.crop-draft-session.v1', '{"broken":true}')
    expect(readCropDraftSessionSnapshot()).toBeNull()

    clearCropDraftSessionSnapshot()
    expect(readCropDraftSessionSnapshot()).toBeNull()
  })

  it('migrates a legacy crop draft from session storage to local storage', () => {
    clearCropDraftSessionSnapshot()

    window.sessionStorage.setItem('schiebepuzzle.crop-draft-session.v1', JSON.stringify({
      version: 1,
      updatedAt: Date.now(),
      image: 'data:image/png;base64,test',
      config: { rows: 4, cols: 4 },
      isRandomImage: true,
      randomImageSource: {
        label: 'Lorem Picsum',
        url: 'https://picsum.photos/',
      },
      transform: {
        zoom: 1.25,
        rotationDeg: 0,
        offsetX: 12,
        offsetY: -4,
      },
      useFullImage: false,
    }))

    const snapshot = readCropDraftSessionSnapshot()
    expect(snapshot?.image).toBe('data:image/png;base64,test')
    expect(window.localStorage.getItem('schiebepuzzle.crop-draft-session.v1')).toContain('"version":1')
    expect(window.sessionStorage.getItem('schiebepuzzle.crop-draft-session.v1')).toBeNull()
  })

  it('lets keyboard users choose recovery actions with arrows', async () => {
    const onDismiss = vi.fn()
    const onDecline = vi.fn()
    const onResume = vi.fn()

    render(
      <AnimatePresence>
        <RecoveryResumeDialog
          save={createSavedGame('42', '2026-04-11T10:30:00.000Z')}
          interruptedAt={Date.parse('2026-04-11T10:35:00.000Z')}
          onDismiss={onDismiss}
          onDecline={onDecline}
          onResume={onResume}
        />
      </AnimatePresence>
    )

    const laterButton = await screen.findByRole('button', { name: 'Später' })
    const declineButton = screen.getByRole('button', { name: 'Nicht mehr fragen' })
    const resumeButton = screen.getByRole('button', { name: 'Jetzt weiterspielen' })
    const actionGroup = screen.getByRole('group', { name: 'Wiederherstellungsaktionen' })
    const dialog = screen.getByRole('dialog', { name: 'Runde fortsetzen?' })

    await waitFor(() => {
      expect(document.activeElement).toBe(laterButton)
    })

    expect(actionGroup).toBeTruthy()
    expect(dialog.getAttribute('aria-describedby')).toContain('recovery-resume-details')
    expect(dialog.getAttribute('aria-describedby')).toContain('recovery-resume-keyboard-hint')

    fireEvent.click(document.body.querySelector<HTMLElement>('.recovery-resume-overlay')!)
    expect(onDismiss).not.toHaveBeenCalled()

    fireEvent.keyDown(laterButton, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(declineButton)

    fireEvent.keyDown(declineButton, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(laterButton)

    fireEvent.keyDown(laterButton, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(resumeButton)

    fireEvent.keyDown(resumeButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(laterButton)

    fireEvent.keyDown(laterButton, { key: 'End' })
    expect(document.activeElement).toBe(declineButton)

    fireEvent.keyDown(declineButton, { key: 'Home' })
    expect(document.activeElement).toBe(resumeButton)

    const preview = dialog.querySelector('img')!
    expect(preview.getAttribute('src')).toBe('/api/saves/42/preview')
    fireEvent.error(preview)
    expect(preview.getAttribute('src')).toBe(createSavedGame('42', '2026-04-11T10:30:00.000Z').previewImage)

    fireEvent.click(declineButton)
    expect(onDecline).toHaveBeenCalledTimes(1)

    fireEvent.click(resumeButton)
    expect(onResume).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('keeps the recovery dialog closed for the current app session after choosing later', async () => {
    clearRecoverySessionSnapshot()
    writeRecoverySessionSnapshot('42')

    function RecoveryLaterHarness() {
      const [recoveryResumePrompt, setRecoveryResumePrompt] = React.useState<{
        save: SavedGameSummary
        interruptedAt: number
      } | null>(null)
      const [deferredRecoverySaveId, setDeferredRecoverySaveId] = React.useState<string | null>(null)
      const savedGames = React.useMemo(() => [createSavedGame('42', '2026-04-11T10:30:00.000Z')], [])

      React.useEffect(() => {
        if (recoveryResumePrompt) {
          return
        }

        const recoverySnapshot = readRecoverySessionSnapshot()
        if (!recoverySnapshot || deferredRecoverySaveId === recoverySnapshot.saveId) {
          return
        }

        const matchingSave = savedGames.find((entry) => entry.id === recoverySnapshot.saveId)
        if (!matchingSave) {
          return
        }

        setRecoveryResumePrompt({
          save: matchingSave,
          interruptedAt: recoverySnapshot.interruptedAt,
        })
      }, [deferredRecoverySaveId, recoveryResumePrompt, savedGames])

      if (!recoveryResumePrompt) {
        return <div>Kein Recovery-Dialog</div>
      }

      return (
        <AnimatePresence>
          <RecoveryResumeDialog
            save={recoveryResumePrompt.save}
            interruptedAt={recoveryResumePrompt.interruptedAt}
            onDismiss={() => {
              setDeferredRecoverySaveId(recoveryResumePrompt.save.id)
              setRecoveryResumePrompt(null)
            }}
            onDecline={vi.fn()}
            onResume={vi.fn()}
          />
        </AnimatePresence>
      )
    }

    const firstRender = render(<RecoveryLaterHarness />)

    fireEvent.click(await screen.findByRole('button', { name: 'Später' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Runde fortsetzen?' })).toBeNull()
      expect(screen.getByText('Kein Recovery-Dialog')).toBeTruthy()
    })

    firstRender.unmount()

    render(<RecoveryLaterHarness />)

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Runde fortsetzen?' })).toBeTruthy()
    })
  })

  it('shows a status hint when recovery resume is declined', async () => {
    function RecoveryDeclineToastHarness() {
      const [recoveryResumePrompt, setRecoveryResumePrompt] = React.useState<{
        save: SavedGameSummary
        interruptedAt: number
      } | null>({
        save: createSavedGame('42', '2026-04-11T10:30:00.000Z'),
        interruptedAt: Date.parse('2026-04-11T10:35:00.000Z'),
      })
      const [toast, setToast] = React.useState<{ id: number; message: string } | null>(null)
      const toastIdRef = React.useRef(0)

      const showToast = React.useCallback((message: string) => {
        toastIdRef.current += 1
        setToast({
          id: toastIdRef.current,
          message,
        })
      }, [])

      return (
        <>
          <AnimatePresence>
            {recoveryResumePrompt && (
              <RecoveryResumeDialog
                save={recoveryResumePrompt.save}
                interruptedAt={recoveryResumePrompt.interruptedAt}
                onDismiss={vi.fn()}
                onDecline={() => {
                  setRecoveryResumePrompt(null)
                  showToast('Nicht fortgesetzt. Der Spielstand bleibt unter Spielstände erhalten.')
                }}
                onResume={vi.fn()}
              />
            )}
          </AnimatePresence>
          <StatusToast
            toast={toast}
            onDismiss={(toastId) => {
              setToast((currentToast) => (
                currentToast?.id === toastId ? null : currentToast
              ))
            }}
          />
        </>
      )
    }

    render(<RecoveryDeclineToastHarness />)

    fireEvent.click(await screen.findByRole('button', { name: 'Nicht mehr fragen' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Runde fortsetzen?' })).toBeNull()
    })

    const status = await screen.findByRole('status')
    expect(within(status).getByText('Nicht fortgesetzt. Der Spielstand bleibt unter Spielstände erhalten.')).toBeTruthy()
  })

  it('offers a start-screen action for resuming the last session', async () => {
    const onResumeSession = vi.fn()

    render(
      <StartScreen
        onStart={vi.fn()}
        onResumeSession={onResumeSession}
        onQuit={vi.fn()}
        onOpenHelp={vi.fn()}
        quitHint={null}
        heroImage={null}
        registerAppContextMenuHandler={vi.fn()}
        resumeActionLabel="Letzte Sitzung fortsetzen"
        resumeActionDetail="Statistik zuletzt geöffnet."
        savedGamesCount={3}
        solvedCount={12}
        galleryCount={8}
      />
    )

    const resumeButton = await screen.findByRole('button', { name: 'Letzte Sitzung fortsetzen' })

    await waitFor(() => {
      expect(document.activeElement).toBe(resumeButton)
    })

    expect(screen.getByText('Statistik zuletzt geöffnet.')).toBeTruthy()

    fireEvent.click(resumeButton)
    expect(onResumeSession).toHaveBeenCalledTimes(1)
  })

  it('shows the saved game and uses the matching medal count when the start screen loads', async () => {
    const onStart = vi.fn()
    const onOpenGalleryMedalFilter = vi.fn()
    const onOpenMedalHuntRecommendation = vi.fn()
    const props = {
      onStart, onOpenGalleryMedalFilter, onOpenMedalHuntRecommendation,
      onQuit: vi.fn(), onOpenHelp: vi.fn(), quitHint: null, heroImage: null,
      registerAppContextMenuHandler: vi.fn(), savedGamesCount: 0, solvedCount: 0, galleryCount: 0,
    }
    const { rerender } = render(<StartScreen {...props} />)
    const start = screen.getByRole('button', { name: 'Spiel starten' })
    await waitFor(() => expect(document.activeElement).toBe(start))
    expect(screen.queryByRole('button', { name: 'Letzte Sitzung fortsetzen' })).toBeNull()
    fireEvent.click(start)
    expect(onStart).toHaveBeenCalledOnce()

    rerender(
      <StartScreen
        {...props}
        savedGamesCount={1}
        onResumeSession={vi.fn()}
        resumeActionLabel="Letzte Sitzung fortsetzen"
        resumeGame={{ name: 'Am Bergsee', config: { rows: 4, cols: 4 }, time: '1:23', previewImage: '' }}
        medalCounts={[{ medal: 'bronze', count: 2 }]}
        medalHuntAction={{
          medal: 'silver', label: '5 upgradefähige Motive', detail: 'Beste Chance: Silber',
          medalCounts: [{ medal: 'bronze', count: 2 }, { medal: 'silver', count: 3 }],
        }}
      />
    )
    const resume = screen.getByRole('button', { name: 'Letzte Sitzung fortsetzen' })
    await waitFor(() => expect(document.activeElement).toBe(resume))
    expect(screen.getByRole('heading', { name: 'Am Bergsee' })).toBeTruthy()
    expect(screen.getByText(/4 × 4.*1:23/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Nächstes Medaillenziel.*3 Motive für Silber/ }))
    expect(onOpenMedalHuntRecommendation).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: /Galerie nach Bronze/ }))
    expect(onOpenGalleryMedalFilter).toHaveBeenCalledWith('bronze')
  })

  it('announces statistics section toggles in the live region', () => {
    render(
      <>
        <AccessibilityAnnouncerHost />
        <UploadStatsSection
          id="announce-stats"
          kicker="Abschnitt"
          title="Testabschnitt"
          copy="Testinhalt"
          collapsible
          defaultOpen={false}
        >
          <div>Inhalt</div>
        </UploadStatsSection>
      </>
    )

    const summaryButton = screen.getByRole('button', { name: /Testabschnitt/i })
    fireEvent.click(summaryButton)

    expect(screen.getByTestId('accessibility-announcer-polite').textContent).toContain('Testabschnitt aufgeklappt.')
  })

  it('announces help, filters and sorting changes in the live region', () => {
    function HelpAnnouncementHarness() {
      const announceAccessibility = useAccessibilityAnnouncer()

      return (
        <button
          type="button"
          onClick={() => {
            announceAccessibility(`Hilfe geöffnet: ${getHelpView('upload-stats').kicker}.`)
          }}
        >
          Hilfe öffnen
        </button>
      )
    }

    const completionHistory = [
      createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
      createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
    ]

    render(
      <>
        <AccessibilityAnnouncerHost />
        <HelpAnnouncementHarness />
        <UploadStatsHistorySection
          isLoadingStats={false}
          completionHistory={completionHistory}
          filteredHistory={completionHistory}
          historyFilter="all"
          historyFilterOptions={[
            { id: 'all', label: 'Alle Siege' },
            { id: '4x4', label: 'Normal 4x4' },
          ]}
          standardDifficultyStats={[]}
          onHistoryFilterChange={vi.fn()}
          onReloadView={vi.fn()}
          onBackToStart={vi.fn()}
        />
      </>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Hilfe öffnen' }))
    expect(screen.getByTestId('accessibility-announcer-polite').textContent).toContain('Hilfe geöffnet: Statistik.')

    fireEvent.click(screen.getByRole('button', { name: 'Normal 4x4' }))
    expect(screen.getByTestId('accessibility-announcer-polite').textContent).toContain('Verlauffilter: Normal 4x4.')

    fireEvent.click(screen.getByRole('button', { name: /Datum/i }))
    expect(screen.getByTestId('accessibility-announcer-polite').textContent).toContain(
      'Verlauf sortiert nach Datum, aufsteigend.'
    )
  })

  it('moves through save actions with arrows, Pos1 and Ende', () => {
    const saves = [
      createSavedGame('1', '2026-04-11T10:00:00.000Z'),
      createSavedGame('2', '2026-04-11T11:00:00.000Z'),
    ]

    const onLoadSave = vi.fn()
    const onDeleteRequest = vi.fn()
    render(
      <UploadSavedGamesPanel
        isLoadingSavedGames={false}
        savedGames={saves}
        savedGamesCount={saves.length}
        loadingSaveId={null}
        deletingSaveId={null}
        isDeletingAllSavedGames={false}
        onLoadSave={onLoadSave}
        onDeleteRequest={onDeleteRequest}
        onDeleteAllRequest={vi.fn()}
      />
    )

    const first = screen.getByRole('button', { name: /Spielstand 1/ })
    const second = screen.getByRole('button', { name: /Spielstand 2/ })
    const play = screen.getByRole('button', { name: 'Weiterspielen' })
    const remove = screen.getByRole('button', { name: 'Löschen' })
    const preview = screen.getByRole('img', { name: 'Vorschau Spielstand 1' })
    expect(preview.getAttribute('src')).toBe('/api/saves/1/preview')
    fireEvent.error(preview)
    expect(preview.getAttribute('src')).toBe(saves[0]!.previewImage)
    expect(first.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(second)
    expect(screen.getByRole('img', { name: 'Vorschau Spielstand 2' }).getAttribute('src')).toBe('/api/saves/2/preview')
    expect(onLoadSave).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: saves[1]!.name })).toBeTruthy()
    fireEvent.click(play)
    expect(onLoadSave).toHaveBeenCalledWith('2')
    fireEvent.keyDown(second, { key: 'Home' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(play)
    fireEvent.keyDown(play, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(remove)
    fireEvent.keyDown(remove, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(remove)
    expect(remove.dataset.saveId).toBe('2')
    fireEvent.click(remove)
    expect(onDeleteRequest).toHaveBeenCalledWith(saves[1])
    fireEvent.keyDown(remove, { key: 'Home' })
    expect(remove.dataset.saveId).toBe('1')
    fireEvent.keyDown(remove, { key: 'End' })
    expect(remove.dataset.saveId).toBe('2')
    fireEvent.keyDown(remove, { key: 'ArrowLeft' })
    fireEvent.keyDown(play, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(second)
    fireEvent.keyDown(second, { key: 'ArrowUp' })
    fireEvent.keyDown(first, { key: 'Enter' })
    expect(onLoadSave).toHaveBeenLastCalledWith('1')
  })

  it('keeps the selected save across updates and returns to the previous page after removing its last successor', () => {
    const saves = Array.from({ length: 6 }, (_, index) => createSavedGame(String(index + 1), '2026-04-11T10:00:00.000Z'))
    const panel = (items: SavedGameSummary[], deletingSaveId: string | null = null) => (
      <UploadSavedGamesPanel isLoadingSavedGames={false} savedGames={items} savedGamesCount={items.length}
        loadingSaveId={null} deletingSaveId={deletingSaveId} isDeletingAllSavedGames={false}
        onLoadSave={vi.fn()} onDeleteRequest={vi.fn()} onDeleteAllRequest={vi.fn()} />
    )
    const { rerender } = render(panel(saves))
    const play = screen.getByRole('button', { name: 'Weiterspielen' })
    const nav = screen.getByRole('navigation', { name: 'Spielstandseiten' })
    fireEvent.click(within(nav).getByRole('button', { name: '2' }))
    expect(play.dataset.saveId).toBe('6')
    rerender(panel([...saves].reverse()))
    expect(play.dataset.saveId).toBe('6')
    rerender(panel(saves, '6'))
    expect(play.hasAttribute('disabled')).toBe(true)
    rerender(panel(saves.slice(0, 5)))
    expect(play.dataset.saveId).toBe('5')
    expect(screen.queryByRole('navigation', { name: 'Spielstandseiten' })).toBeNull()
  })

  it('moves through upload cards and workspace launchers with arrows, Pos1 and Ende', () => {
    const fileInputRef = {
      current: document.createElement('input'),
    } as React.RefObject<HTMLInputElement>

    render(
      <>
        <UploadMenuCards
          fileInputRef={fileInputRef}
          isDragActive={false}
          isFetchingRandom={false}
          isGeneratingPromptImage={false}
          promptValue=""
          onFetchRandomImage={vi.fn()}
          onPromptValueChange={vi.fn()}
          onGeneratePromptImage={vi.fn()}
        />
        <UploadWorkspaceLauncher
          savedGamesCount={2}
          totalSolved={8}
          activeDays={3}
          galleryEntriesCount={5}
          gallerySolveCount={7}
          latestActivityAt="2026-04-11T10:00:00.000Z"
          latestGalleryAt="2026-04-11T11:00:00.000Z"
          isLoadingSavedGames={false}
          isLoadingStats={false}
          isLoadingGallery={false}
          onOpenSavedGames={vi.fn()}
          onOpenStats={vi.fn()}
          onOpenGallery={vi.fn()}
        />
      </>
    )

    const uploadButton = screen.getByRole('button', { name: /Foto hochladen/i })
    const randomButton = screen.getByRole('button', { name: /Zufälliges Bild/i })
    const savedGamesButton = screen.getByRole('button', { name: /Spielstände/i })
    const statsButton = screen.getByRole('button', { name: /Statistik/i })
    const galleryButton = screen.getByRole('button', { name: /Galerie/i })
    const collectionsButton = screen.getByRole('button', { name: /Sammlungen/i })

    mockElementRect(uploadButton, { left: 0, top: 0, width: 220, height: 180 })
    mockElementRect(randomButton, { left: 260, top: 0, width: 220, height: 180 })
    mockElementRect(savedGamesButton, { left: 0, top: 260, width: 220, height: 180 })
    mockElementRect(statsButton, { left: 260, top: 260, width: 220, height: 180 })
    mockElementRect(galleryButton, { left: 520, top: 260, width: 220, height: 180 })
    mockElementRect(collectionsButton, { left: 780, top: 260, width: 220, height: 180 })

    uploadButton.focus()
    fireEvent.keyDown(uploadButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(randomButton)

    savedGamesButton.focus()
    fireEvent.keyDown(savedGamesButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(statsButton)

    fireEvent.keyDown(statsButton, { key: 'End' })
    expect(document.activeElement).toBe(collectionsButton)

    fireEvent.keyDown(collectionsButton, { key: 'Home' })
    expect(document.activeElement).toBe(savedGamesButton)
  })

  it('submits the prompt image field with Enter and keeps Shift+Enter for line breaks', () => {
    const fileInputRef = {
      current: document.createElement('input'),
    } as React.RefObject<HTMLInputElement>
    const onGeneratePromptImage = vi.fn()

    render(
      <UploadMenuCards
        fileInputRef={fileInputRef}
        isDragActive={false}
        isFetchingRandom={false}
        isGeneratingPromptImage={false}
        promptValue="Leuchtende Berglandschaft"
        onFetchRandomImage={vi.fn()}
        onPromptValueChange={vi.fn()}
        onGeneratePromptImage={onGeneratePromptImage}
      />
    )

    const promptInput = screen.getByLabelText(/Bild per Prompt/i)

    fireEvent.keyDown(promptInput, { key: 'Enter' })
    expect(onGeneratePromptImage).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(promptInput, { key: 'Enter', shiftKey: true })
    expect(onGeneratePromptImage).toHaveBeenCalledTimes(1)
  })

  it('submits and clears search terms for the random image card', async () => {
    const fileInputRef = {
      current: document.createElement('input'),
    } as React.RefObject<HTMLInputElement>
    const user = userEvent.setup()
    const onFetchRandomImage = vi.fn()

    function RandomCardHarness() {
      const [query, setQuery] = React.useState('')

      return (
        <UploadMenuCards
          fileInputRef={fileInputRef}
          isDragActive={false}
          isFetchingRandom={false}
          isGeneratingPromptImage={false}
          randomQueryValue={query}
          promptValue=""
          onFetchRandomImage={onFetchRandomImage}
          onRandomQueryChange={setQuery}
          onPromptValueChange={vi.fn()}
          onGeneratePromptImage={vi.fn()}
        />
      )
    }

    render(<RandomCardHarness />)

    const queryInput = screen.getByLabelText('Suchbegriffe')
    fireEvent.change(queryInput, { target: { value: 'Stadt Nacht' } })

    fireEvent.click(screen.getByText('Zufälliges Bild'))
    expect(onFetchRandomImage).toHaveBeenCalledWith('Stadt Nacht')

    onFetchRandomImage.mockClear()
    await user.click(screen.getByRole('button', { name: 'Zufälliges Bild starten' }))

    expect(onFetchRandomImage).toHaveBeenCalledWith('Stadt Nacht')

    await user.click(screen.getByRole('button', { name: 'Suchbegriffe löschen' }))
    await waitFor(() => {
      expect((screen.getByLabelText('Suchbegriffe') as HTMLInputElement).value).toBe('')
    })
  })

  it('focuses workspace navigation cards and jumps to the first navigation item with V', async () => {
    const sharedProps = {
      savedGames: [] as SavedGameSummary[],
      savedGamesCount: 0,
      loadingSaveId: null,
      deletingSaveId: null,
      isDeletingAllSavedGames: false,
      completionHistory: [] as PuzzleCompletionRecord[],
      filteredHistory: [] as PuzzleCompletionRecord[],
      historyFilter: 'all' as const,
      historyFilterOptions: [],
      topStats: [],
      latestCompletion: null,
      favoriteDifficulty: null,
      fastestDifficulty: null,
      stats: null,
      gallery: null,
      isLoadingStats: false,
      isResettingStats: false,
      isLoadingSavedGames: false,
      isLoadingGallery: false,
      isResettingGallery: false,
      hasRecordedStats: false,
      onWindowChange: vi.fn(),
      onHistoryFilterChange: vi.fn(),
      onRequestStatsReset: vi.fn(),
      onRequestGalleryReset: vi.fn(),
      onReplayGalleryEntry: vi.fn(),
      onDeleteGalleryEntries: vi.fn(() => Promise.resolve()),
      onLoadSave: vi.fn(),
      onDeleteRequest: vi.fn(),
      onDeleteAllRequest: vi.fn(),
    }

    const { rerender } = render(
      <UploadDashboard
        {...sharedProps}
        activeWindow="savedGames"
      />
    )

    await waitFor(() => {
      const workspaceNavigation = screen.getByRole('navigation', { name: 'Bereiche wechseln' })
      expect(document.activeElement).toBe(within(workspaceNavigation).getByRole('button', { name: /Spielstände/i }))
    })

    rerender(
      <UploadDashboard
        {...sharedProps}
        activeWindow="stats"
      />
    )

    await waitFor(() => {
      const workspaceNavigation = screen.getByRole('navigation', { name: 'Bereiche wechseln' })
      expect(document.activeElement).toBe(within(workspaceNavigation).getByRole('button', { name: /Statistik/i }))
    })

    rerender(
      <UploadDashboard
        {...sharedProps}
        activeWindow="gallery"
      />
    )

    await waitFor(() => {
      const workspaceNavigation = screen.getByRole('navigation', { name: 'Bereiche wechseln' })
      expect(document.activeElement).toBe(within(workspaceNavigation).getByRole('button', { name: /Galerie/i }))
    })

    const workspaceNavigation = screen.getByRole('navigation', { name: 'Bereiche wechseln' })
    expect(workspaceNavigation.getAttribute('aria-keyshortcuts')).toBe('V')

    fireEvent.keyDown(window, { key: 'v' })
    expect(document.activeElement).toBe(within(workspaceNavigation).getByRole('button', { name: /Auswahl/i }))
  })

  it('ignores workspace overlay clicks while allowing Escape and Zur Auswahl to close', () => {
    const onWindowChange = vi.fn()

    render(
      <UploadDashboard
        activeWindow="savedGames"
        savedGames={[]}
        savedGamesCount={0}
        loadingSaveId={null}
        deletingSaveId={null}
        isDeletingAllSavedGames={false}
        completionHistory={[]}
        filteredHistory={[]}
        historyFilter="all"
        historyFilterOptions={[]}
        topStats={[]}
        latestCompletion={null}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        stats={null}
        gallery={null}
        isLoadingStats={false}
        isResettingStats={false}
        isLoadingSavedGames={false}
        isLoadingGallery={false}
        isResettingGallery={false}
        hasRecordedStats={false}
        onWindowChange={onWindowChange}
        onHistoryFilterChange={vi.fn()}
        onRequestStatsReset={vi.fn()}
        onRequestGalleryReset={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn(() => Promise.resolve())}
        onLoadSave={vi.fn()}
        onDeleteRequest={vi.fn()}
        onDeleteAllRequest={vi.fn()}
      />
    )

    fireEvent.click(document.body.querySelector<HTMLElement>('.workspace-window-overlay')!)
    expect(onWindowChange).not.toHaveBeenCalled()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onWindowChange).toHaveBeenCalledOnce()
    expect(onWindowChange).toHaveBeenCalledWith('start')

    onWindowChange.mockClear()
    fireEvent.click(screen.getByRole('button', { name: 'Zur Auswahl' }))
    expect(onWindowChange).toHaveBeenCalledOnce()
    expect(onWindowChange).toHaveBeenCalledWith('start')
  })

  it('moves through workspace header actions with arrows, Pos1 and Ende', async () => {
    render(
      <UploadDashboard
        activeWindow="gallery"
        savedGames={[]}
        savedGamesCount={0}
        loadingSaveId={null}
        deletingSaveId={null}
        isDeletingAllSavedGames={false}
        completionHistory={[]}
        filteredHistory={[]}
        historyFilter="all"
        historyFilterOptions={[]}
        topStats={[]}
        latestCompletion={null}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        stats={null}
        gallery={createSolvedGallery('1', '2026-04-11T10:00:00.000Z')}
        isLoadingStats={false}
        isResettingStats={false}
        isLoadingSavedGames={false}
        isLoadingGallery={false}
        isResettingGallery={false}
        hasRecordedStats={false}
        onWindowChange={vi.fn()}
        onHistoryFilterChange={vi.fn()}
        onRequestStatsReset={vi.fn()}
        onRequestGalleryReset={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn(() => Promise.resolve())}
        onLoadSave={vi.fn()}
        onDeleteRequest={vi.fn()}
        onDeleteAllRequest={vi.fn()}
      />
    )

    expect(await screen.findByRole('button', { name: 'Galerie löschen' })).toBeTruthy()
    const nav = within(screen.getByRole('navigation', { name: 'Bereiche wechseln' }))
    const gallery = nav.getByRole('button', { name: 'Galerie' })
    const start = nav.getByRole('button', { name: 'Zur Auswahl' })
    gallery.focus()
    fireEvent.keyDown(gallery, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(nav.getByRole('button', { name: 'Spielstände' }))
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(document.activeElement).toBe(start)
    fireEvent.keyDown(start, { key: 'Home' })
    expect(document.activeElement).toBe(gallery)
  })

  it('returns focus to the gallery difficulty filter after resetting active toolbar criteria', async () => {
    render(
      <div className="workspace-window-shell is-gallery">
        <button type="button" className="workspace-window-nav-button" aria-current="page">
          Galerie
        </button>
        <UploadGalleryPanel
          gallery={createDistinctSolvedGallery([
            { id: '1', completedAt: '2026-04-11T12:00:00.000Z', rows: 4, cols: 4 },
            { id: '2', completedAt: '2026-04-11T11:00:00.000Z', rows: 5, cols: 5 },
          ])}
          isLoadingGallery={false}
          onReplayEntry={vi.fn()}
          onDeleteEntries={vi.fn(() => Promise.resolve())}
          titleId="gallery-panel-title"
          panelRole="region"
        />
      </div>
    )

    const assistanceSelect = screen.getByRole('combobox', { name: 'Laufart' })
    fireEvent.change(assistanceSelect, { target: { value: 'hinted' } })

    const resetButton = await screen.findByRole('button', { name: 'Alle Filter zurücksetzen' })
    resetButton.focus()
    fireEvent.click(resetButton)

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Schwierigkeit' }))
      expect(screen.queryByRole('button', { name: 'Alle Filter zurücksetzen' })).toBeNull()
    })
  })

  it('filters the gallery through the medal collection and resets the filter', async () => {
    const galleryEntries: SolvedGalleryEntry[] = [
      {
        ...createSolvedGalleryEntry('gold-entry', '2026-04-11T12:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-gold',
        sourceImage: 'data:image/png;base64,source-gold',
        challengeTargetId: 'gold-target',
        challengeMedal: 'gold',
      },
      {
        ...createSolvedGalleryEntry('bronze-entry', '2026-04-11T11:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-bronze',
        sourceImage: 'data:image/png;base64,source-bronze',
        challengeTargetId: 'bronze-target',
        challengeMedal: 'bronze',
      },
      {
        ...createSolvedGalleryEntry('normal-entry', '2026-04-11T10:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-normal',
        sourceImage: 'data:image/png;base64,source-normal',
      },
    ]

    render(
      <UploadGalleryPanel
        gallery={{
          entries: galleryEntries,
          totalEntries: galleryEntries.length,
          lastCompletedAt: galleryEntries[0].completedAt,
          lastUpdatedAt: galleryEntries[0].completedAt,
        }}
        isLoadingGallery={false}
        onReplayEntry={vi.fn()}
        onDeleteEntries={vi.fn(() => Promise.resolve())}
        titleId="gallery-panel-title"
        panelRole="region"
      />
    )

    expect(screen.getByRole('group', { name: 'Galerie nach bester Medaille filtern' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Gold-Medaillen filtern, 1 Motiv' })).toBeTruthy()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Diamant-Medaillen filtern, 0 Motive' }).disabled).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Gold-Medaillen filtern, 1 Motiv' }))
    expect(screen.getByText('1 von 3 Motiven sichtbar')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Gold-Medaillen filtern, 1 Motiv' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Alle Filter zurücksetzen' }))
    await waitFor(() => {
      expect(screen.getByText('3 von 3 Motiven sichtbar')).toBeTruthy()
      expect(screen.getByRole('button', { name: 'Gold-Medaillen filtern, 1 Motiv' }).getAttribute('aria-pressed')).toBe('false')
    })
  })

  it('filters and sorts the gallery for medal hunting', async () => {
    const silverTarget = {
      ...createSolvedGalleryEntry('silver-target', '2026-04-11T09:00:00.000Z'),
      previewImage: 'data:image/png;base64,preview-silver',
      sourceImage: 'data:image/png;base64,source-silver',
      moves: 40,
      time: 100,
    }
    const galleryEntries: SolvedGalleryEntry[] = [
      {
        ...createSolvedGalleryEntry('silver-attempt', '2026-04-11T12:00:00.000Z'),
        previewImage: silverTarget.previewImage,
        sourceImage: silverTarget.sourceImage,
        moves: 33,
        time: 81,
        assistanceMode: 'clean',
        challengeTargetId: silverTarget.id,
        challengeMedal: 'silver',
      },
      silverTarget,
      {
        ...createSolvedGalleryEntry('normal-entry', '2026-04-11T10:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-normal',
        sourceImage: 'data:image/png;base64,source-normal',
      },
    ]

    render(
      <UploadGalleryPanel
        gallery={{
          entries: galleryEntries,
          totalEntries: galleryEntries.length,
          lastCompletedAt: galleryEntries[0].completedAt,
          lastUpdatedAt: galleryEntries[0].completedAt,
        }}
        isLoadingGallery={false}
        onReplayEntry={vi.fn()}
        onDeleteEntries={vi.fn(() => Promise.resolve())}
        titleId="gallery-panel-title"
        panelRole="region"
      />
    )

    let huntSelect = screen.getByRole('combobox', { name: 'Medaillen-Ziel' })
    let sortSelect = screen.getByRole('combobox', { name: 'Sortierung' })

    expect(Array.from((huntSelect as HTMLSelectElement).options).map((option) => option.value)).not.toContain('near-upgrade')

    huntSelect = screen.getByRole('combobox', { name: 'Medaillen-Ziel' })
    fireEvent.change(huntSelect, { target: { value: 'upgradeable' } })
    await waitFor(() => {
      expect(screen.getByText('1 von 2 Motiven sichtbar')).toBeTruthy()
      expect(screen.getByText('Medaillen-Jagd aktiv')).toBeTruthy()
    })

    huntSelect = screen.getByRole('combobox', { name: 'Medaillen-Ziel' })
    fireEvent.change(huntSelect, { target: { value: 'all' } })
    await waitFor(() => {
      expect(screen.getByText('2 von 2 Motiven sichtbar')).toBeTruthy()
    })

    sortSelect = screen.getByRole('combobox', { name: 'Sortierung' })
    fireEvent.change(sortSelect, { target: { value: 'upgrade-potential' } })
    expect((sortSelect as HTMLSelectElement).value).toBe('upgrade-potential')
    expect(screen.getByText('Jagd-Ziel')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Nächstes Motiv' }))
    expect(screen.getByText('Motiv 2 von 2')).toBeTruthy()
    expect(screen.getByText('Jagd-Ziel')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Alle Filter zurücksetzen' }))
    await waitFor(() => {
      expect((screen.getByRole('combobox', { name: 'Medaillen-Ziel' }) as HTMLSelectElement).value).toBe('all')
      expect((screen.getByRole('combobox', { name: 'Sortierung' }) as HTMLSelectElement).value).toBe('latest')
    })
  })

  it('toggles multiple gallery tag chips as AND filters', async () => {
    const galleryEntries: SolvedGalleryEntry[] = [
      {
        ...createSolvedGalleryEntry('1', '2026-04-11T12:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-1',
        sourceImage: 'data:image/png;base64,source-1',
        tags: [
          { label: 'Stadt', confidence: 0.91, source: 'gemini' },
          { label: 'Nacht', confidence: 0.86, source: 'gemini' },
        ],
      },
      {
        ...createSolvedGalleryEntry('2', '2026-04-11T11:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-2',
        sourceImage: 'data:image/png;base64,source-2',
        tags: [{ label: 'Stadt', confidence: 0.88, source: 'gemini' }],
      },
      {
        ...createSolvedGalleryEntry('3', '2026-04-11T10:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-3',
        sourceImage: 'data:image/png;base64,source-3',
        tags: [{ label: 'Wald', confidence: 0.82, source: 'gemini' }],
      },
    ]

    render(
      <div className="workspace-window-shell is-gallery">
        <button type="button" className="workspace-window-nav-button" aria-current="page">
          Galerie
        </button>
        <UploadGalleryPanel
          gallery={{
            entries: galleryEntries,
            totalEntries: galleryEntries.length,
            lastCompletedAt: galleryEntries[0].completedAt,
            lastUpdatedAt: galleryEntries[0].completedAt,
          }}
          isLoadingGallery={false}
          onReplayEntry={vi.fn()}
          onDeleteEntries={vi.fn(() => Promise.resolve())}
          titleId="gallery-panel-title"
          panelRole="region"
        />
      </div>
    )

    expect(screen.getByText('3 von 3 Motiven sichtbar')).not.toBeNull()
    expect(screen.queryByLabelText('Tags als UND-Filter')).toBeNull()

    fireEvent.click(screen.getAllByRole('button', { name: '#Stadt' })[0]!)
    const stadtChip = () => screen.getByRole('button', { name: /Tag #Stadt/ })
    const nachtChip = () => screen.getByRole('button', { name: /Tag #Nacht/ })
    await waitFor(() => {
      expect(screen.getByLabelText('Tags als UND-Filter')).not.toBeNull()
      expect(stadtChip().getAttribute('aria-pressed')).toBe('true')
      expect(screen.getByText('2 von 3 Motiven sichtbar')).not.toBeNull()
    })
    expect(screen.queryByRole('button', { name: /Tag #Wald/ })).toBeNull()

    fireEvent.click(nachtChip())
    await waitFor(() => {
      expect(nachtChip().getAttribute('aria-pressed')).toBe('true')
      expect(screen.getByText('1 von 3 Motiven sichtbar')).not.toBeNull()
    })

    fireEvent.click(stadtChip())
    await waitFor(() => {
      expect(stadtChip().getAttribute('aria-pressed')).toBe('false')
      expect(nachtChip().getAttribute('aria-pressed')).toBe('true')
      expect(screen.getByText('1 von 3 Motiven sichtbar')).not.toBeNull()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Tags zurücksetzen' }))
    await waitFor(() => {
      expect(screen.queryByLabelText('Tags als UND-Filter')).toBeNull()
      expect(screen.getByText('3 von 3 Motiven sichtbar')).not.toBeNull()
    })
  })

  it('applies a requested gallery tag filter before the first gallery render', () => {
    const galleryEntries: SolvedGalleryEntry[] = [
      {
        ...createSolvedGalleryEntry('1', '2026-04-11T12:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-1',
        sourceImage: 'data:image/png;base64,source-1',
        tags: [{ label: 'Stadt', confidence: 0.91, source: 'gemini' }],
      },
      {
        ...createSolvedGalleryEntry('2', '2026-04-11T11:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-2',
        sourceImage: 'data:image/png;base64,source-2',
        tags: [{ label: 'Wald', confidence: 0.88, source: 'gemini' }],
      },
      {
        ...createSolvedGalleryEntry('3', '2026-04-11T10:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-3',
        sourceImage: 'data:image/png;base64,source-3',
        tags: [{ label: 'Wasser', confidence: 0.82, source: 'gemini' }],
      },
    ]

    render(
      <div className="workspace-window-shell is-gallery">
        <button type="button" className="workspace-window-nav-button" aria-current="page">
          Galerie
        </button>
        <UploadGalleryPanel
          gallery={{
            entries: galleryEntries,
            totalEntries: galleryEntries.length,
            lastCompletedAt: galleryEntries[0].completedAt,
            lastUpdatedAt: galleryEntries[0].completedAt,
          }}
          isLoadingGallery={false}
          requestedTagFilterLabel="Wald"
          onReplayEntry={vi.fn()}
          onDeleteEntries={vi.fn(() => Promise.resolve())}
          titleId="gallery-panel-title"
          panelRole="region"
        />
      </div>
    )

    expect(screen.getByText('1 von 3 Motiven sichtbar')).not.toBeNull()
    expect(screen.queryByText('3 von 3 Motiven sichtbar')).toBeNull()
    expect(screen.getByRole('button', { name: /Tag #Wald/ }).getAttribute('aria-pressed')).toBe('true')
  })

  it('starts a tagged online motif from gallery details without filtering back to the gallery', async () => {
    const onFetchRandomImage = vi.fn()
    const galleryEntries = [
      {
        ...createSolvedGalleryEntry('1', '2026-04-11T12:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-1',
        sourceImage: 'data:image/png;base64,source-1',
        tags: [{ label: 'Stadt', confidence: 0.91, source: 'gemini' as const }],
      },
      {
        ...createSolvedGalleryEntry('2', '2026-04-11T11:00:00.000Z'),
        previewImage: 'data:image/png;base64,preview-2',
        sourceImage: 'data:image/png;base64,source-2',
        tags: [{ label: 'Wald', confidence: 0.88, source: 'gemini' as const }],
      },
    ]

    render(
      <div className="workspace-window-shell is-gallery">
        <button type="button" className="workspace-window-nav-button" aria-current="page">
          Galerie
        </button>
        <UploadGalleryPanel
          gallery={{
            entries: galleryEntries,
            totalEntries: galleryEntries.length,
            lastCompletedAt: galleryEntries[0].completedAt,
            lastUpdatedAt: galleryEntries[0].completedAt,
          }}
          isLoadingGallery={false}
          onReplayEntry={vi.fn()}
          onFetchRandomImage={onFetchRandomImage}
          onDeleteEntries={vi.fn(() => Promise.resolve())}
          titleId="gallery-panel-title"
          panelRole="region"
        />
      </div>
    )

    expect(screen.getByText('2 von 2 Motiven sichtbar')).not.toBeNull()

    fireEvent.click(screen.getAllByRole('button', { name: /Details zu Normal 4x4 vom/i })[0]!)
    fireEvent.click(screen.getByRole('button', { name: 'Tags & Sortierung' }))
    const tagSearchButton = await screen.findByRole('button', { name: 'Neues Online-Motiv zu Stadt suchen' })
    expect(within(tagSearchButton).getByText('Online')).not.toBeNull()
    fireEvent.click(tagSearchButton)

    expect(onFetchRandomImage).toHaveBeenCalledWith('Stadt')
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Neues Online-Motiv zu Stadt suchen' })).toBeNull()
      expect(screen.getByText('2 von 2 Motiven sichtbar')).not.toBeNull()
    })
  })

  it('moves through statistics footer actions with Pos1 and Ende', () => {
    const completionResult = createCompletionResult()

    render(
      <UploadStatsComparisonMatrix
        stats={completionResult.stats}
        latestCompletion={completionResult.completion}
        favoriteDifficulty={completionResult.difficultyStats}
        fastestDifficulty={completionResult.difficultyStats}
        completionHistory={[completionResult.completion]}
        standardDifficultyStats={[]}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
      />
    )

    const pageTopButton = screen.getByRole('button', { name: 'Zum Seitenanfang' })
    const startButton = screen.getByRole('button', { name: 'Zur Auswahl' })

    mockElementRect(pageTopButton, { left: 0, top: 120, width: 180, height: 40 })
    mockElementRect(startButton, { left: 220, top: 120, width: 200, height: 40 })

    pageTopButton.focus()
    fireEvent.keyDown(pageTopButton, { key: 'End' })
    expect(document.activeElement).toBe(startButton)

    fireEvent.keyDown(startButton, { key: 'Home' })
    expect(document.activeElement).toBe(pageTopButton)
  })

  it('does not let the statistics End handler override header or footer rows', async () => {
    const completionResult = createCompletionResult()

    render(
      <UploadDashboard
        activeWindow="stats"
        savedGames={[]}
        savedGamesCount={0}
        loadingSaveId={null}
        deletingSaveId={null}
        isDeletingAllSavedGames={false}
        completionHistory={[completionResult.completion]}
        filteredHistory={[completionResult.completion]}
        historyFilter="all"
        historyFilterOptions={[
          { id: 'all', label: 'Alle Siege' },
          { id: '4x4', label: 'Normal 4x4' },
        ]}
        topStats={[]}
        latestCompletion={completionResult.completion}
        favoriteDifficulty={completionResult.difficultyStats}
        fastestDifficulty={completionResult.difficultyStats}
        stats={completionResult.stats}
        gallery={createSolvedGallery('1', '2026-04-11T10:00:00.000Z')}
        isLoadingStats={false}
        isResettingStats={false}
        isLoadingSavedGames={false}
        isLoadingGallery={false}
        isResettingGallery={false}
        hasRecordedStats
        onWindowChange={vi.fn()}
        onHistoryFilterChange={vi.fn()}
        onRequestStatsReset={vi.fn()}
        onRequestGalleryReset={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn(() => Promise.resolve())}
        onLoadSave={vi.fn()}
        onDeleteRequest={vi.fn()}
        onDeleteAllRequest={vi.fn()}
      />
    )

    const resetButton = await screen.findByRole('button', { name: 'Statistik löschen' })
    const headerStartButton = screen.getByRole('button', { name: 'Zur Auswahl' })

    resetButton.focus()
    fireEvent.keyDown(resetButton, { key: 'End' })
    expect(document.activeElement).toBe(headerStartButton)

    fireEvent.click(screen.getByRole('tab', { name: 'Rohdaten & Details' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Vergleichsmatrix' }))

    const comparisonHeading = screen.getByRole('heading', { name: 'Erweiterte Vergleichsmatrix' })
    const comparisonSection = comparisonHeading.closest<HTMLElement>('.stats-report-section, .stats-report-section-collapsible')
    expect(comparisonSection).toBeTruthy()

    const pageTopButton = within(comparisonSection!).getByRole('button', { name: 'Zum Seitenanfang' })
    const footerStartButton = within(comparisonSection!).getByRole('button', { name: 'Zur Auswahl' })
    const summaryButtons = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.stats-report-section-summary'))
    const historySectionSummary = summaryButtons[summaryButtons.length - 1]
    expect(historySectionSummary).toBeTruthy()

    pageTopButton.focus()
    fireEvent.keyDown(pageTopButton, { key: 'End' })
    expect(document.activeElement).toBe(footerStartButton)
    expect(document.activeElement).not.toBe(historySectionSummary)
  })

  it('navigates the whole gallery from a single grid tab stop and resets when filtering', () => {
    const gallery = createDistinctSolvedGallery(Array.from({ length: 12 }, (_, i) => ({
      id: String(i), completedAt: new Date(2026, 3, 15 - i).toISOString(),
      rows: i === 0 ? 3 : 4, cols: i === 0 ? 3 : 4,
    })))
    render(<UploadGalleryPanel gallery={gallery} isLoadingGallery={false} onReplayEntry={vi.fn()} onDeleteEntries={vi.fn()} />)
    const thumbs = within(screen.getByRole('group', { name: 'Motivraster' })).getAllByRole('button')
    expect(thumbs).toHaveLength(12)
    thumbs[0].focus()
    fireEvent.keyDown(thumbs[0], { key: 'End' })
    expect(document.activeElement).toBe(thumbs[11])
    expect(thumbs[11].getAttribute('aria-pressed')).toBe('true')
    expect(thumbs.filter(button => button.tabIndex === 0)).toEqual([thumbs[11]])
    fireEvent.keyDown(thumbs[11], { key: 'ArrowLeft' })
    expect(screen.getByText('Motiv 11 von 12')).toBeTruthy()
    fireEvent.keyDown(thumbs[10], { key: 'Home' })
    expect(document.activeElement).toBe(thumbs[0])
    fireEvent.keyDown(thumbs[0], { key: 'ArrowRight' })
    expect(screen.getByText('Motiv 2 von 12')).toBeTruthy()
    const difficulty = screen.getByRole('combobox', { name: 'Schwierigkeit' }) as HTMLSelectElement
    fireEvent.change(difficulty, { target: { value: difficulty.options[1].value } })
    expect(screen.getByText('Motiv 1 von 1')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Nächstes Motiv' }).getAttribute('aria-disabled')).toBe('true')
  })

  it('jumps to a gallery page, searches tags and keeps the selected image in the large preview', async () => {
    const gallery = createDistinctSolvedGallery(Array.from({ length: 49 }, (_, i) => ({
      id: String(i), completedAt: new Date(2026, 3, 15 - i).toISOString(), rows: 4, cols: 4,
    })))
    gallery.entries[48].tags = [{ label: 'Berg', confidence: 1, source: 'gemini' }]
    render(<UploadGalleryPanel gallery={gallery} isLoadingGallery={false} onReplayEntry={vi.fn()} onDeleteEntries={vi.fn()} />)
    const tiles = () => within(screen.getByRole('group', { name: 'Motivraster' })).getAllByRole('button')
    expect(tiles()).toHaveLength(12)
    fireEvent.change(screen.getByLabelText('Direkt zur Seite'), { target: { value: '3' } })
    expect(screen.getByText('Motiv 37 von 49')).toBeTruthy()
    fireEvent.click(tiles()[11])
    tiles()[11].focus()
    fireEvent.keyDown(tiles()[11], { key: 'ArrowRight' })
    await waitFor(() => expect(document.activeElement).toBe(tiles()[0]))
    expect(tiles()).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Große Vorschau anzeigen' }))
    expect(screen.getByText('Motiv 49 von 49')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Motivraster anzeigen' }))
    const search = screen.getByRole('searchbox', { name: 'Tags suchen' })
    fireEvent.change(search, { target: { value: '#BER' } })
    fireEvent.keyDown(search, { key: 'Enter' })
    expect(screen.getByText('Motiv 1 von 1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tags zurücksetzen' }))
    expect(screen.getByText('Motiv 1 von 49')).toBeTruthy()
  })

  it('edits tags only for the selected motif and its other runs after saving', async () => {
    const gallery = createDistinctSolvedGallery(['first', 'other'].map((id, i) => ({
      id, completedAt: new Date(2026, 3, 10 - i).toISOString(), rows: 4, cols: 4,
    })))
    gallery.entries[0].tags = [{ label: 'Berg', confidence: 1, source: 'gemini' }]
    gallery.entries.push({ ...gallery.entries[0], id: 'again', completedAt: '2026-03-01T00:00:00Z' })
    const edit = vi.fn(() => Promise.resolve())
    render(<UploadGalleryPanel gallery={gallery} isLoadingGallery={false} onReplayEntry={vi.fn()}
      onDeleteEntries={vi.fn()} onEditEntryTags={edit} />)
    const open = () => fireEvent.click(screen.getByRole('button', { name: 'Tags für dieses Motiv bearbeiten' }))
    open()
    fireEvent.click(screen.getByRole('button', { name: '#Berg entfernen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(edit).not.toHaveBeenCalled()
    open()
    fireEvent.click(screen.getByRole('button', { name: '#Berg entfernen' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Neuer Tag' }), { target: { value: '#Hütte' } })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(edit).toHaveBeenCalledWith(['first', 'again'], ['Hütte'], ['Berg']))
  })

  it('moves through gallery card tag buttons with the same action navigation', () => {
    const entry = createGalleryDisplayEntry('1', '2026-04-11T10:00:00.000Z')
    entry.representativeEntry.tags = [
      { label: 'Stadt', confidence: 0.94, source: 'gemini' },
      { label: 'Nacht', confidence: 0.88, source: 'gemini' },
    ]

    render(
      <div className="gallery-grid">
        <UploadGalleryCard
          entry={entry}
          onOpenDetails={vi.fn()}
          onTagFilter={vi.fn()}
          onDeleteEntry={vi.fn()}
          isDeleting={false}
        />
      </div>
    )

    const stadtTagButton = screen.getByRole('button', { name: '#Stadt' })
    const nachtTagButton = screen.getByRole('button', { name: '#Nacht' })
    const detailsButton = screen.getByRole('button', {
      name: /laufdetails zu normal 4x4 vom/i,
    })

    stadtTagButton.focus()
    fireEvent.keyDown(stadtTagButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(nachtTagButton)

    fireEvent.keyDown(nachtTagButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(detailsButton)

    fireEvent.keyDown(detailsButton, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(nachtTagButton)

    fireEvent.keyDown(nachtTagButton, { key: 'Home' })
    expect(document.activeElement).toBe(stadtTagButton)
  })

  it('shows all tags on gallery cards', () => {
    const entry = createGalleryDisplayEntry('1', '2026-04-11T10:00:00.000Z')
    entry.representativeEntry.tags = [
      { label: 'Natur', confidence: 1, source: 'manual' },
      { label: 'Portrait', confidence: 0.95, source: 'gemini' },
      { label: 'Kunst', confidence: 0.9, source: 'gemini' },
      { label: 'Malerei', confidence: 0.85, source: 'gemini' },
      { label: 'Menschen', confidence: 0.8, source: 'gemini' },
      { label: 'Historisch', confidence: 0.75, source: 'gemini' },
    ]

    render(
      <div className="gallery-grid">
        <UploadGalleryCard
          entry={entry}
          onOpenDetails={vi.fn()}
          onTagFilter={vi.fn()}
          onDeleteEntry={vi.fn()}
          isDeleting={false}
        />
      </div>
    )

    for (const tag of entry.representativeEntry.tags) {
      expect(screen.getByRole('button', { name: `#${tag.label}` })).toBeTruthy()
    }
  })

  it('shows all matching tag collections before AI collection suggestions', () => {
    const entry = createGalleryDisplayEntry('1', '2026-04-11T10:00:00.000Z')
    entry.representativeEntry.tags = [
      { label: 'Natur', confidence: 1, source: 'manual' },
      { label: 'Kunst', confidence: 0.9, source: 'gemini' },
      { label: 'Menschen', confidence: 0.8, source: 'gemini' },
    ]
    entry.representativeEntry.aiTagging = {
      status: 'tagged',
      provider: 'gemini',
      model: 'gemini-test',
      generatedAt: '2026-04-11T10:00:00.000Z',
      error: null,
      collectionSuggestions: [
        {
          collectionId: 'art',
          collectionName: 'Kunst',
          reason: 'KI-Vorschlag Kunst',
          confidence: 0.9,
          source: 'gemini',
        },
        {
          collectionId: 'people',
          collectionName: 'Menschen',
          reason: 'KI-Vorschlag Menschen',
          confidence: 0.8,
          source: 'gemini',
        },
      ],
    }

    render(
      <div className="gallery-grid">
        <UploadGalleryCard
          entry={entry}
          collections={[
            {
              id: 'art',
              name: 'Kunst',
              imageIds: [],
              createdAt: '2026-04-11T10:00:00.000Z',
              updatedAt: '2026-04-11T10:00:00.000Z',
            },
            {
              id: 'people',
              name: 'Menschen',
              imageIds: [],
              createdAt: '2026-04-11T10:00:00.000Z',
              updatedAt: '2026-04-11T10:00:00.000Z',
            },
            {
              id: 'nature',
              name: 'Natur',
              imageIds: [],
              createdAt: '2026-04-11T10:00:00.000Z',
              updatedAt: '2026-04-11T10:00:00.000Z',
            },
          ]}
          onOpenDetails={vi.fn()}
          onAddSuggestedCollection={vi.fn()}
          onDeleteEntry={vi.fn()}
          isDeleting={false}
        />
      </div>
    )

    expect(screen.getByRole('button', { name: 'Tag-Vorschlag Natur' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tag-Vorschlag Kunst' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tag-Vorschlag Menschen' })).toBeTruthy()
  })

  it('marks additional AI collection suggestions with a distinct badge and tooltip', () => {
    const entry = createGalleryDisplayEntry('1', '2026-04-11T10:00:00.000Z')
    entry.representativeEntry.tags = [
      { label: 'Natur', confidence: 1, source: 'manual' },
    ]
    entry.representativeEntry.aiTagging = {
      status: 'tagged',
      provider: 'gemini',
      model: 'gemini-test',
      generatedAt: '2026-04-11T10:00:00.000Z',
      error: null,
      collectionSuggestions: [{
        collectionId: 'favorites',
        collectionName: 'Favoriten',
        reason: 'Passt zur kuratierten Auswahl.',
        confidence: 0.8,
        source: 'gemini',
      }],
    }

    render(
      <div className="gallery-grid">
        <UploadGalleryCard
          entry={entry}
          collections={[
            {
              id: 'nature',
              name: 'Natur',
              imageIds: [],
              createdAt: '2026-04-11T10:00:00.000Z',
              updatedAt: '2026-04-11T10:00:00.000Z',
            },
            {
              id: 'favorites',
              name: 'Favoriten',
              imageIds: [],
              createdAt: '2026-04-11T10:00:00.000Z',
              updatedAt: '2026-04-11T10:00:00.000Z',
            },
          ]}
          onOpenDetails={vi.fn()}
          onAddSuggestedCollection={vi.fn()}
          onDeleteEntry={vi.fn()}
          isDeleting={false}
        />
      </div>
    )

    const tagSuggestion = screen.getByRole('button', { name: 'Tag-Vorschlag Natur' })
    const aiSuggestion = screen.getByRole('button', { name: 'KI-Vorschlag Favoriten' })

    expect(tagSuggestion.classList.contains('is-tag-match')).toBe(true)
    expect(tagSuggestion.getAttribute('data-suggestion-source')).toBe('tag')
    expect(tagSuggestion.getAttribute('data-app-tooltip')).toBe(
      'Tag-Vorschlag: Das Motiv ist mit #Natur getaggt.'
    )
    expect(aiSuggestion.classList.contains('is-ai')).toBe(true)
    expect(aiSuggestion.getAttribute('data-suggestion-source')).toBe('ai')
    expect(aiSuggestion.getAttribute('data-app-tooltip')).toBe(
      'KI-Vorschlag: Passt zur kuratierten Auswahl.'
    )
  })

  it('adds the collection name as a manual motif tag after accepting an AI suggestion', async () => {
    const galleryEntry = createSolvedGalleryEntry('1', '2026-04-11T10:00:00.000Z')
    galleryEntry.aiTagging = {
      status: 'tagged',
      provider: 'gemini',
      model: 'gemini-test',
      generatedAt: '2026-04-11T10:00:00.000Z',
      error: null,
      collectionSuggestions: [{
        collectionId: 'favorites',
        collectionName: 'Favoriten',
        reason: 'Passt zur kuratierten Auswahl.',
        confidence: 0.8,
        source: 'gemini',
      }],
    }
    const onAddCollectionImages = vi.fn(() => Promise.resolve())
    const onEditEntryTags = vi.fn(() => Promise.resolve())

    render(
      <div className="workspace-window-shell is-gallery">
        <button type="button" className="workspace-window-nav-button" aria-current="page">
          Galerie
        </button>
        <UploadGalleryPanel
          gallery={{
            entries: [galleryEntry],
            totalEntries: 1,
            lastCompletedAt: galleryEntry.completedAt,
            lastUpdatedAt: galleryEntry.completedAt,
          }}
          collections={[{
            id: 'favorites',
            name: 'Favoriten',
            imageIds: [],
            createdAt: '2026-04-11T10:00:00.000Z',
            updatedAt: '2026-04-11T10:00:00.000Z',
          }]}
          isLoadingGallery={false}
          onReplayEntry={vi.fn()}
          onDeleteEntries={vi.fn(() => Promise.resolve())}
          onAddCollectionImages={onAddCollectionImages}
          onEditEntryTags={onEditEntryTags}
          titleId="gallery-panel-title"
          panelRole="region"
        />
      </div>
    )

    fireEvent.click(screen.getByRole('button', { name: 'KI-Vorschlag Favoriten' }))

    await waitFor(() => {
      expect(onAddCollectionImages).toHaveBeenCalledWith('favorites', [galleryEntry.id])
      expect(onEditEntryTags).toHaveBeenCalledWith([galleryEntry.id], ['Favoriten'], [])
    })
    expect(onAddCollectionImages.mock.invocationCallOrder[0]).toBeLessThan(
      onEditEntryTags.mock.invocationCallOrder[0]
    )
  })

  it('shows the original image with preview fallback and keeps the selected motif when opening details', () => {
    const entry = createGalleryDisplayEntry('7', '2026-04-11T10:00:00.000Z')
    entry.representativeEntry.sourceImage = 'original.jpg'
    entry.representativeEntry.previewImage = 'small.jpg'
    const open = vi.fn()
    render(<UploadGalleryCard entry={entry} onOpenDetails={open} onDeleteEntry={vi.fn()} isDeleting={false} />)
    const image = screen.getByRole('img', { name: /Gelöstes Puzzle/ })
    expect(image.getAttribute('src')).toBe('original.jpg')
    fireEvent.error(image)
    expect(image.getAttribute('src')).toBe('small.jpg')
    fireEvent.click(image)
    expect(open).toHaveBeenCalledWith(entry)
  })

  it('keeps gallery cards to one replay action even when the motif has another strong replay target', () => {
    const entry = createGalleryDisplayEntry('7', '2026-04-11T10:00:00.000Z')
    const bestTimeEntry = {
      ...createSolvedGalleryEntry('8', '2026-04-11T09:00:00.000Z'),
      time: 80,
      moves: 18,
    }

    entry.motifReplaySummary = {
      ...entry.motifReplaySummary,
      allEntries: [entry.representativeEntry, bestTimeEntry],
      totalSolveCount: 2,
      replayableSolveCount: 2,
      bestTimeEntry,
      bestMovesEntry: bestTimeEntry,
    }

    render(
      <div className="gallery-grid">
        <UploadGalleryCard
          entry={entry}
          onOpenDetails={vi.fn()}
          onDeleteEntry={vi.fn()}
          isDeleting={false}
        />
      </div>
    )

    expect(screen.queryByRole('button', { name: /motivweiten schnellstart/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /bestzeit spielen/i })).toBeNull()
    expect(screen.getByRole('button', { name: /laufdetails zu normal 4x4 vom/i })).toBeTruthy()
    expect(screen.queryByText('+0:17 zur Bestzeit')).toBeNull()
  })

  it('keeps the whole gallery card in view when tab focus moves to the next action', () => {
    const firstEntry = createGalleryDisplayEntry('1', '2026-04-11T10:00:00.000Z')

    function GalleryKeyboardHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useButtonOnlyTabNavigation(scopeRef)

      return (
        <div ref={scopeRef} className="workspace-window-overlay" data-page-focus-root="true">
          <div className="gallery-grid">
            <UploadGalleryCard
              entry={firstEntry}
              onOpenDetails={vi.fn()}
              onDeleteEntry={vi.fn()}
              isDeleting={false}
            />
          </div>
        </div>
      )
    }

    const { container } = render(
      <GalleryKeyboardHarness />
    )

    const scrollRoot = container.querySelector<HTMLElement>('.workspace-window-overlay')!
    const scrollTo = mockScrollableContainer(scrollRoot, {
      top: 0,
      height: 320,
      scrollTop: 100,
      scrollHeight: 1200,
    })

    const galleryCard = container.querySelector<HTMLElement>('.gallery-viewer')!
    const previewButton = within(galleryCard).getByRole('button', {
      name: /^details zu normal 4x4 vom/i,
    })
    const replayButton = within(galleryCard).getByRole('button', {
      name: /laufdetails zu normal 4x4 vom/i,
    })
    const replayScrollIntoView = vi.fn()

    Object.defineProperty(replayButton, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: replayScrollIntoView,
    })

    mockElementRect(galleryCard, { left: 0, top: -20, width: 220, height: 300 })
    mockElementRect(previewButton, { left: 0, top: 0, width: 220, height: 180 })
    mockElementRect(replayButton, { left: 0, top: 220, width: 120, height: 40 })

    previewButton.focus()
    fireEvent.keyDown(previewButton, { key: 'Tab' })

    const info = within(galleryCard).getByRole('region', { name: 'Motivinformationen' })
    const progress = within(galleryCard).getByRole('img', { name: /Noch keine Challenge-Medaille/ })
    expect(info.contains(progress)).toBe(false)
    expect(document.activeElement).toBe(info)
    fireEvent.keyDown(info, { key: 'Tab' })
    expect(document.activeElement).toBe(replayButton)
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 80, left: 0 }))
    expect(replayScrollIntoView).not.toHaveBeenCalled()
  })

  it('opens a gallery confirm dialog and restores focus on cancel', async () => {
    function GalleryDeleteFocusHarness() {
      const [gallery, setGallery] = React.useState(
        createDistinctSolvedGallery([
          { id: '1', completedAt: '2026-04-11T12:00:00.000Z', rows: 4, cols: 4 },
          { id: '2', completedAt: '2026-04-11T11:00:00.000Z', rows: 5, cols: 5 },
          { id: '3', completedAt: '2026-04-11T10:00:00.000Z', rows: 6, cols: 6 },
        ])
      )

      return (
        <div className="workspace-window-shell is-gallery">
          <button type="button" className="workspace-window-nav-button" aria-current="page">
            Galerie
          </button>
          <UploadGalleryPanel
            gallery={gallery}
            isLoadingGallery={false}
            onReplayEntry={vi.fn()}
            onDeleteEntries={async (entryIds) => {
              setGallery((current) => {
                const remainingEntries = current.entries.filter((entry) => !entryIds.includes(entry.id))
                return {
                  entries: remainingEntries,
                  totalEntries: remainingEntries.length,
                  lastCompletedAt: remainingEntries[0]?.completedAt ?? null,
                  lastUpdatedAt: remainingEntries[0]?.completedAt ?? null,
                }
              })
            }}
            titleId="gallery-panel-title"
            panelRole="region"
          />
        </div>
      )
    }

    const { container } = render(<GalleryDeleteFocusHarness />)
    const deleteButtons = () => Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-gallery-action="delete"]')
    )

    const more = screen.getByRole('button', { name: 'Weitere Motivaktionen' })
    fireEvent.click(more)
    const firstDeleteButton = deleteButtons()[0]!
    firstDeleteButton.focus()
    fireEvent.click(firstDeleteButton)

    const dialog = await screen.findByRole('alertdialog')
    const cancelButton = within(dialog).getByRole('button', { name: 'Abbrechen' })

    expect(document.activeElement).toBe(cancelButton)

    fireEvent.click(cancelButton)

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(document.activeElement).toBe(more)
    })
  })

  it('focuses the next gallery delete action after confirming the dialog', async () => {
    function GalleryDeleteFocusHarness() {
      const [gallery, setGallery] = React.useState(
        createDistinctSolvedGallery([
          { id: '1', completedAt: '2026-04-11T12:00:00.000Z', rows: 4, cols: 4 },
          { id: '2', completedAt: '2026-04-11T11:00:00.000Z', rows: 5, cols: 5 },
          { id: '3', completedAt: '2026-04-11T10:00:00.000Z', rows: 6, cols: 6 },
        ])
      )

      return (
        <div className="workspace-window-shell is-gallery">
          <button type="button" className="workspace-window-nav-button" aria-current="page">
            Galerie
          </button>
          <UploadGalleryPanel
            gallery={gallery}
            isLoadingGallery={false}
            onReplayEntry={vi.fn()}
            onDeleteEntries={async (entryIds) => {
              setGallery((current) => {
                const remainingEntries = current.entries.filter((entry) => !entryIds.includes(entry.id))
                return {
                  entries: remainingEntries,
                  totalEntries: remainingEntries.length,
                  lastCompletedAt: remainingEntries[0]?.completedAt ?? null,
                  lastUpdatedAt: remainingEntries[0]?.completedAt ?? null,
                }
              })
            }}
            titleId="gallery-panel-title"
            panelRole="region"
          />
        </div>
      )
    }

    const { container } = render(<GalleryDeleteFocusHarness />)
    const deleteButtons = () => Array.from(
      container.querySelectorAll<HTMLButtonElement>('button[data-gallery-action="delete"]')
    )

    const more = screen.getByRole('button', { name: 'Weitere Motivaktionen' })
    fireEvent.click(more)
    const firstDeleteButton = deleteButtons()[0]!
    firstDeleteButton.focus()
    fireEvent.click(firstDeleteButton)

    const dialog = await screen.findByRole('alertdialog')
    const confirmButton = within(dialog).getByRole('button', { name: 'Löschen' })
    fireEvent.click(confirmButton)

    await waitFor(() => {
      expect(screen.getByText('Motiv 1 von 2')).toBeTruthy()
      expect(screen.getByRole('button', { name: /^Details zu Schwer 5x5/ })).toBeTruthy()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Weitere Motivaktionen' }))
    })
  })

  it('focuses the next saved game delete action after a save is removed', async () => {
    const firstSave = createSavedGame('1', '2026-04-11T10:00:00.000Z')
    const secondSave = createSavedGame('2', '2026-04-11T11:00:00.000Z')

    const { rerender, container } = render(
      <div className="workspace-window-shell">
        <button type="button" className="workspace-window-nav-button" aria-current="page">
          Spielstände
        </button>
        <UploadSavedGamesPanel
          isLoadingSavedGames={false}
          savedGames={[firstSave, secondSave]}
          savedGamesCount={2}
          loadingSaveId={null}
          deletingSaveId="1"
          isDeletingAllSavedGames={false}
          onLoadSave={vi.fn()}
          onDeleteRequest={vi.fn()}
          onDeleteAllRequest={vi.fn()}
          titleId="saved-games-panel-title"
          panelRole="region"
        />
      </div>
    )

    const firstDeleteButton = container.querySelector<HTMLButtonElement>('button[data-save-id="1"][data-save-action="delete"]')!
    firstDeleteButton.focus()

    rerender(
      <div className="workspace-window-shell">
        <button type="button" className="workspace-window-nav-button" aria-current="page">
          Spielstände
        </button>
        <UploadSavedGamesPanel
          isLoadingSavedGames={false}
          savedGames={[secondSave]}
          savedGamesCount={1}
          loadingSaveId={null}
          deletingSaveId={null}
          isDeletingAllSavedGames={false}
          onLoadSave={vi.fn()}
          onDeleteRequest={vi.fn()}
          onDeleteAllRequest={vi.fn()}
          titleId="saved-games-panel-title"
          panelRole="region"
        />
      </div>
    )

    await waitFor(() => {
      const secondDeleteButton = container.querySelector<HTMLButtonElement>('button[data-save-id="2"][data-save-action="delete"]')
      expect(document.activeElement).toBe(secondDeleteButton)
    })
  })

  it('moves through backup actions with arrows, Pos1 and Ende', async () => {
    const backups = [createBackup('backup-a.json'), createBackup('backup-b.json')]

    render(
      <UploadBackupBrowserDialog
        backups={backups}
        isLoading={false}
        deletingFileName={null}
        onClose={vi.fn()}
        onDeleteBackup={vi.fn()}
        onSelectBackup={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Schließen' })).toBeTruthy()
    })

    const cards = () => within(screen.getByRole('group', { name: 'Lokale Backups' })).getAllByRole('button')
    cards()[0].focus()
    for (const [key, index] of [['ArrowRight', 1], ['ArrowLeft', 0], ['ArrowDown', 1], ['Home', 0], ['End', 1]] as const) {
      fireEvent.keyDown(document.activeElement!, { key })
      expect(document.activeElement).toBe(cards()[index])
      expect(cards()[index].getAttribute('aria-pressed')).toBe('true')
    }
  })

  it('confirms deletion separately and keeps the selected backup on cancel', () => {
    const backups = [createBackup('first.spbkp'), createBackup('second.spbkp')]
    const remove = vi.fn()
    const select = vi.fn()
    render(<UploadBackupBrowserDialog backups={backups} isLoading={false} deletingFileName={null}
      onClose={vi.fn()} onDeleteBackup={remove} onSelectBackup={select} />)
    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
    fireEvent.click(within(screen.getByRole('group', { name: 'Lokale Backups' })).getAllByRole('button')[1])
    click('Backup löschen')
    expect(screen.getByRole('alert').textContent).toContain('second.spbkp')
    click('Abbrechen')
    expect(remove).not.toHaveBeenCalled()
    click('Backup löschen')
    click('Endgültig löschen')
    expect(remove).toHaveBeenCalledWith(backups[1])
    expect(select).not.toHaveBeenCalled()
  })

  it('focuses the safest action first in confirm dialogs and restores focus on close', async () => {
    function ConfirmDialogHarness() {
      const [isOpen, setIsOpen] = React.useState(false)

      return (
        <div>
          <button type="button" onClick={() => setIsOpen(true)}>
            Dialog öffnen
          </button>
          {isOpen ? (
            <UploadConfirmDialog
              titleId="confirm-test-title"
              title="Wirklich löschen?"
              description={<p>Dieser Schritt ist endgültig.</p>}
              confirmLabel="Löschen"
              busyLabel="Lösche ..."
              isBusy={false}
              onCancel={() => setIsOpen(false)}
              onConfirm={vi.fn()}
            />
          ) : null}
        </div>
      )
    }

    render(<ConfirmDialogHarness />)

    const opener = screen.getByRole('button', { name: 'Dialog öffnen' })
    opener.focus()
    fireEvent.click(opener)

    const cancelButton = await screen.findByRole('button', { name: 'Abbrechen' })
    expect(document.activeElement).toBe(cancelButton)

    fireEvent.click(document.body.querySelector<HTMLElement>('.delete-confirm-overlay')!)
    expect(screen.getByRole('alertdialog', { name: 'Wirklich löschen?' })).toBeTruthy()

    fireEvent.keyDown(cancelButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Löschen' }))

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(cancelButton)

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => {
      expect(document.activeElement).toBe(opener)
    })
  })

  it('erkennt bereits gesammelte Motive auch über andere Läufe und wechselt die Zielseite', async () => {
    const date = '2026-04-10T09:00:00.000Z'
    const entry = createSolvedGalleryEntry('1', date)
    const previous = createSolvedGalleryEntry('2', date)
    const other = { ...createSolvedGalleryEntry('3', date), sourceImage: 'anderes Motiv' }
    const collections = ['Seen', 'Berge', 'Wälder', 'Städte', 'Tiere', 'Meer'].map((name, index) => ({
      id: String(index),
      name,
      imageIds: index === 0 ? [previous.id] : [other.id, 'fehlend'],
      createdAt: date,
      updatedAt: date,
    }))
    const onAdd = vi.fn(async () => {})
    render(
      <UploadCollectionPickerDialog
        entry={entry}
        galleryEntries={[entry, previous, other]}
        collections={collections}
        onCreateCollection={vi.fn()}
        onAddToCollection={onAdd}
        onClose={vi.fn()}
        isBusy={false}
      />
    )
    expect(screen.getByRole('button', { name: 'Seen Schon enthalten' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: 'Berge 1 Motiv' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Weitere Sammlungen' }))
    const target = screen.getByRole('button', { name: 'Meer 1 Motiv' })
    await waitFor(() => expect(document.activeElement).toBe(target))
    expect(onAdd).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Zu Meer hinzufügen' }))
    expect(onAdd).toHaveBeenCalledWith('5', ['1'])
  })

  it('öffnet bei leerer Sammlungsliste die Namenseingabe und behält den Entwurf nach Fehlern', async () => {
    const entry = createSolvedGalleryEntry('1', '2026-04-10T09:00:00.000Z')
    const onCreate = vi.fn().mockRejectedValueOnce(new Error('Speichern fehlgeschlagen'))
    render(
      <UploadCollectionPickerDialog
        entry={entry}
        galleryEntries={[entry]}
        collections={[]}
        onCreateCollection={onCreate}
        onAddToCollection={vi.fn()}
        onClose={vi.fn()}
        isBusy={false}
      />
    )
    const name = () => screen.getByRole('textbox', { name: 'Neue Sammlung' })
    await waitFor(() => expect(document.activeElement).toBe(name()))
    const submit = () => screen.getByRole('button', { name: 'Neu anlegen' })
    fireEvent.change(name(), { target: { value: '  ' } })
    expect(submit()).toHaveProperty('disabled', true)
    fireEvent.change(name(), { target: { value: '  Frühling  ' } })
    fireEvent.click(submit())
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Speichern fehlgeschlagen')
    expect(onCreate).toHaveBeenCalledWith('Frühling', [entry.id])
    expect(name()).toHaveProperty('value', '  Frühling  ')
  })

  it('ignores overlay clicks but keeps Escape active in editing and restart dialogs', () => {
    const closeCases: Array<{
      overlaySelector: string
      renderDialog: (onClose: () => void) => React.ReactElement
    }> = [
      {
        overlaySelector: '.collection-dialog-overlay',
        renderDialog: (onClose) => (
          <UploadCollectionPickerDialog
            collections={[]}
            entry={createSolvedGalleryEntry('1', '2026-04-10T09:00:00.000Z')}
            galleryEntries={[]}
            isBusy={false}
            onCreateCollection={vi.fn(() => Promise.resolve())}
            onAddToCollection={vi.fn(() => Promise.resolve())}
            onClose={onClose}
          />
        ),
      },
      {
        overlaySelector: '.puzzle-confirm-overlay',
        renderDialog: (onClose) => (
          <PuzzleRestartConfirmDialog
            onCancel={onClose}
            onConfirm={vi.fn()}
            confirmButtonRef={React.createRef<HTMLButtonElement>()}
          />
        ),
      },
      {
        overlaySelector: '.gallery-tag-manager-overlay',
        renderDialog: (onClose) => (
          <UploadGalleryTagManagerDialog
            tagOptions={[]}
            activeTagFilterKeys={[]}
            isBusy={false}
            onRenameTag={vi.fn(() => Promise.resolve())}
            onRemoveTag={vi.fn(() => Promise.resolve())}
            onEditEntryTags={vi.fn(() => Promise.resolve())}
            tagCategoryCatalog={{ categories: [], assignments: [], lastUpdatedAt: null }}
            tagCategorySuggestions={[]}
            onUpdateTagCategory={vi.fn(() => Promise.resolve())}
            onClassifyUnknownTags={vi.fn(() => Promise.resolve())}
            onCreateTagCategory={vi.fn(() => Promise.resolve())}
            onDeleteTagCategory={vi.fn(() => Promise.resolve())}
            onApplyTagFilters={vi.fn()}
            onClose={onClose}
          />
        ),
      },
    ]

    closeCases.forEach(({ overlaySelector, renderDialog }) => {
      const onClose = vi.fn()
      const view = render(renderDialog(onClose))
      const overlay = document.body.querySelector<HTMLElement>(overlaySelector)!

      fireEvent.click(overlay)
      expect(onClose).not.toHaveBeenCalled()

      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).toHaveBeenCalledOnce()

      view.unmount()
    })
  })

  it('restores focus to a fallback target when the original opener disappears', async () => {
    function ConfirmDialogFallbackHarness() {
      const [isOpen, setIsOpen] = React.useState(false)
      const [showOpener, setShowOpener] = React.useState(true)
      const fallbackButtonRef = React.useRef<HTMLButtonElement>(null)

      return (
        <div>
          {showOpener ? (
            <button
              type="button"
              onClick={() => {
                setShowOpener(false)
                setIsOpen(true)
              }}
            >
              Dialog öffnen
            </button>
          ) : (
            <button ref={fallbackButtonRef} type="button">
              Sicheres Ziel
            </button>
          )}
          {isOpen ? (
            <UploadConfirmDialog
              titleId="confirm-fallback-title"
              title="Wirklich ersetzen?"
              description={<p>Die urspruengliche Aktion ist nicht mehr sichtbar.</p>}
              confirmLabel="Ersetzen"
              busyLabel="Ersetze ..."
              isBusy={false}
              onCancel={() => setIsOpen(false)}
              onConfirm={vi.fn()}
              restoreFocusFallbackRef={fallbackButtonRef}
            />
          ) : null}
        </div>
      )
    }

    render(<ConfirmDialogFallbackHarness />)

    const opener = screen.getByRole('button', { name: 'Dialog öffnen' })
    opener.focus()
    fireEvent.click(opener)

    const cancelButton = await screen.findByRole('button', { name: 'Abbrechen' })
    fireEvent.click(cancelButton)

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Sicheres Ziel' }))
    })
  })

  it('jumps to the primary page focus target with Strg+Pos1', () => {
    function PrimaryFocusShortcutHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useGlobalPrimaryFocusShortcut({ scopeRef })

      return (
        <div ref={scopeRef}>
          <div
            data-testid="page-root"
            data-page-focus-root="true"
            style={{ overflowY: 'auto', maxHeight: '220px' }}
          >
            <button type="button">Andere Aktion</button>
            <button type="button" data-page-primary-focus="true">
              Primaere Aktion
            </button>
          </div>
        </div>
      )
    }

    render(<PrimaryFocusShortcutHarness />)

    const focusRoot = screen.getByTestId('page-root')
    Object.defineProperty(focusRoot, 'scrollHeight', {
      configurable: true,
      value: 640,
    })
    Object.defineProperty(focusRoot, 'clientHeight', {
      configurable: true,
      value: 220,
    })
    Object.defineProperty(focusRoot, 'scrollTo', {
      configurable: true,
      writable: true,
      value: vi.fn((options?: ScrollToOptions | number, y?: number) => {
        if (typeof options === 'number') {
          focusRoot.scrollTop = y ?? 0
          return
        }

        focusRoot.scrollTop = options?.top ?? focusRoot.scrollTop
      }),
    })
    focusRoot.scrollTop = 180

    const otherButton = screen.getByRole('button', { name: 'Andere Aktion' })
    const primaryButton = screen.getByRole('button', { name: 'Primaere Aktion' })

    otherButton.focus()
    fireEvent.keyDown(window, { key: 'Home', ctrlKey: true })

    expect(document.activeElement).toBe(primaryButton)
    expect(focusRoot.scrollTop).toBe(0)
  })

  it('focuses the puzzle board with B even when a form control has focus', () => {
    const activePuzzleState: PuzzleState = {
      tiles: [],
      board: [],
      emptyIndex: 0,
      emptyRow: 0,
      emptyCol: 0,
      moveCount: 0,
      startTime: 0,
      isSolved: false,
      isAnimating: false,
      dragState: null,
    }

    function PuzzleBoardFocusShortcutHarness() {
      const boardRef = React.useRef<HTMLCanvasElement>(null)

      usePuzzleKeyboardShortcuts({
        isRestartConfirmOpen: false,
        isHelpOpen: false,
        isPaused: false,
        areGameAidsLocked: false,
        puzzleState: activePuzzleState,
        isInteractionLocked: false,
        onFocusBoard: () => boardRef.current?.focus(),
        onTogglePause: vi.fn(),
        onQuit: vi.fn(),
        onTogglePreview: vi.fn(),
        onToggleGhostPreview: vi.fn(),
        onCycleGhostPreviewMode: vi.fn(),
        onAdjustGhostPreviewWeight: vi.fn(),
        onToggleHeatmapOverlay: vi.fn(),
        onShowTileNumbers: vi.fn(),
        onSuggestedMove: vi.fn(),
        onShowHint: vi.fn(),
        onRestart: vi.fn(),
        onUndo: vi.fn(),
        onRedo: vi.fn(),
      })

      return (
        <div>
          <label>
            Lautstaerke
            <input type="range" min="0" max="100" defaultValue="50" />
          </label>
          <canvas ref={boardRef} tabIndex={0} aria-label="Puzzlebrett" />
        </div>
      )
    }

    render(<PuzzleBoardFocusShortcutHarness />)

    const volumeSlider = screen.getByLabelText('Lautstaerke')
    const board = screen.getByLabelText('Puzzlebrett')

    volumeSlider.focus()
    fireEvent.keyDown(volumeSlider, { key: 'b' })

    expect(document.activeElement).toBe(board)
  })

  it('toggles puzzle pause with P even while the puzzle is paused', () => {
    const activePuzzleState: PuzzleState = {
      tiles: [],
      board: [],
      emptyIndex: 0,
      emptyRow: 0,
      emptyCol: 0,
      moveCount: 0,
      startTime: 0,
      isSolved: false,
      isAnimating: false,
      dragState: null,
    }
    const onTogglePause = vi.fn()
    const onShowHint = vi.fn()

    function PuzzlePauseShortcutHarness() {
      usePuzzleKeyboardShortcuts({
        isRestartConfirmOpen: false,
        isHelpOpen: false,
        isPaused: true,
        areGameAidsLocked: false,
        puzzleState: activePuzzleState,
        isInteractionLocked: true,
        onFocusBoard: vi.fn(),
        onTogglePause,
        onQuit: vi.fn(),
        onTogglePreview: vi.fn(),
        onToggleGhostPreview: vi.fn(),
        onCycleGhostPreviewMode: vi.fn(),
        onAdjustGhostPreviewWeight: vi.fn(),
        onToggleHeatmapOverlay: vi.fn(),
        onShowTileNumbers: vi.fn(),
        onSuggestedMove: vi.fn(),
        onShowHint,
        onRestart: vi.fn(),
        onUndo: vi.fn(),
        onRedo: vi.fn(),
      })

      return <button type="button">Pause-Overlay</button>
    }

    render(<PuzzlePauseShortcutHarness />)

    fireEvent.keyDown(window, { key: 'p' })
    fireEvent.keyDown(window, { key: 'h' })

    expect(onTogglePause).toHaveBeenCalledTimes(1)
    expect(onShowHint).not.toHaveBeenCalled()
  })

  it('blocks every game-aid shortcut during a medal run', () => {
    const activePuzzleState: PuzzleState = {
      tiles: [],
      board: [],
      emptyIndex: 0,
      emptyRow: 0,
      emptyCol: 0,
      moveCount: 0,
      startTime: 0,
      isSolved: false,
      isAnimating: false,
      dragState: null,
    }
    const gameAidCallbacks = {
      onTogglePreview: vi.fn(),
      onToggleGhostPreview: vi.fn(),
      onCycleGhostPreviewMode: vi.fn(),
      onAdjustGhostPreviewWeight: vi.fn(),
      onToggleHeatmapOverlay: vi.fn(),
      onShowTileNumbers: vi.fn(),
      onSuggestedMove: vi.fn(),
      onShowHint: vi.fn(),
      onUndo: vi.fn(),
      onRedo: vi.fn(),
    }
    const onTogglePause = vi.fn()
    const onRestart = vi.fn()

    function MedalRunShortcutHarness() {
      usePuzzleKeyboardShortcuts({
        isRestartConfirmOpen: false,
        isHelpOpen: false,
        isPaused: false,
        areGameAidsLocked: true,
        puzzleState: activePuzzleState,
        isInteractionLocked: false,
        onFocusBoard: vi.fn(),
        onTogglePause,
        onQuit: vi.fn(),
        ...gameAidCallbacks,
        onRestart,
      })

      return <button type="button">Medaillenlauf</button>
    }

    render(<MedalRunShortcutHarness />)

    for (const key of [' ', 'g', 'G', '+', '-', 'm', 'n', 'Enter', 'h']) {
      fireEvent.keyDown(window, { key, shiftKey: key === 'G' })
    }
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'y', ctrlKey: true })

    Object.values(gameAidCallbacks).forEach((callback) => {
      expect(callback).not.toHaveBeenCalled()
    })

    fireEvent.keyDown(window, { key: 'p' })
    fireEvent.keyDown(window, { key: 'r' })

    expect(onTogglePause).toHaveBeenCalledTimes(1)
    expect(onRestart).toHaveBeenCalledTimes(1)
  })

  it('scrolls focused actions smoothly into view while tabbing even if they are only partly visible', () => {
    function TabNavigationHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useButtonOnlyTabNavigation(scopeRef)

      return (
        <div ref={scopeRef}>
          <div
            data-testid="scroll-root"
            data-page-focus-root="true"
            style={{ overflowY: 'auto', maxHeight: '160px' }}
          >
            <button type="button">Erste Aktion</button>
            <button type="button">Zweite Aktion</button>
          </div>
        </div>
      )
    }

    render(<TabNavigationHarness />)

    const scrollRoot = screen.getByTestId('scroll-root')
    Object.defineProperty(scrollRoot, 'clientHeight', {
      configurable: true,
      value: 160,
    })
    Object.defineProperty(scrollRoot, 'scrollHeight', {
      configurable: true,
      value: 420,
    })
    const scrollToSpy = vi.fn((options?: ScrollToOptions | number, y?: number) => {
      if (typeof options === 'number') {
        scrollRoot.scrollTop = y ?? 0
        return
      }

      scrollRoot.scrollTop = options?.top ?? scrollRoot.scrollTop
    })
    Object.defineProperty(scrollRoot, 'scrollTo', {
      configurable: true,
      writable: true,
      value: scrollToSpy,
    })

    const firstButton = screen.getByRole('button', { name: 'Erste Aktion' })
    const secondButton = screen.getByRole('button', { name: 'Zweite Aktion' })

    firstButton.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 120,
      bottom: 40,
      width: 120,
      height: 40,
      toJSON: () => ({}),
    })

    secondButton.getBoundingClientRect = () => ({
      x: 0,
      y: 130,
      top: 130,
      left: 0,
      right: 120,
      bottom: 170,
      width: 120,
      height: 40,
      toJSON: () => ({}),
    })

    scrollRoot.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 200,
      bottom: 160,
      width: 200,
      height: 160,
      toJSON: () => ({}),
    })

    firstButton.focus()
    fireEvent.keyDown(window, { key: 'Tab' })

    expect(document.activeElement).toBe(secondButton)
    expect(scrollRoot.scrollTop).toBe(130)
    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 130,
      left: 0,
      behavior: 'smooth',
    })
  })

  it('does not scroll the page when a newly focused start action is already visible', () => {
    function VisibleTabHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useButtonOnlyTabNavigation(scopeRef)

      return (
        <div ref={scopeRef}>
          <div>
            <button type="button">Palette</button>
            <button type="button">Spiel starten</button>
          </div>
        </div>
      )
    }

    render(<VisibleTabHarness />)

    const firstButton = screen.getByRole('button', { name: 'Palette' })
    const startButton = screen.getByRole('button', { name: 'Spiel starten' })
    const scrollIntoViewSpy = vi.fn()

    Object.defineProperty(startButton, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: scrollIntoViewSpy,
    })
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      writable: true,
      value: 900,
    })
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1400,
    })

    firstButton.getBoundingClientRect = () => ({
      x: 64,
      y: 120,
      top: 120,
      left: 64,
      right: 204,
      bottom: 164,
      width: 140,
      height: 44,
      toJSON: () => ({}),
    })

    startButton.getBoundingClientRect = () => ({
      x: 260,
      y: 300,
      top: 300,
      left: 260,
      right: 420,
      bottom: 348,
      width: 160,
      height: 48,
      toJSON: () => ({}),
    })

    firstButton.focus()
    fireEvent.keyDown(window, { key: 'Tab' })

    expect(document.activeElement).toBe(startButton)
    expect(scrollIntoViewSpy).not.toHaveBeenCalled()
  })

  it('stops auto-scrolling restored focus targets after Escape until another navigation key is used', () => {
    function EscapeRestoreHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useButtonOnlyTabNavigation(scopeRef)

      return (
        <div ref={scopeRef}>
          <div
            data-testid="escape-scroll-root"
            data-page-focus-root="true"
            style={{ overflowY: 'auto', maxHeight: '160px' }}
          >
            <button type="button">Erste Aktion</button>
            <button type="button">Wiederhergestellte Aktion</button>
          </div>
        </div>
      )
    }

    render(<EscapeRestoreHarness />)

    const scrollRoot = screen.getByTestId('escape-scroll-root')
    Object.defineProperty(scrollRoot, 'clientHeight', {
      configurable: true,
      value: 160,
    })
    Object.defineProperty(scrollRoot, 'scrollHeight', {
      configurable: true,
      value: 420,
    })
    const scrollToSpy = vi.fn((options?: ScrollToOptions | number, y?: number) => {
      if (typeof options === 'number') {
        scrollRoot.scrollTop = y ?? 0
        return
      }

      scrollRoot.scrollTop = options?.top ?? scrollRoot.scrollTop
    })
    Object.defineProperty(scrollRoot, 'scrollTo', {
      configurable: true,
      writable: true,
      value: scrollToSpy,
    })

    const firstButton = screen.getByRole('button', { name: 'Erste Aktion' })
    const restoredButton = screen.getByRole('button', { name: 'Wiederhergestellte Aktion' })

    firstButton.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 120,
      bottom: 40,
      width: 120,
      height: 40,
      toJSON: () => ({}),
    })

    restoredButton.getBoundingClientRect = () => ({
      x: 0,
      y: 210,
      top: 210,
      left: 0,
      right: 180,
      bottom: 250,
      width: 180,
      height: 40,
      toJSON: () => ({}),
    })

    scrollRoot.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 200,
      bottom: 160,
      width: 200,
      height: 160,
      toJSON: () => ({}),
    })

    firstButton.focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(document.activeElement).toBe(restoredButton)
    expect(scrollToSpy).toHaveBeenCalledTimes(1)

    scrollToSpy.mockClear()
    scrollRoot.scrollTop = 0

    firstButton.focus()
    fireEvent.keyDown(window, { key: 'Escape' })
    restoredButton.focus()

    expect(document.activeElement).toBe(restoredButton)
    expect(scrollToSpy).not.toHaveBeenCalled()
  })

  it('keeps tab navigation in the stats history aligned to the workspace overlay instead of hidden inner wrappers', () => {
    function StatsHistoryTabHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useButtonOnlyTabNavigation(scopeRef)

      return (
        <div ref={scopeRef}>
          <div
            className="workspace-window-overlay"
            data-page-focus-root="true"
            style={{
              overflowY: 'auto',
              paddingTop: '12px',
              paddingBottom: '16px',
              scrollPaddingTop: '20px',
              scrollPaddingBottom: '28px',
            }}
          >
            <div className="workspace-window-shell">
              <div className="dashboard-panel-scroll">
                <div className="stats-report-stack">
                  <UploadStatsHistorySection
                    isLoadingStats={false}
                    completionHistory={[
                      createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
                      createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
                    ]}
                    filteredHistory={[
                      createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
                      createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
                    ]}
                    historyFilter="6x6"
                    historyFilterOptions={[
                      { id: 'all', label: 'Alle Siege' },
                      { id: '3x3', label: 'Leicht' },
                      { id: '4x4', label: 'Normal' },
                      { id: '5x5', label: 'Schwer' },
                      { id: '6x6', label: 'Sehr Schwer' },
                    ]}
                    standardDifficultyStats={[]}
                    onHistoryFilterChange={vi.fn()}
                    onReloadView={vi.fn()}
                    onBackToStart={vi.fn()}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )
    }

    render(<StatsHistoryTabHarness />)

    const overlay = document.body.querySelector<HTMLElement>('.workspace-window-overlay')!
    const collapsibleSection = document.body.querySelector<HTMLElement>('.raw-sheet')!
    const collapseBody = document.body.querySelector<HTMLElement>('.raw-body')!
    const tableShell = document.body.querySelector<HTMLElement>('.raw-scroll')!
    const veryHardFilterButton = screen.getByRole('button', { name: 'Sehr Schwer' })
    const firstSortButton = screen.getByRole('button', { name: /datum/i })

    Object.defineProperty(overlay, 'clientHeight', {
      configurable: true,
      value: 220,
    })
    Object.defineProperty(overlay, 'scrollHeight', {
      configurable: true,
      value: 820,
    })
    overlay.scrollTop = 0
    const overlayScrollToSpy = vi.fn((options?: ScrollToOptions | number, y?: number) => {
      if (typeof options === 'number') {
        overlay.scrollTop = y ?? 0
        return
      }

      overlay.scrollTop = options?.top ?? overlay.scrollTop
    })
    Object.defineProperty(overlay, 'scrollTo', {
      configurable: true,
      writable: true,
      value: overlayScrollToSpy,
    })
    overlay.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 980,
      bottom: 220,
      width: 980,
      height: 220,
      toJSON: () => ({}),
    })

    Object.defineProperty(collapsibleSection, 'clientHeight', {
      configurable: true,
      value: 260,
    })
    Object.defineProperty(collapsibleSection, 'scrollHeight', {
      configurable: true,
      value: 520,
    })
    const sectionScrollToSpy = vi.fn()
    Object.defineProperty(collapsibleSection, 'scrollTo', {
      configurable: true,
      writable: true,
      value: sectionScrollToSpy,
    })

    Object.defineProperty(collapseBody, 'clientHeight', {
      configurable: true,
      value: 220,
    })
    Object.defineProperty(collapseBody, 'scrollHeight', {
      configurable: true,
      value: 500,
    })
    const collapseBodyScrollToSpy = vi.fn()
    Object.defineProperty(collapseBody, 'scrollTo', {
      configurable: true,
      writable: true,
      value: collapseBodyScrollToSpy,
    })

    Object.defineProperty(tableShell, 'clientHeight', {
      configurable: true,
      value: 140,
    })
    Object.defineProperty(tableShell, 'scrollHeight', {
      configurable: true,
      value: 140,
    })
    tableShell.getBoundingClientRect = () => ({
      x: 0,
      y: 188,
      top: 188,
      left: 0,
      right: 980,
      bottom: 328,
      width: 980,
      height: 140,
      toJSON: () => ({}),
    })

    veryHardFilterButton.getBoundingClientRect = () => ({
      x: 0,
      y: 126,
      top: 126,
      left: 0,
      right: 140,
      bottom: 158,
      width: 140,
      height: 32,
      toJSON: () => ({}),
    })

    firstSortButton.getBoundingClientRect = () => ({
      x: 0,
      y: 196,
      top: 196,
      left: 0,
      right: 180,
      bottom: 236,
      width: 180,
      height: 40,
      toJSON: () => ({}),
    })

    veryHardFilterButton.focus()
    fireEvent.keyDown(window, { key: 'Tab' })

    expect(document.activeElement).toBe(firstSortButton)
    expect(overlay.scrollTop).toBe(176)
    expect(overlayScrollToSpy).toHaveBeenCalledWith({
      top: 176,
      left: 0,
      behavior: 'smooth',
    })
    expect(sectionScrollToSpy).not.toHaveBeenCalled()
    expect(collapseBodyScrollToSpy).not.toHaveBeenCalled()
  })

  it('scrolls wide table actions horizontally into view inside table shells while keeping the vertical overlay stable', () => {
    function HorizontalTableTabHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useButtonOnlyTabNavigation(scopeRef)

      return (
        <div ref={scopeRef}>
          <div
            className="workspace-window-overlay"
            data-page-focus-root="true"
            style={{ overflowY: 'auto', maxHeight: '220px' }}
          >
            <div className="stats-table-shell" style={{ overflowX: 'auto', maxWidth: '240px', padding: '8px' }}>
              <div style={{ display: 'flex', gap: '12px', width: '520px' }}>
                <button type="button">Datum</button>
                <button type="button">Datenquelle</button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    render(<HorizontalTableTabHarness />)

    const overlay = document.body.querySelector<HTMLElement>('.workspace-window-overlay')!
    const tableShell = document.body.querySelector<HTMLElement>('.stats-table-shell')!
    const firstButton = screen.getByRole('button', { name: 'Datum' })
    const secondButton = screen.getByRole('button', { name: 'Datenquelle' })

    Object.defineProperty(overlay, 'clientHeight', {
      configurable: true,
      value: 220,
    })
    Object.defineProperty(overlay, 'scrollHeight', {
      configurable: true,
      value: 220,
    })
    overlay.scrollTop = 0
    const overlayScrollToSpy = vi.fn()
    Object.defineProperty(overlay, 'scrollTo', {
      configurable: true,
      writable: true,
      value: overlayScrollToSpy,
    })
    overlay.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: 320,
      bottom: 220,
      width: 320,
      height: 220,
      toJSON: () => ({}),
    })

    Object.defineProperty(tableShell, 'clientWidth', {
      configurable: true,
      value: 240,
    })
    Object.defineProperty(tableShell, 'scrollWidth', {
      configurable: true,
      value: 520,
    })
    Object.defineProperty(tableShell, 'clientHeight', {
      configurable: true,
      value: 80,
    })
    Object.defineProperty(tableShell, 'scrollHeight', {
      configurable: true,
      value: 80,
    })
    tableShell.scrollLeft = 0
    const tableShellScrollToSpy = vi.fn((options?: ScrollToOptions | number, y?: number) => {
      if (typeof options === 'number') {
        tableShell.scrollLeft = y ?? 0
        return
      }

      tableShell.scrollLeft = options?.left ?? tableShell.scrollLeft
    })
    Object.defineProperty(tableShell, 'scrollTo', {
      configurable: true,
      writable: true,
      value: tableShellScrollToSpy,
    })
    tableShell.getBoundingClientRect = () => ({
      x: 0,
      y: 24,
      top: 24,
      left: 0,
      right: 240,
      bottom: 104,
      width: 240,
      height: 80,
      toJSON: () => ({}),
    })

    firstButton.getBoundingClientRect = () => ({
      x: 12,
      y: 40,
      top: 40,
      left: 12,
      right: 112,
      bottom: 76,
      width: 100,
      height: 36,
      toJSON: () => ({}),
    })

    secondButton.getBoundingClientRect = () => ({
      x: 280,
      y: 40,
      top: 40,
      left: 280,
      right: 420,
      bottom: 76,
      width: 140,
      height: 36,
      toJSON: () => ({}),
    })

    firstButton.focus()
    fireEvent.keyDown(window, { key: 'Tab' })

    expect(document.activeElement).toBe(secondButton)
    expect(tableShell.scrollLeft).toBe(272)
    expect(tableShellScrollToSpy).toHaveBeenCalledWith({
      top: 0,
      left: 272,
      behavior: 'smooth',
    })
    expect(overlayScrollToSpy).not.toHaveBeenCalled()
  })

  it('focuses the first backup action and restores focus after closing the backup browser', async () => {
    function BackupDialogHarness() {
      const [isOpen, setIsOpen] = React.useState(false)

      return (
        <div>
          <button type="button" onClick={() => setIsOpen(true)}>
            Backupbrowser öffnen
          </button>
          {isOpen ? (
            <UploadBackupBrowserDialog
              backups={[createBackup('backup-a.json'), createBackup('backup-b.json')]}
              isLoading={false}
              deletingFileName={null}
              onClose={() => setIsOpen(false)}
              onDeleteBackup={vi.fn()}
              onSelectBackup={vi.fn()}
            />
          ) : null}
        </div>
      )
    }

    render(<BackupDialogHarness />)

    const opener = screen.getByRole('button', { name: 'Backupbrowser öffnen' })
    opener.focus()
    fireEvent.click(opener)

    const selectButtons = await screen.findAllByRole('button', { name: /Spielstände.*Siege.*Motive/ })
    const firstSelectButton = selectButtons[0]!
    expect(document.activeElement).toBe(firstSelectButton)

    fireEvent.click(document.body.querySelector<HTMLElement>('.backup-browser-overlay')!)
    expect(screen.getByRole('dialog', { name: 'Backups' })).toBeTruthy()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => {
      expect(document.activeElement).toBe(opener)
    })
  })

  it('focuses the first timeline replay in gallery details and restores focus after closing', async () => {
    function GalleryDetailHarness() {
      const [isOpen, setIsOpen] = React.useState(false)
      const detailEntry = createGalleryDisplayEntry('9', '2026-04-11T12:00:00.000Z')
      detailEntry.representativeEntry.replaySetup = {
        version: 1,
        startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
        emptyIndex: 15,
        shuffleMoves: ['tile-15'],
      }
      const bestTimeEntry = {
        ...createSolvedGalleryEntry('10', '2026-04-10T09:00:00.000Z'),
        time: 80,
        moves: 24,
      }
      const otherDifficultyEntry = {
        ...createSolvedGalleryEntry('11', '2026-04-09T09:00:00.000Z'),
        config: { rows: 5, cols: 5 },
        time: 180,
        moves: 70,
      }

      detailEntry.motifReplaySummary = {
        ...detailEntry.motifReplaySummary,
        allEntries: [detailEntry.representativeEntry, bestTimeEntry, otherDifficultyEntry],
        totalSolveCount: 3,
        replayableSolveCount: 3,
        bestTimeEntry,
        bestMovesEntry: bestTimeEntry,
      }

      return (
        <div>
          <button type="button" onClick={() => setIsOpen(true)}>
            Galerie-Detail öffnen
          </button>
          {isOpen ? (
            <UploadGalleryDetailDialog
              entry={detailEntry}
              onReplayEntry={vi.fn()}
              onCollectEntry={vi.fn()}
              onClose={() => setIsOpen(false)}
            />
          ) : null}
        </div>
      )
    }

    render(<GalleryDetailHarness />)

    const opener = screen.getByRole('button', { name: 'Galerie-Detail öffnen' })
    opener.focus()
    fireEvent.click(opener)

    fireEvent.click(document.body.querySelector<HTMLElement>('.gallery-detail-overlay')!)
    expect(screen.getByRole('dialog', { name: /Normal 4x4/i })).toBeTruthy()

    const collectButton = screen.getByRole('button', { name: /zu einer Sammlung hinzufügen/i })
    const newGame = screen.getByRole('button', { name: /komplett neu spielen/i })
    collectButton.focus()
    fireEvent.keyDown(collectButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(newGame)

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(screen.getByText('Eigenständige Läufe')).toBeTruthy()
    expect(screen.getByText('Aktuell')).toBeTruthy()
    expect(screen.getByText('Bestzeit')).toBeTruthy()
    expect(screen.getByText('Bestweg')).toBeTruthy()
    expect(screen.getByText('Andere Stufe')).toBeTruthy()
    expect(screen.getByText('+0:19 zur Bestzeit')).toBeTruthy()
    expect(screen.getAllByText(/vs\. vorher/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText('gleiche Stufe').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.gallery-detail-timeline-preview img')).toHaveLength(2)
    expect(document.querySelectorAll('.gallery-detail-timeline-preview.has-start-board')).toHaveLength(1)
    expect(document.querySelectorAll('.gallery-detail-timeline-preview .gallery-start-board-preview-tile')).toHaveLength(16)
    expect(document.querySelectorAll('.gallery-detail-timeline-preview .gallery-start-board-preview-tile.is-empty')).toHaveLength(1)
    expect(screen.queryByText('Schnellstarts')).toBeNull()
    expect(screen.queryByRole('button', { name: /bestzeit spielen/i })).toBeNull()
    const timelineButtons = screen.getAllByRole('button', { name: /lauf normal 4x4 vom/i })
    const motifNewButtons = screen.getAllByRole('button', { name: /motiv normal 4x4 vom/i })
    expect(timelineButtons).toHaveLength(2)
    expect(motifNewButtons).toHaveLength(1)
    await waitFor(() => {
      expect(document.activeElement).toBe(motifNewButtons[0])
    })
    timelineButtons[0].focus()
    fireEvent.keyDown(timelineButtons[0], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(timelineButtons[1])

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => {
      expect(document.activeElement).toBe(opener)
    })
  })

  it('moves through similar motif detail cards and focuses the newly selected motif action', async () => {
    const firstEntry = createGalleryDisplayEntry('61', '2026-04-11T12:00:00.000Z')
    const secondEntry = createGalleryDisplayEntry('62', '2026-04-10T12:00:00.000Z')
    const thirdEntry = createGalleryDisplayEntry('63', '2026-04-09T12:00:00.000Z')
    const entries = [firstEntry, secondEntry, thirdEntry]

    function SimilarMotifHarness() {
      const [selectedEntry, setSelectedEntry] = React.useState(firstEntry)

      return (
        <UploadGalleryDetailDialog
          entry={selectedEntry}
          onReplayEntry={vi.fn()}
          onOpenSimilarEntry={setSelectedEntry}
          similarEntries={entries.filter((entry) => entry.id !== selectedEntry.id)}
          onClose={vi.fn()}
        />
      )
    }

    render(<SimilarMotifHarness />)

    fireEvent.click(screen.getByRole('button', { name: 'Ähnliche Motive' }))
    const similarButtons = screen.getAllByRole('button', { name: /Ähnliches Motiv/i })
    mockElementRect(similarButtons[0]!, { left: 0, top: 0, width: 180, height: 120 })
    mockElementRect(similarButtons[1]!, { left: 220, top: 0, width: 180, height: 120 })

    similarButtons[0]!.focus()
    fireEvent.keyDown(similarButtons[0]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(similarButtons[1])

    fireEvent.keyDown(similarButtons[1]!, { key: 'Home' })
    expect(document.activeElement).toBe(similarButtons[0])

    fireEvent.click(similarButtons[0]!)
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', {
        name: /Motiv Normal 4x4 vom 10\.04\.2026.*komplett neu spielen/i,
      }))
    })
  })

  it('groups repeated challenges against the same run in a duel card', async () => {
    const onReplayEntry = vi.fn()
    const detailEntry = createGalleryDisplayEntry('20', '2026-04-11T12:00:00.000Z')
    const target = {
      ...createSolvedGalleryEntry('21', '2026-04-10T09:00:00.000Z'),
      time: 120,
      moves: 40,
      assistanceMode: 'clean' as const,
      replaySetup: {
        version: 1 as const,
        startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
        emptyIndex: 15,
        shuffleMoves: ['tile-15'],
      },
    }
    const goldAttempt = {
      ...createSolvedGalleryEntry('22', '2026-04-11T09:00:00.000Z'),
      time: 105,
      moves: 36,
      challengeTargetId: target.id,
      challengeMedal: 'gold' as const,
    }
    const bronzeAttempt = {
      ...createSolvedGalleryEntry('23', '2026-04-11T10:00:00.000Z'),
      time: 130,
      moves: 44,
      challengeTargetId: target.id,
      challengeMedal: 'bronze' as const,
    }

    detailEntry.motifReplaySummary = {
      ...detailEntry.motifReplaySummary,
      allEntries: [detailEntry.representativeEntry, bronzeAttempt, goldAttempt, target],
      totalSolveCount: 4,
      replayableSolveCount: 4,
      bestChallengeMedal: 'gold',
      challengeSolveCount: 2,
    }

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={onReplayEntry}
        onClose={vi.fn()}
      />
    )

    const comparison = screen.getByRole('table', { name: 'Zeit und Netto-Züge im Vergleich' })
    const bestRow = within(comparison).getByRole('row', { name: /Bestwert.*1:45.*36/ })
    expect(within(bestRow).getByRole('img', { name: 'Gold' })).toBeTruthy()
    expect(within(comparison).getByRole('row', { name: 'Vorsprung 0:15 4' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Medaillen-Entwicklung' }))
    const history = screen.getByRole('list', { name: 'Medaillen nach Datum' })
    expect(history.textContent).toMatch(/Gold.*Bronze/)
    expect(screen.getByRole('button', { name: 'Vorlage herausfordern' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(screen.getByText('Challenge-Startzustand-Serien')).toBeTruthy()
    expect(screen.queryByText('2 Versuche')).toBeNull()
    expect(screen.queryByText('1 mit verbessertem Zielwert')).toBeNull()
    expect(screen.getByText('Eigenständiger Lauf')).toBeTruthy()
    expect(screen.getByText('Startzustand-Serie 1')).toBeTruthy()
    expect(screen.getByText((_, element) => element?.textContent === 'Bester Lauf: 1:45 - 36 Züge')).toBeTruthy()
    const initialExpandButton = screen.getByRole('button', { name: 'Challenge-Serie 1 ausklappen' })
    expect(initialExpandButton.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Vorlage dieser Serie')).toBeNull()
    fireEvent.click(initialExpandButton)
    await waitFor(() => {
      expect(screen.getByText('Vorlage dieser Serie')).toBeTruthy()
    })
    expect(screen.getByText('Vorlage dieser Serie')).toBeTruthy()
    expect(screen.getAllByText('Medaillen-Entwicklung')).toHaveLength(2)
    expect(screen.getByLabelText('Medaillen-Entwicklung: Gold zu Bronze')).toBeTruthy()
    expect(screen.getByText('Medaillenläufe')).toBeTruthy()
    expect(screen.getByText('Versuch 1 von 2')).toBeTruthy()
    expect(screen.getByText('Versuch 2 von 2')).toBeTruthy()
    const attemptRows = document.querySelectorAll<HTMLElement>('.gallery-detail-challenge-attempt')
    expect(attemptRows).toHaveLength(2)
    expect(within(attemptRows[0]!).getByText(/Gold.*Bester Versuch/)).toBeTruthy()
    expect(within(attemptRows[1]!).getByText('Bronze')).toBeTruthy()
    expect(document.querySelectorAll('.gallery-detail-challenge-start-board.has-start-board')).toHaveLength(1)
    expect(document.querySelectorAll('.gallery-detail-challenge-start-board .gallery-start-board-preview-tile')).toHaveLength(16)
    expect(document.querySelectorAll('.gallery-detail-challenge-start-board .gallery-start-board-preview-tile.is-empty')).toHaveLength(1)
    expect(screen.getByText(/Gold · Bester Versuch/)).toBeTruthy()
    expect(screen.getByText('Noch keine Übungsläufe für diesen Startzustand.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', {
      name: 'Startzustand der Challenge-Serie 1 als Übung starten',
    }))
    expect(onReplayEntry).toHaveBeenCalledWith(target, 'practice')
    onReplayEntry.mockClear()

    const collapseButton = screen.getByRole('button', { name: 'Challenge-Serie 1 einklappen' })
    const seriesBody = document.getElementById(collapseButton.getAttribute('aria-controls') ?? '')
    expect(seriesBody).toBeTruthy()
    expect(collapseButton.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(collapseButton)
    expect(screen.getByText('Startzustand-Serie 1')).toBeTruthy()
    const expandButton = screen.getByRole('button', { name: 'Challenge-Serie 1 ausklappen' })
    expect(expandButton.getAttribute('aria-expanded')).toBe('false')
    await waitFor(() => {
      expect(document.getElementById(collapseButton.getAttribute('aria-controls') ?? '')).toBeNull()
    })
    fireEvent.click(expandButton)
    await waitFor(() => {
      expect(document.getElementById(expandButton.getAttribute('aria-controls') ?? '')).toBeTruthy()
    })
    expect(screen.getByText('Vorlage dieser Serie')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Vergleich' }))
    fireEvent.click(screen.getByRole('button', { name: 'Vorlage herausfordern' }))
    expect(screen.getByText('Medaillen-Regeln')).toBeTruthy()
    const limits = within(screen.getByRole('table', { name: 'Grenzwerte für Medaillen' }))
    expect(limits.getByRole('row', { name: /Bronze.*Genau ein Ziel.*1:59 39/ })).toBeTruthy()
    expect(limits.getByRole('row', { name: /Silber.*Beide Ziele.*1:59 39/ })).toBeTruthy()
    expect(limits.getByRole('row', { name: /Gold.*−20 %.*1:36 32/ })).toBeTruthy()
    expect(limits.getByRole('row', { name: /Diamant.*−40 %.*1:12 24/ })).toBeTruthy()
    const challengeOverlay = document.querySelector<HTMLElement>('.gallery-challenge-start-overlay')
    const detailOverlay = document.querySelector<HTMLElement>('.gallery-detail-overlay')
    expect(challengeOverlay).toBeTruthy()
    expect(detailOverlay).toBeTruthy()
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(2)
    expect(onReplayEntry).not.toHaveBeenCalled()
    fireEvent.click(challengeOverlay!)
    expect(screen.getByText('Medaillen-Regeln')).toBeTruthy()
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Challenge starten' }))
    expect(onReplayEntry).toHaveBeenCalledWith(target, 'run')
    expect(screen.queryByRole('button', { name: /versuch.*herausfordern/i })).toBeNull()
  })

  it('zeigt für kurze Vorlagen nur erreichbare Medaillengrenzen und rundet Prozentziele ab', () => {
    const target = createSolvedGalleryEntry('12', '2026-04-10T09:00:00.000Z')
    const onCancel = vi.fn()
    const dialog = (time: number, moves: number) => (
      <GalleryChallengeStartDialog target={{ ...target, time, moves }} onCancel={onCancel} onConfirm={vi.fn()} />
    )
    const { rerender } = render(dialog(121, 81))
    expect(screen.getByRole('row', { name: /Gold.*1:36 64/ })).toBeTruthy()
    expect(screen.getByRole('row', { name: /Diamant.*1:12 48/ })).toBeTruthy()
    rerender(dialog(1, 1))
    expect(screen.getByRole('row', { name: /Bronze.*0:00 –/ })).toBeTruthy()
    expect(screen.getAllByText('Nicht erreichbar')).toHaveLength(3)
    rerender(dialog(0, 3))
    expect(screen.getByRole('row', { name: /Bronze.*– 2/ })).toBeTruthy()
    rerender(dialog(0, 1))
    expect(screen.getAllByText('Nicht erreichbar')).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('zeigt gemischte Abweichungen und erhält den Medaillenlauf bei fehlender Vorlage', () => {
    const entry = createGalleryDisplayEntry('31', '2026-04-11T12:00:00.000Z')
    const attempt = { ...entry.representativeEntry, challengeTargetId: '30', challengeMedal: 'bronze' as const }
    const target = { ...createSolvedGalleryEntry('30', '2026-04-10T12:00:00.000Z'), time: 130, moves: 45 }
    const detail = (runs: SolvedGalleryEntry[]) => (
      <UploadGalleryDetailDialog
        entry={{ ...entry, motifReplaySummary: { ...entry.motifReplaySummary, allEntries: runs } }}
        onReplayEntry={vi.fn()}
        onClose={vi.fn()}
      />
    )
    const { rerender } = render(detail([attempt, target]))
    expect(screen.getByRole('row', { name: 'Differenz −0:09 +6' })).toBeTruthy()
    expect(screen.queryByText('Vorsprung')).toBeNull()
    rerender(detail([attempt]))
    expect(screen.getByRole('row', { name: /Bestwert.*2:01.*51/ })).toBeTruthy()
    expect(screen.queryByText('Differenz')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Vorlage herausfordern' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Startzustand üben' })).toBeNull()
  })

  it('shows the saved start board preview for estimated origin series without a real template', () => {
    const onReplayEntry = vi.fn()
    const estimatedChallengeTarget = {
      entryId: 'synthetic:source:4x4:crop:start:estimate-v1',
      completedAt: '2026-04-10T09:00:00.000Z',
      time: 360,
      moves: 180,
      actionMoves: 180,
      assistanceMode: 'clean' as const,
      synthetic: true,
      estimate: {
        version: 1 as const,
        method: 'heuristic-personal-v1' as const,
        heuristicScore: 16,
        createdAt: '2026-04-10T09:00:00.000Z',
        personalMedianApplied: false,
      },
    }
    const detailEntry = createGalleryDisplayEntry('24', '2026-04-12T12:00:00.000Z')
    const softRun = {
      ...createSolvedGalleryEntry('25', '2026-04-11T09:00:00.000Z'),
      challengeTargetId: estimatedChallengeTarget.entryId,
      estimatedChallengeTarget,
      replaySetup: {
        version: 1 as const,
        startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
        emptyIndex: 15,
        shuffleMoves: ['tile-15'],
      },
    }

    detailEntry.motifReplaySummary = {
      ...detailEntry.motifReplaySummary,
      allEntries: [detailEntry.representativeEntry, softRun],
      totalSolveCount: 2,
      replayableSolveCount: 2,
      bestChallengeMedal: null,
      challengeSolveCount: 0,
    }

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={onReplayEntry}
        onClose={vi.fn()}
      />
    )

    expect(screen.queryByRole('button', { name: 'Vorlage herausfordern' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Qualifikationslauf starten' }))
    expect(onReplayEntry).toHaveBeenCalledWith(softRun, 'qualification')

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(screen.getByText('Startzustand-Serie 1')).toBeTruthy()
    expect(screen.getByText(/Gestartet mit geschätztem Ziel/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Challenge-Serie 1 ausklappen' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Challenge-Serie 1 ausklappen' }))
    expect(screen.getByText('Geschätztes Ziel')).toBeTruthy()
    expect(screen.getByLabelText('Werte des geschätzten Ziels')).toBeTruthy()
    expect(screen.queryByText('Echte Vorlage')).toBeNull()
    expect(screen.queryByText(/und die echte Vorlage dieses Startbretts/)).toBeNull()
    expect(screen.queryByText('Archiv')).toBeNull()
    expect(document.querySelectorAll('.gallery-detail-challenge-start-board.has-start-board')).toHaveLength(1)
    expect(document.querySelectorAll('.gallery-detail-challenge-start-board .gallery-start-board-preview-tile')).toHaveLength(16)
    expect(document.querySelectorAll('.gallery-detail-challenge-start-board .gallery-start-board-preview-tile.is-empty')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', {
      name: 'Startzustand der Challenge-Serie 1 als Übung starten',
    }))
    expect(onReplayEntry).toHaveBeenCalledWith(softRun, 'practice')
  })

  it('assigns same-start-state practice runs to their challenge series', () => {
    const onReplayEntry = vi.fn()
    const replaySetup = {
      version: 1 as const,
      startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
      emptyIndex: 15,
      shuffleMoves: ['tile-15'],
    }
    const origin = {
      ...createSolvedGalleryEntry('30', '2026-04-09T09:00:00.000Z'),
      replaySetup,
      assistanceMode: 'auto-assisted' as const,
    }
    const target = {
      ...createSolvedGalleryEntry('31', '2026-04-10T09:00:00.000Z'),
      replaySetup,
      assistanceMode: 'clean' as const,
    }
    const attempt = {
      ...createSolvedGalleryEntry('32', '2026-04-11T09:00:00.000Z'),
      replaySetup,
      challengeTargetId: target.id,
      challengeMedal: 'silver' as const,
    }
    const detailEntry = createGalleryDisplayEntry('32', '2026-04-11T09:00:00.000Z')

    detailEntry.representativeEntry = attempt
    detailEntry.visibleEntries = [attempt]
    detailEntry.allEntries = [attempt]
    detailEntry.motifReplaySummary = {
      ...detailEntry.motifReplaySummary,
      allEntries: [attempt, origin, target],
      totalSolveCount: 3,
      replayableSolveCount: 3,
      bestChallengeMedal: 'silver',
      challengeSolveCount: 1,
    }

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={onReplayEntry}
        onClose={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(screen.getByText('Challenge-Startzustand-Serien')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Challenge-Serie 1 ausklappen' }))
    expect(screen.getByText('Weitere Läufe dieses Startbretts')).toBeTruthy()
    expect(screen.getByText('Verwandter Ursprung')).toBeTruthy()
    expect(screen.getByText(/nicht Teil der Medaillenwertung/i)).toBeTruthy()
    expect(Boolean(
      screen.getByText('Medaillenläufe').compareDocumentPosition(
        screen.getByText('Weitere Läufe dieses Startbretts')
      ) & Node.DOCUMENT_POSITION_FOLLOWING
    )).toBe(true)
    expect(screen.queryByText('Startzustand-Serien')).toBeNull()
    expect(screen.queryByText('Eigenständige Läufe')).toBeNull()

    expect(screen.getAllByRole('button', { name: /Gemeinsamen Startzustand.*üben/i })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', {
      name: 'Gemeinsamen Startzustand der verwandten Läufe üben',
    }))
    expect(onReplayEntry).toHaveBeenCalledWith(target, 'practice')
  })

  it('shows an empty practice-run list for a single clean start-state template', () => {
    const onReplayEntry = vi.fn()
    const replaySetup = {
      version: 1 as const,
      startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
      emptyIndex: 15,
      shuffleMoves: ['tile-15'],
    }
    const cleanTemplate = {
      ...createSolvedGalleryEntry('80', '2026-04-11T09:00:00.000Z'),
      replaySetup,
      assistanceMode: 'clean' as const,
    }
    const detailEntry = createGalleryDisplayEntry('80', cleanTemplate.completedAt)

    detailEntry.representativeEntry = cleanTemplate
    detailEntry.visibleEntries = [cleanTemplate]
    detailEntry.allEntries = [cleanTemplate]
    detailEntry.motifReplaySummary = {
      ...detailEntry.motifReplaySummary,
      allEntries: [cleanTemplate],
      bestCleanTimeEntry: cleanTemplate,
    }

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={onReplayEntry}
        onClose={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(screen.getByText('Startzustand-Serien')).toBeTruthy()
    expect(screen.getByText('Cleane Vorlage')).toBeTruthy()
    expect(screen.getByText((_, element) =>
      Boolean(element?.classList.contains('gallery-detail-series-best-run') && element.textContent?.startsWith('Bester Lauf: '))
    )).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Startzustand-Serie 1 ausklappen' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Startzustand-Serie 1 ausklappen' }))
    expect(screen.getByText('Übungsläufe für diesen Startzustand')).toBeTruthy()
    expect(screen.getByText('Noch keine Übungsläufe für diesen Startzustand.')).toBeTruthy()
    expect(document.querySelectorAll('.gallery-detail-start-state-run')).toHaveLength(0)
    expect(screen.queryByText('Eigenständige Läufe')).toBeNull()

    fireEvent.click(screen.getByRole('button', {
      name: 'Startzustand der Startzustand-Serie 1 als Übung starten',
    }))
    expect(onReplayEntry).toHaveBeenCalledWith(cleanTemplate, 'practice')
  })

  it('groups repeated non-medal start-board runs as a start-state series', () => {
    const onReplayEntry = vi.fn()
    const replaySetup = {
      version: 1 as const,
      startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
      emptyIndex: 15,
      shuffleMoves: ['tile-15'],
    }
    const origin = {
      ...createSolvedGalleryEntry('81', '2026-04-10T09:00:00.000Z'),
      replaySetup,
      assistanceMode: 'auto-assisted' as const,
    }
    const practice = {
      ...createSolvedGalleryEntry('82', '2026-04-11T09:00:00.000Z'),
      replaySetup,
      assistanceMode: 'auto-assisted' as const,
    }
    const detailEntry = createGalleryDisplayEntry('82', '2026-04-11T09:00:00.000Z')

    detailEntry.representativeEntry = practice
    detailEntry.visibleEntries = [practice]
    detailEntry.allEntries = [practice]
    detailEntry.motifReplaySummary = {
      ...detailEntry.motifReplaySummary,
      allEntries: [practice, origin],
      totalSolveCount: 2,
      replayableSolveCount: 2,
      latestCompletedAt: practice.completedAt,
      lastReplayableEntry: practice,
      bestTimeEntry: practice,
      bestMovesEntry: practice,
    }

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={onReplayEntry}
        onClose={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(screen.getByText('Startzustand-Serien')).toBeTruthy()
    expect(screen.getAllByText('Startzustand-Serie 1')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Startzustand-Serie 1 ausklappen' }))
    expect(screen.getByText('Gemeinsamer Startzustand')).toBeTruthy()
    expect(screen.getByText('Zugehörige Läufe')).toBeTruthy()
    expect(screen.getAllByText('Ursprung').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Übung 2')).toBeTruthy()
    expect(screen.queryByText('Eigenständige Läufe')).toBeNull()
    expect(screen.queryByText('Eigenständiger Lauf')).toBeNull()

    const practiceButton = screen.getByRole('button', {
      name: 'Gemeinsamen Startzustand der Startzustand-Serie 1 üben',
    })
    expect(screen.getAllByRole('button', { name: /Gemeinsamen Startzustand.*üben/i })).toHaveLength(1)
    fireEvent.click(practiceButton)
    expect(onReplayEntry).toHaveBeenCalledWith(practice, 'practice')
  })

  it('promotes a clean practice run to the challenge template inside its start-state card', () => {
    const onReplayEntry = vi.fn()
    const replaySetup = {
      version: 1 as const,
      startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
      emptyIndex: 15,
      shuffleMoves: ['tile-15'],
    }
    const origin = {
      ...createSolvedGalleryEntry('91', '2026-04-10T09:00:00.000Z'),
      replaySetup,
      assistanceMode: 'auto-assisted' as const,
    }
    const cleanPractice = {
      ...createSolvedGalleryEntry('92', '2026-04-11T09:00:00.000Z'),
      replaySetup,
      assistanceMode: 'clean' as const,
      time: 87,
      moves: 35,
    }
    const detailEntry = createGalleryDisplayEntry('92', '2026-04-11T09:00:00.000Z')

    detailEntry.representativeEntry = cleanPractice
    detailEntry.visibleEntries = [cleanPractice]
    detailEntry.allEntries = [cleanPractice]
    detailEntry.motifReplaySummary = {
      ...detailEntry.motifReplaySummary,
      allEntries: [cleanPractice, origin],
      totalSolveCount: 2,
      replayableSolveCount: 2,
      latestCompletedAt: cleanPractice.completedAt,
      lastReplayableEntry: cleanPractice,
      bestTimeEntry: cleanPractice,
      bestMovesEntry: cleanPractice,
      bestCleanTimeEntry: cleanPractice,
    }

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={onReplayEntry}
        onClose={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    expect(screen.getByText('Startzustand-Serien')).toBeTruthy()
    expect(screen.getByText('Cleane Vorlage')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Startzustand-Serie 1 ausklappen' }).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Startzustand-Serie 1 ausklappen' }))
    expect(screen.getByText('Übungslauf 1')).toBeTruthy()
    expect(screen.getByText('Übungsläufe für diesen Startzustand')).toBeTruthy()
    expect(screen.getByText('Vorlage dieser Serie')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Vorlage herausfordern' })).toBeTruthy()
    const templateMetrics = within(screen.getByLabelText('Werte der Startzustand-Serie'))
    expect(templateMetrics.getByText('Zeit')).toBeTruthy()
    expect(templateMetrics.getByText('1:27')).toBeTruthy()
    expect(templateMetrics.getByText('Netto-Züge')).toBeTruthy()
    expect(templateMetrics.getByText('35')).toBeTruthy()
    expect(templateMetrics.queryByText('Stufe')).toBeNull()
    expect(templateMetrics.queryByText('Läufe')).toBeNull()
    expect(screen.getByRole('button', {
      name: 'Startzustand der Startzustand-Serie 1 als Übung starten',
    })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', {
      name: 'Cleane Vorlage der Startzustand-Serie 1 herausfordern',
    }))
    expect(screen.getByText('Medaillen-Regeln')).toBeTruthy()
    expect(onReplayEntry).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Challenge starten' }))
    expect(onReplayEntry).toHaveBeenCalledWith(cleanPractice, 'run')

    fireEvent.click(screen.getByRole('button', { name: 'Startzustand-Serie 1 einklappen' }))

    expect(screen.getByRole('button', { name: 'Startzustand-Serie 1 ausklappen' })).toBeTruthy()
    expect(screen.queryByText('Gemeinsamer Startzustand')).toBeNull()
    expect(screen.queryByText('Zugehörige Läufe')).toBeNull()
  })

  it('moves between challenge-series actions in gallery details', () => {
    const detailEntry = createGalleryDisplayEntry('70', '2026-04-11T12:00:00.000Z')
    const firstTarget = {
      ...createSolvedGalleryEntry('71', '2026-04-10T09:00:00.000Z'),
      assistanceMode: 'clean' as const,
      replaySetup: {
        version: 1 as const,
        startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 0, 14, 15],
        emptyIndex: 15,
        shuffleMoves: ['tile-15'],
      },
    }
    const secondTarget = {
      ...createSolvedGalleryEntry('72', '2026-04-09T09:00:00.000Z'),
      assistanceMode: 'clean' as const,
      replaySetup: {
        version: 1 as const,
        startBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15],
        emptyIndex: 15,
        shuffleMoves: ['tile-15'],
      },
    }
    const firstAttempt = {
      ...createSolvedGalleryEntry('73', '2026-04-11T09:00:00.000Z'),
      challengeTargetId: firstTarget.id,
      challengeMedal: 'silver' as const,
    }
    const secondAttempt = {
      ...createSolvedGalleryEntry('74', '2026-04-11T10:00:00.000Z'),
      challengeTargetId: secondTarget.id,
      challengeMedal: 'gold' as const,
    }

    detailEntry.motifReplaySummary = {
      ...detailEntry.motifReplaySummary,
      allEntries: [detailEntry.representativeEntry, firstTarget, firstAttempt, secondTarget, secondAttempt],
    }

    const onReplayEntry = vi.fn()
    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={onReplayEntry}
        onClose={vi.fn()}
      />
    )

    const selector = screen.getByRole('combobox', { name: 'Serie oder Lauf auswählen' })
    fireEvent.click(screen.getByRole('button', { name: 'Startzustand üben' }))
    expect(onReplayEntry).toHaveBeenLastCalledWith(secondTarget, 'practice')
    fireEvent.change(selector, { target: { value: firstTarget.id } })
    fireEvent.click(screen.getByRole('button', { name: 'Startzustand üben' }))
    expect(onReplayEntry).toHaveBeenLastCalledWith(firstTarget, 'practice')

    fireEvent.click(screen.getByRole('button', { name: 'Alle Läufe' }))
    fireEvent.click(screen.getByRole('button', { name: 'Challenge-Serie 1 ausklappen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Challenge-Serie 2 ausklappen' }))

    const challengeButtons = within(screen.getByRole('region', { name: 'Challenge-Startzustand-Serien' })).getAllByRole('button', { name: 'Vorlage herausfordern' })
    const collapseButtons = [
      screen.getByRole('button', { name: 'Challenge-Serie 1 einklappen' }),
      screen.getByRole('button', { name: 'Challenge-Serie 2 einklappen' }),
    ]
    const practiceButtons = [
      screen.getByRole('button', { name: 'Startzustand der Challenge-Serie 1 als Übung starten' }),
      screen.getByRole('button', { name: 'Startzustand der Challenge-Serie 2 als Übung starten' }),
    ]
    expect(challengeButtons).toHaveLength(2)

    challengeButtons[0]!.focus()
    fireEvent.keyDown(challengeButtons[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(practiceButtons[0])

    fireEvent.keyDown(practiceButtons[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(collapseButtons[1])

    fireEvent.keyDown(collapseButtons[1]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(challengeButtons[1])

    fireEvent.keyDown(challengeButtons[1]!, { key: 'Home' })
    expect(document.activeElement).toBe(collapseButtons[0])

    fireEvent.keyDown(collapseButtons[0]!, { key: 'End' })
    expect(document.activeElement).toBe(practiceButtons[1])
  })

  it('erklärt eine assistierte Challenge als medaillenlosen verwandten Übungslauf', () => {
    render(
      <WinDialog
        stats={{
          moves: 18,
          time: 42,
          actionMoves: 21,
          undoCount: 0,
          redoCount: 0,
          hintCount: 1,
          suggestedMoveCount: 0,
          ghostUsageCount: 1,
          ghostUsageDurationMs: 12000,
          heatmapUsageCount: 1,
          heatmapUsageDurationMs: 8000,
          assistanceMode: 'hinted',
        }}
        config={{ rows: 4, cols: 4 }}
        nextDifficultyLabel={null}
        completionResult={createCompletionResult()}
        completionStatsError={null}
        isRecordingStats={false}
        challengeTarget={{
          entryId: 'challenge-target',
          completedAt: '2026-04-10T09:00:00.000Z',
          time: 60,
          moves: 20,
          actionMoves: 24,
          assistanceMode: 'clean',
          optimalStartMoveCount: 18,
          optimalStartMoveCountKind: 'exact',
        }}
        challengeMedal={null}
        challengePreviousBestMedal="bronze"
        onRetryStats={vi.fn()}
        onReplaySameImage={vi.fn()}
        onGoToSelectionScreen={vi.fn()}
        onChooseNewImage={vi.fn()}
        onNextDifficulty={vi.fn()}
      />
    )

    expect(screen.getByText(/Dieser Lauf bleibt eine Übung und erhält keine Medaille/)).toBeTruthy()
    expect(screen.getByText('Ghost 1x / 12s')).toBeTruthy()
    expect(screen.getByText('Heatmap 1x / 8s')).toBeTruthy()
    expect(screen.getByText(/1x Ghost \(12s\)/)).toBeTruthy()
    expect(screen.getByText(/1x Heatmap \(8s\)/)).toBeTruthy()
    expect(screen.getByText('Mit Hilfe: als verwandter Übungslauf gespeichert')).toBeTruthy()
    expect(screen.getByText('Übung abgeschlossen')).toBeTruthy()
    expect(screen.getByText('Für Bronze')).toBeTruthy()
    expect(screen.getByText(/Medaillen werden nur für absolut cleane Läufe vergeben/)).toBeTruthy()
    expect(screen.getByText('Stufenvergleich')).toBeTruthy()
    expect(screen.getByText('Aktueller Lauf - Zeit')).toBeTruthy()
    expect(screen.getByText('Aktueller Lauf - Netto-Züge')).toBeTruthy()
    expect(screen.getByText('Aktueller Lauf - Laufart')).toBeTruthy()
    expect(screen.getByText(/Die Challenge-Vorlage wird oben separat verglichen/)).toBeTruthy()
    expect(screen.getByText(/Letzter abgeschlossener Normal 4x4-Lauf/)).toBeTruthy()
    expect(screen.getByText(/schneller als letzter Normal 4x4-Lauf/)).toBeTruthy()
    expect(screen.getByText(/Stufen-Bestzeit/)).toBeTruthy()
  })

  it('zeigt einen abgeschlossenen Challenge-Lauf ohne Medaille und das Bronze-Ziel', () => {
    render(
      <WinDialog
        stats={{
          moves: 22,
          time: 65,
          actionMoves: 24,
          undoCount: 0,
          redoCount: 0,
          hintCount: 0,
          suggestedMoveCount: 0,
          assistanceMode: 'clean',
        }}
        config={{ rows: 4, cols: 4 }}
        nextDifficultyLabel={null}
        completionResult={createCompletionResult()}
        completionStatsError={null}
        isRecordingStats={false}
        challengeTarget={{
          entryId: 'challenge-target',
          completedAt: '2026-04-10T09:00:00.000Z',
          time: 60,
          moves: 20,
          actionMoves: 21,
          assistanceMode: 'clean',
          optimalStartMoveCount: 18,
          optimalStartMoveCountKind: 'exact',
        }}
        challengeMedal={null}
        challengePreviousBestMedal={null}
        onRetryStats={vi.fn()}
        onReplaySameImage={vi.fn()}
        onGoToSelectionScreen={vi.fn()}
        onChooseNewImage={vi.fn()}
        onNextDifficulty={vi.fn()}
      />
    )

    expect(screen.getByText('Keine Medaille')).toBeTruthy()
    expect(screen.getByText('Challenge abgeschlossen: keine Medaille')).toBeTruthy()
    expect(screen.getByText(/kein Ziel der Vorlage strikt unterboten/)).toBeTruthy()
    expect(screen.getByText('Für Bronze')).toBeTruthy()
    expect(screen.getByText('6 Sek. schneller oder 3 Züge weniger')).toBeTruthy()
  })

  it('weist auf ein mathematisch unerreichbares 20-Prozent-Goldziel hin', () => {
    render(
      <WinDialog
        stats={{
          moves: 18,
          time: 60,
          actionMoves: 21,
          undoCount: 0,
          redoCount: 0,
          hintCount: 0,
          suggestedMoveCount: 0,
          assistanceMode: 'clean',
        }}
        config={{ rows: 4, cols: 4 }}
        nextDifficultyLabel={null}
        completionResult={createCompletionResult()}
        completionStatsError={null}
        isRecordingStats={false}
        challengeTarget={{
          entryId: 'optimal-target',
          completedAt: '2026-04-10T09:00:00.000Z',
          time: 60,
          moves: 18,
          actionMoves: 24,
          assistanceMode: 'clean',
          optimalStartMoveCount: 18,
          optimalStartMoveCountKind: 'exact',
        }}
        challengeMedal="silver"
        challengePreviousBestMedal="silver"
        onRetryStats={vi.fn()}
        onReplaySameImage={vi.fn()}
        onGoToSelectionScreen={vi.fn()}
        onChooseNewImage={vi.fn()}
        onNextDifficulty={vi.fn()}
      />
    )

    expect(screen.getByRole('columnheader', { name: 'Für Gold' })).toBeTruthy()
    const rows = screen.getAllByRole('row')
    expect(rows[1].lastElementChild?.textContent).toBe('0:48')
    expect(rows[2].lastElementChild?.textContent).toBe('14')
    expect(screen.getByText(/12 Sek. schneller bis zum 20-Prozent-Zeitziel/)).toBeTruthy()
  })

  it('moves through gallery detail tag actions with arrows', () => {
    const detailEntry = createGalleryDisplayEntry('12', '2026-04-11T12:00:00.000Z')
    detailEntry.representativeEntry.tags = [
      { label: 'Stadt', confidence: 0.94, source: 'gemini' },
      { label: 'Nacht', confidence: 0.88, source: 'gemini' },
    ]
    detailEntry.representativeEntry.aiTagging = {
      status: 'tagged',
      provider: 'gemini',
      model: 'gemini-test',
      generatedAt: '2026-04-11T12:00:00.000Z',
      error: null,
      collectionSuggestions: [],
    }

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={vi.fn()}
        onCollectEntry={vi.fn()}
        onTagFilter={vi.fn()}
        onFetchRandomImage={vi.fn()}
        onClose={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Tags & Sortierung' }))
    const stadtFilterButton = screen.getByRole('button', { name: '#Stadt' })
    const stadtSearchButton = screen.getByRole('button', { name: 'Neues Online-Motiv zu Stadt suchen' })
    const nachtFilterButton = screen.getByRole('button', { name: '#Nacht' })
    const nachtSearchButton = screen.getByRole('button', { name: 'Neues Online-Motiv zu Nacht suchen' })

    mockElementRect(stadtFilterButton, { left: 0, top: 0, width: 80, height: 32 })
    mockElementRect(stadtSearchButton, { left: 84, top: 0, width: 64, height: 32 })
    mockElementRect(nachtFilterButton, { left: 160, top: 0, width: 80, height: 32 })
    mockElementRect(nachtSearchButton, { left: 244, top: 0, width: 64, height: 32 })

    stadtFilterButton.focus()
    fireEvent.keyDown(stadtFilterButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(stadtSearchButton)

    fireEvent.keyDown(stadtSearchButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(nachtFilterButton)

    fireEvent.keyDown(nachtFilterButton, { key: 'End' })
    expect(document.activeElement).toBe(nachtSearchButton)

    fireEvent.keyDown(nachtSearchButton, { key: 'Home' })
    expect(document.activeElement).toBe(stadtFilterButton)
  })

  it('adds and removes manual tags in gallery details', async () => {
    const detailEntry = createGalleryDisplayEntry('manual-tags', '2026-04-11T12:00:00.000Z')
    detailEntry.representativeEntry.tags = [
      { label: 'Stadt', confidence: 0.94, source: 'gemini' },
      { label: 'Favorit', confidence: 1, source: 'manual' },
    ]
    const onEditTags = vi.fn(() => Promise.resolve())

    render(
      <UploadGalleryDetailDialog
        entry={detailEntry}
        onReplayEntry={vi.fn()}
        onEditTags={onEditTags}
        allTagLabels={['Nacht', 'Urlaub']}
        onClose={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Tags & Sortierung' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Eigenen Tag hinzufügen' }), { target: { value: 'Urlaub' } })
    fireEvent.click(screen.getByRole('button', { name: 'Eigenen Tag hinzufügen' }))
    await waitFor(() => {
      expect(onEditTags).toHaveBeenCalledWith(
        detailEntry.allEntries.map((entry) => entry.id),
        ['Urlaub'],
        []
      )
    })

    fireEvent.click(screen.getByRole('button', { name: 'Tag Stadt entfernen' }))
    expect(onEditTags).toHaveBeenCalledWith(
      detailEntry.allEntries.map((entry) => entry.id),
      [],
      ['Stadt']
    )
  })

  it('keeps the collection footer tied to the selected motif across pages and removal', async () => {
    const date = '2026-04-11T12:00:00.000Z'
    const gallery = createDistinctSolvedGallery(Array.from({ length: 7 }, (_, index) => ({
      id: String(index + 1), completedAt: date, rows: 4, cols: 4,
    })))
    const remove = vi.fn()
    function CollectionHarness() {
      const [imageIds, setImageIds] = React.useState(gallery.entries.map(entry => entry.id))
      return <UploadCollectionsPanel
        collections={[{ id: 'a', name: 'Favoriten', createdAt: date, updatedAt: date, imageIds }]}
        gallery={gallery} isLoadingCollections={false} onReplayEntry={vi.fn()}
        onUpdateCollection={vi.fn()} onDeleteCollection={vi.fn()}
        onRemoveCollectionImages={async (id, ids) => {
          remove(id, ids)
          setImageIds(current => current.filter(item => !ids.includes(item)))
        }}
      />
    }
    render(<CollectionHarness />)
    const tiles = () => within(screen.getByRole('group', { name: 'Motive in dieser Sammlung' })).getAllByRole('button')
    expect(tiles()).toHaveLength(6)
    fireEvent.click(tiles()[3])
    expect(screen.getByText('24 Netto-Züge')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Nächste Motivseite' }))
    expect(tiles()).toHaveLength(1)
    expect(screen.getByText('27 Netto-Züge')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Entfernen' }))
    await waitFor(() => expect(tiles()).toHaveLength(6))
    expect(remove).toHaveBeenCalledWith('a', ['7'])
    expect(screen.getByText('21 Netto-Züge')).toBeTruthy()
    expect(gallery.entries).toHaveLength(7)
  })

  it('enables gallery detail tag actions when opened from collections', () => {
    const galleryEntry = createSolvedGalleryEntry('13', '2026-04-11T12:00:00.000Z')
    galleryEntry.tags = [
      { label: 'Natur', confidence: 0.91, source: 'gemini' },
    ]
    galleryEntry.aiTagging = {
      status: 'tagged',
      provider: 'openrouter',
      model: 'openrouter-test',
      generatedAt: '2026-04-11T12:00:00.000Z',
      error: null,
      collectionSuggestions: [],
    }
    const gallery: SolvedGallery = {
      entries: [galleryEntry],
      totalEntries: 1,
      lastCompletedAt: galleryEntry.completedAt,
      lastUpdatedAt: galleryEntry.completedAt,
    }
    const onTagFilter = vi.fn()
    const onFetchRandomImage = vi.fn()

    render(
      <UploadCollectionsPanel
        collections={[{
          id: 'collection-nature',
          name: 'Natur',
          createdAt: '2026-04-11T12:00:00.000Z',
          updatedAt: '2026-04-11T12:00:00.000Z',
          imageIds: [galleryEntry.id],
        }]}
        gallery={gallery}
        isLoadingCollections={false}
        onReplayEntry={vi.fn()}
        onTagFilter={onTagFilter}
        onFetchRandomImage={onFetchRandomImage}
        onUpdateCollection={vi.fn()}
        onDeleteCollection={vi.fn()}
        onRemoveCollectionImages={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Details' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tags & Sortierung' }))
    const tagFilterButton = screen.getByRole('button', { name: '#Natur' })
    const onlineSearchButton = screen.getByRole('button', { name: 'Neues Online-Motiv zu Natur suchen' })

    expect(tagFilterButton).not.toHaveProperty('disabled', true)
    expect(onlineSearchButton).not.toHaveProperty('disabled', true)

    fireEvent.click(tagFilterButton)
    expect(onTagFilter).toHaveBeenCalledWith('Natur')

    fireEvent.click(screen.getByRole('button', { name: 'Details' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tags & Sortierung' }))
    fireEvent.click(screen.getByRole('button', { name: 'Neues Online-Motiv zu Natur suchen' }))
    expect(onFetchRandomImage).toHaveBeenCalledWith('Natur')
  })

  it('moves through win dialog actions with arrows, Pos1 and Ende', async () => {
    render(
      <WinDialog
        stats={{
          moves: 18,
          time: 42,
          actionMoves: 21,
          undoCount: 0,
          redoCount: 0,
          hintCount: 0,
          suggestedMoveCount: 0,
          assistanceMode: 'clean',
        }}
        config={{ rows: 4, cols: 4 }}
        nextDifficultyLabel="Schwer 5x5"
        completionResult={createCompletionResult()}
        completionStatsError={null}
        isRecordingStats={false}
        onRetryStats={vi.fn()}
        onReplaySameImage={vi.fn()}
        onGoToSelectionScreen={vi.fn()}
        onChooseNewImage={vi.fn()}
        onNextDifficulty={vi.fn()}
      />
    )

    const replayButton = await screen.findByRole('button', { name: 'Nochmal spielen' })
    const nextDifficultyButton = screen.getByRole('button', { name: 'Weiter: Schwer 5x5' })
    const selectionButton = screen.getByRole('button', { name: 'Zur Auswahl' })
    const startButton = screen.getByRole('button', { name: 'Zur Startseite' })

    expect(document.activeElement).toBe(replayButton)

    fireEvent.keyDown(replayButton, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(nextDifficultyButton)

    fireEvent.keyDown(nextDifficultyButton, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(selectionButton)

    fireEvent.keyDown(selectionButton, { key: 'Home' })
    expect(document.activeElement).toBe(startButton)

    fireEvent.keyDown(startButton, { key: 'End' })
    expect(document.activeElement).toBe(replayButton)
  })

  it('does not render a status badge when recording stats fails', async () => {
    const user = userEvent.setup()

    render(
      <WinDialog
        stats={{
          moves: 18,
          time: 42,
          actionMoves: 21,
          undoCount: 0,
          redoCount: 0,
          hintCount: 0,
          suggestedMoveCount: 0,
          assistanceMode: 'clean',
        }}
        config={{ rows: 4, cols: 4 }}
        nextDifficultyLabel="Schwer 5x5"
        completionResult={createCompletionResult()}
        completionStatsError="Statistik konnte nicht aktualisiert werden."
        isRecordingStats={false}
        onRetryStats={vi.fn()}
        onReplaySameImage={vi.fn()}
        onGoToSelectionScreen={vi.fn()}
        onChooseNewImage={vi.fn()}
        onNextDifficulty={vi.fn()}
      />
    )

    const replayButton = await screen.findByRole('button', { name: 'Nochmal spielen' })
    const nextDifficultyButton = screen.getByRole('button', { name: 'Weiter: Schwer 5x5' })
    const selectionButton = screen.getByRole('button', { name: 'Zur Auswahl' })
    const startButton = screen.getByRole('button', { name: 'Zur Startseite' })

    expect(screen.getByText(/Tastatur: Tab, Shift\+Tab, Pfeile, Pos1 und Ende/i)).toBeTruthy()
    expect(screen.queryByText('Statistik konnte nicht aktualisiert werden.')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).toBeNull()
    expect(document.activeElement).toBe(replayButton)

    await user.tab()
    const details = screen.getByRole('button', { name: 'Stufenvergleich' })
    expect(document.activeElement).toBe(details)

    for (const action of [startButton, selectionButton, nextDifficultyButton, replayButton]) {
      await user.tab()
      expect(document.activeElement).toBe(action)
    }

    await user.tab({ shift: true })
    expect(document.activeElement).toBe(nextDifficultyButton)

    fireEvent.keyDown(nextDifficultyButton, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(selectionButton)

    fireEvent.keyDown(selectionButton, { key: 'Home' })
    expect(document.activeElement).toBe(startButton)

    await user.tab({ shift: true })
    expect(document.activeElement).toBe(details)
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Stufenvergleich', expanded: true })).toBeTruthy()
  })

  it('navigates statistics section headings with arrows and Pos1', async () => {
    render(
      <div className="workspace-window-shell">
        <div className="workspace-window-overlay">
          <button type="button" className="workspace-window-nav-button">
            Start
          </button>
          <div className="dashboard-panel-scroll">
            <div className="stats-report-stack">
              <UploadStatsSection
                id="stats-a"
                kicker="Bereich A"
                title="Erster Abschnitt"
                copy="A"
                collapsible
                defaultOpen
              >
                <div>Inhalt A</div>
              </UploadStatsSection>
              <UploadStatsSection
                id="stats-b"
                kicker="Bereich B"
                title="Zweiter Abschnitt"
                copy="B"
                collapsible
                defaultOpen
              >
                <div>Inhalt B</div>
              </UploadStatsSection>
              <UploadStatsSection
                id="stats-c"
                kicker="Bereich C"
                title="Dritter Abschnitt"
                copy="C"
                collapsible
                defaultOpen
              >
                <div>Inhalt C</div>
              </UploadStatsSection>
            </div>
          </div>
        </div>
      </div>
    )

    const firstSummaryButton = screen.getByRole('button', { name: /Erster Abschnitt/i })
    const secondSummaryButton = screen.getByRole('button', { name: /Zweiter Abschnitt/i })
    const thirdSummaryButton = screen.getByRole('button', { name: /Dritter Abschnitt/i })
    const startButton = screen.getByRole('button', { name: 'Start' })

    firstSummaryButton.focus()
    fireEvent.keyDown(firstSummaryButton, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(secondSummaryButton)

    fireEvent.keyDown(secondSummaryButton, { key: 'End' })
    expect(document.activeElement).toBe(thirdSummaryButton)

    fireEvent.keyDown(thirdSummaryButton, { key: 'Home' })
    await waitFor(() => {
      expect(document.activeElement).toBe(startButton)
    })
  })

  it('moves through statistics filters and sort headers with arrows, Pos1 and Ende', () => {
    const completionHistory = [
      createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
      createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
    ]

    render(
      <div className="workspace-window-shell">
        <div className="workspace-window-overlay">
          <div className="dashboard-panel-scroll">
            <div className="stats-report-stack">
              <UploadStatsHistorySection
                isLoadingStats={false}
                completionHistory={completionHistory}
                filteredHistory={completionHistory}
                historyFilter="all"
                historyFilterOptions={[
                  { id: 'all', label: 'Alle Siege' },
                  { id: '4x4', label: 'Normal 4x4' },
                ]}
                standardDifficultyStats={[]}
                onHistoryFilterChange={vi.fn()}
                onReloadView={vi.fn()}
                onBackToStart={vi.fn()}
              />
            </div>
          </div>
        </div>
      </div>
    )

    const allFilterButton = screen.getByRole('button', { name: 'Alle Siege' })
    const difficultyFilterButton = screen.getByRole('button', { name: 'Normal 4x4' })

    allFilterButton.focus()
    fireEvent.keyDown(allFilterButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(difficultyFilterButton)

    fireEvent.keyDown(difficultyFilterButton, { key: 'Home' })
    expect(document.activeElement).toBe(allFilterButton)

    fireEvent.keyDown(allFilterButton, { key: 'End' })
    expect(document.activeElement).toBe(difficultyFilterButton)

    const sortButtons = screen.getAllByRole('button', {
      name: /datum|stufe|zeit|zuege|laufart/i,
    })
    const firstSortButton = sortButtons[0]!
    const secondSortButton = sortButtons[1]!
    const lastSortButton = sortButtons[sortButtons.length - 1]!

    firstSortButton.focus()
    fireEvent.keyDown(firstSortButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(secondSortButton)

    fireEvent.keyDown(secondSortButton, { key: 'End' })
    expect(document.activeElement).toBe(lastSortButton)

    fireEvent.keyDown(lastSortButton, { key: 'Home' })
    expect(document.activeElement).toBe(firstSortButton)
  })

  it('sorts all four raw profiles without moving colors or assigning results to unplayed levels', () => {
    const { stats, completion, difficultyStats } = createCompletionResult()
    render(
      <UploadStatsVisualReport
        stats={stats}
        latestCompletion={completion}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={[completion]}
        filteredHistory={[completion]}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={DIFFICULTY_OPTIONS.map(option => ({
          option, stats: option.key === 'normal' ? difficultyStats : null,
        }))}
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        activeView="raw"
        onActiveViewChange={vi.fn()}
      />
    )
    const profiles = () => within(screen.getByLabelText('Stufenprofile')).getAllByRole('article')
    const sort = () => screen.getByRole('combobox', { name: 'Stufen sortieren' })
    expect(profiles()).toHaveLength(4)
    expect(within(sort()).getAllByRole('option')).toHaveLength(16)
    expect(within(profiles()[0]).getByText('noch keine Siege')).toBeTruthy()
    expect(profiles()[3].style.getPropertyValue('--level-color')).toBe('#f472b6')
    fireEvent.change(sort(), { target: { value: 'solveCount-desc' } })
    const normal = profiles()[0]
    expect(normal.style.getPropertyValue('--level-color')).toBe('#34d399')
    expect(within(normal).getByText('7 Siege')).toBeTruthy()
    expect(within(normal).getByText('0:42')).toBeTruthy()
    expect(within(normal).getByText('1:03')).toBeTruthy()
    expect(within(normal).getByText('0:44')).toBeTruthy()
    fireEvent.change(sort(), { target: { value: 'bestTime-desc' } })
    expect(within(profiles()[0]).getByText('Normal')).toBeTruthy()
    fireEvent.change(sort(), { target: { value: 'difficulty-desc' } })
    expect(within(profiles()[0]).getByText('Sehr Schwer')).toBeTruthy()
  })

  it('keeps the selected raw statistics table when jumping to the page top', async () => {
    const completionHistory = [
      createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
      createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
    ]
    const onReloadView = vi.fn()
    const { container } = render(
      <div className="dashboard-panel-scroll">
        <UploadStatsVisualReport
          stats={null}
          latestCompletion={completionHistory[1]}
          favoriteDifficulty={null}
          fastestDifficulty={null}
          completionHistory={completionHistory}
          filteredHistory={completionHistory}
          historyFilter="all"
          historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
          standardDifficultyStats={DIFFICULTY_OPTIONS.map((option) => ({ option, stats: null }))}
          onHistoryFilterChange={vi.fn()}
          onReloadView={onReloadView}
          onBackToStart={vi.fn()}
          activeView="raw"
          onActiveViewChange={vi.fn()}
        />
      </div>
    )
    const rawViews = [
      { button: 'Stufen-Tabelle', heading: 'Sortierbarer Vergleich je Schwierigkeit' },
      { button: 'Einzellauf-Tabelle', heading: 'Komplette Sieg-Historie' },
      { button: 'Vergleichsmatrix', heading: 'Erweiterte Vergleichsmatrix' },
    ]

    for (const rawView of rawViews) {
      fireEvent.click(screen.getByRole('button', { name: rawView.button }))
      const heading = await screen.findByRole('heading', { name: rawView.heading })
      const section = heading.closest<HTMLElement>('.stats-report-section, .stats-report-section-collapsible')
      expect(section).toBeTruthy()

      const scrollRoot = container.querySelector<HTMLElement>('.stats-visual-panel-swap')
      expect(scrollRoot).toBeTruthy()
      const scrollTo = mockScrollableContainer(scrollRoot!, { scrollTop: 600 })
      fireEvent.click(within(section!).getByRole('button', { name: 'Zum Seitenanfang' }))

      expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'smooth' })
      expect(screen.getByRole('button', { name: rawView.button }).classList.contains('is-active')).toBe(true)
      expect(screen.getByRole('heading', { name: rawView.heading })).toBeTruthy()
    }

    expect(onReloadView).not.toHaveBeenCalled()
  })

  it('compares stages, distinguishes missing profiles and opens the selected trend or matrix', async () => {
    const completionHistory = [
      { ...createCompletionRecord('3', '2026-04-12T10:00:00.000Z'), hasDetailedProfile: false },
      { ...createCompletionRecord('2', '2026-04-11T10:00:00.000Z'), config: { rows: 3, cols: 3 } },
      { ...createCompletionRecord('1', '2026-04-10T10:00:00.000Z'), hintCount: 0, assistanceMode: 'clean' as const },
    ]
    const props = {
      stats: null,
      latestCompletion: completionHistory[0],
      favoriteDifficulty: null,
      fastestDifficulty: null,
      completionHistory,
      filteredHistory: completionHistory,
      historyFilter: 'all' as const,
      historyFilterOptions: [{ id: 'all' as const, label: 'Alle Siege' }],
      standardDifficultyStats: DIFFICULTY_OPTIONS.map(option => ({ option, stats: null })),
      onHistoryFilterChange: vi.fn(),
      onReloadView: vi.fn(),
      onBackToStart: vi.fn(),
      onActiveViewChange: vi.fn(),
    }
    const { rerender } = render(<UploadStatsVisualReport {...props} activeView="overview" />)
    const details = () => within(screen.getByLabelText('Stufendetails'))
    expect(details().getByText('2 Siege')).toBeTruthy()
    expect(details().getByText('1 ohne Profil')).toBeTruthy()
    expect(details().getByText('Ohne Profil')).toBeTruthy()
    expect(details().getByText('1 ohne Hilfe')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /^Schwer,/ }))
    expect(details().getByRole('button', { name: 'Verlauf für Schwer' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Alle Stufen' }))
    expect(details().getByText('3 Siege')).toBeTruthy()
    expect(details().getByText('1 mit Hilfe')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Leicht,/ }))
    expect(details().getByText('42 Züge')).toBeTruthy()
    fireEvent.click(details().getByRole('button', { name: 'Verlauf für Leicht' }))
    expect(props.onActiveViewChange).toHaveBeenCalledWith('history')
    rerender(<UploadStatsVisualReport {...props} activeView="history" />)
    expect(await screen.findByRole('button', { name: 'Leicht', pressed: true })).toBeTruthy()

    rerender(<UploadStatsVisualReport {...props} activeView="overview" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Vergleichsmatrix öffnen' }))
    expect(props.onActiveViewChange).toHaveBeenCalledWith('raw')
    rerender(<UploadStatsVisualReport {...props} activeView="raw" />)
    expect(await screen.findByRole('heading', { name: 'Erweiterte Vergleichsmatrix' })).toBeTruthy()
  })

  it('shows five equally ranked dashboard cards including medal statistics', () => {
    const completionHistory = [
      createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
      createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
    ]
    const silverTarget = {
      ...createSolvedGalleryEntry('medal-target', '2026-04-09T10:00:00.000Z'),
      sourceImage: 'data:image/png;base64,medal-motif',
      previewImage: 'data:image/png;base64,medal-motif-preview',
    }
    const galleryEntries: SolvedGalleryEntry[] = [
      silverTarget,
      {
        ...createSolvedGalleryEntry('medal-attempt', '2026-04-11T10:00:00.000Z'),
        sourceImage: silverTarget.sourceImage,
        previewImage: silverTarget.previewImage,
        challengeTargetId: silverTarget.id,
        challengeMedal: 'silver',
      },
    ]
    const gallery = {
      entries: galleryEntries,
      totalEntries: galleryEntries.length,
      lastCompletedAt: galleryEntries[1].completedAt,
      lastUpdatedAt: galleryEntries[1].completedAt,
    }
    const reportProps = {
      stats: null,
      gallery,
      latestCompletion: completionHistory[1],
      favoriteDifficulty: null,
      fastestDifficulty: null,
      completionHistory,
      filteredHistory: completionHistory,
      historyFilter: 'all' as const,
      historyFilterOptions: [{ id: 'all' as const, label: 'Alle Siege' }],
      standardDifficultyStats: DIFFICULTY_OPTIONS.map((option) => ({ option, stats: null })),
      onHistoryFilterChange: vi.fn(),
      onReloadView: vi.fn(),
      onBackToStart: vi.fn(),
      onActiveViewChange: vi.fn(),
    }
    const { container, rerender } = render(
      <UploadStatsVisualReport
        {...reportProps}
        activeView="overview"
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Weitere Auswertungen' }))
    expect(container.querySelectorAll('.stats-visual-dashboard-grid > .stats-report-card')).toHaveLength(5)
    expect(screen.getByText('Challenge-Erfolge')).toBeTruthy()
    expect(screen.getByText('1 Motive')).toBeTruthy()

    rerender(<UploadStatsVisualReport {...reportProps} activeView="medals" />)

    const motifs = within(screen.getByLabelText('Medaillen-Motive'))
    expect(motifs.getByRole('button', { name: /Silber/, pressed: true })).toBeTruthy()
    const detail = within(screen.getByLabelText('Vergleich der ausgewählten Challenge-Serie'))
    expect(detail.getByText('Normal 4x4 · 1 Versuch')).toBeTruthy()
    expect(detail.getByRole('table', { name: 'Vergleich mit der Vorlage' })).toBeTruthy()
    expect(detail.getByText('Bester Versuch')).toBeTruthy()
    const preview = detail.getByRole('button', { name: 'Vollständige Detailkarte für das Silber-Motiv öffnen' })
    expect(preview.querySelector('img')?.getAttribute('src')).toBe(silverTarget.sourceImage)
    expect(detail.getByRole('button', { name: 'Details öffnen' })).toBeTruthy()
    const medalSummary = screen.getByLabelText('Aktuelle beste Medaillen pro Motiv')
    expect(within(medalSummary).getByRole('button', { name: /Alle/ }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByRole('tab')).toHaveLength(4)
  })

  it('moves consistently through medal filters, motif cards and series switches', () => {
    const firstTarget = {
      ...createSolvedGalleryEntry('81', '2026-04-08T10:00:00.000Z'),
      sourceImage: 'data:image/png;base64,motif-a',
      previewImage: 'data:image/png;base64,motif-a-preview',
    }
    const secondTarget = {
      ...createSolvedGalleryEntry('82', '2026-04-09T10:00:00.000Z'),
      sourceImage: firstTarget.sourceImage,
      previewImage: firstTarget.previewImage,
    }
    const firstAttempt = {
      ...createSolvedGalleryEntry('83', '2026-04-10T10:00:00.000Z'),
      sourceImage: firstTarget.sourceImage,
      previewImage: firstTarget.previewImage,
      challengeTargetId: firstTarget.id,
      challengeMedal: 'silver' as const,
    }
    const secondAttempt = {
      ...createSolvedGalleryEntry('84', '2026-04-11T10:00:00.000Z'),
      sourceImage: firstTarget.sourceImage,
      previewImage: firstTarget.previewImage,
      challengeTargetId: secondTarget.id,
      challengeMedal: 'gold' as const,
    }
    const thirdTarget = {
      ...createSolvedGalleryEntry('85', '2026-04-08T09:00:00.000Z'),
      sourceImage: 'data:image/png;base64,motif-b',
      previewImage: 'data:image/png;base64,motif-b-preview',
    }
    const thirdAttempt = {
      ...createSolvedGalleryEntry('86', '2026-04-10T09:00:00.000Z'),
      sourceImage: thirdTarget.sourceImage,
      previewImage: thirdTarget.previewImage,
      challengeTargetId: thirdTarget.id,
      challengeMedal: 'bronze' as const,
    }
    const galleryEntries = [firstTarget, secondTarget, firstAttempt, secondAttempt, thirdTarget, thirdAttempt]

    render(
      <UploadStatsVisualReport
        stats={null}
        gallery={{
          entries: galleryEntries,
          totalEntries: galleryEntries.length,
          lastCompletedAt: secondAttempt.completedAt,
          lastUpdatedAt: secondAttempt.completedAt,
        }}
        latestCompletion={null}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={[]}
        filteredHistory={[]}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={DIFFICULTY_OPTIONS.map((option) => ({ option, stats: null }))}
        activeView="medals"
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        onActiveViewChange={vi.fn()}
      />
    )

    const medalSummary = screen.getByLabelText('Aktuelle beste Medaillen pro Motiv')
    const summaryButtons = within(medalSummary).getAllByRole('button')
    summaryButtons.forEach((button, index) => {
      mockElementRect(button, { left: index * 180, top: 0, width: 160, height: 72 })
    })
    summaryButtons[0]!.focus()
    fireEvent.keyDown(summaryButtons[0]!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(summaryButtons[1])
    fireEvent.keyDown(summaryButtons[1]!, { key: 'End' })
    expect(document.activeElement).toBe(summaryButtons[summaryButtons.length - 1])

    const motifs = within(screen.getByLabelText('Medaillen-Motive'))
    const previewButtons = motifs.getAllByRole('button')
    expect(previewButtons).toHaveLength(2)
    mockElementRect(previewButtons[0]!, { left: 0, top: 0, width: 220, height: 60 })
    mockElementRect(previewButtons[1]!, { left: 0, top: 64, width: 220, height: 60 })
    previewButtons[0]!.focus()
    fireEvent.keyDown(previewButtons[0]!, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(previewButtons[1])

    const seriesSwitcher = screen.getByRole('combobox', { name: 'Challenge-Serie dieses Motivs auswählen' })
    expect(within(seriesSwitcher).getAllByRole('option')).toHaveLength(2)
    fireEvent.change(seriesSwitcher, { target: { value: firstTarget.id } })
    expect(screen.getByRole('heading', { name: 'Silber' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Motiv 2 · Bronze/ }))
    expect(screen.getByRole('heading', { name: 'Bronze' })).toBeTruthy()
    expect(screen.queryByLabelText('Challenge-Serie dieses Motivs auswählen')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Motiv 1 · Gold/ }))
    expect(screen.getByRole('heading', { name: 'Silber' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Diamant · 0 Motive/ }))
    expect(screen.getByText('Keine Motive mit Diamant gefunden.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }))
    expect(within(screen.getByLabelText('Medaillen-Motive')).getAllByRole('button')).toHaveLength(2)
  })

  it('pages medal motifs without inventing comparisons for older wins', () => {
    const entries = Array.from({ length: 6 }, (_, index) => ({
      ...createSolvedGalleryEntry(String(index + 1), `2026-04-1${index}T10:00:00.000Z`),
      sourceImage: `data:image/png;base64,older-${index}`,
      challengeMedal: index === 0 ? 'diamond' as const : 'bronze' as const,
      time: 90 + index,
      moves: 70 + index,
    }))
    render(
      <UploadStatsVisualReport
        stats={null}
        gallery={{ entries, totalEntries: 6, lastCompletedAt: entries[5].completedAt, lastUpdatedAt: entries[5].completedAt }}
        latestCompletion={null}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={[]}
        filteredHistory={[]}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={DIFFICULTY_OPTIONS.map(option => ({ option, stats: null }))}
        activeView="medals"
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        onActiveViewChange={vi.fn()}
      />
    )
    const motifs = () => within(screen.getByLabelText('Medaillen-Motive')).getAllByRole('button')
    expect(motifs()).toHaveLength(5)
    expect(screen.getByRole('heading', { name: 'Bronze' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Nächste Motivseite' }))
    expect(motifs()).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Diamant' })).toBeTruthy()
    expect(screen.getByText('Vorlage nicht vorhanden')).toBeTruthy()
    expect(screen.getByText('Nicht vergleichbar')).toBeTruthy()
    expect(screen.getByText('1:30')).toBeTruthy()
    expect(screen.getByText('70 Züge')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Medaillen-Motive sortieren'), { target: { value: 'best' } })
    expect(motifs()).toHaveLength(5)
    expect(screen.getByRole('heading', { name: 'Diamant' })).toBeTruthy()
  })

  it('filters only overview run types and average quality by one difficulty at a time', async () => {
    const completionHistory = [
      { ...createCompletionRecord('1', '2026-04-10T10:00:00.000Z'), config: { rows: 3, cols: 3 } },
      { ...createCompletionRecord('2', '2026-04-11T10:00:00.000Z'), config: { rows: 4, cols: 4 } },
    ]
    const standardDifficultyStats = DIFFICULTY_OPTIONS.map((option) => ({ option, stats: null }))
    const { container } = render(
      <UploadStatsVisualReport
        stats={null}
        gallery={null}
        latestCompletion={completionHistory[1]}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={completionHistory}
        filteredHistory={completionHistory}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={standardDifficultyStats}
        activeView="overview"
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        onActiveViewChange={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Weitere Auswertungen' }))
    const runTypeCard = container.querySelector<HTMLElement>('.stats-visual-donut-card')
    expect(runTypeCard).toBeTruthy()
    const allButton = within(runTypeCard!).getByRole('button', { name: 'Alle' })
    const normalButton = within(runTypeCard!).getByRole('button', { name: 'Normal' })
    expect(allButton.getAttribute('aria-pressed')).toBe('true')
    expect(normalButton.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(normalButton)

    const updatedRunTypeCard = container.querySelector<HTMLElement>('.stats-visual-donut-card')
    expect(updatedRunTypeCard).toBeTruthy()
    expect(within(updatedRunTypeCard!).getByRole('button', { name: 'Alle' }).getAttribute('aria-pressed')).toBe('false')
    expect(within(updatedRunTypeCard!).getByRole('button', { name: 'Normal' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText(/Durchschnittlicher Score für Normal/)).toBeTruthy()
    expect(screen.getByText('Challenge-Erfolge')).toBeTruthy()
  })

  it.each([
    ['Leicht', 3, '#60a5fa'],
    ['Normal', 4, '#34d399'],
    ['Schwer', 5, '#f59e0b'],
    ['Sehr Schwer', 6, '#f472b6'],
  ] as const)('keeps the %s trend color even when other levels have no runs', (label, size, color) => {
    const history = Array.from({ length: 6 }, (_, index) => ({
      ...createCompletionRecord(String(index + 1), `2026-04-1${index}T10:00:00.000Z`),
      config: { rows: size, cols: size },
    }))
    const { container } = render(
      <UploadStatsVisualReport
        stats={null}
        latestCompletion={history[5]}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={history}
        filteredHistory={history}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={DIFFICULTY_OPTIONS.map(option => ({ option, stats: null }))}
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        activeView="history"
        onActiveViewChange={vi.fn()}
      />
    )
    const strokes = () => Array.from(container.querySelectorAll('.recharts-line-curve'), line => line.getAttribute('stroke'))
    expect(strokes()).toEqual([color, color])
    fireEvent.click(screen.getByRole('button', { name: label }))
    expect(strokes()).toEqual([color, color])
    expect(screen.getByLabelText('Farblegende Trenddiagramm').style.getPropertyValue('--series-color')).toBe(color)
  })

  it('switches charts while keeping the selected level and independent metrics and ranges', () => {
    const completionHistory = [
      { ...createCompletionRecord('1', '2026-04-10T10:00:00.000Z'), config: { rows: 3, cols: 3 }, time: 90 },
      { ...createCompletionRecord('2', '2026-04-11T10:00:00.000Z'), config: { rows: 3, cols: 3 }, time: 100 },
      { ...createCompletionRecord('3', '2026-04-12T10:00:00.000Z'), config: { rows: 4, cols: 4 }, time: 110 },
      { ...createCompletionRecord('4', '2026-04-13T10:00:00.000Z'), config: { rows: 4, cols: 4 }, time: 120 },
      { ...createCompletionRecord('5', '2026-04-14T10:00:00.000Z'), config: { rows: 4, cols: 4 }, time: 5400 },
    ]
    const standardDifficultyStats = DIFFICULTY_OPTIONS.map((option) => ({ option, stats: null }))
    const { container } = render(
      <UploadStatsVisualReport
        stats={null}
        latestCompletion={completionHistory[3]}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={completionHistory}
        filteredHistory={completionHistory}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={standardDifficultyStats}
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        activeView="history"
        onActiveViewChange={vi.fn()}
      />
    )

    expect(screen.queryByText('Gemeinsame Legende')).toBeNull()
    const mode = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
    const range = (name: string) => screen.getByRole('combobox', { name }) as HTMLSelectElement
    const trend = () => container.querySelector<HTMLElement>('.stats-recharts-line-frame:not(.stats-recharts-histogram-frame)')
    const histogram = () => container.querySelector<HTMLElement>('.stats-recharts-histogram-frame')
    expect(screen.getByRole('button', { name: 'Verlauf', pressed: true })).toBeTruthy()
    expect(screen.getByLabelText('Farblegende Trenddiagramm')).toBeTruthy()
    expect(screen.queryByText('Lauf-Score')).toBeNull()
    expect(histogram()).toBeNull()
    expect(range('Verlaufszeitraum wählen').value).toBe('all')
    expect(screen.getByRole('button', { name: 'Alle vergleichen', pressed: true })).toBeTruthy()
    expect(trend()?.dataset.visibleSeriesCount).toBe('2')
    expect(trend()?.dataset.trendPointCount).toBe('5')
    expect(screen.getByRole('switch', { name: '5er-Trend' }).hasAttribute('disabled')).toBe(true)

    mode('Verteilung')
    expect(trend()).toBeNull()
    expect(screen.getByText('Verteilung der Lösungszeiten')).toBeTruthy()
    expect(screen.queryByRole('switch', { name: '5er-Trend' })).toBeNull()
    expect(container.textContent).toContain('Hauptbereich: 15-Sekunden-Intervalle, danach zunehmend größer')
    expect(container.textContent).toContain('Leerlücken durch schmale Balken markiert')
    expect(container.textContent).not.toContain('1:00+')
    expect(Number(histogram()?.dataset.gapCount)).toBeGreaterThan(0)
    expect(histogram()?.dataset.gapPositionStep).toBe('0.5')
    expect(histogram()?.dataset.coreBucketStep).toBe('15')
    expect(range('Verteilungszeitraum wählen').value).toBe('all')

    mode('Aktionen')
    expect(screen.getByText('Verteilung der Aktionen')).toBeTruthy()
    expect(histogram()?.dataset.coreBucketStep).toBe('1')
    fireEvent.change(range('Verteilungszeitraum wählen'), { target: { value: 'recent12' } })
    mode('Normal')
    expect(container.textContent).toContain('3 Läufe')
    mode('Verlauf')
    expect(trend()?.dataset.visibleSeriesCount).toBe('1')
    expect(trend()?.dataset.trendPointCount).toBe('3')
    expect(trend()?.dataset.referenceWorst).toBe('51')
    expect(container.textContent).toContain('1 von 2 Stufen sichtbar')
    expect(range('Verlaufszeitraum wählen').value).toBe('all')
    mode('Höchstwert 51')
    expect(screen.getByRole('button', { name: 'Höchstwert 51', pressed: true })).toBeTruthy()
    mode('Zeit')
    mode('Verteilung')
    expect(range('Verteilungszeitraum wählen').value).toBe('recent12')
    expect(screen.getByRole('button', { name: 'Aktionen', pressed: true })).toBeTruthy()
    mode('Verlauf')
    expect(screen.getByRole('button', { name: 'Zeit', pressed: true })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Normal', pressed: true })).toBeTruthy()
  })

  it('labels sparse same-day statistic trends as individual runs', () => {
    const completionHistory = [
      { ...createCompletionRecord('1', '2026-04-10T10:00:00.000Z'), actionMoves: 440 },
      { ...createCompletionRecord('2', '2026-04-10T11:00:00.000Z'), actionMoves: 75 },
    ]
    const standardDifficultyStats = DIFFICULTY_OPTIONS.map((option) => ({ option, stats: null }))

    const { container } = render(
      <UploadStatsVisualReport
        stats={null}
        latestCompletion={completionHistory[1]}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={completionHistory}
        filteredHistory={completionHistory}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={standardDifficultyStats}
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        activeView="history"
        onActiveViewChange={vi.fn()}
      />
    )

    const comparison = within(screen.getByLabelText('Kompakter Einzellaufvergleich'))
    expect(comparison.getByText('Lauf 1')).toBeTruthy()
    expect(comparison.getByText('Lauf 2')).toBeTruthy()
    expect(container.textContent).toContain('365 Aktionen weniger')
    expect(container.textContent).toContain('X-Achse: 2 Einzelläufe am 10.04., als Lauf 1-2 gezeigt.')
  })

  it('marks medal runs directly on the statistics trend points', () => {
    const medalCompletion = {
      ...createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
      moves: 80,
      time: 120,
      actionMoves: 90,
      assistanceMode: 'clean' as const,
      hintCount: 0,
    }
    const normalCompletion = {
      ...createCompletionRecord('2', '2026-04-10T11:00:00.000Z'),
      moves: 95,
      time: 150,
      actionMoves: 105,
      assistanceMode: 'clean' as const,
      hintCount: 0,
    }
    const galleryMedalEntry = {
      ...createSolvedGalleryEntry('gallery-medal-run', '2026-04-10T10:00:15.000Z'),
      config: medalCompletion.config,
      moves: medalCompletion.moves,
      time: medalCompletion.time,
      actionMoves: medalCompletion.actionMoves,
      assistanceMode: medalCompletion.assistanceMode,
      hasDetailedProfile: medalCompletion.hasDetailedProfile,
      challengeMedal: 'gold' as const,
    }
    const standardDifficultyStats = DIFFICULTY_OPTIONS.map((option) => ({ option, stats: null }))

    const { container } = render(
      <UploadStatsVisualReport
        stats={null}
        gallery={{
          entries: [galleryMedalEntry],
          totalEntries: 1,
          lastCompletedAt: galleryMedalEntry.completedAt,
          lastUpdatedAt: galleryMedalEntry.completedAt,
        }}
        latestCompletion={medalCompletion}
        favoriteDifficulty={null}
        fastestDifficulty={null}
        completionHistory={[medalCompletion, normalCompletion]}
        filteredHistory={[medalCompletion, normalCompletion]}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={standardDifficultyStats}
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
        activeView="history"
        onActiveViewChange={vi.fn()}
      />
    )

    expect(container.textContent).toContain('1 Medaillenlauf im Diagramm markiert')
  })

  it('renders the compact statistics history table without obsolete move columns or empty assistance details', () => {
    const cleanRun: PuzzleCompletionRecord = {
      ...createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
      id: 'clean-run',
      moves: 30,
      actionMoves: 30,
      hintCount: 0,
      suggestedMoveCount: 0,
      assistanceMode: 'clean',
    }
    const hintedExtraRun: PuzzleCompletionRecord = {
      ...createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
      id: 'hinted-extra-run',
      moves: 32,
      actionMoves: 35,
      hintCount: 1,
      suggestedMoveCount: 0,
      assistanceMode: 'hinted',
    }
    const normalRun: PuzzleCompletionRecord = {
      ...createCompletionRecord('3', '2026-04-12T10:00:00.000Z'),
      id: 'normal-run',
      moves: 34,
      actionMoves: 34,
      hintCount: 0,
      suggestedMoveCount: 0,
      assistanceMode: 'clean',
    }
    const autoRunWithoutDetail: PuzzleCompletionRecord = {
      ...createCompletionRecord('4', '2026-04-13T10:00:00.000Z'),
      id: 'auto-run-without-detail',
      moves: 36,
      actionMoves: 36,
      hintCount: 0,
      suggestedMoveCount: 0,
      assistanceMode: 'auto-assisted',
    }
    const autoRunWithDetail: PuzzleCompletionRecord = {
      ...createCompletionRecord('5', '2026-04-14T10:00:00.000Z'),
      id: 'auto-run-with-detail',
      moves: 38,
      actionMoves: 40,
      hintCount: 0,
      suggestedMoveCount: 2,
      assistanceMode: 'auto-assisted',
    }
    const completionHistory = [
      cleanRun,
      hintedExtraRun,
      normalRun,
      autoRunWithoutDetail,
      autoRunWithDetail,
    ]

    const { container } = render(
      <UploadStatsHistorySection
        isLoadingStats={false}
        completionHistory={completionHistory}
        filteredHistory={completionHistory}
        historyFilter="all"
        historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
        standardDifficultyStats={[]}
        onHistoryFilterChange={vi.fn()}
        onReloadView={vi.fn()}
        onBackToStart={vi.fn()}
      />
    )

    expect(screen.queryByRole('columnheader', { name: /gesamt-zuege/i })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: /extra-zuege/i })).toBeNull()
    expect(screen.queryByText(/gesamt-zuege/i)).toBeNull()
    expect(screen.queryByText(/^laufzeit$/i)).toBeNull()
    expect(screen.queryByText(/^netto$/i)).toBeNull()
    expect(screen.queryByText(/^grid$/i)).toBeNull()

    const extraMoveBadges = Array.from(container.querySelectorAll('.stats-extra-moves-badge'))
    expect(extraMoveBadges.map((badge) => badge.textContent?.trim())).toEqual(['+2 Korr.', '+3 Korr.'])

    const assistanceBadges = Array.from(container.querySelectorAll<HTMLElement>('.stats-assistance-badge'))
    const cleanBadges = assistanceBadges.filter((badge) => badge.textContent?.includes('Clean'))
    const autoBadges = assistanceBadges.filter((badge) => badge.textContent?.includes('Auto-Zug'))

    expect(cleanBadges.length).toBe(2)
    expect(cleanBadges.every((badge) => !badge.textContent?.includes('0 Hinweise'))).toBe(true)
    expect(cleanBadges.every((badge) => !badge.textContent?.includes('0 Auto'))).toBe(true)
    expect(cleanBadges.every((badge) => !badge.getAttribute('title')?.includes('0 Hinweise'))).toBe(true)
    expect(cleanBadges.every((badge) => !badge.getAttribute('title')?.includes('0 Auto'))).toBe(true)

    expect(autoBadges.length).toBe(2)
    expect(autoBadges.filter((badge) => badge.textContent?.includes('2 Auto'))).toHaveLength(1)
    expect(autoBadges.every((badge) => !badge.textContent?.includes('0 Auto'))).toBe(true)
  })

  it('paginates the statistics history table with 25 runs per page', async () => {
    const completionHistory = Array.from({ length: 26 }, (_, index) => {
      const id = String(index + 1)
      const completedAt = new Date(Date.UTC(2026, 3, 1, 10, index)).toISOString()
      return createCompletionRecord(id, completedAt)
    })

    const { container } = render(
      <div className="workspace-window-shell">
        <div className="workspace-window-overlay">
          <div className="dashboard-panel-scroll">
            <UploadStatsHistorySection
              isLoadingStats={false}
              completionHistory={completionHistory}
              filteredHistory={completionHistory}
              historyFilter="all"
              historyFilterOptions={[{ id: 'all', label: 'Alle Siege' }]}
              standardDifficultyStats={[]}
              onHistoryFilterChange={vi.fn()}
              onReloadView={vi.fn()}
              onBackToStart={vi.fn()}
            />
          </div>
        </div>
      </div>
    )

    expect(container.querySelectorAll('.raw-runs tbody tr')).toHaveLength(25)
    expect(screen.getByRole('navigation', { name: 'Einzellaufseiten' })).toBeTruthy()
    expect(screen.getByText('Seite 1 von 2')).toBeTruthy()

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Einzellaufseiten' })).getByRole('button', { name: '2' }))

    await waitFor(() => {
      expect(container.querySelectorAll('.raw-runs tbody tr')).toHaveLength(1)
    })
    expect(screen.getByText('Seite 2 von 2')).toBeTruthy()
  })

  it('keeps focus on the same statistics sort button after resorting the history table', async () => {
    const completionHistory = [
      createCompletionRecord('1', '2026-04-10T10:00:00.000Z'),
      createCompletionRecord('2', '2026-04-11T10:00:00.000Z'),
    ]

    render(
      <div className="workspace-window-shell">
        <div className="workspace-window-overlay">
          <div className="dashboard-panel-scroll">
            <div className="stats-report-stack">
              <UploadStatsHistorySection
                isLoadingStats={false}
                completionHistory={completionHistory}
                filteredHistory={completionHistory}
                historyFilter="all"
                historyFilterOptions={[
                  { id: 'all', label: 'Alle Siege' },
                  { id: '4x4', label: 'Normal 4x4' },
                ]}
                standardDifficultyStats={[]}
                onHistoryFilterChange={vi.fn()}
                onReloadView={vi.fn()}
                onBackToStart={vi.fn()}
              />
            </div>
          </div>
        </div>
      </div>
    )

    const timeSortButton = screen.getByRole('button', { name: 'Zeit' })
    timeSortButton.focus()
    fireEvent.click(timeSortButton)

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zeit' }))
    })

    fireEvent.click(screen.getByRole('button', { name: 'Zeit' }))

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zeit' }))
    })
  })

  it('toggles the command palette with F8 outside editable fields', () => {
    function CommandPaletteShortcutHarness() {
      const [isOpen, setIsOpen] = React.useState(false)

      useCommandPaletteShortcuts({
        isOpen,
        onOpen: () => setIsOpen(true),
        onClose: () => setIsOpen(false),
      })

      return (
        <div>
          <input aria-label="Notiz" />
          <span>{isOpen ? 'Palette offen' : 'Palette geschlossen'}</span>
        </div>
      )
    }

    render(<CommandPaletteShortcutHarness />)

    const textInput = screen.getByRole('textbox', { name: 'Notiz' })
    textInput.focus()
    fireEvent.keyDown(textInput, { key: 'F8' })
    expect(screen.getByText('Palette geschlossen')).toBeTruthy()

    textInput.blur()
    fireEvent.keyDown(window, { key: 'F8' })
    expect(screen.getByText('Palette offen')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'F8' })
    expect(screen.getByText('Palette geschlossen')).toBeTruthy()
  })

  it('filters and executes command palette actions with keyboard', async () => {
    const onOpenGallery = vi.fn()
    const onClose = vi.fn()
    const user = userEvent.setup()

    render(
      <CommandPalette
        contextLabel="Auswahl"
        onClose={onClose}
        commands={[
          {
            id: 'start',
            title: 'Zur Startseite',
            detail: 'Zur Startseite zurückkehren.',
            section: 'Navigation',
            icon: 'grid',
            onSelect: vi.fn(),
          },
          {
            id: 'stats',
            title: 'Statistik öffnen',
            detail: 'Rekorde und Verlauf ansehen.',
            section: 'Navigation',
            icon: 'grid',
            onSelect: vi.fn(),
          },
          {
            id: 'gallery',
            title: 'Galerie öffnen',
            detail: 'Motive und gelöste Einträge anzeigen.',
            section: 'Navigation',
            icon: 'image',
            onSelect: onOpenGallery,
          },
        ]}
      />
    )

    const searchInput = screen.getByRole('combobox', { name: /Schnellaktionen durchsuchen/i })
    await user.type(searchInput, 'galerie')
    const galleryButton = screen.getByRole('option', { name: /Galerie öffnen/i })
    galleryButton.focus()
    fireEvent.keyDown(galleryButton, { key: 'Enter' })

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onOpenGallery).toHaveBeenCalledTimes(1)
  })

  it('renders the inline save status accessibly in the top toolbar', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher
          layout="floating"
          onGoToStartScreen={vi.fn()}
          onOpenCommandPalette={vi.fn()}
          onOpenHelp={vi.fn()}
          saveStatus={{
            kind: 'saving',
            label: 'Speichert...',
            detail: 'Spielstand wird automatisch gesichert.',
          }}
        />
      </ThemeProvider>
    )

    expect(screen.getByRole('toolbar', { name: 'App-Navigation, Hilfe, Musik und Darstellung' })).toBeTruthy()
    const saveStatus = screen.getByRole('status')
    expect(within(saveStatus).getByText('Speichert...')).toBeTruthy()
    expect(within(saveStatus).getByText('Spielstand wird automatisch gesichert.')).toBeTruthy()
  })

  it('uses the emotion theme toggle for scoped image palettes too', async () => {
    window.localStorage.setItem('puzzle-emotion-theme-enabled', 'true')
    const entry = createGalleryDisplayEntry('1', '2026-04-11T10:00:00.000Z')
    entry.representativeEntry.imageTheme = createImageThemePalette()

    const { container } = render(
      <ThemeProvider>
        <ThemeSwitcher
          layout="floating"
          onGoToStartScreen={vi.fn()}
          onOpenCommandPalette={vi.fn()}
          onOpenHelp={vi.fn()}
        />
        <div className="gallery-grid">
          <UploadGalleryCard
            entry={entry}
            onOpenDetails={vi.fn()}
            onDeleteEntry={vi.fn()}
            isDeleting={false}
          />
        </div>
      </ThemeProvider>
    )

    const card = container.querySelector<HTMLElement>('.gallery-viewer')!

    await waitFor(() => {
      expect(card.querySelector('.gallery-card-palette')).toBeTruthy()
      expect(card.style.getPropertyValue('--primary-color')).toBe('#dc2626')
      expect(document.documentElement.getAttribute('data-emotion-theme')).toBe('on')
    })

    fireEvent.click(screen.getByRole('button', { name: /Emotion-Theme deaktivieren/i }))

    await waitFor(() => {
      expect(card.querySelector('.gallery-card-palette')).toBeNull()
      expect(card.style.getPropertyValue('--primary-color')).toBe('')
      expect(document.documentElement.getAttribute('data-emotion-theme')).toBe('off')
    })
  })

  it('moves through the top primary toolbar with arrows, Pos1 and Ende', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher
          layout="floating"
          onGoToStartScreen={vi.fn()}
          onOpenCommandPalette={vi.fn()}
          onOpenHelp={vi.fn()}
        />
      </ThemeProvider>
    )

    const startButton = screen.getByRole('button', { name: 'Zur Startseite wechseln' })
    const paletteButton = screen.getByRole('button', { name: 'Command Palette öffnen' })
    const helpButton = screen.getByRole('button', { name: 'Hilfe und Tastaturbefehle anzeigen' })
    const themeButton = screen.getByRole('button', { name: /Dunkelmodus aktivieren|Hellmodus aktivieren/i })

    mockElementRect(startButton, { left: 0, top: 0, width: 120, height: 44 })
    mockElementRect(paletteButton, { left: 150, top: 0, width: 120, height: 44 })
    mockElementRect(helpButton, { left: 300, top: 0, width: 120, height: 44 })
    mockElementRect(themeButton, { left: 900, top: 0, width: 120, height: 44 })

    startButton.focus()
    fireEvent.keyDown(startButton, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(paletteButton)

    fireEvent.keyDown(paletteButton, { key: 'End' })
    expect(document.activeElement).toBe(themeButton)

    fireEvent.keyDown(themeButton, { key: 'Home' })
    expect(document.activeElement).toBe(startButton)
  })

  it('exposes save errors assertively in the top toolbar', () => {
    render(
      <ThemeProvider>
        <ThemeSwitcher
          layout="floating"
          onGoToStartScreen={vi.fn()}
          onOpenCommandPalette={vi.fn()}
          onOpenHelp={vi.fn()}
          saveStatus={{
            kind: 'error',
            label: 'Speichern fehlgeschlagen',
            detail: 'Bitte erneut versuchen.',
          }}
        />
      </ThemeProvider>
    )

    const saveError = screen.getByRole('alert')
    expect(within(saveError).getByText('Speichern fehlgeschlagen')).toBeTruthy()
    expect(within(saveError).getByText('Bitte erneut versuchen.')).toBeTruthy()
  })

  it('switches help topics and searches across local and general sections', async () => {
    const user = userEvent.setup()
    render(<GlobalHelpOverlay helpContext="playing" onClose={vi.fn()} />)
    const body = () => within(screen.getByRole('region', { name: 'Shortcuts und Bedienung' }))
    expect(body().getByRole('heading', { name: 'Brett und Bewegung' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Challenge-Ziel' }))
    expect(body().queryByText('Brett und Bewegung')).toBeNull()
    expect(body().getByRole('heading', { name: 'Challenge-Ziel' })).toBeTruthy()
    const input = screen.getByRole('searchbox')
    fireEvent.change(input, { target: { value: 'F1' } })
    expect(body().getByText('Hilfe öffnen oder schließen')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    expect(body().getByRole('heading', { name: 'Challenge-Ziel' })).toBeTruthy()
  })

  it('separates music styles and finds them from the actions filter', async () => {
    const user = userEvent.setup()
    const play = vi.fn()
    render(<CommandPalette contextLabel="Puzzle" onClose={vi.fn()} commands={[
      { id: 'help', title: 'Hilfe', section: 'Werkzeuge', icon: 'grid', detail: '', onSelect: vi.fn() },
      { id: 'piano', title: 'Piano', section: 'Musikstile', icon: 'command', detail: '', onSelect: play },
    ]} />)
    expect(screen.queryByRole('option', { name: /Piano/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Musikstile' }))
    expect(screen.getByRole('option', { name: /Piano/ })).toBeTruthy()
    expect(screen.queryByRole('option', { name: /Hilfe/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Aktionen' }))
    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Piano' } })
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' })
    expect(play).toHaveBeenCalledOnce()
  })

  it('announces help context changes and exposes the help content as a labeled region', () => {
    render(
      <>
        <AccessibilityAnnouncerHost />
        <GlobalHelpOverlay helpContext="upload-start" onClose={vi.fn()} />
      </>
    )

    const scrollRegion = screen.getByRole('region', { name: 'Shortcuts und Bedienung' })
    const contextSelect = screen.getByRole('combobox', { name: 'Hilfekontext wechseln' })

    expect(scrollRegion.getAttribute('aria-describedby')).toContain('global-help-scroll-hint')

    fireEvent.change(contextSelect, { target: { value: 'upload-stats' } })
    expect(screen.getByTestId('accessibility-announcer-polite').textContent).toContain(
      'Hilfekontext gewechselt: Statistik. Verlauf, Vergleiche und Rekorde.'
    )
  })

  it('returns from the selection screen with Escape when focus stays in the page', async () => {
    const onGoToStartScreen = vi.fn()

    render(
      <UploadScreen
        onImageLoaded={vi.fn()}
        onGoToStartScreen={onGoToStartScreen}
        onOpenHelp={vi.fn()}
        onHelpContextChange={vi.fn()}
        registerAppContextMenuHandler={vi.fn()}
        savedGames={[]}
        isLoadingSavedGames={false}
        savedGamesError={null}
        stats={null}
        isLoadingStats={false}
        isResettingStats={false}
        statsError={null}
        gallery={null}
        isLoadingGallery={false}
        isResettingGallery={false}
        galleryError={null}
        isFetchingRandom={false}
        randomImageError={null}
        onFetchRandomImage={vi.fn()}
        onLoadSavedGame={vi.fn()}
        onDeleteSavedGame={vi.fn()}
        onDeleteAllSavedGames={vi.fn()}
        onResetStats={vi.fn()}
        onResetGallery={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn()}
        onCreateBackupFile={vi.fn()}
        onDeleteBackupFile={vi.fn()}
        onImportBackupFile={vi.fn()}
      />
    )

    const uploadButton = await screen.findByRole('button', { name: /Foto hochladen/i })
    uploadButton.focus()
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onGoToStartScreen).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Zur Startseite wechseln' }))
    expect(onGoToStartScreen).toHaveBeenCalledTimes(2)
  })

  it('uses the app context menu for the prompt field and pastes text without triggering image paste errors', async () => {
    let contextHandler: AppContextMenuHandler | null = null
    const hasClipboardImageSpy = vi
      .spyOn(ClipboardService, 'hasClipboardImage')
      .mockResolvedValue(false)
    const readClipboardTextSpy = vi
      .spyOn(ClipboardService, 'readClipboardText')
      .mockResolvedValue('Leuchtende Berglandschaft')

    render(
      <UploadScreen
        onImageLoaded={vi.fn()}
        onGoToStartScreen={vi.fn()}
        onOpenHelp={vi.fn()}
        onHelpContextChange={vi.fn()}
        registerAppContextMenuHandler={(handler) => {
          contextHandler = handler
        }}
        savedGames={[]}
        isLoadingSavedGames={false}
        savedGamesError={null}
        stats={null}
        isLoadingStats={false}
        isResettingStats={false}
        statsError={null}
        gallery={null}
        isLoadingGallery={false}
        isResettingGallery={false}
        galleryError={null}
        isFetchingRandom={false}
        randomImageError={null}
        onFetchRandomImage={vi.fn()}
        onLoadSavedGame={vi.fn()}
        onDeleteSavedGame={vi.fn()}
        onDeleteAllSavedGames={vi.fn()}
        onResetStats={vi.fn()}
        onResetGallery={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn()}
        onCreateBackupFile={vi.fn()}
        onDeleteBackupFile={vi.fn()}
        onImportBackupFile={vi.fn()}
      />
    )

    const promptInput = await screen.findByLabelText(/Bild per Prompt/i)
    fireEvent.paste(promptInput, {
      clipboardData: {
        items: [
          {
            type: 'text/plain',
            getAsFile: () => null,
          },
        ],
      },
    })

    expect(screen.queryByRole('alert')).toBeNull()

    await waitFor(() => {
      expect(contextHandler).not.toBeNull()
    })

    const preventDefault = vi.fn()
    const registeredContextHandler = contextHandler as AppContextMenuHandler | null
    if (!registeredContextHandler) {
      throw new Error('App-Kontextmenü wurde nicht registriert')
    }

    registeredContextHandler({
      clientX: 12,
      clientY: 18,
      target: promptInput,
      preventDefault,
    })

    expect(preventDefault).toHaveBeenCalledTimes(1)
    await screen.findByRole('menuitem', { name: /Prompt einfügen/i })

    await waitFor(() => {
      expect(hasClipboardImageSpy).toHaveBeenCalledTimes(1)
      expect((screen.getByRole('menuitem', { name: /Prompt einfügen/i }) as HTMLButtonElement).disabled).toBe(false)
    })

    await userEvent.click(screen.getByRole('menuitem', { name: /Prompt einfügen/i }))

    await waitFor(() => {
      expect(readClipboardTextSpy).toHaveBeenCalledTimes(1)
      expect((screen.getByLabelText(/Bild per Prompt/i) as HTMLTextAreaElement).value).toBe('Leuchtende Berglandschaft')
    })

    hasClipboardImageSpy.mockRestore()
    readClipboardTextSpy.mockRestore()
  })

  it('disables prompt paste in the prompt context menu when the clipboard contains an image', async () => {
    let contextHandler: AppContextMenuHandler | null = null
    const hasClipboardImageSpy = vi
      .spyOn(ClipboardService, 'hasClipboardImage')
      .mockResolvedValue(true)
    const readClipboardTextSpy = vi
      .spyOn(ClipboardService, 'readClipboardText')
      .mockResolvedValue('Leuchtende Berglandschaft')

    render(
      <UploadScreen
        onImageLoaded={vi.fn()}
        onGoToStartScreen={vi.fn()}
        onOpenHelp={vi.fn()}
        onHelpContextChange={vi.fn()}
        registerAppContextMenuHandler={(handler) => {
          contextHandler = handler
        }}
        savedGames={[]}
        isLoadingSavedGames={false}
        savedGamesError={null}
        stats={null}
        isLoadingStats={false}
        isResettingStats={false}
        statsError={null}
        gallery={null}
        isLoadingGallery={false}
        isResettingGallery={false}
        galleryError={null}
        isFetchingRandom={false}
        randomImageError={null}
        onFetchRandomImage={vi.fn()}
        onLoadSavedGame={vi.fn()}
        onDeleteSavedGame={vi.fn()}
        onDeleteAllSavedGames={vi.fn()}
        onResetStats={vi.fn()}
        onResetGallery={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn()}
        onCreateBackupFile={vi.fn()}
        onDeleteBackupFile={vi.fn()}
        onImportBackupFile={vi.fn()}
      />
    )

    const promptInput = await screen.findByLabelText(/Bild per Prompt/i)

    await waitFor(() => {
      expect(contextHandler).not.toBeNull()
    })

    const registeredContextHandler = contextHandler as AppContextMenuHandler | null
    if (!registeredContextHandler) {
      throw new Error('App-Kontextmenü wurde nicht registriert')
    }

    registeredContextHandler({
      clientX: 12,
      clientY: 18,
      target: promptInput,
      preventDefault: vi.fn(),
    })

    const pastePromptItem = await screen.findByRole('menuitem', { name: /Prompt einfügen/i })

    await waitFor(() => {
      expect(hasClipboardImageSpy).toHaveBeenCalledTimes(1)
      expect((screen.getByRole('menuitem', { name: /Prompt einfügen/i }) as HTMLButtonElement).disabled).toBe(true)
    })

    await userEvent.click(pastePromptItem)
    expect(readClipboardTextSpy).not.toHaveBeenCalled()

    hasClipboardImageSpy.mockRestore()
    readClipboardTextSpy.mockRestore()
  })

  it('restores the last statistics view and filter from a session command', async () => {
    const onSessionContextChange = vi.fn()
    const baseStats = createCompletionResult().stats
    const filteredStats: PuzzleStats = {
      ...baseStats,
      recentCompletions: [
        createCompletionRecord('1', '2026-04-11T10:00:00.000Z'),
        {
          ...createCompletionRecord('2', '2026-04-11T09:00:00.000Z'),
          config: { rows: 3, cols: 3 },
        },
      ],
      completionHistory: [
        createCompletionRecord('1', '2026-04-11T10:00:00.000Z'),
        {
          ...createCompletionRecord('2', '2026-04-11T09:00:00.000Z'),
          config: { rows: 3, cols: 3 },
        },
      ],
    }

    render(
      <UploadScreen
        onImageLoaded={vi.fn()}
        onGoToStartScreen={vi.fn()}
        onOpenHelp={vi.fn()}
        onHelpContextChange={vi.fn()}
        onSessionContextChange={onSessionContextChange}
        commandRequest={{
          id: 1,
          action: 'restore-session',
          window: 'stats',
          historyFilter: '4x4',
        }}
        registerAppContextMenuHandler={vi.fn()}
        savedGames={[]}
        isLoadingSavedGames={false}
        savedGamesError={null}
        stats={filteredStats}
        isLoadingStats={false}
        isResettingStats={false}
        statsError={null}
        gallery={null}
        isLoadingGallery={false}
        isResettingGallery={false}
        galleryError={null}
        isFetchingRandom={false}
        randomImageError={null}
        onFetchRandomImage={vi.fn()}
        onLoadSavedGame={vi.fn()}
        onDeleteSavedGame={vi.fn()}
        onDeleteAllSavedGames={vi.fn()}
        onResetStats={vi.fn()}
        onResetGallery={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn()}
        onCreateBackupFile={vi.fn()}
        onDeleteBackupFile={vi.fn()}
        onImportBackupFile={vi.fn()}
      />
    )

    fireEvent.click(await screen.findByRole('tab', { name: 'Rohdaten & Details' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Einzellauf-Tabelle' }))

    await waitFor(() => {
      expect(screen.getByText('1 von 2 Einträgen sichtbar')).toBeTruthy()
    })

    expect(
      document.body.querySelector('.workspace-window-nav-button[data-workspace-window-nav="stats"]')?.getAttribute('aria-current')
    ).toBe('page')

    expect(onSessionContextChange).toHaveBeenCalledWith({
      activeWindow: 'stats',
      historyFilter: '4x4',
    })
  })

  it('restores crop draft props and reports crop draft changes', async ({ onTestFinished }) => {
    vi.stubGlobal('Image', class {
      width = 640
      height = 480
      onload?: () => void
      set src(_value: string) { this.onload?.() }
    })
    onTestFinished(() => { vi.unstubAllGlobals() })
    const onSessionDraftChange = vi.fn()
    const initialTransform = {
      zoom: 1.5,
      rotationDeg: 90,
      offsetX: 24,
      offsetY: -12,
    }

    render(
      <CropScreen
        image="data:image/png;base64,test"
        config={{ rows: 4, cols: 4 }}
        onOpenHelp={vi.fn()}
        registerAppContextMenuHandler={vi.fn()}
        isRandomImage
        randomImageSource={{
          label: 'Lorem Picsum',
          url: 'https://picsum.photos/',
        }}
        initialTransform={initialTransform}
        replayCropTransform={initialTransform}
        initialUseFullImage
        onSessionDraftChange={onSessionDraftChange}
        onFetchNewRandomImage={vi.fn()}
        onConfigChange={vi.fn()}
        onCropConfirmed={vi.fn()}
        onBack={vi.fn()}
        onGoToStartScreen={vi.fn()}
      />
    )

    const modes = screen.getByRole('group', { name: 'Bildmodus' })
    expect(within(modes).getByRole('button', { pressed: true }).textContent).toContain('Komplettes Bild')
    expect(onSessionDraftChange).toHaveBeenLastCalledWith({ transform: initialTransform, useFullImage: true })

    fireEvent.click(within(modes).getByRole('button', { name: 'Ausschnitt' }))
    expect(onSessionDraftChange).toHaveBeenLastCalledWith({ transform: initialTransform, useFullImage: false })
    expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Zoom' }).value).toBe('50')
    const preview = screen.getByRole('group', { name: /Bildzuschnitt/i })
    fireEvent.keyDown(preview, { key: 'ArrowRight' })
    expect(onSessionDraftChange).toHaveBeenLastCalledWith({
      transform: { ...initialTransform, offsetX: 48 }, useFullImage: false,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Neu' }))
    expect(onSessionDraftChange).toHaveBeenLastCalledWith({
      transform: { zoom: 1, rotationDeg: 0, offsetX: 0, offsetY: 0 }, useFullImage: false,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Original' }))
    expect(onSessionDraftChange).toHaveBeenLastCalledWith({ transform: initialTransform, useFullImage: true })
  })

  it('reloads a random crop image without forwarding the click event as a query', async () => {
    const onFetchNewRandomImage = vi.fn()

    render(
      <CropScreen
        image="data:image/png;base64,test"
        config={{ rows: 4, cols: 4 }}
        onOpenHelp={vi.fn()}
        registerAppContextMenuHandler={vi.fn()}
        isRandomImage
        randomImageSource={{
          label: 'Lorem Picsum',
          url: 'https://picsum.photos/',
        }}
        onFetchNewRandomImage={onFetchNewRandomImage}
        onConfigChange={vi.fn()}
        onCropConfirmed={vi.fn()}
        onBack={vi.fn()}
        onGoToStartScreen={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Anderes Bild laden/i }))

    expect(onFetchNewRandomImage).toHaveBeenCalledTimes(1)
    expect(onFetchNewRandomImage).toHaveBeenCalledWith()
  })

  it('reloads a random crop image with the transferred search terms', async () => {
    const onFetchNewRandomImage = vi.fn()

    render(
      <CropScreen
        image="data:image/png;base64,test"
        config={{ rows: 4, cols: 4 }}
        onOpenHelp={vi.fn()}
        registerAppContextMenuHandler={vi.fn()}
        isRandomImage
        randomImageSource={{
          label: 'Openverse',
          url: 'https://openverse.org/',
        }}
        randomImageQuery="Stadt Nacht"
        onFetchNewRandomImage={onFetchNewRandomImage}
        onConfigChange={vi.fn()}
        onCropConfirmed={vi.fn()}
        onBack={vi.fn()}
        onGoToStartScreen={vi.fn()}
      />
    )

    expect((screen.getByLabelText('Suchbegriffe') as HTMLInputElement).value).toBe('Stadt Nacht')
    fireEvent.click(screen.getByRole('button', { name: /Anderes Bild laden/i }))

    expect(onFetchNewRandomImage).toHaveBeenCalledTimes(1)
    expect(onFetchNewRandomImage).toHaveBeenCalledWith('Stadt Nacht')
  })

  it('keeps the random crop search input editable and tabs through to the play button', async () => {
    const OriginalImage = window.Image
    const OriginalGlobalImage = globalThis.Image
    const originalGetClientRects = HTMLElement.prototype.getClientRects

    class LoadingImage {
      onload: ((event: Event) => void) | null = null
      onerror: ((event: Event) => void) | null = null
      naturalWidth = 640
      naturalHeight = 480
      width = 640
      height = 480
      private currentSrc = ''

      get src() {
        return this.currentSrc
      }

      set src(value: string) {
        this.currentSrc = value
        window.setTimeout(() => this.onload?.(new Event('load')), 0)
      }
    }

    function CropTabNavigationHarness() {
      const scopeRef = React.useRef<HTMLDivElement>(null)
      useButtonOnlyTabNavigation(scopeRef)

      return (
        <div ref={scopeRef}>
          <CropScreen
            image="data:image/png;base64,test"
            config={{ rows: 4, cols: 4 }}
            onOpenHelp={vi.fn()}
            registerAppContextMenuHandler={vi.fn()}
            isRandomImage
            randomImageSource={{
              label: 'Openverse',
              url: 'https://openverse.org/',
            }}
            randomImageQuery="Berlin"
            initialUseFullImage
            onRandomImageQueryChange={vi.fn()}
            onFetchNewRandomImage={vi.fn()}
            onConfigChange={vi.fn()}
            onCropConfirmed={vi.fn()}
            onBack={vi.fn()}
            onGoToStartScreen={vi.fn()}
          />
        </div>
      )
    }

    Object.defineProperty(window, 'Image', {
      configurable: true,
      writable: true,
      value: LoadingImage,
    })
    Object.defineProperty(globalThis, 'Image', {
      configurable: true,
      writable: true,
      value: LoadingImage,
    })
    Object.defineProperty(HTMLElement.prototype, 'getClientRects', {
      configurable: true,
      writable: true,
      value() {
        return [{ length: 1 }]
      },
    })

    try {
      render(<CropTabNavigationHarness />)

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Spiel starten/i }).hasAttribute('disabled')).toBe(false)
      })
      const searchInput = screen.getByLabelText('Suchbegriffe')
      const playButton = screen.getByRole('button', { name: /Spiel starten/i })

      searchInput.focus()
      fireEvent.keyDown(searchInput, { key: 'b' })

      expect(document.activeElement).toBe(searchInput)

      const nextActions = [
        screen.getByRole('button', { name: 'Suchbegriffe löschen' }),
        screen.getByRole('button', { name: 'Anderes Bild mit diesen Suchbegriffen laden' }),
        ...screen.getAllByRole('radio'),
        screen.getByRole('button', { name: 'Zurück' }),
        playButton,
      ]
      for (const action of nextActions) {
        fireEvent.keyDown(window, { key: 'Tab' })
        expect(document.activeElement).toBe(action)
      }
    } finally {
      Object.defineProperty(window, 'Image', {
        configurable: true,
        writable: true,
        value: OriginalImage,
      })
      Object.defineProperty(globalThis, 'Image', {
        configurable: true,
        writable: true,
        value: OriginalGlobalImage,
      })
      Object.defineProperty(HTMLElement.prototype, 'getClientRects', {
        configurable: true,
        writable: true,
        value: originalGetClientRects,
      })
    }
  })

  it('allows switching windows after restoring a last session', async () => {
    const user = userEvent.setup()
    const baseStats = createCompletionResult().stats
    const filteredStats: PuzzleStats = {
      ...baseStats,
      recentCompletions: [
        createCompletionRecord('1', '2026-04-11T10:00:00.000Z'),
        {
          ...createCompletionRecord('2', '2026-04-11T09:00:00.000Z'),
          config: { rows: 3, cols: 3 },
        },
      ],
      completionHistory: [
        createCompletionRecord('1', '2026-04-11T10:00:00.000Z'),
        {
          ...createCompletionRecord('2', '2026-04-11T09:00:00.000Z'),
          config: { rows: 3, cols: 3 },
        },
      ],
    }

    render(
      <UploadScreen
        onImageLoaded={vi.fn()}
        onGoToStartScreen={vi.fn()}
        onOpenHelp={vi.fn()}
        onHelpContextChange={vi.fn()}
        onSessionContextChange={vi.fn()}
        commandRequest={{
          id: 1,
          action: 'restore-session',
          window: 'stats',
          historyFilter: '4x4',
        }}
        registerAppContextMenuHandler={vi.fn()}
        savedGames={[]}
        isLoadingSavedGames={false}
        savedGamesError={null}
        stats={filteredStats}
        isLoadingStats={false}
        isResettingStats={false}
        statsError={null}
        gallery={null}
        isLoadingGallery={false}
        isResettingGallery={false}
        galleryError={null}
        isFetchingRandom={false}
        randomImageError={null}
        onFetchRandomImage={vi.fn()}
        onLoadSavedGame={vi.fn()}
        onDeleteSavedGame={vi.fn()}
        onDeleteAllSavedGames={vi.fn()}
        onResetStats={vi.fn()}
        onResetGallery={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn()}
        onCreateBackupFile={vi.fn()}
        onDeleteBackupFile={vi.fn()}
        onImportBackupFile={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(
        document.body.querySelector('.workspace-window-nav-button[data-workspace-window-nav="stats"]')?.getAttribute('aria-current')
      ).toBe('page')
    })

    const galleryButton = document.body.querySelector<HTMLButtonElement>(
      '.workspace-window-nav-button[data-workspace-window-nav="gallery"]'
    )

    expect(galleryButton).toBeTruthy()
    await user.click(galleryButton!)

    await waitFor(() => {
      expect(
        document.body.querySelector('.workspace-window-nav-button[data-workspace-window-nav="gallery"]')?.getAttribute('aria-current')
      ).toBe('page')
    })

    expect(
      document.body.querySelector('.workspace-window-nav-button[data-workspace-window-nav="stats"]')?.getAttribute('aria-current')
    ).not.toBe('page')
  })

  it('forwards refs to all four workspace actions', () => {
    const savedGamesActionRef = React.createRef<HTMLButtonElement>()
    const statsActionRef = React.createRef<HTMLButtonElement>()
    const galleryActionRef = React.createRef<HTMLButtonElement>()

    const collectionsActionRef = React.createRef<HTMLButtonElement>()
    const onOpenCollections = vi.fn()

    render(
      <UploadWorkspaceLauncher
        savedGamesActionRef={savedGamesActionRef}
        statsActionRef={statsActionRef}
        galleryActionRef={galleryActionRef}
        collectionsActionRef={collectionsActionRef}
        onOpenCollections={onOpenCollections}
        savedGamesCount={1}
        totalSolved={20}
        activeDays={5}
        galleryEntriesCount={1}
        gallerySolveCount={1}
        latestActivityAt="2026-04-11T10:00:00.000Z"
        latestGalleryAt="2026-04-11T11:00:00.000Z"
        isLoadingSavedGames={false}
        isLoadingStats={false}
        isLoadingGallery={false}
        onOpenSavedGames={vi.fn()}
        onOpenStats={vi.fn()}
        onOpenGallery={vi.fn()}
      />
    )

    expect(savedGamesActionRef.current).toBe(screen.getByRole('button', { name: /Spielstände/i }))
    expect(statsActionRef.current).toBe(screen.getByRole('button', { name: /Statistik/i }))
    expect(galleryActionRef.current).toBe(screen.getByRole('button', { name: /Galerie/i }))
    const collections = screen.getByRole('button', { name: /Sammlungen/i })
    expect(collectionsActionRef.current).toBe(collections)
    fireEvent.click(collections)
    expect(onOpenCollections).toHaveBeenCalledTimes(1)
  })

  it('returns to the backup import action when the import confirm dialog is cancelled', async () => {
    vi.mocked(listPuzzleDataBackupFiles).mockResolvedValueOnce([createBackup('backup-a.spbkp')])

    render(
      <UploadScreen
        onImageLoaded={vi.fn()}
        onGoToStartScreen={vi.fn()}
        onOpenHelp={vi.fn()}
        onHelpContextChange={vi.fn()}
        registerAppContextMenuHandler={vi.fn()}
        savedGames={[]}
        isLoadingSavedGames={false}
        savedGamesError={null}
        stats={null}
        isLoadingStats={false}
        isResettingStats={false}
        statsError={null}
        gallery={null}
        isLoadingGallery={false}
        isResettingGallery={false}
        galleryError={null}
        isFetchingRandom={false}
        randomImageError={null}
        onFetchRandomImage={vi.fn()}
        onLoadSavedGame={vi.fn()}
        onDeleteSavedGame={vi.fn()}
        onDeleteAllSavedGames={vi.fn()}
        onResetStats={vi.fn()}
        onResetGallery={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn()}
        onCreateBackupFile={vi.fn()}
        onDeleteBackupFile={vi.fn()}
        onImportBackupFile={vi.fn()}
      />
    )

    const importButton = await screen.findByRole('button', { name: 'Backup importieren' })
    importButton.focus()
    fireEvent.click(importButton)

    const selectBackupButton = await screen.findByRole('button', { name: /prüfen$/ })
    fireEvent.click(selectBackupButton)

    const cancelButton = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' })
    fireEvent.keyDown(document, { key: 'Escape' })

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Backup importieren' }))
    })

    expect(cancelButton.isConnected).toBe(false)
  })

  it('returns to the backup import action when the backup browser is closed', async () => {
    vi.mocked(listPuzzleDataBackupFiles).mockResolvedValueOnce([createBackup('backup-a.spbkp')])

    render(
      <UploadScreen
        onImageLoaded={vi.fn()}
        onGoToStartScreen={vi.fn()}
        onOpenHelp={vi.fn()}
        onHelpContextChange={vi.fn()}
        registerAppContextMenuHandler={vi.fn()}
        savedGames={[]}
        isLoadingSavedGames={false}
        savedGamesError={null}
        stats={null}
        isLoadingStats={false}
        isResettingStats={false}
        statsError={null}
        gallery={null}
        isLoadingGallery={false}
        isResettingGallery={false}
        galleryError={null}
        isFetchingRandom={false}
        randomImageError={null}
        onFetchRandomImage={vi.fn()}
        onLoadSavedGame={vi.fn()}
        onDeleteSavedGame={vi.fn()}
        onDeleteAllSavedGames={vi.fn()}
        onResetStats={vi.fn()}
        onResetGallery={vi.fn()}
        onReplayGalleryEntry={vi.fn()}
        onDeleteGalleryEntries={vi.fn()}
        onCreateBackupFile={vi.fn()}
        onDeleteBackupFile={vi.fn()}
        onImportBackupFile={vi.fn()}
      />
    )

    const importButton = await screen.findByRole('button', { name: 'Backup importieren' })
    importButton.focus()
    fireEvent.click(importButton)

    await screen.findByRole('button', { name: 'Schließen' })
    fireEvent.keyDown(document, { key: 'Escape' })

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Backups' })).toBeNull()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Backup importieren' }))
    })
  })

  it('returns focus to the saved games workspace card after deleting all saves', async () => {
    const firstSave = createSavedGame('1', '2026-04-11T10:00:00.000Z')
    const secondSave = createSavedGame('2', '2026-04-11T11:00:00.000Z')

    function DeleteAllSavedGamesHarness() {
      const [savedGames, setSavedGames] = React.useState([firstSave, secondSave])

      return (
        <UploadScreen
          onImageLoaded={vi.fn()}
          onGoToStartScreen={vi.fn()}
          onOpenHelp={vi.fn()}
          onHelpContextChange={vi.fn()}
          registerAppContextMenuHandler={vi.fn()}
          savedGames={savedGames}
          isLoadingSavedGames={false}
          savedGamesError={null}
          stats={null}
          isLoadingStats={false}
          isResettingStats={false}
          statsError={null}
          gallery={null}
          isLoadingGallery={false}
          isResettingGallery={false}
          galleryError={null}
          isFetchingRandom={false}
          randomImageError={null}
          onFetchRandomImage={vi.fn()}
          onLoadSavedGame={vi.fn()}
          onDeleteSavedGame={vi.fn()}
          onDeleteAllSavedGames={async () => {
            setSavedGames([])
          }}
          onResetStats={vi.fn()}
          onResetGallery={vi.fn()}
          onReplayGalleryEntry={vi.fn()}
          onDeleteGalleryEntries={vi.fn()}
          onCreateBackupFile={vi.fn()}
          onDeleteBackupFile={vi.fn()}
          onImportBackupFile={vi.fn()}
        />
      )
    }

    render(<DeleteAllSavedGamesHarness />)

    fireEvent.click(screen.getByRole('button', { name: /Spielstände/i }))

    const deleteAllButton = await screen.findByRole('button', { name: 'Alle löschen' })
    deleteAllButton.focus()
    fireEvent.click(deleteAllButton)

    const dialog = await screen.findByRole('alertdialog', { name: 'Alle Spielstände löschen?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Alle löschen' }))

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(document.activeElement).toBe(
        document.body.querySelector('.workspace-window-nav-button[data-workspace-window-nav="savedGames"]')
      )
    })
  })

  it('returns focus to the statistics workspace card after resetting statistics', async () => {
    function ResetStatsHarness() {
      const [stats, setStats] = React.useState<PuzzleStats | null>(createCompletionResult().stats)

      return (
        <UploadScreen
          onImageLoaded={vi.fn()}
          onGoToStartScreen={vi.fn()}
          onOpenHelp={vi.fn()}
          onHelpContextChange={vi.fn()}
          registerAppContextMenuHandler={vi.fn()}
          savedGames={[]}
          isLoadingSavedGames={false}
          savedGamesError={null}
          stats={stats}
          isLoadingStats={false}
          isResettingStats={false}
          statsError={null}
          gallery={null}
          isLoadingGallery={false}
          isResettingGallery={false}
          galleryError={null}
          isFetchingRandom={false}
          randomImageError={null}
          onFetchRandomImage={vi.fn()}
          onLoadSavedGame={vi.fn()}
          onDeleteSavedGame={vi.fn()}
          onDeleteAllSavedGames={vi.fn()}
          onResetStats={async () => {
            setStats(null)
          }}
          onResetGallery={vi.fn()}
          onReplayGalleryEntry={vi.fn()}
          onDeleteGalleryEntries={vi.fn()}
          onCreateBackupFile={vi.fn()}
          onDeleteBackupFile={vi.fn()}
          onImportBackupFile={vi.fn()}
        />
      )
    }

    render(<ResetStatsHarness />)

    fireEvent.click(screen.getByRole('button', { name: /Statistik/i }))

    const resetButton = await screen.findByRole('button', { name: 'Statistik löschen' })
    resetButton.focus()
    fireEvent.click(resetButton)

    const dialog = await screen.findByRole('alertdialog', { name: 'Statistik löschen?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Statistik löschen' }))

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(document.activeElement).toBe(
        document.body.querySelector('.workspace-window-nav-button[data-workspace-window-nav="stats"]')
      )
    })
  })

  it('returns focus to the gallery workspace card after resetting the gallery', async () => {
    function ResetGalleryHarness() {
      const [gallery, setGallery] = React.useState<SolvedGallery | null>(
        createSolvedGallery('1', '2026-04-11T10:00:00.000Z')
      )

      return (
        <UploadScreen
          onImageLoaded={vi.fn()}
          onGoToStartScreen={vi.fn()}
          onOpenHelp={vi.fn()}
          onHelpContextChange={vi.fn()}
          registerAppContextMenuHandler={vi.fn()}
          savedGames={[]}
          isLoadingSavedGames={false}
          savedGamesError={null}
          stats={null}
          isLoadingStats={false}
          isResettingStats={false}
          statsError={null}
          gallery={gallery}
          isLoadingGallery={false}
          isResettingGallery={false}
          galleryError={null}
          isFetchingRandom={false}
          randomImageError={null}
          onFetchRandomImage={vi.fn()}
          onLoadSavedGame={vi.fn()}
          onDeleteSavedGame={vi.fn()}
          onDeleteAllSavedGames={vi.fn()}
          onResetStats={vi.fn()}
          onResetGallery={async () => {
            setGallery(null)
          }}
          onReplayGalleryEntry={vi.fn()}
          onDeleteGalleryEntries={vi.fn()}
          onCreateBackupFile={vi.fn()}
          onDeleteBackupFile={vi.fn()}
          onImportBackupFile={vi.fn()}
        />
      )
    }

    render(<ResetGalleryHarness />)

    fireEvent.click(screen.getByRole('button', { name: /Galerie/i }))

    const resetButton = await screen.findByRole('button', { name: 'Galerie löschen' })
    resetButton.focus()
    fireEvent.click(resetButton)

    const dialog = await screen.findByRole('alertdialog', { name: 'Galerie löschen?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Galerie löschen' }))

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull()
      expect(document.activeElement).toBe(
        document.body.querySelector('.workspace-window-nav-button[data-workspace-window-nav="gallery"]')
      )
    })
  })

  it('returns from the crop screen with Escape when focus stays in the page', async () => {
    const onBack = vi.fn()

    render(
      <CropScreen
        image="data:image/png;base64,test"
        config={{ rows: 4, cols: 4 }}
        onOpenHelp={vi.fn()}
        registerAppContextMenuHandler={vi.fn()}
        onConfigChange={vi.fn()}
        onCropConfirmed={vi.fn()}
        onBack={onBack}
        onGoToStartScreen={vi.fn()}
      />
    )

    const difficultyOption = await screen.findByRole('radio', { checked: true })
    difficultyOption.focus()
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('focuses the crop preview with B from the active crop controls', async () => {
    const OriginalImage = window.Image

    class LoadingImage {
      onload: ((event: Event) => void) | null = null
      onerror: ((event: Event) => void) | null = null
      naturalWidth = 640
      naturalHeight = 480
      width = 640
      height = 480
      private currentSrc = ''

      get src() {
        return this.currentSrc
      }

      set src(value: string) {
        this.currentSrc = value
        window.setTimeout(() => this.onload?.(new Event('load')), 0)
      }
    }

    Object.defineProperty(window, 'Image', {
      configurable: true,
      writable: true,
      value: LoadingImage,
    })

    try {
      render(
        <CropScreen
          image="data:image/png;base64,test"
          config={{ rows: 4, cols: 4 }}
          onOpenHelp={vi.fn()}
          registerAppContextMenuHandler={vi.fn()}
          initialUseFullImage
          onConfigChange={vi.fn()}
          onCropConfirmed={vi.fn()}
          onBack={vi.fn()}
          onGoToStartScreen={vi.fn()}
        />
      )

      const preview = await screen.findByRole('group', { name: /Bildvorschau/i })
      const activeDifficulty = screen.getByRole('radio', { checked: true })

      await waitFor(() => {
        expect(document.activeElement).toBe(activeDifficulty)
      })

      fireEvent.keyDown(window, { key: 'B' })

      expect(document.activeElement).toBe(preview)
      expect(screen.getByText(/B fokussiert die Vorschau/i)).toBeTruthy()
    } finally {
      Object.defineProperty(window, 'Image', {
        configurable: true,
        writable: true,
        value: OriginalImage,
      })
    }
  })

  it('switches between help and command palette without leaving both overlays open', () => {
    function OverlayShortcutHarness() {
      const [activeOverlay, setActiveOverlay] = React.useState<'help' | 'commandPalette' | null>(null)
      const isHelpOpen = activeOverlay === 'help'
      const isCommandPaletteOpen = activeOverlay === 'commandPalette'

      const openHelp = React.useCallback(() => {
        setActiveOverlay('help')
      }, [])

      const closeHelp = React.useCallback(() => {
        setActiveOverlay((current) => (current === 'help' ? null : current))
      }, [])

      const openCommandPalette = React.useCallback(() => {
        setActiveOverlay('commandPalette')
      }, [])

      const closeCommandPalette = React.useCallback(() => {
        setActiveOverlay((current) => (current === 'commandPalette' ? null : current))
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

      return (
        <AnimatePresence initial={false} mode="wait">
          {activeOverlay === 'help' ? (
            <GlobalHelpOverlay key="help" helpContext="welcome" onClose={closeHelp} />
          ) : activeOverlay === 'commandPalette' ? (
            <CommandPalette
              key="command-palette"
              commands={[
                {
                  id: 'gallery',
                  title: 'Galerie öffnen',
                  detail: 'Motive und gelöste Einträge anzeigen.',
                  section: 'Navigation',
                  icon: 'image',
                  onSelect: vi.fn(),
                },
              ]}
              contextLabel="Willkommen"
              onClose={closeCommandPalette}
            />
          ) : null}
        </AnimatePresence>
      )
    }

    render(<OverlayShortcutHarness />)

    fireEvent.keyDown(window, { key: 'F1' })
    expect(screen.getByRole('heading', { name: 'Shortcuts und Bedienung' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Command Palette' })).toBeNull()

    fireEvent.keyDown(window, { key: 'F8' })
    expect(screen.getByRole('heading', { name: 'Command Palette' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Shortcuts und Bedienung' })).toBeNull()

    fireEvent.keyDown(window, { key: 'F1' })
    expect(screen.getByRole('heading', { name: 'Shortcuts und Bedienung' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Command Palette' })).toBeNull()
  })
})
