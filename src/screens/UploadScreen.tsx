import { restorePreferences } from '../services/BackupService'
import { loadPreference, preference } from '../app/playerProfile'
import { getDifficultyOption } from '../utils/puzzleDifficulty.ts'
import type { SaveTitleActions } from '../app/useSaveTitles.ts'
import { type ChangeEvent, type DragEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { type HelpContext } from '../app/helpRegistry.ts'
import { getUploadHelpContextForTarget, isUploadHelpTarget } from '../app/helpContextTargets.ts'
import { type AppContextMenuHandler, type AppContextMenuRequest } from '../app/appContextMenu.ts'
import UploadScreenIcon from '../components/UploadScreenIcon.tsx'
import CompactContextMenu, { type ContextMenuItem, type ContextMenuPosition } from '../components/CompactContextMenu.tsx'
import StartScreenBrand from '../components/StartScreenBrand.tsx'
import AnimatedReveal from '../motion/AnimatedReveal.tsx'
import AnimatedStaggerGroup from '../motion/AnimatedStaggerGroup.tsx'
import {
  PuzzleDataBackupFile,
  PuzzleDataImportResult,
  PuzzleStats,
  SavedGameSummary,
  SolvedGallery,
  SolvedGalleryEntry,
  ImageCollection,
  ImageCollections,
  ImageThemePalette,
} from '../types/index'
import { getErrorMessage, scrollViewportToTop } from '../app/appUtils.ts'
import { listPuzzleDataBackupFiles } from '../services/BackupService.ts'
import { hasClipboardImage, readClipboardImageDataUrl, readClipboardText } from '../services/ClipboardService.ts'
import { generatePromptImage } from '../services/PromptImageService.ts'
import type { RandomImageSourceInfo } from '../services/RandomImageService.ts'
import UploadBackupBrowserDialog from './upload/UploadBackupBrowserDialog.tsx'
import UploadConfirmDialog from './upload/UploadConfirmDialog.tsx'
import { type UploadCommandRequest } from './upload/uploadCommandRequest.ts'
import { countUniqueGalleryEntries } from './upload/UploadGalleryDisplayUtils.ts'
import UploadDashboard from './upload/UploadDashboard.tsx'
import UploadDataTransferPanel from './upload/UploadDataTransferPanel.tsx'
import UploadMenuCards from './upload/UploadMenuCards.tsx'
import UploadWorkspaceLauncher from './upload/UploadWorkspaceLauncher.tsx'
import {
  DashboardMetric,
  HistoryFilter,
  UploadWorkspaceWindow,
  findFastestDifficulty,
  findFavoriteDifficulty,
  formatDate,
  formatTime,
  formatOptionalTime,
  getDifficultyHistoryFilterOptions,
  getLatestActivityTimestamp,
  optimizeImageForPuzzle,
  validateImageFile,
} from './upload/uploadUtils.ts'
import { shouldPreserveNativeContextMenu } from '../utils/contextWindow.ts'
import ErrorToast from '../components/ErrorToast.tsx'
import { useUploadImagePalette } from './upload/uploadImagePalette.ts'
import '../styles/screens/upload.css'
import '../styles/screens/upload-backups.css'
import '../styles/screens/start.css'
import '../styles/screens/upload-selection.css'
import '../styles/screens/upload-saves.css'
import '../styles/screens/upload-stats.css'
import '../styles/screens/upload-gallery.css'
import '../styles/screens/gallery-grid.css'
import '../styles/screens/gallery-tags.css'
import '../styles/screens/upload-collections.css'
import '../styles/screens/upload-run-details.css'
import '../styles/screens/upload-collection-picker.css'

interface UploadScreenProps {
  onImageLoaded: (imgSrc: string, isRandom?: boolean, source?: RandomImageSourceInfo | null) => void
  onGoToStartScreen: () => void
  workspaceToolbarRef?: (host: HTMLDivElement | null) => void
  onOpenHelp: () => void
  onHelpContextChange: (context: HelpContext) => void
  onSessionContextChange?: (context: {
    activeWindow: UploadWorkspaceWindow
    historyFilter: HistoryFilter
  }) => void
  commandRequest?: UploadCommandRequest | null
  registerAppContextMenuHandler: (handler: AppContextMenuHandler | null) => void
  saveTitles?: SaveTitleActions
  savedGames: SavedGameSummary[]
  isLoadingSavedGames: boolean
  savedGamesError: string | null
  stats: PuzzleStats | null
  isLoadingStats: boolean
  isResettingStats: boolean
  statsError: string | null
  gallery: SolvedGallery | null
  isLoadingGallery: boolean
  isResettingGallery: boolean
  galleryError: string | null
  collections?: ImageCollections | null
  isLoadingCollections?: boolean
  collectionsError?: string | null
  isFetchingRandom: boolean
  randomImageError: string | null
  randomImageQuery?: string
  onFetchRandomImage: (query?: string, signal?: AbortSignal) => Promise<void> | void
  onRandomImageQueryChange?: (query: string) => void
  onLoadSavedGame: (saveId: string) => Promise<void>
  onDeleteSavedGame: (saveId: string) => Promise<void>
  onDeleteAllSavedGames: () => Promise<void>
  onResetStats: () => Promise<void>
  onResetGallery: () => Promise<void>
  onReplayGalleryEntry: (entry: SolvedGalleryEntry) => void
  onDeleteGalleryEntries: (entryIds: string[]) => Promise<void>
  onUpdateGalleryTags?: (action: 'rename' | 'remove', sourceLabel: string, targetLabel?: string) => Promise<void>
  onEditGalleryEntryTags?: (entryIds: string[], add?: string[], remove?: string[]) => Promise<void>
  onRetryGalleryTagging?: (entryId: string) => Promise<void>
  onCreateImageCollection?: (name: string, imageIds: string[], description?: string) => Promise<ImageCollections>
  onUpdateImageCollection?: (
    collectionId: string,
    updates: Pick<ImageCollection, 'name'> & Partial<Pick<ImageCollection, 'description'>>
  ) => Promise<ImageCollections>
  onDeleteImageCollection?: (collectionId: string) => Promise<ImageCollections>
  onAddImageCollectionImages?: (collectionId: string, imageIds: string[]) => Promise<ImageCollections>
  onRemoveImageCollectionImages?: (collectionId: string, imageIds: string[]) => Promise<ImageCollections>
  onCreateBackupFile: () => Promise<PuzzleDataBackupFile>
  onDeleteBackupFile: (fileName: string) => Promise<void>
  onImportBackupFile: (fileName: string) => Promise<PuzzleDataImportResult>
}

type WorkspaceNavFocusTarget = Exclude<UploadWorkspaceWindow, 'start'>
type StartFocusTarget = 'primaryUploadCard' | WorkspaceNavFocusTarget
interface UploadWindowChangeOptions {
  resetGalleryView?: boolean
}

function hasDraggedFiles(dataTransfer: DataTransfer | null | undefined): boolean {
  if (!dataTransfer) return false
  if (dataTransfer.files.length > 0) return true
  return Array.from(dataTransfer.types).includes('Files')
}

type UploadContextMenuScope = 'screen' | 'uploadCard' | 'promptField'
type UploadClipboardPasteStatus = 'idle' | 'checking' | 'ready' | 'unavailable'

interface UploadContextMenuState extends ContextMenuPosition {
  scope: UploadContextMenuScope
}

function getClipboardImageExtension(mimeType: string): string {
  const [, rawSubtype = 'img'] = mimeType.split('/')

  switch (rawSubtype) {
    case 'jpeg':
      return 'jpg'
    case 'svg+xml':
      return 'svg'
    default:
      return rawSubtype.split('+')[0] || 'img'
  }
}

function getSingleImageFileFromClipboardData(items: DataTransferItemList | null | undefined): File | null {
  if (!items) return null

  const imageItems = Array.from(items).filter((item) => item.type.startsWith('image/'))
  if (imageItems.length !== 1) return null

  return imageItems[0].getAsFile()
}

function isTextEntryTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(
    'input:not([type="hidden"]), textarea, select, option, [contenteditable="true"], [contenteditable="plaintext-only"]'
  ) !== null
}

function isPromptFieldContextTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-upload-context="prompt-field"]') !== null
}

function formatGalleryMotifCount(count: number): string {
  return `${count} ${count === 1 ? 'Motiv' : 'Motive'}`
}

function formatGalleryMotifDativeCount(count: number): string {
  return count === 1 ? '1 Motiv' : `${count} Motiven`
}

async function createFileFromImageDataUrl(imageDataUrl: string): Promise<File> {
  const response = await fetch(imageDataUrl)
  const blob = await response.blob()
  const mimeType = blob.type || 'image/png'
  const extension = getClipboardImageExtension(mimeType)

  return new File([blob], `zwischenablage-bild.${extension}`, {
    type: mimeType,
    lastModified: Date.now(),
  })
}

export default function UploadScreen({
  onImageLoaded,
  onGoToStartScreen,
  workspaceToolbarRef,
  onOpenHelp,
  onHelpContextChange,
  onSessionContextChange,
  commandRequest = null,
  registerAppContextMenuHandler,
  saveTitles,
  savedGames,
  isLoadingSavedGames,
  savedGamesError,
  stats,
  isLoadingStats,
  isResettingStats,
  statsError,
  gallery,
  isLoadingGallery,
  isResettingGallery,
  galleryError,
  collections = null,
  isLoadingCollections = false,
  collectionsError = null,
  isFetchingRandom,
  randomImageError,
  randomImageQuery = '',
  onFetchRandomImage,
  onRandomImageQueryChange = () => undefined,
  onLoadSavedGame,
  onDeleteSavedGame,
  onDeleteAllSavedGames,
  onResetStats,
  onResetGallery,
  onReplayGalleryEntry,
  onDeleteGalleryEntries,
  onUpdateGalleryTags,
  onEditGalleryEntryTags,
  onRetryGalleryTagging,
  onCreateImageCollection,
  onUpdateImageCollection,
  onDeleteImageCollection,
  onAddImageCollectionImages,
  onRemoveImageCollectionImages,
  onCreateBackupFile,
  onDeleteBackupFile,
  onImportBackupFile,
}: UploadScreenProps) {
  const screenRef = useRef<HTMLDivElement>(null)
  const uploadContainerRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const promptInputRef = useRef<HTMLTextAreaElement>(null)
  const primaryUploadCardRef = useRef<HTMLButtonElement>(null)
  const savedGamesLauncherRef = useRef<HTMLButtonElement>(null)
  const statsLauncherRef = useRef<HTMLButtonElement>(null)
  const galleryLauncherRef = useRef<HTMLButtonElement>(null)
  const collectionsLauncherRef = useRef<HTMLButtonElement>(null)
  const hasFocusedStartWindowRef = useRef(false)
  const deleteConfirmButtonRef = useRef<HTMLButtonElement>(null)
  const deleteAllConfirmButtonRef = useRef<HTMLButtonElement>(null)
  const resetStatsConfirmButtonRef = useRef<HTMLButtonElement>(null)
  const resetGalleryConfirmButtonRef = useRef<HTMLButtonElement>(null)
  const importBackupConfirmButtonRef = useRef<HTMLButtonElement>(null)
  const backupExportActionRef = useRef<HTMLButtonElement>(null)
  const [backupMode, setBackupMode] = useState<'save' | 'restore'>('restore')
  const backupImportActionRef = useRef<HTMLButtonElement>(null)
  const restoreBackupImportFocusRef = useRef(false)
  const pendingWorkspaceNavFocusRef = useRef<WorkspaceNavFocusTarget | null>(null)
  const pendingStartFocusRef = useRef<StartFocusTarget | null>(null)
  const handledCommandRequestIdRef = useRef<number | null>(null)
  const dragDepthRef = useRef(0)
  const imageRequest = useRef<AbortController | null>(null)
  useEffect(()=>()=>imageRequest.current?.abort(),[])
  const [queries, setQueries] = useState(() => loadPreference<string[]>('search-log', []))
  const rememberQuery = useCallback((value: string) => {
    if (!value || !loadPreference('historyOptIn',false)) return
    const list = [value,...loadPreference<string[]>('search-log',[]).filter(s => s !== value)].slice(0,12)
    preference('search-log',list)
    setQueries(list)
  },[])
  const selectionImageRequestLockRef = useRef(false)
  const [error, setError] = useState<string | null>(null)
  const [isDragActive, setIsDragActive] = useState(false)
  const [activeWindow, setActiveWindow] = useState<UploadWorkspaceWindow>('start')
  const [galleryResetRequestId, setGalleryResetRequestId] = useState<number | null>(null)
  const [isWorkspaceExiting, setIsWorkspaceExiting] = useState(false)
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all')
  const [loadingSaveId, setLoadingSaveId] = useState<string | null>(null)
  const [deletingSaveId, setDeletingSaveId] = useState<string | null>(null)
  const [isDeletingAllSavedGames, setIsDeletingAllSavedGames] = useState(false)
  const [pendingDeleteSave, setPendingDeleteSave] = useState<SavedGameSummary | null>(null)
  const [isConfirmingDeleteAllSavedGames, setIsConfirmingDeleteAllSavedGames] = useState(false)
  const [isConfirmingStatsReset, setIsConfirmingStatsReset] = useState(false)
  const [isConfirmingGalleryReset, setIsConfirmingGalleryReset] = useState(false)
  const [isExportingBackup, setIsExportingBackup] = useState(false)
  const [isLoadingBackupFiles, setIsLoadingBackupFiles] = useState(false)
  const [isImportingBackup, setIsImportingBackup] = useState(false)
  const [deletingBackupFileName, setDeletingBackupFileName] = useState<string | null>(null)
  const [isShowingBackupBrowser, setIsShowingBackupBrowser] = useState(false)
  const [availableBackupFiles, setAvailableBackupFiles] = useState<PuzzleDataBackupFile[]>([])
  const [backupStatusMessage, setBackupStatusMessage] = useState<string | null>(null)
  const [restoreOptions,setRestoreOptions] = useState(false)
  const [pendingBackupImport, setPendingBackupImport] = useState<PuzzleDataBackupFile | null>(null)
  const [contextMenuState, setContextMenuState] = useState<UploadContextMenuState | null>(null)
  const [uploadClipboardPasteStatus, setUploadClipboardPasteStatus] = useState<UploadClipboardPasteStatus>('idle')
  const [promptImagePrompt, setPromptImagePrompt] = useState('')
  const [isGeneratingPromptImage, setIsGeneratingPromptImage] = useState(false)
  const isSelectionImageRequestBusy = activeWindow === 'start' && (isFetchingRandom || isGeneratingPromptImage)

  const handleFetchRandomFromSelection = useCallback(async () => {
    if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) return

    const searchQuery = randomImageQuery.trim()
    selectionImageRequestLockRef.current = true
    const request = new AbortController()
    try {
      imageRequest.current = request
      rememberQuery(searchQuery)
      await onFetchRandomImage(searchQuery || undefined, request.signal)
    } finally {
      if (imageRequest.current === request) selectionImageRequestLockRef.current = false
    }
  }, [isSelectionImageRequestBusy, onFetchRandomImage, randomImageQuery, rememberQuery])

  useEffect(() => {
    const uploadContainer = uploadContainerRef.current
    if (!uploadContainer) return

    if (isSelectionImageRequestBusy) {
      uploadContainer.setAttribute('inert', '')
      return () => uploadContainer.removeAttribute('inert')
    }

    uploadContainer.removeAttribute('inert')
  }, [isSelectionImageRequestBusy])

  const alignSelectionViewportToTop = useCallback(() => {
    screenRef.current?.scrollIntoView({ block: 'start', inline: 'nearest' })
    scrollViewportToTop()
  }, [])

  const scheduleSelectionViewportAlignment = useCallback(() => {
    let nestedFrameId: number | null = null
    let timeoutId: number | null = null

    alignSelectionViewportToTop()

    const frameId = window.requestAnimationFrame(() => {
      alignSelectionViewportToTop()
      nestedFrameId = window.requestAnimationFrame(() => {
        alignSelectionViewportToTop()
      })
      timeoutId = window.setTimeout(() => {
        alignSelectionViewportToTop()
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
  }, [alignSelectionViewportToTop])

  useEffect(() => {
    const updateHelpContext = (target: EventTarget | null) => {
      onHelpContextChange(getUploadHelpContextForTarget(activeWindow, target))
    }

    updateHelpContext(document.activeElement)

    const handleFocusIn = (event: FocusEvent) => {
      if (!isUploadHelpTarget(event.target, screenRef.current)) {
        return
      }

      updateHelpContext(event.target)
    }

    window.addEventListener('focusin', handleFocusIn, true)
    return () => {
      window.removeEventListener('focusin', handleFocusIn, true)
    }
  }, [activeWindow, onHelpContextChange])

  useEffect(() => {
    onSessionContextChange?.({
      activeWindow,
      historyFilter,
    })
  }, [activeWindow, historyFilter, onSessionContextChange])

  useEffect(() => {
    const focusTarget = pendingWorkspaceNavFocusRef.current
    if (!focusTarget || activeWindow !== focusTarget || isWorkspaceExiting) {
      return
    }

    const isStillPending =
      focusTarget === 'savedGames'
        ? isDeletingAllSavedGames || isConfirmingDeleteAllSavedGames
        : focusTarget === 'stats'
          ? isResettingStats || isConfirmingStatsReset
          : isResettingGallery || isConfirmingGalleryReset
    if (isStillPending) {
      return
    }

    let frameId = 0
    let attempts = 0
    let isCancelled = false

    const focusWorkspaceNavigationButton = () => {
      if (isCancelled) {
        return
      }

      const targetButton = document.querySelector<HTMLButtonElement>(
        `.workspace-window-nav-button[data-workspace-window-nav="${focusTarget}"]`
      )
      if (targetButton?.isConnected && !targetButton.disabled) {
        pendingWorkspaceNavFocusRef.current = null
        targetButton.focus({ preventScroll: true })
        return
      }

      if (attempts >= 24) {
        pendingWorkspaceNavFocusRef.current = null
        return
      }

      attempts += 1
      frameId = window.requestAnimationFrame(focusWorkspaceNavigationButton)
    }

    frameId = window.requestAnimationFrame(focusWorkspaceNavigationButton)

    return () => {
      isCancelled = true
      window.cancelAnimationFrame(frameId)
    }
  }, [
    activeWindow,
    isConfirmingDeleteAllSavedGames,
    isConfirmingGalleryReset,
    isConfirmingStatsReset,
    isDeletingAllSavedGames,
    isResettingGallery,
    isResettingStats,
    isWorkspaceExiting,
  ])

  const getStartFocusTarget = useCallback((): HTMLButtonElement | null => {
    const requestedTarget = pendingStartFocusRef.current
    switch (requestedTarget) {
      case 'savedGames':
        return savedGamesLauncherRef.current?.isConnected ? savedGamesLauncherRef.current : null
      case 'stats':
        return statsLauncherRef.current?.isConnected ? statsLauncherRef.current : null
      case 'gallery':
        return galleryLauncherRef.current?.isConnected ? galleryLauncherRef.current : null
      case 'collections':
        return collectionsLauncherRef.current?.isConnected ? collectionsLauncherRef.current : null
      case 'primaryUploadCard':
      case null:
      default:
        return primaryUploadCardRef.current?.isConnected ? primaryUploadCardRef.current : null
    }
  }, [])

  const setTimedError = useCallback((message: string) => {
    setError(message)
  }, [])

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const loadImageFile = useCallback(
    async (file: File) => {
      const validationError = validateImageFile(file)
      if (validationError) {
        setTimedError(validationError)
        return
      }

      clearError()

      try {
        const optimizedImage = await optimizeImageForPuzzle(file)
        onImageLoaded(optimizedImage)
      } catch {
        setTimedError('Fehler beim Laden des Bildes')
      }
    },
    [clearError, onImageLoaded, setTimedError]
  )

  const handlePaste = useCallback(
    (event: ClipboardEvent) => {
      if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) {
        event.preventDefault()
        return
      }

      if (isTextEntryTarget(event.target)) {
        return
      }

      const file = getSingleImageFileFromClipboardData(event.clipboardData?.items)
      if (!file) {
        const hasAnyItems = event.clipboardData?.items && event.clipboardData.items.length > 0
        if (hasAnyItems) {
          setTimedError('In der Zwischenablage befindet sich kein Bild. Kopiere zuerst ein Bild und versuche es erneut.')
        }
        return
      }

      event.preventDefault()
      clearError()
      void loadImageFile(file)
    },
    [clearError, isSelectionImageRequestBusy, loadImageFile, setTimedError]
  )

  useEffect(() => {
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [handlePaste])

  useLayoutEffect(() => {
    return scheduleSelectionViewportAlignment()
  }, [scheduleSelectionViewportAlignment])

  const isBlockingDialogOpen =
    isShowingBackupBrowser
    || pendingBackupImport !== null
    || pendingDeleteSave !== null
    || isConfirmingDeleteAllSavedGames
    || isConfirmingStatsReset
    || isConfirmingGalleryReset
  const isWorkspaceOpen = activeWindow !== 'start' || isWorkspaceExiting

  useEffect(() => {
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented
        || event.key !== 'Escape'
        || event.altKey
        || event.ctrlKey
        || event.metaKey
        || activeWindow !== 'start'
        || isBlockingDialogOpen
        || isSelectionImageRequestBusy
      ) {
        return
      }

      const activeElement = document.activeElement
      if (
        !(activeElement instanceof HTMLElement)
        || !screenRef.current?.contains(activeElement)
      ) {
        return
      }

      event.preventDefault()
      onGoToStartScreen()
    }

    window.addEventListener('keydown', handleWindowKeyDown)
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown)
    }
  }, [activeWindow, isBlockingDialogOpen, isSelectionImageRequestBusy, onGoToStartScreen])

  useEffect(() => {
    if (activeWindow !== 'start') {
      hasFocusedStartWindowRef.current = false
      return
    }

    if (isBlockingDialogOpen || isSelectionImageRequestBusy || hasFocusedStartWindowRef.current) {
      return
    }

    let isCancelled = false
    let frameId = 0
    let attempts = 0

    const focusPrimaryCard = () => {
      if (isCancelled) {
        return
      }

      const target = getStartFocusTarget() ?? primaryUploadCardRef.current
      if (target?.isConnected) {
        target.focus({ preventScroll: true })
        pendingStartFocusRef.current = null
        hasFocusedStartWindowRef.current = true
        return
      }

      if (attempts >= 30) {
        return
      }

      attempts += 1
      frameId = window.requestAnimationFrame(focusPrimaryCard)
    }

    frameId = window.requestAnimationFrame(focusPrimaryCard)

    return () => {
      isCancelled = true
      window.cancelAnimationFrame(frameId)
    }
  }, [activeWindow, getStartFocusTarget, isBlockingDialogOpen, isSelectionImageRequestBusy])

  const resetDragState = useCallback(() => {
    dragDepthRef.current = 0
    setIsDragActive(false)
  }, [])

  const resetUploadClipboardState = useCallback(() => {
    setUploadClipboardPasteStatus('idle')
  }, [])

  const closeContextMenu = useCallback(() => {
    setContextMenuState(null)
    resetUploadClipboardState()
  }, [resetUploadClipboardState])

  const refreshUploadClipboardState = useCallback(async () => {
    setUploadClipboardPasteStatus('checking')

    try {
      setUploadClipboardPasteStatus((await hasClipboardImage()) ? 'ready' : 'unavailable')
    } catch {
      setUploadClipboardPasteStatus('unavailable')
    }
  }, [])

  useEffect(() => {
    if (!isBlockingDialogOpen && !isSelectionImageRequestBusy) return
    closeContextMenu()
  }, [closeContextMenu, isBlockingDialogOpen, isSelectionImageRequestBusy])

  useEffect(() => {
    if (!isBlockingDialogOpen && !isSelectionImageRequestBusy) return
    resetDragState()
  }, [isBlockingDialogOpen, isSelectionImageRequestBusy, resetDragState])

  const handleDragEnter = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (isBlockingDialogOpen || isSelectionImageRequestBusy || !hasDraggedFiles(event.dataTransfer)) return

    event.preventDefault()
    dragDepthRef.current += 1
    setIsDragActive(true)
  }, [isBlockingDialogOpen, isSelectionImageRequestBusy])

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event.dataTransfer)) return

    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDragActive(false)
    }
  }, [])

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (isBlockingDialogOpen || isSelectionImageRequestBusy || !hasDraggedFiles(event.dataTransfer)) return

    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setIsDragActive(true)
  }, [isBlockingDialogOpen, isSelectionImageRequestBusy])

  const handleDrop = useCallback(async (event: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event.dataTransfer)) return

    event.preventDefault()
    resetDragState()
    if (isBlockingDialogOpen || isSelectionImageRequestBusy) return

    clearError()

    const files = event.dataTransfer.files
    if (!files || files.length === 0) return

    if (files.length > 1) {
      setTimedError('Nur die erste Datei wird verwendet. Bitte lege ein einzelnes Bild ab.')
    }

    await loadImageFile(files[0])
  }, [clearError, isBlockingDialogOpen, isSelectionImageRequestBusy, loadImageFile, resetDragState, setTimedError])

  const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
    if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) {
      event.target.value = ''
      return
    }

    const file = event.target.files?.[0]
    if (!file) return

    clearError()
    void loadImageFile(file)
    event.target.value = ''
  }

  const handlePasteImageFromClipboard = useCallback(async () => {
    if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) return

    try {
      const imageDataUrl = await readClipboardImageDataUrl()
      const clipboardImageFile = await createFileFromImageDataUrl(imageDataUrl)

      setUploadClipboardPasteStatus('ready')
      await loadImageFile(clipboardImageFile)
    } catch (clipboardError) {
      setUploadClipboardPasteStatus('unavailable')
      setTimedError(`Bild konnte nicht aus der Zwischenablage eingefügt werden: ${getErrorMessage(clipboardError)}`)
    }
  }, [isSelectionImageRequestBusy, loadImageFile, setTimedError])

  const handlePastePromptFromClipboard = useCallback(async () => {
    if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) return

    try {
      const clipboardText = await readClipboardText()
      if (!clipboardText) {
        setTimedError('In der Zwischenablage befindet sich kein Text.')
        return
      }

      clearError()
      const promptInput = promptInputRef.current
      const selectionStart = promptInput?.selectionStart ?? promptImagePrompt.length
      const selectionEnd = promptInput?.selectionEnd ?? promptImagePrompt.length
      const nextPrompt = `${promptImagePrompt.slice(0, selectionStart)}${clipboardText}${promptImagePrompt.slice(selectionEnd)}`
      const nextCursorPosition = selectionStart + clipboardText.length

      setPromptImagePrompt(nextPrompt)

      window.requestAnimationFrame(() => {
        promptInput?.focus({ preventScroll: true })
        promptInput?.setSelectionRange(nextCursorPosition, nextCursorPosition)
      })
    } catch (clipboardError) {
      setTimedError(`Prompt konnte nicht eingefügt werden: ${getErrorMessage(clipboardError)}`)
    }
  }, [clearError, isSelectionImageRequestBusy, promptImagePrompt, setTimedError])

  const handleGeneratePromptImage = useCallback(async () => {
    if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) return

    const prompt = promptImagePrompt.trim()
    if (!prompt) {
      setTimedError('Bitte gib zuerst einen Prompt für das KI-Bild ein.')
      return
    }

    clearError()
    selectionImageRequestLockRef.current = true
    const request = new AbortController()
    imageRequest.current = request
    setIsGeneratingPromptImage(true)

    try {
      const generatedImage = await generatePromptImage(prompt, request.signal)
      if (request.signal.aborted) return
      onImageLoaded(generatedImage.imageSrc, true, generatedImage.source)
    } catch (promptImageError) {
      if (request.signal.aborted) return
      setTimedError(`KI-Bild konnte nicht erstellt werden: ${getErrorMessage(promptImageError)}`)
    } finally {
      if (request === imageRequest.current) {
        setIsGeneratingPromptImage(false)
        selectionImageRequestLockRef.current = false
      }
    }
  }, [clearError, isSelectionImageRequestBusy, onImageLoaded, promptImagePrompt, setTimedError])

  const handleOpenSavedGamesWindow = () => {
    handleWindowChange('savedGames')
  }

  const handleOpenStatsWindow = () => {
    handleWindowChange('stats')
  }

  const handleOpenGalleryWindow = () => {
    handleWindowChange('gallery')
  }

  const handleOpenCollectionsWindow = () => {
    handleWindowChange('collections')
  }

  const handleWindowChange = useCallback((
    window: UploadWorkspaceWindow,
    options: UploadWindowChangeOptions = {}
  ) => {
    if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) return

    if (window === 'start') {
      scheduleSelectionViewportAlignment()
      hasFocusedStartWindowRef.current = false
      if (activeWindow !== 'start') {
        pendingStartFocusRef.current = activeWindow
        setIsWorkspaceExiting(true)
      }
      return
    }

    pendingStartFocusRef.current = null
    setIsWorkspaceExiting(false)
    if (
      window === 'gallery'
      && (
        options.resetGalleryView === true
        || (options.resetGalleryView !== false && activeWindow !== 'gallery')
      )
    ) {
      setGalleryResetRequestId((current) => (current ?? 0) + 1)
    }
    setActiveWindow(window)
  }, [activeWindow, isSelectionImageRequestBusy, scheduleSelectionViewportAlignment])

  const handleWorkspaceExitComplete = useCallback(() => {
    if (!isWorkspaceExiting) {
      return
    }

    setActiveWindow('start')
    setIsWorkspaceExiting(false)
    window.requestAnimationFrame(() => {
      scheduleSelectionViewportAlignment()
      primaryUploadCardRef.current?.focus({ preventScroll: true })
    })
  }, [isWorkspaceExiting, scheduleSelectionViewportAlignment])

  const handleLoadSave = useCallback(async (saveId: string) => {
    setLoadingSaveId(saveId)
    try {
      await onLoadSavedGame(saveId)
    } finally {
      setLoadingSaveId(null)
    }
  }, [onLoadSavedGame])

  const handleDeleteRequest = useCallback((save: SavedGameSummary) => {
    pendingWorkspaceNavFocusRef.current = null
    setIsConfirmingDeleteAllSavedGames(false)
    setIsConfirmingStatsReset(false)
    setIsConfirmingGalleryReset(false)
    setPendingDeleteSave(save)
  }, [])

  const handleCancelDelete = () => {
    if (deletingSaveId) return
    setPendingDeleteSave(null)
  }

  const handleRequestDeleteAllSavedGames = useCallback(() => {
    pendingWorkspaceNavFocusRef.current = null
    setPendingDeleteSave(null)
    setIsConfirmingStatsReset(false)
    setIsConfirmingGalleryReset(false)
    setIsConfirmingDeleteAllSavedGames(true)
  }, [])

  const handleCancelDeleteAllSavedGames = () => {
    if (isDeletingAllSavedGames) return
    pendingWorkspaceNavFocusRef.current = null
    setIsConfirmingDeleteAllSavedGames(false)
  }

  const handleConfirmDelete = async () => {
    if (!pendingDeleteSave) return

    const saveId = pendingDeleteSave.id
    setDeletingSaveId(saveId)
    try {
      await onDeleteSavedGame(saveId)
      setPendingDeleteSave(null)
    } finally {
      setDeletingSaveId(null)
    }
  }

  const handleConfirmDeleteAllSavedGames = async () => {
    pendingWorkspaceNavFocusRef.current = 'savedGames'
    setIsDeletingAllSavedGames(true)
    try {
      await onDeleteAllSavedGames()
      setIsConfirmingDeleteAllSavedGames(false)
    } catch {
      pendingWorkspaceNavFocusRef.current = null
      // App state already exposes the error.
    } finally {
      setIsDeletingAllSavedGames(false)
    }
  }

  const handleRequestStatsReset = () => {
    pendingWorkspaceNavFocusRef.current = null
    setPendingDeleteSave(null)
    setIsConfirmingDeleteAllSavedGames(false)
    setIsConfirmingGalleryReset(false)
    setIsConfirmingStatsReset(true)
  }

  const handleCancelStatsReset = () => {
    if (isResettingStats) return
    pendingWorkspaceNavFocusRef.current = null
    setIsConfirmingStatsReset(false)
  }

  const handleConfirmStatsReset = async () => {
    pendingWorkspaceNavFocusRef.current = 'stats'
    try {
      await onResetStats()
      setIsConfirmingStatsReset(false)
      setHistoryFilter('all')
    } catch {
      pendingWorkspaceNavFocusRef.current = null
      // App state already exposes the error.
    }
  }

  const handleRequestGalleryReset = () => {
    pendingWorkspaceNavFocusRef.current = null
    setPendingDeleteSave(null)
    setIsConfirmingDeleteAllSavedGames(false)
    setIsConfirmingStatsReset(false)
    setIsConfirmingGalleryReset(true)
  }

  const handleCancelGalleryReset = () => {
    if (isResettingGallery) return
    pendingWorkspaceNavFocusRef.current = null
    setIsConfirmingGalleryReset(false)
  }

  const handleConfirmGalleryReset = async () => {
    pendingWorkspaceNavFocusRef.current = 'gallery'
    try {
      await onResetGallery()
      setIsConfirmingGalleryReset(false)
    } catch {
      pendingWorkspaceNavFocusRef.current = null
      // App state already exposes the error.
    }
  }

  const handleExportBackupRequest = useCallback(async () => {
    setBackupStatusMessage(null)
    setError(null)
    setIsExportingBackup(true)

    try {
      const backup = await onCreateBackupFile()
      if (!backup.alreadyCurrent) {
        setAvailableBackupFiles(files => [backup, ...files.filter(file =>
          file.fileName !== backup.fileName && !backup.deletedBackupFileNames.includes(file.fileName))])
      }
      const deletedBackupsLabel = backup.deletedBackupFileNames.join(', ')
      const galleryMotifsCount = backup.galleryMotifsCount ?? backup.galleryEntriesCount
      const galleryMotifsLabel = formatGalleryMotifCount(galleryMotifsCount)
      const galleryMotifsDativeLabel = formatGalleryMotifDativeCount(galleryMotifsCount)
      setBackupStatusMessage(
        backup.alreadyCurrent
          ? `Kein neues Backup angelegt: ${backup.fileName} ist bereits aktuell und enthält ${backup.savedGamesCount} Spielstände, ${backup.totalSolved} Siege und ${galleryMotifsLabel}. Sammlungen, Tags und Bilddaten sind ebenfalls enthalten.`
          : backup.deletedBackupFileNames.length === 0
            ? `Backup gespeichert: ${backup.fileName} mit ${backup.savedGamesCount} Spielständen, ${backup.totalSolved} Siegen und ${galleryMotifsDativeLabel}. Sammlungen, Tags und Bilddaten sind ebenfalls enthalten. Es werden maximal ${backup.retentionLimit} lokale Backups behalten.`
            : backup.deletedBackupFileNames.length === 1
              ? `Backup gespeichert: ${backup.fileName} mit ${backup.savedGamesCount} Spielständen, ${backup.totalSolved} Siegen und ${galleryMotifsDativeLabel}. Sammlungen, Tags und Bilddaten sind ebenfalls enthalten. Das älteste Backup ${deletedBackupsLabel} wurde automatisch entfernt. Es bleiben ${backup.retentionLimit} lokale Backups.`
              : `Backup gespeichert: ${backup.fileName} mit ${backup.savedGamesCount} Spielständen, ${backup.totalSolved} Siegen und ${galleryMotifsDativeLabel}. Sammlungen, Tags und Bilddaten sind ebenfalls enthalten. ${backup.deletedBackupFileNames.length} alte Backups wurden automatisch entfernt (${deletedBackupsLabel}). Es bleiben ${backup.retentionLimit} lokale Backups.`
      )
    } catch (backupError) {
      setError(`Backup konnte nicht exportiert werden: ${getErrorMessage(backupError)}`)
    } finally {
      setIsExportingBackup(false)
    }
  }, [onCreateBackupFile])

  const handleOpenBackupBrowser = useCallback(async (mode: 'save' | 'restore' = 'restore') => {
    setBackupMode(mode)
    setBackupStatusMessage(null)
    setError(null)
    setIsLoadingBackupFiles(true)

    try {
      const backupFiles = await listPuzzleDataBackupFiles()
      setAvailableBackupFiles(backupFiles)
      setIsShowingBackupBrowser(true)
    } catch (backupError) {
      setError(`Backups konnten nicht geladen werden: ${getErrorMessage(backupError)}`)
    } finally {
      setIsLoadingBackupFiles(false)
    }
  }, [])

  const handleCloseBackupBrowser = () => {
    if (isExportingBackup || isLoadingBackupFiles || deletingBackupFileName !== null) return
    restoreBackupImportFocusRef.current = true
    setIsShowingBackupBrowser(false)
  }

  useEffect(() => {
    if (!commandRequest) {
      return
    }

    if (selectionImageRequestLockRef.current || isSelectionImageRequestBusy) {
      return
    }

    if (handledCommandRequestIdRef.current === commandRequest.id) {
      return
    }

    handledCommandRequestIdRef.current = commandRequest.id

    switch (commandRequest.action) {
      case 'focus-start':
        handleWindowChange('start')
        window.requestAnimationFrame(() => {
          primaryUploadCardRef.current?.focus({ preventScroll: true })
          scrollViewportToTop()
        })
        return
      case 'open-saved-games':
        handleWindowChange('savedGames')
        return
      case 'open-stats':
        handleWindowChange('stats')
        return
      case 'open-gallery':
        handleWindowChange('gallery', { resetGalleryView: true })
        return
      case 'open-medal-stats':
        handleWindowChange('stats')
        return
      case 'open-medal-hunt':
        handleWindowChange('gallery', { resetGalleryView: false })
        return
      case 'open-collections':
        handleWindowChange('collections')
        return
      case 'restore-session':
        setHistoryFilter(commandRequest.historyFilter ?? 'all')
        if ((commandRequest.window ?? 'start') === 'start') {
          handleWindowChange('start')
          window.requestAnimationFrame(() => {
            primaryUploadCardRef.current?.focus({ preventScroll: true })
            scrollViewportToTop()
          })
          return
        }

        handleWindowChange(commandRequest.window ?? 'start', { resetGalleryView: false })
        return
      case 'export-backup':
        void handleOpenBackupBrowser('save')
        return
      case 'import-backup':
        void handleOpenBackupBrowser()
        return
    }
  }, [commandRequest, handleOpenBackupBrowser, handleWindowChange, isSelectionImageRequestBusy])

  const handleBackupImportSelection = (backupFile: PuzzleDataBackupFile) => {
    setIsShowingBackupBrowser(false)
    setRestoreOptions(false)
    setRestoreOptions(false)
    setPendingBackupImport(backupFile)
  }

  const handleDeleteBackupFile = async (backupFile: PuzzleDataBackupFile) => {
    if (isLoadingBackupFiles || deletingBackupFileName !== null || isImportingBackup) return

    setBackupStatusMessage(null)
    setError(null)
    setDeletingBackupFileName(backupFile.fileName)

    try {
      await onDeleteBackupFile(backupFile.fileName)
      setAvailableBackupFiles((prev) => prev.filter((entry) => entry.fileName !== backupFile.fileName))
      setBackupStatusMessage(`Backup gelöscht: ${backupFile.fileName}.`)
    } catch (backupError) {
      setError(`Backup konnte nicht gelöscht werden: ${getErrorMessage(backupError)}`)
    } finally {
      setDeletingBackupFileName(null)
    }
  }

  const handleCancelBackupImport = () => {
    if (isImportingBackup) return
    restoreBackupImportFocusRef.current = true
    setPendingBackupImport(null)
  }

  useEffect(() => {
    if (isShowingBackupBrowser || pendingBackupImport !== null || !restoreBackupImportFocusRef.current) {
      return
    }

    restoreBackupImportFocusRef.current = false

    const frameId = window.requestAnimationFrame(() => {
      const opener = backupMode === 'save' ? backupExportActionRef : backupImportActionRef
      opener.current?.focus({ preventScroll: true })
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [isShowingBackupBrowser, pendingBackupImport, backupMode])

  const handleConfirmBackupImport = async () => {
    if (!pendingBackupImport) return

    setError(null)
    setIsImportingBackup(true)
    try {
      const result = await onImportBackupFile(pendingBackupImport.fileName)
      if (restoreOptions && pendingBackupImport.preferences) {
        restorePreferences(pendingBackupImport.preferences)
        window.location.reload()
      }
      const galleryMotifsCount = countUniqueGalleryEntries(result.gallery.entries)
      const galleryMotifsLabel = formatGalleryMotifDativeCount(galleryMotifsCount)
      setPendingBackupImport(null)
      handleWindowChange('start')
      setHistoryFilter('all')
      setBackupStatusMessage(
        `Backup importiert: ${pendingBackupImport.fileName} mit ${result.savedGames.length} Spielständen, ${result.stats.totalSolved} Siegen und ${galleryMotifsLabel}. Sammlungen, Tags und Bilddaten wurden ebenfalls wiederhergestellt.`
      )
    } catch (backupError) {
      setError(`Backup konnte nicht importiert werden: ${getErrorMessage(backupError)}`)
    } finally {
      setIsImportingBackup(false)
    }
  }

  const savedGamesCount = savedGames.length
  const galleryEntriesCount = gallery?.totalEntries ?? gallery?.entries.length ?? 0
  const galleryUniqueEntriesCount = countUniqueGalleryEntries(gallery?.entries ?? [])
  const imageCollections = collections?.collections ?? []
  const imageCollectionsCount = collections?.totalCollections ?? imageCollections.length
  const collectedImagesCount = imageCollections.reduce((sum, collection) => sum + collection.imageIds.length, 0)
  const latestGalleryAt = gallery?.lastCompletedAt ?? gallery?.entries[0]?.completedAt ?? null
  const pendingBackupImportMotifsCount = pendingBackupImport
    ? pendingBackupImport.galleryMotifsCount ?? pendingBackupImport.galleryEntriesCount
    : 0
  const pendingBackupImportMotifsLabel = formatGalleryMotifCount(pendingBackupImportMotifsCount)
  const hasRecordedStats = Boolean(stats && stats.totalSolved > 0)
  const historyFilterOptions = useMemo(() => getDifficultyHistoryFilterOptions(), [])
  const completionHistory = useMemo(() => stats?.completionHistory ?? [], [stats])
  const latestCompletion = completionHistory[0] ?? null
  const favoriteDifficulty = findFavoriteDifficulty(stats)
  const fastestDifficulty = findFastestDifficulty(stats)
  const latestActivityAt = getLatestActivityTimestamp(stats, savedGames, gallery)
  const latestSavedGame = useMemo(() => (
    savedGames.reduce<SavedGameSummary | null>((latest, entry) => {
      if (!latest) {
        return entry
      }

      return Date.parse(entry.updatedAt) > Date.parse(latest.updatedAt) ? entry : latest
    }, null)
  ), [savedGames])
  const latestGalleryEntry = useMemo(() => (
    gallery?.entries.reduce<SolvedGalleryEntry | null>((latest, entry) => {
      if (!latest) {
        return entry
      }

      return Date.parse(entry.completedAt) > Date.parse(latest.completedAt) ? entry : latest
    }, null) ?? null
  ), [gallery])
  const uploadPaletteCandidate = useMemo<{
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
  const { activePalette, paletteStyle } = useUploadImagePalette({
    paletteSource: uploadPaletteCandidate.source,
    storedPalette: uploadPaletteCandidate.palette,
  })

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return completionHistory

    const [rowsRaw, colsRaw] = historyFilter.split('x')
    const rows = Number(rowsRaw)
    const cols = Number(colsRaw)

    return completionHistory.filter(
      (entry) => entry.config.rows === rows && entry.config.cols === cols
    )
  }, [completionHistory, historyFilter])

  const handleCreateCollection = useCallback(async (name: string, imageIds: string[], description?: string) => {
    if (!onCreateImageCollection) return
    await onCreateImageCollection(name, imageIds, description)
  }, [onCreateImageCollection])

  const handleUpdateCollection = useCallback(async (
    collectionId: string,
    updates: Pick<ImageCollection, 'name'> & Partial<Pick<ImageCollection, 'description'>>
  ) => {
    if (!onUpdateImageCollection) return
    await onUpdateImageCollection(collectionId, updates)
  }, [onUpdateImageCollection])

  const handleDeleteCollection = useCallback(async (collectionId: string) => {
    if (!onDeleteImageCollection) return
    await onDeleteImageCollection(collectionId)
  }, [onDeleteImageCollection])

  const handleAddCollectionImages = useCallback(async (collectionId: string, imageIds: string[]) => {
    if (!onAddImageCollectionImages) return
    await onAddImageCollectionImages(collectionId, imageIds)
  }, [onAddImageCollectionImages])

  const handleRemoveCollectionImages = useCallback(async (collectionId: string, imageIds: string[]) => {
    if (!onRemoveImageCollectionImages) return
    await onRemoveImageCollectionImages(collectionId, imageIds)
  }, [onRemoveImageCollectionImages])

  const topStats: DashboardMetric[] = [
    {
      id: 'solved',
      label: 'Siege',
      value: isLoadingStats ? '...' : `${stats?.totalSolved ?? 0}`,
      detail: 'Abgeschlossene Runden',
      helpText: 'Anzahl aller abgeschlossenen und gespeicherten Puzzle-Siege.',
      springValue: isLoadingStats ? null : stats?.totalSolved ?? 0,
    },
    {
      id: 'clean',
      label: 'Ohne Hilfen',
      value: isLoadingStats ? '...' : `${stats?.cleanSolvedCount ?? 0}`,
      detail: 'Ohne Hinweise oder Auto-Züge, soweit erfasst',
      helpText: 'Siege ohne Hilfen (Hinweise, Geisterbild, Heatmap, Auto-Züge oder Solver-Unterstützung). Ältere Läufe ohne Profil können nicht sauber eingeordnet werden.',
      springValue: isLoadingStats ? null : stats?.cleanSolvedCount ?? 0,
    },
    {
      id: 'assisted',
      label: 'Unterstützt',
      value: isLoadingStats ? '...' : `${stats?.assistedSolvedCount ?? 0}`,
      detail: 'Mit Hilfen oder Auto-Zügen, soweit erfasst',
      helpText: 'Siege mit mindestens einem Hinweis, Auto-Zug, Geisterbild, Heatmap-Einsatz oder Solver-Schritt. Gezählt werden nur Läufe mit auswertbarem Profil.',
      springValue: isLoadingStats ? null : stats?.assistedSolvedCount ?? 0,
    },
    {
      id: 'best-time',
      label: 'Bestzeit',
      value: isLoadingStats ? '...' : formatOptionalTime(stats?.bestTime ?? null),
      detail: 'Über alle Stufen',
      helpText: 'Schnellste gespeicherte Lösungszeit über alle Puzzle-Stufen hinweg.',
      springValue: isLoadingStats ? null : stats?.bestTime ?? null,
      springFormatter: (value) => formatOptionalTime(Math.round(value)),
    },
  ]

  const openContextWindow = useCallback((request: AppContextMenuRequest) => {
    const isPromptFieldContext = isPromptFieldContextTarget(request.target)
    if (
      (shouldPreserveNativeContextMenu(request.target) && !isPromptFieldContext)
      || isBlockingDialogOpen
      || isSelectionImageRequestBusy
    ) return

    request.preventDefault?.()

    const isUploadCardContext =
      request.target instanceof Element
      && request.target.closest('[data-upload-context="image-card"]') !== null

    setContextMenuState({
      x: request.clientX,
      y: request.clientY,
      scope: isPromptFieldContext ? 'promptField' : isUploadCardContext ? 'uploadCard' : 'screen',
    })

    if (isUploadCardContext || isPromptFieldContext) {
      void refreshUploadClipboardState()
      return
    }

    resetUploadClipboardState()
  }, [isBlockingDialogOpen, isSelectionImageRequestBusy, refreshUploadClipboardState, resetUploadClipboardState])

  useEffect(() => {
    registerAppContextMenuHandler(openContextWindow)
    return () => registerAppContextMenuHandler(null)
  }, [openContextWindow, registerAppContextMenuHandler])

  const handleOpenContextWindow = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    openContextWindow({
      clientX: event.clientX,
      clientY: event.clientY,
      target: event.target,
      preventDefault: () => event.preventDefault(),
    })
  }, [openContextWindow])

  const uploadContextActions: ContextMenuItem[] = [
    {
      groupTitle: 'Bild',
    },
    {
      label: 'Foto hochladen',
      icon: 'upload',
      meta: 'Datei',
      onClick: () => fileInputRef.current?.click(),
    },
    ...(contextMenuState?.scope === 'uploadCard'
      ? [
          {
            label: 'Bild einfügen',
            icon: 'clipboard',
            meta:
              uploadClipboardPasteStatus === 'checking'
                ? 'Prüft ...'
                : 'Zwischenablage',
            onClick: () => {
              void handlePasteImageFromClipboard()
            },
            disabled: uploadClipboardPasteStatus !== 'ready',
          } satisfies ContextMenuItem,
        ]
      : []),
    {
      label: 'Zufälliges Bild',
      icon: 'shuffle',
      meta: isFetchingRandom ? 'Lädt ...' : 'Zufall',
      onClick: handleFetchRandomFromSelection,
      disabled: isFetchingRandom,
    },
    ...(contextMenuState?.scope === 'promptField'
      ? [
          { separator: true } satisfies ContextMenuItem,
          {
            label: 'Prompt einfügen',
            icon: 'clipboard',
            meta:
              uploadClipboardPasteStatus === 'checking'
                ? 'Prüft ...'
                : uploadClipboardPasteStatus === 'ready'
                  ? 'Bild in Ablage'
                  : 'Text',
            onClick: () => {
              void handlePastePromptFromClipboard()
            },
            disabled: uploadClipboardPasteStatus !== 'unavailable',
          } satisfies ContextMenuItem,
          {
            label: 'Bild erstellen',
            icon: 'play',
            meta: 'Enter',
            onClick: () => {
              void handleGeneratePromptImage()
            },
            disabled: isGeneratingPromptImage,
          } satisfies ContextMenuItem,
        ]
      : []),
    {
      groupTitle: 'Workspace',
    },
    {
      label: 'Spielstände',
      icon: 'folder',
      meta: isLoadingSavedGames ? 'Lädt ...' : `${savedGamesCount}`,
      onClick: handleOpenSavedGamesWindow,
    },
    {
      label: 'Statistik',
      icon: 'barChart2',
      meta: isLoadingStats ? 'Lädt ...' : `${stats?.totalSolved ?? 0} Siege`,
      onClick: handleOpenStatsWindow,
    },
    {
      label: 'Galerie',
      icon: 'image',
      meta: isLoadingGallery ? 'Lädt ...' : `${galleryUniqueEntriesCount} Motive`,
      onClick: handleOpenGalleryWindow,
    },
    {
      label: 'Sammlungen',
      icon: 'folder',
      meta: isLoadingCollections ? 'Lädt ...' : `${imageCollectionsCount}`,
      onClick: handleOpenCollectionsWindow,
    },
    { groupTitle: 'Backup' },
    {
      label: 'Backup exportieren',
      icon: 'downloadCloud',
      meta: isExportingBackup ? 'Export' : 'Backup',
      onClick: () => {
        void handleOpenBackupBrowser('save')
      },
      disabled: isExportingBackup || isImportingBackup || isLoadingBackupFiles,
    },
    {
      label: 'Backup importieren',
      icon: 'uploadCloud',
      meta: isLoadingBackupFiles ? 'Lädt ...' : 'Import',
      onClick: () => {
        void handleOpenBackupBrowser()
      },
      disabled: isLoadingBackupFiles || isImportingBackup || deletingBackupFileName !== null,
    },
    {
      groupTitle: 'App',
    },
    ...(activeWindow !== 'start'
      ? [
          {
            label: 'Zur Auswahl',
            icon: 'grid',
            meta: 'Zurück',
            onClick: () => handleWindowChange('start'),
          } satisfies ContextMenuItem,
        ]
      : []),
    {
      label: 'Zur Startseite',
      icon: 'home',
      meta: 'Start',
      onClick: onGoToStartScreen,
    },
    {
      label: 'Shortcuts und Bedienung',
      icon: 'command',
      meta: 'F1',
      onClick: onOpenHelp,
    },
  ]



  return (
    <div
      ref={screenRef}
      className={`upload-screen${isWorkspaceOpen ? '' : ' selection-screen'}${isDragActive ? ' is-drag-active' : ''}${isSelectionImageRequestBusy ? ' is-image-request-busy' : ''}`}
      data-page-focus-root="true"
      data-image-mood={activePalette?.mood}
      data-image-palette-source={activePalette?.source}
      aria-busy={isSelectionImageRequestBusy}
      style={paletteStyle}
      onContextMenu={handleOpenContextWindow}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={(event) => {
        void handleDrop(event)
      }}
    >
        <div
          ref={uploadContainerRef}
          className={`${isWorkspaceOpen ? 'upload-container' : 'selection-shell'}${isDragActive ? ' is-drag-active' : ''}${isSelectionImageRequestBusy ? ' is-image-request-busy' : ''}`}
        >
        {!isWorkspaceOpen && <StartScreenBrand onHome={onGoToStartScreen} />}

        <ErrorToast
          message={error || savedGamesError || statsError || galleryError || collectionsError || randomImageError || null}
          onDismiss={clearError}
          paletteStyle={paletteStyle}
        />

        <input
          ref={fileInputRef}
          type="file"
          tabIndex={-1}
          accept="image/*"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />

        {isDragActive && (
          <div className="upload-drop-overlay" aria-hidden="true">
            <div className="upload-drop-overlay-panel">
              <span className="upload-drop-overlay-icon-shell">
                <UploadScreenIcon name="uploadCloud" className="upload-drop-overlay-icon" />
              </span>
              <span className="upload-drop-overlay-kicker">Drag and Drop</span>
              <strong className="upload-drop-overlay-title">
                {activeWindow === 'start' ? 'Bild hier ablegen' : 'Neues Bild hier ablegen'}
              </strong>
              <p className="upload-drop-overlay-copy">
                Lass die Datei los, um sie direkt zu laden und danach im Zuschnitt weiterzumachen.
              </p>
            </div>
          </div>
        )}

        <AnimatedStaggerGroup
          className="selection-content"
          level="medium"
          aria-hidden={isWorkspaceOpen}
        >
          <AnimatedReveal level="medium">
            <h2>Bild auswählen</h2>
            {isSelectionImageRequestBusy ? <button className="image-cancel" type="button" onClick={() => {
              imageRequest.current?.abort()
              selectionImageRequestLockRef.current = false
              setIsGeneratingPromptImage(false)
            }} data-app-tooltip="Bereits laufende Anbieteranfragen können trotzdem Kosten verursachen.">Anfrage abbrechen</button> : loadPreference('historyOptIn', false) && <div className="image-history">
              <select aria-label="Bildverlauf" value="" onChange={e => {
                const value = e.target.value
                if (value.startsWith('Prompt: ')) setPromptImagePrompt(value.slice(8))
                else onRandomImageQueryChange(value)
              }}><option value="">Bildverlauf</option>{queries.map(q => <option key={q}>{q}</option>)}</select>
              <button type="button" disabled={!promptImagePrompt.trim()} onClick={() => rememberQuery('Prompt: ' + promptImagePrompt.trim())}>Prompt merken</button>
              <button type="button" onClick={() => { preference('search-log',[]); setQueries([]) }}>Verlauf löschen</button>
            </div>}
            <UploadMenuCards
              fileInputRef={fileInputRef}
              promptInputRef={promptInputRef}
              primaryActionRef={primaryUploadCardRef}
              isDragActive={isDragActive}
              isFetchingRandom={isFetchingRandom}
              isGeneratingPromptImage={isGeneratingPromptImage}
              randomQueryValue={randomImageQuery}
              promptValue={promptImagePrompt}
              onFetchRandomImage={handleFetchRandomFromSelection}
              onRandomQueryChange={onRandomImageQueryChange}
              onPromptValueChange={setPromptImagePrompt}
              onGeneratePromptImage={handleGeneratePromptImage}
            />
          </AnimatedReveal>

          <AnimatedReveal level="medium">
            <UploadWorkspaceLauncher
              savedGamesActionRef={savedGamesLauncherRef}
              statsActionRef={statsLauncherRef}
              galleryActionRef={galleryLauncherRef}
              collectionsActionRef={collectionsLauncherRef}
              savedGamesCount={savedGamesCount}
              totalSolved={stats?.totalSolved ?? 0}
              activeDays={stats?.activeDays ?? 0}
              galleryEntriesCount={galleryUniqueEntriesCount}
              gallerySolveCount={galleryEntriesCount}
              collectionsCount={imageCollectionsCount}
              collectedImagesCount={collectedImagesCount}
              latestActivityAt={latestActivityAt}
              latestGalleryAt={latestGalleryAt}
              isLoadingSavedGames={isLoadingSavedGames}
              isLoadingStats={isLoadingStats}
              isLoadingGallery={isLoadingGallery}
              isLoadingCollections={isLoadingCollections}
              onOpenSavedGames={handleOpenSavedGamesWindow}
              onOpenStats={handleOpenStatsWindow}
              onOpenGallery={handleOpenGalleryWindow}
              onOpenCollections={handleOpenCollectionsWindow}
            />
          </AnimatedReveal>

          <AnimatedReveal level="medium">
            <UploadDataTransferPanel
              exportActionRef={backupExportActionRef}
              importActionRef={backupImportActionRef}
              savedGamesCount={savedGamesCount}
              totalSolved={stats?.totalSolved ?? 0}
              galleryMotifsCount={galleryUniqueEntriesCount}
              collectionsCount={imageCollectionsCount}
              isExportingBackup={isExportingBackup}
              isLoadingBackupFiles={isLoadingBackupFiles}
              isImportingBackup={isImportingBackup}
              statusMessage={backupStatusMessage}
              onExportBackup={() => {
                void handleOpenBackupBrowser('save')
              }}
              onOpenBackupImport={() => {
                void handleOpenBackupBrowser()
              }}
            />
          </AnimatedReveal>
        </AnimatedStaggerGroup>

        <AnimatePresence initial={false} mode="wait" onExitComplete={handleWorkspaceExitComplete}>
          {!isWorkspaceExiting && activeWindow !== 'start' && (
            <UploadDashboard
              onHome={onGoToStartScreen}
              workspaceToolbarRef={workspaceToolbarRef}
              activeWindow={activeWindow}
              galleryResetRequestId={galleryResetRequestId}
              commandRequest={commandRequest}
              paletteStyle={paletteStyle}
              saveTitles={saveTitles}
              savedGames={savedGames}
              savedGamesCount={savedGamesCount}
              loadingSaveId={loadingSaveId}
              deletingSaveId={deletingSaveId}
              isDeletingAllSavedGames={isDeletingAllSavedGames}
              completionHistory={completionHistory}
              filteredHistory={filteredHistory}
              historyFilter={historyFilter}
              historyFilterOptions={historyFilterOptions}
              topStats={topStats}
              latestCompletion={latestCompletion}
              favoriteDifficulty={favoriteDifficulty}
              fastestDifficulty={fastestDifficulty}
              stats={stats}
              gallery={gallery}
              collections={imageCollections}
              isLoadingStats={isLoadingStats}
              isResettingStats={isResettingStats}
              isLoadingSavedGames={isLoadingSavedGames}
              isLoadingGallery={isLoadingGallery}
              isLoadingCollections={isLoadingCollections}
              isResettingGallery={isResettingGallery}
              hasRecordedStats={hasRecordedStats}
              onWindowChange={handleWindowChange}
              onHistoryFilterChange={setHistoryFilter}
              onRequestStatsReset={handleRequestStatsReset}
              onRequestGalleryReset={handleRequestGalleryReset}
              onReplayGalleryEntry={onReplayGalleryEntry}
              onDeleteGalleryEntries={onDeleteGalleryEntries}
              onUpdateGalleryTags={onUpdateGalleryTags}
              onEditGalleryEntryTags={onEditGalleryEntryTags}
              onRetryGalleryTagging={onRetryGalleryTagging}
              onFetchRandomImage={onFetchRandomImage}
              onCreateImageCollection={handleCreateCollection}
              onUpdateImageCollection={handleUpdateCollection}
              onDeleteImageCollection={handleDeleteCollection}
              onAddImageCollectionImages={handleAddCollectionImages}
              onRemoveImageCollectionImages={handleRemoveCollectionImages}
              onLoadSave={handleLoadSave}
              onDeleteRequest={handleDeleteRequest}
              onDeleteAllRequest={handleRequestDeleteAllSavedGames}
            />
          )}
        </AnimatePresence>

        <AnimatePresence initial={false} mode="wait">
          {isShowingBackupBrowser ? (
            <UploadBackupBrowserDialog
              key="backup-browser"
              backups={availableBackupFiles}
              initialMode={backupMode}
              current={{ saves: savedGamesCount, wins: stats?.totalSolved ?? 0, motifs: galleryUniqueEntriesCount, collections: imageCollectionsCount }}
              exporting={isExportingBackup}
              onSave={handleExportBackupRequest}
              onChangeMode={() => {
                setBackupStatusMessage(null)
                setError(null)
              }}
              status={backupStatusMessage}
              error={error}
              isLoading={isLoadingBackupFiles}
              deletingFileName={deletingBackupFileName}
              restoreFocusFallbackRef={backupImportActionRef}
              paletteStyle={paletteStyle}
              onClose={handleCloseBackupBrowser}
              onDeleteBackup={(backup) => {
                void handleDeleteBackupFile(backup)
              }}
              onSelectBackup={handleBackupImportSelection}
            />
          ) : pendingBackupImport ? (
            <UploadConfirmDialog
              key={`backup-import-confirm-${pendingBackupImport.fileName}`}
              titleId="backup-import-title"
              title="Backup importieren?"
              kind="import"
              subject={pendingBackupImport.fileName}
              detail={<>{pendingBackupImport.exportedAt && <>{formatDate(pendingBackupImport.exportedAt)} · </>}
                {pendingBackupImport.savedGamesCount} Spielstände · {pendingBackupImport.totalSolved} Siege · {pendingBackupImportMotifsLabel}</>}
              description={
                <p>
                  Aktuell: {savedGames.length} Spielstände · {stats?.totalSolved ?? 0} Siege · {galleryUniqueEntriesCount} Motive.<br />
                  {pendingBackupImport.skipped?.length ? <>Nicht übernommen (ungültig oder über 30): {pendingBackupImport.skipped.join(', ')}.<br /></> : null}
                  {pendingBackupImport.preferences && <label><input type="checkbox" checked={restoreOptions} onChange={e => setRestoreOptions(e.target.checked)} /> Einstellungen übernehmen und neu laden<br /></label>}
                  Sammlungen, Tags und Bilddaten sind ebenfalls enthalten. Der aktuelle Datenstand wird dabei komplett ersetzt.
                </p>
              }
              confirmLabel="Importieren"
              busyLabel="Importiere ..."
              isBusy={isImportingBackup}
              onCancel={handleCancelBackupImport}
              onConfirm={() => {
                void handleConfirmBackupImport()
              }}
              confirmButtonRef={importBackupConfirmButtonRef}
              restoreFocusFallbackRef={backupImportActionRef}
              paletteStyle={paletteStyle}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence initial={false}>

          {pendingDeleteSave && (
            <UploadConfirmDialog
              key="delete-save-confirm"
              titleId="delete-confirm-title"
              title="Spielstand löschen?"
              subject={pendingDeleteSave.name}
              detail={[`${pendingDeleteSave.config.rows} × ${pendingDeleteSave.config.cols}`,
                getDifficultyOption(pendingDeleteSave.config)?.label, formatTime(pendingDeleteSave.elapsedTime)].filter(Boolean).join(' · ')}
              description={<p>Dieser Schritt kann nicht rückgängig gemacht werden.</p>}
              confirmLabel="Löschen"
              busyLabel="Lösche ..."
              isBusy={deletingSaveId === pendingDeleteSave.id}
              onCancel={handleCancelDelete}
              onConfirm={() => {
                void handleConfirmDelete()
              }}
              confirmButtonRef={deleteConfirmButtonRef}
              paletteStyle={paletteStyle}
            />
          )}

          {isConfirmingDeleteAllSavedGames && (
            <UploadConfirmDialog
              key="delete-all-saves-confirm"
              titleId="delete-all-saves-confirm-title"
              title="Alle Spielstände löschen?"
              subject={savedGamesCount === 1 ? '1 Spielstand' : `${savedGamesCount} Spielstände`}
              description={<p>Dieser Schritt kann nicht rückgängig gemacht werden.</p>}
              confirmLabel="Alle löschen"
              busyLabel="Lösche alle ..."
              isBusy={isDeletingAllSavedGames}
              onCancel={handleCancelDeleteAllSavedGames}
              onConfirm={() => {
                void handleConfirmDeleteAllSavedGames()
              }}
              confirmButtonRef={deleteAllConfirmButtonRef}
              paletteStyle={paletteStyle}
            />
          )}

          {isConfirmingStatsReset && (
            <UploadConfirmDialog
              key="stats-reset-confirm"
              titleId="stats-reset-title"
              title="Statistik löschen?"
              subject="Bestzeiten, Siege und Verlauf"
              detail={stats?.totalSolved === 1 ? '1 Sieg' : `${stats?.totalSolved ?? 0} Siege`}
              description={
                <p>
                  Alle Bestzeiten, Siege und Verlaufsdaten werden entfernt. Spielstände und Galerie
                  bleiben erhalten, aber dieser Schritt kann nicht rückgängig gemacht werden.
                </p>
              }
              confirmLabel="Statistik löschen"
              busyLabel="Lösche ..."
              isBusy={isResettingStats}
              onCancel={handleCancelStatsReset}
              onConfirm={() => {
                void handleConfirmStatsReset()
              }}
              confirmButtonRef={resetStatsConfirmButtonRef}
              paletteStyle={paletteStyle}
            />
          )}

          {isConfirmingGalleryReset && (
            <UploadConfirmDialog
              key="gallery-reset-confirm"
              titleId="gallery-reset-title"
              title="Galerie löschen?"
              subject={formatGalleryMotifCount(galleryUniqueEntriesCount)}
              detail={`${gallery?.entries.length ?? 0} Galerie-Einträge`}
              description={
                <p>
                  Alle Galerie-Bilder und Galerie-Einträge werden entfernt. Statistik und
                  Spielstände bleiben erhalten, aber dieser Schritt kann nicht rückgängig gemacht
                  werden.
                </p>
              }
              confirmLabel="Galerie löschen"
              busyLabel="Lösche ..."
              isBusy={isResettingGallery}
              onCancel={handleCancelGalleryReset}
              onConfirm={() => {
                void handleConfirmGalleryReset()
              }}
              confirmButtonRef={resetGalleryConfirmButtonRef}
              paletteStyle={paletteStyle}
            />
          )}

        </AnimatePresence>

        <AnimatePresence initial={false}>
          {contextMenuState && (
            <CompactContextMenu
              position={contextMenuState}
              items={uploadContextActions}
              onClose={closeContextMenu}
              paletteStyle={paletteStyle}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}














