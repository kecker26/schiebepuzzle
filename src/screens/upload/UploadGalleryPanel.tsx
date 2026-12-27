import type { AriaRole, CSSProperties, ReactNode, RefObject } from 'react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ensureElementVisible } from '../../app/focusVisibility.ts'
import { Info } from 'lucide-react'
import {
  classifyTagCategories,
  createTagCategory,
  deleteTagCategory,
  loadTagCategoryCatalog,
  updateTagCategoryAssignments,
} from '../../services/GalleryService.ts'
import { categoryNameKey } from '../../services/tagCategories/tagCategoryResolver.ts'
import { STATIC_TAG_CATEGORIES } from '../../services/tagCategories/staticTagTaxonomy.ts'
import type {
  TagCategoryCatalog,
  TagCategoryIconId,
  TagCategorySuggestion,
} from '../../services/tagCategories/tagCategoryTypes.ts'
import { ChallengeMedal, ImageCollection, SolvedGallery, SolvedGalleryEntry } from '../../types/index'
import GalleryGrid, { useGalleryPageSize } from './GalleryGrid.tsx'
import { formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import UploadConfirmDialog from './UploadConfirmDialog.tsx'
import UploadGalleryCard from './UploadGalleryCard.tsx'
import UploadGalleryDetailDialog from './UploadGalleryDetailDialog.tsx'
import UploadGalleryMedalCollection from './UploadGalleryMedalCollection.tsx'
import GalleryMotifTagsDialog from './GalleryMotifTagsDialog.tsx'
import UploadGalleryTagManagerDialog from './UploadGalleryTagManagerDialog.tsx'
import UploadCollectionPickerDialog from './UploadCollectionPickerDialog.tsx'
import {
  buildGalleryDisplayEntriesFromGroups,
  buildGalleryDisplayGroups,
  buildGalleryMedalCollection,
  formatGallerySolveCount,
  GalleryDisplayEntry,
  getGalleryMedalHuntSortRank,
  getGalleryMedalHuntStatus,
  getGalleryMotifKey,
  getSimilarGalleryEntries,
  GalleryMedalFilter,
  matchesGalleryMedalHuntFilter,
  matchesGalleryMedalFilter,
  sortGalleryDisplayEntries,
} from './UploadGalleryDisplayUtils.ts'
import UploadGalleryToolbar, { type GalleryTagFilterOption } from './UploadGalleryToolbar.tsx'
import UploadStateNotice from './UploadStateNotice.tsx'
import {
  GalleryAssistanceFilter,
  GalleryDifficultyFilter,
  GalleryMedalHuntFilter,
  GallerySortOption,
  formatDate,
  getGalleryDifficultyFilterOptions,
} from './uploadUtils.ts'
import type { GalleryReplayRequestHandler } from './galleryReplayRequest.ts'

interface UploadGalleryPanelProps {
  gallery: SolvedGallery | null
  collections?: ImageCollection[]
  isLoadingGallery: boolean
  isLoadingCollections?: boolean
  onReplayEntry: GalleryReplayRequestHandler
  onFetchRandomImage?: (query?: string) => Promise<void> | void
  requestedTagFilterLabel?: string | null
  resetGalleryViewId?: number | null
  requestedMedalFilter?: GalleryMedalFilter | null
  requestedMedalFilterId?: number | null
  requestedMedalHuntFilter?: GalleryMedalHuntFilter | null
  requestedMedalHuntFilterId?: number | null
  onMotifSelect?: (entry: SolvedGalleryEntry | undefined) => void
  onDeleteEntries: (entryIds: string[]) => Promise<void>
  onUpdateTags?: (action: 'rename' | 'remove', sourceLabel: string, targetLabel?: string) => Promise<void>
  onEditEntryTags?: (entryIds: string[], add?: string[], remove?: string[]) => Promise<void>
  onRetryTagging?: (entryId: string) => Promise<void>
  onCreateCollection?: (name: string, imageIds: string[], description?: string) => Promise<void>
  onAddCollectionImages?: (collectionId: string, imageIds: string[]) => Promise<void>
  footerActions?: ReactNode
  overview?: ReactNode
  titleId?: string
  panelRole?: AriaRole
  primaryFilterRef?: RefObject<HTMLSelectElement>
  paletteStyle?: CSSProperties
}

type GalleryAction = 'preview' | 'more'

interface PendingGalleryDeletionFocus {
  entryId: string
  action: GalleryAction
  visibleIndex: number
}

interface PendingGalleryDeletionRequest extends PendingGalleryDeletionFocus {
  entry: GalleryDisplayEntry
}

type GalleryToolbarFocusTarget = 'difficulty' | 'assistance' | 'medal-hunt' | 'sort'

function shouldShowMedalHuntGroups(medalHuntFilter: GalleryMedalHuntFilter, sortOption: GallerySortOption): boolean {
  return medalHuntFilter !== 'all' || sortOption === 'upgrade-potential'
}

export function getGalleryTagKey(label: string): string {
  return label.trim().toLocaleLowerCase('de-DE')
}

function getRequestedGalleryTagFilters(label: string | null): string[] {
  if (!label) return []

  const tagKey = getGalleryTagKey(label)
  return tagKey ? [tagKey] : []
}

function entryMatchesGalleryTag(entry: SolvedGalleryEntry, tagKey: string): boolean {
  return (entry.tags ?? []).some((tag) => getGalleryTagKey(tag.label) === tagKey)
}

export function galleryDisplayEntryMatchesAllTagKeys(
  entry: Pick<GalleryDisplayEntry, 'visibleEntries'>,
  tagKeys: string[]
): boolean {
  if (tagKeys.length === 0) return true

  return tagKeys.every((tagKey) =>
    entry.visibleEntries.some((galleryEntry) => entryMatchesGalleryTag(galleryEntry, tagKey))
  )
}

function addMotifTagOption(
  tagCounts: Map<string, GalleryTagFilterOption>,
  tagKey: string,
  label: string,
  motifEntryId: string
): void {
  const current = tagCounts.get(tagKey)
  if (current) {
    current.count += 1
    current.entryIds?.push(motifEntryId)
    return
  }

  tagCounts.set(tagKey, {
    id: tagKey,
    label,
    count: 1,
    entryIds: [motifEntryId],
  })
}

export default function UploadGalleryPanel({
  gallery,
  collections = [],
  isLoadingGallery,
  isLoadingCollections = false,
  onReplayEntry,
  onFetchRandomImage = async () => undefined,
  requestedTagFilterLabel = null,
  resetGalleryViewId = null,
  requestedMedalFilter = null,
  requestedMedalFilterId = null,
  requestedMedalHuntFilter = null,
  requestedMedalHuntFilterId = null,
  onMotifSelect,
  onDeleteEntries,
  onUpdateTags = async () => undefined,
  onEditEntryTags = async () => undefined,
  onRetryTagging = async () => undefined,
  onCreateCollection = async () => undefined,
  onAddCollectionImages = async () => undefined,
  footerActions,
  overview,
  titleId = 'workspace-window-gallery-title',
  panelRole = 'region',
  primaryFilterRef,
  paletteStyle,
}: UploadGalleryPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const difficultySelectInternalRef = useRef<HTMLSelectElement>(null)
  const assistanceSelectRef = useRef<HTMLSelectElement>(null)
  const medalHuntSelectRef = useRef<HTMLSelectElement>(null)
  const sortSelectRef = useRef<HTMLSelectElement>(null)
  const resetButtonRef = useRef<HTMLButtonElement>(null)
  const entries = useMemo(() => gallery?.entries ?? [], [gallery])

  const [difficultyFilter, setDifficultyFilter] = useState<GalleryDifficultyFilter>('all')
  const [assistanceFilter, setAssistanceFilter] = useState<GalleryAssistanceFilter>('all')
  const [medalFilter, setMedalFilter] = useState<GalleryMedalFilter>('all')
  const [medalHuntFilter, setMedalHuntFilter] = useState<GalleryMedalHuntFilter>('all')
  const [tagFilters, setTagFilters] = useState<string[]>(() => getRequestedGalleryTagFilters(requestedTagFilterLabel))
  const [sortOption, setSortOption] = useState<GallerySortOption>('latest')
  const [selectedEntry, setSelectedEntry] = useState<GalleryDisplayEntry | null>(null)
  const [collectingEntry, setCollectingEntry] = useState<GalleryDisplayEntry | null>(null)
  const [taggedMotif, setTaggedMotif] = useState<GalleryDisplayEntry | null>(null)
  const [isManagingTags, setIsManagingTags] = useState(false)
  const [tagCategoryCatalog, setTagCategoryCatalog] = useState<TagCategoryCatalog>({
    categories: STATIC_TAG_CATEGORIES,
    assignments: [],
    lastUpdatedAt: null,
  })
  const [tagCategorySuggestions, setTagCategorySuggestions] = useState<TagCategorySuggestion[]>([])
  const [tagManagerOperation, setTagManagerOperation] = useState<
    'ai-classification' | 'rename-tag' | 'remove-tag' | 'edit-tags' | 'assign-category' | 'create-category' | 'delete-category' | null
  >(null)
  const isUpdatingTags = tagManagerOperation !== null
  const [retryingTagEntryId, setRetryingTagEntryId] = useState<string | null>(null)
  const [isSavingCollection, setIsSavingCollection] = useState(false)
  const [isCreatingTagCollection, setIsCreatingTagCollection] = useState(false)
  const [suggestedCollectionBusyKey, setSuggestedCollectionBusyKey] = useState<string | null>(null)
  const [deletingEntryId, setDeletingEntryId] = useState<string | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const pageSize = useGalleryPageSize()
  const gridRef = useRef<HTMLDivElement>(null)
  const [multi, setMulti] = useState<string[]|null>(null)
  const [multiBusy,setMultiBusy] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [tagSearch, setTagSearch] = useState('')
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<PendingGalleryDeletionRequest | null>(null)
  const deletingEntryIdRef = useRef<string | null>(null)
  const pendingDeletionFocusRef = useRef<PendingGalleryDeletionFocus | null>(null)
  const pendingCancelFocusRef = useRef<Pick<PendingGalleryDeletionFocus, 'entryId' | 'action'> | null>(null)
  const pendingToolbarFocusRef = useRef<GalleryToolbarFocusTarget | null>(null)

  const resetGalleryView = useCallback((focusTarget: GalleryToolbarFocusTarget | null = 'difficulty') => {
    pendingToolbarFocusRef.current = focusTarget
    setCurrentIndex(0)
    setDifficultyFilter('all')
    setAssistanceFilter('all')
    setMedalFilter('all')
    setMedalHuntFilter('all')
    setTagSearch('')
    setTagFilters([])
    setSortOption('latest')
    setSelectedEntry(null)
  }, [])

  const difficultyOptions = useMemo(() => getGalleryDifficultyFilterOptions(), [])
  const galleryGroups = useMemo(() => buildGalleryDisplayGroups(entries), [entries])
  const motifEntryIdsByEntryId = useMemo(() => {
    const idsByEntryId = new Map<string, string[]>()
    for (const group of galleryGroups) {
      const groupEntryIds = group.allEntries.map((entry) => entry.id)
      for (const entryId of groupEntryIds) {
        idsByEntryId.set(entryId, groupEntryIds)
      }
    }
    return idsByEntryId
  }, [galleryGroups])
  const motifIdByEntryId = useMemo(() => {
    const motifIds = new Map<string, string>()
    for (const entry of entries) {
      motifIds.set(entry.id, getGalleryMotifKey(entry))
    }

    return motifIds
  }, [entries])
  const groupedEntries = useMemo(
    () =>
      buildGalleryDisplayEntriesFromGroups(galleryGroups, {
        difficultyFilter: 'all',
        assistanceFilter: 'all',
      }),
    [galleryGroups]
  )
  const baseFilteredEntries = useMemo(
    () => buildGalleryDisplayEntriesFromGroups(galleryGroups, {
      difficultyFilter,
      assistanceFilter,
    }),
    [assistanceFilter, difficultyFilter, galleryGroups]
  )
  const medalCollection = useMemo(() => buildGalleryMedalCollection(groupedEntries), [groupedEntries])
  const tagOptions = useMemo<GalleryTagFilterOption[]>(() => {
    const tagCounts = new Map<string, GalleryTagFilterOption>()

    for (const entry of baseFilteredEntries) {
      const seenTagsForCard = new Set<string>()
      const motifEntryId = entry.representativeEntry.id
      for (const galleryEntry of entry.visibleEntries) {
        for (const tag of galleryEntry.tags ?? []) {
          const key = getGalleryTagKey(tag.label)
          if (!key || seenTagsForCard.has(key)) continue

          seenTagsForCard.add(key)
          addMotifTagOption(tagCounts, key, tag.label, motifEntryId)
        }
      }
    }

    return Array.from(tagCounts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'de'))
  }, [baseFilteredEntries])
  const allTagOptions = useMemo<GalleryTagFilterOption[]>(() => {
    const tagCounts = new Map<string, GalleryTagFilterOption>()

    for (const group of galleryGroups) {
      const seenTagsForMotif = new Set<string>()
      const motifEntryId = group.allEntries[0]?.id
      if (!motifEntryId) continue

      for (const entry of group.allEntries) {
        for (const tag of entry.tags ?? []) {
          const key = getGalleryTagKey(tag.label)
          if (!key || seenTagsForMotif.has(key)) continue

          seenTagsForMotif.add(key)
          addMotifTagOption(tagCounts, key, tag.label, motifEntryId)
        }
      }
    }

    return Array.from(tagCounts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'de'))
  }, [galleryGroups])
  const visibleEntries = useMemo(() => {
    const tagFilteredEntries = tagFilters.length === 0
      ? baseFilteredEntries
      : baseFilteredEntries.filter((entry) => galleryDisplayEntryMatchesAllTagKeys(entry, tagFilters))
    const medalFilteredEntries = medalFilter === 'all'
      ? tagFilteredEntries
      : tagFilteredEntries.filter((entry) => matchesGalleryMedalFilter(entry, medalFilter))
    const filteredEntries = medalHuntFilter === 'all'
      ? medalFilteredEntries
      : medalFilteredEntries.filter((entry) => matchesGalleryMedalHuntFilter(entry, medalHuntFilter))

    return sortGalleryDisplayEntries(filteredEntries, sortOption)
  }, [baseFilteredEntries, medalFilter, medalHuntFilter, sortOption, tagFilters])
  const visibleTagOptions = useMemo<GalleryTagFilterOption[]>(() => {
    const tagCounts = new Map<string, GalleryTagFilterOption>()

    for (const entry of visibleEntries) {
      const seenTagsForCard = new Set<string>()
      const motifEntryId = entry.representativeEntry.id
      for (const galleryEntry of entry.visibleEntries) {
        for (const tag of galleryEntry.tags ?? []) {
          const key = getGalleryTagKey(tag.label)
          if (!key || seenTagsForCard.has(key)) continue

          seenTagsForCard.add(key)
          addMotifTagOption(tagCounts, key, tag.label, motifEntryId)
        }
      }
    }

    return Array.from(tagCounts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'de'))
  }, [visibleEntries])
  const similarEntries = useMemo(
    () => selectedEntry ? getSimilarGalleryEntries(selectedEntry, groupedEntries) : [],
    [groupedEntries, selectedEntry]
  )
  const activeIndex = Math.min(currentIndex, Math.max(0, visibleEntries.length - 1))
  const activeEntry = visibleEntries[activeIndex]
  const activeMotif = activeEntry?.representativeEntry
  useEffect(() => { onMotifSelect?.(activeMotif) }, [activeMotif, onMotifSelect])
  const showMedalHunt = shouldShowMedalHuntGroups(medalHuntFilter, sortOption)
  const huntMedals = useMemo(() => showMedalHunt
    ? visibleEntries.map(entry => getGalleryMedalHuntStatus(entry).nextMedal)
    : [], [showMedalHunt, visibleEntries])
  const huntMedal = huntMedals[activeIndex]

  const focusGridAfterMove = useRef(false)
  useLayoutEffect(() => {
    if (!focusGridAfterMove.current) return
    focusGridAfterMove.current = false
    gridRef.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
  }, [activeIndex])

  function navigateMotifs(event: React.KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return
    const last = visibleEntries.length - 1
    const grid = gridRef.current
    const columns = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1
    const steps: Record<string, number> = {
      Home: -activeIndex, End: last - activeIndex, ArrowLeft: -1, ArrowRight: 1,
      ArrowUp: -columns, ArrowDown: columns, PageUp: -pageSize, PageDown: pageSize,
    }
    if (!Object.prototype.hasOwnProperty.call(steps, event.key)) return
    event.preventDefault()
    const next = Math.min(last, Math.max(0, activeIndex + steps[event.key]))
    if (next === activeIndex) return
    focusGridAfterMove.current = !!grid?.contains(event.target as Node)
    setCurrentIndex(next)
  }

  const medalHuntGroupCounts = useMemo(() => {
    const counts = new Map<ChallengeMedal, number>()

    for (const nextMedal of huntMedals) {
      if (!nextMedal || getGalleryMedalHuntSortRank(nextMedal) === Number.POSITIVE_INFINITY) continue
      counts.set(nextMedal, (counts.get(nextMedal) ?? 0) + 1)
    }

    return counts
  }, [huntMedals])
  const activeTagOption = useMemo(
    () => tagFilters.length === 1 ? tagOptions.find((option) => option.id === tagFilters[0]) ?? null : null,
    [tagFilters, tagOptions]
  )
  const activeTagCollection = useMemo(() => {
    if (!activeTagOption) return null

    const activeTagName = getGalleryTagKey(activeTagOption.label)
    return collections.find((collection) => getGalleryTagKey(collection.name) === activeTagName) ?? null
  }, [activeTagOption, collections])
  const matchingTagImageIds = useMemo(() => {
    if (tagFilters.length !== 1) return []

    const seenMotifs = new Set<string>()
    const imageIds: string[] = []
    for (const entry of visibleEntries) {
      if (!galleryDisplayEntryMatchesAllTagKeys(entry, tagFilters)) {
        continue
      }

      if (seenMotifs.has(entry.motifId)) continue

      seenMotifs.add(entry.motifId)
      imageIds.push(entry.representativeEntry.id)
    }

    return imageIds
  }, [tagFilters, visibleEntries])
  const tagCollectionImageIds = useMemo(() => {
    if (!activeTagCollection) return matchingTagImageIds

    const existingMotifIds = new Set(
      activeTagCollection.imageIds
        .map((imageId) => motifIdByEntryId.get(imageId))
        .filter((motifId): motifId is string => Boolean(motifId))
    )
    return matchingTagImageIds.filter((imageId) => {
      const motifId = motifIdByEntryId.get(imageId)
      return motifId ? !existingMotifIds.has(motifId) : true
    })
  }, [activeTagCollection, matchingTagImageIds, motifIdByEntryId])
  const tagCollectionActionLabel = activeTagCollection ? 'Tag-Motive ergänzen' : 'Sammlung aus Tag'

  useEffect(() => {
    setCurrentIndex(activeIndex)
  }, [activeIndex])

  useEffect(() => {
    deletingEntryIdRef.current = deletingEntryId
  }, [deletingEntryId])

  useEffect(() => {
    if (!isManagingTags) return
    void loadTagCategoryCatalog()
      .then(setTagCategoryCatalog)
      .catch(() => {
        // The static taxonomy remains available when the local API cache cannot be loaded.
      })
  }, [isManagingTags])

  useEffect(() => {
    if (tagFilters.length === 0) return

    const availableTagKeys = new Set(tagOptions.map((option) => option.id))
    const nextTagFilters = tagFilters.filter((tagFilter) => availableTagKeys.has(tagFilter))
    if (nextTagFilters.length === tagFilters.length) return

    setTagFilters(nextTagFilters)
  }, [tagFilters, tagOptions])

  useEffect(() => {
    if (resetGalleryViewId === null) return

    resetGalleryView('difficulty')
  }, [resetGalleryView, resetGalleryViewId])

  useEffect(() => {
    if (!requestedTagFilterLabel) return

    const requestedTagFilters = getRequestedGalleryTagFilters(requestedTagFilterLabel)
    if (requestedTagFilters.length === 0) return

    resetGalleryView('difficulty')
    pendingToolbarFocusRef.current = 'difficulty'
    setCurrentIndex(0)
    setTagFilters(requestedTagFilters)
  }, [requestedTagFilterLabel, resetGalleryView])

  useEffect(() => {
    if (!requestedMedalFilter || requestedMedalFilterId === null) return

    resetGalleryView('difficulty')
    setCurrentIndex(0)
    setMedalFilter(requestedMedalFilter)
    setMedalHuntFilter('all')
  }, [requestedMedalFilter, requestedMedalFilterId, resetGalleryView])

  useEffect(() => {
    if (!requestedMedalHuntFilter || requestedMedalHuntFilterId === null) return

    resetGalleryView('sort')
    setCurrentIndex(0)
    setMedalHuntFilter(requestedMedalHuntFilter)
    setSortOption('upgrade-potential')
  }, [requestedMedalHuntFilter, requestedMedalHuntFilterId, resetGalleryView])

  useEffect(() => {
    if (!selectedEntry) return

    const nextSelectedEntry =
      visibleEntries.find((entry) => entry.id === selectedEntry.id) ??
      groupedEntries.find((entry) => entry.id === selectedEntry.id) ??
      null

    if (!nextSelectedEntry) {
      setSelectedEntry(null)
      return
    }

    if (nextSelectedEntry !== selectedEntry) {
      setSelectedEntry(nextSelectedEntry)
    }
  }, [groupedEntries, selectedEntry, visibleEntries])

  const focusPanelElement = useCallback((target: HTMLElement | null) => {
    if (!target) {
      return
    }

    target.focus({ preventScroll: true })
    ensureElementVisible(target)
  }, [])

  const findGalleryActionButton = useCallback((entryId: string, action: GalleryAction): HTMLButtonElement | null => {
    const panel = panelRef.current
    if (!panel) {
      return null
    }

    return Array.from(
      panel.querySelectorAll<HTMLButtonElement>(`button[data-gallery-action="${action}"]:not([disabled])`)
    ).find((button) => button.dataset.galleryEntryId === entryId) ?? null
  }, [])

  const findGalleryFallbackButton = useCallback((entryId: string): HTMLElement | null => {
    const panel = panelRef.current
    if (!panel) {
      return null
    }

    return Array.from(
      panel.querySelectorAll<HTMLButtonElement>('button[data-gallery-entry-id]:not([disabled])')
    ).find((button) => button.dataset.galleryEntryId === entryId) ?? null
  }, [])

  const findPanelFallbackTarget = useCallback((): HTMLElement | null => {
    const panel = panelRef.current
    if (!panel) {
      return null
    }

    const resetButton = panel.querySelector<HTMLElement>('.motif-tools-reset:not([disabled])')
    if (resetButton) {
      return resetButton
    }

    if (primaryFilterRef?.current?.isConnected) {
      return primaryFilterRef.current
    }

    return (
      panel
        .closest<HTMLElement>('.workspace-window-shell')
        ?.querySelector<HTMLElement>('.workspace-window-nav-button[aria-current="page"]')
      ?? null
    )
  }, [primaryFilterRef])

  const getDifficultySelectTarget = useCallback((): HTMLSelectElement | null => {
    if (primaryFilterRef?.current?.isConnected) {
      return primaryFilterRef.current
    }

    return difficultySelectInternalRef.current?.isConnected
      ? difficultySelectInternalRef.current
      : null
  }, [primaryFilterRef])

  const findToolbarFocusTarget = useCallback((target: GalleryToolbarFocusTarget): HTMLElement | null => {
    switch (target) {
      case 'difficulty':
        return getDifficultySelectTarget()
      case 'assistance':
        return assistanceSelectRef.current?.isConnected ? assistanceSelectRef.current : getDifficultySelectTarget()
      case 'medal-hunt':
        return medalHuntSelectRef.current?.isConnected ? medalHuntSelectRef.current : getDifficultySelectTarget()
      case 'sort':
        return sortSelectRef.current?.isConnected ? sortSelectRef.current : getDifficultySelectTarget()
    }
  }, [getDifficultySelectTarget])

  useEffect(() => {
    const focusRequest = pendingDeletionFocusRef.current
    if (!focusRequest || deletingEntryId !== null) {
      return
    }

    const isStillVisible = visibleEntries.some((entry) => entry.id === focusRequest.entryId)

    pendingDeletionFocusRef.current = null

    if (focusRequest.visibleIndex < 0 || isStillVisible) {
      return
    }

    const nextEntry =
      visibleEntries[focusRequest.visibleIndex]
      ?? visibleEntries[focusRequest.visibleIndex - 1]
      ?? null

    if (nextEntry) {
      focusPanelElement(
        findGalleryActionButton(nextEntry.id, focusRequest.action)
        ?? findGalleryActionButton(nextEntry.id, 'preview')
        ?? findGalleryFallbackButton(nextEntry.id)
      )
      return
    }

    focusPanelElement(findPanelFallbackTarget())
  }, [
    deletingEntryId,
    findGalleryActionButton,
    findGalleryFallbackButton,
    findPanelFallbackTarget,
    focusPanelElement,
    visibleEntries,
  ])

  useEffect(() => {
    const focusRequest = pendingCancelFocusRef.current
    if (!focusRequest || pendingDeleteEntry !== null || deletingEntryId !== null) {
      return
    }

    pendingCancelFocusRef.current = null

    const frameId = window.requestAnimationFrame(() => {
      focusPanelElement(
        findGalleryActionButton(focusRequest.entryId, focusRequest.action)
        ?? findGalleryFallbackButton(focusRequest.entryId)
        ?? findPanelFallbackTarget()
      )
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [
    deletingEntryId,
    findGalleryActionButton,
    findGalleryFallbackButton,
    findPanelFallbackTarget,
    focusPanelElement,
    pendingDeleteEntry,
  ])

  useEffect(() => {
    const focusTarget = pendingToolbarFocusRef.current
    if (!focusTarget) {
      return
    }

    pendingToolbarFocusRef.current = null

    const frameId = window.requestAnimationFrame(() => {
      focusPanelElement(findToolbarFocusTarget(focusTarget))
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [
    assistanceFilter,
    difficultyFilter,
    medalHuntFilter,
    findToolbarFocusTarget,
    focusPanelElement,
    sortOption,
    tagFilters,
  ])

  const handleDifficultyFilterChange = useCallback((value: GalleryDifficultyFilter) => {
    pendingToolbarFocusRef.current = 'difficulty'
    setCurrentIndex(0)
    setDifficultyFilter(value)
  }, [])

  const handleAssistanceFilterChange = useCallback((value: GalleryAssistanceFilter) => {
    pendingToolbarFocusRef.current = 'assistance'
    setCurrentIndex(0)
    setAssistanceFilter(value)
  }, [])

  const handleTagFilterRequest = useCallback((tagLabel: string) => {
    pendingToolbarFocusRef.current = 'difficulty'
    setCurrentIndex(0)
    setTagFilters([getGalleryTagKey(tagLabel)])
  }, [])

  const handleTagFilterToggle = useCallback((tagKey: string) => {
    setTagSearch('')
    const normalizedTagKey = getGalleryTagKey(tagKey)
    if (!normalizedTagKey) return

    setCurrentIndex(0)
    setTagFilters((currentTagFilters) => (
      currentTagFilters.includes(normalizedTagKey)
        ? currentTagFilters.filter((currentTagKey) => currentTagKey !== normalizedTagKey)
        : [...currentTagFilters, normalizedTagKey]
    ))
  }, [])

  const handleClearTagFilters = useCallback(() => {
    setCurrentIndex(0)
    setTagSearch('')
    setTagFilters([])
  }, [])

  const handleDetailTagFilter = useCallback((tagLabel: string) => {
    handleTagFilterRequest(tagLabel)
    setSelectedEntry(null)
  }, [handleTagFilterRequest])

  const handleDetailTagImageSearch = useCallback((tagLabel: string) => {
    setSelectedEntry(null)
    void onFetchRandomImage(tagLabel)
  }, [onFetchRandomImage])

  const handleApplyTagFilters = useCallback((tagKeys: string[]) => {
    const normalizedTagKeys = Array.from(new Set(tagKeys.map((tagKey) => getGalleryTagKey(tagKey)).filter(Boolean)))
    setCurrentIndex(0)
    setTagFilters(normalizedTagKeys)
    setIsManagingTags(false)
  }, [])

  const handleSortOptionChange = useCallback((value: GallerySortOption) => {
    pendingToolbarFocusRef.current = 'sort'
    setCurrentIndex(0)
    setSortOption(value)
  }, [])

  const handleMedalHuntFilterChange = useCallback((value: GalleryMedalHuntFilter) => {
    pendingToolbarFocusRef.current = 'medal-hunt'
    setCurrentIndex(0)
    setMedalHuntFilter(value)
  }, [])

  const handleMedalFilterChange = useCallback((value: GalleryMedalFilter) => {
    setCurrentIndex(0)
    setMedalFilter(value)
  }, [])

  function handleResetFilters() {
    resetGalleryView('difficulty')
  }

  const handleDeleteEntryRequest = useCallback((entry: GalleryDisplayEntry) => {
    if (deletingEntryIdRef.current !== null) return

    setPendingDeleteEntry({
      entry,
      entryId: entry.id,
      action: 'more',
      visibleIndex: visibleEntries.findIndex((visibleEntry) => visibleEntry.id === entry.id),
    })
  }, [visibleEntries])

  const handleCollectEntryRequest = useCallback((entry: GalleryDisplayEntry) => {
    if (deletingEntryIdRef.current !== null) return
    setCollectingEntry(entry)
  }, [])

  const handleCollectEntryFromDetails = useCallback((entry: GalleryDisplayEntry) => {
    if (deletingEntryIdRef.current !== null) return
    setSelectedEntry(null)
    setCollectingEntry(entry)
  }, [])

  const handleCancelDeleteEntry = useCallback(() => {
    if (deletingEntryIdRef.current !== null || !pendingDeleteEntry) {
      return
    }

    pendingCancelFocusRef.current = {
      entryId: pendingDeleteEntry.entryId,
      action: pendingDeleteEntry.action,
    }
    setPendingDeleteEntry(null)
  }, [pendingDeleteEntry])

  const handleConfirmDeleteEntry = useCallback(async () => {
    if (!pendingDeleteEntry || deletingEntryIdRef.current !== null) return

    const { entry, ...focusRequest } = pendingDeleteEntry
    const entryIds = entry.allEntries.map((galleryEntry) => galleryEntry.id)
    if (entryIds.length === 0) return

    pendingDeletionFocusRef.current = focusRequest
    deletingEntryIdRef.current = entry.id
    setDeletingEntryId(entry.id)
    try {
      await onDeleteEntries(entryIds)
      setPendingDeleteEntry(null)
    } catch {
      // UploadScreen/App expose the error state already.
    } finally {
      setDeletingEntryId((current) => {
        const nextValue = current === entry.id ? null : current
        deletingEntryIdRef.current = nextValue
        return nextValue
      })
    }
  }, [onDeleteEntries, pendingDeleteEntry])

  const pendingDeleteRepresentativeEntry = pendingDeleteEntry?.entry.representativeEntry ?? null
  const pendingDeleteLabel = pendingDeleteRepresentativeEntry
    ? `${formatDifficultyLabel(pendingDeleteRepresentativeEntry.config)} vom ${formatDate(pendingDeleteRepresentativeEntry.completedAt)}`
    : null

  const handleCreateCollection = useCallback(async (name: string, imageIds: string[]) => {
    setIsSavingCollection(true)
    try {
      await onCreateCollection(name, imageIds)
      setCollectingEntry(null)
    } finally {
      setIsSavingCollection(false)
    }
  }, [onCreateCollection])

  const handleAddCollectionImages = useCallback(async (collectionId: string, imageIds: string[]) => {
    setIsSavingCollection(true)
    try {
      await onAddCollectionImages(collectionId, imageIds)
      setCollectingEntry(null)
    } finally {
      setIsSavingCollection(false)
    }
  }, [onAddCollectionImages])

  const handleAddSuggestedCollection = useCallback(async (
    collectionId: string,
    entry: GalleryDisplayEntry,
    source: 'tag' | 'ai'
  ) => {
    const busyKey = `${entry.id}:${collectionId}`
    setSuggestedCollectionBusyKey(busyKey)
    try {
      await onAddCollectionImages(collectionId, [entry.representativeEntry.id])
      if (source === 'ai') {
        const collection = collections.find((candidate) => candidate.id === collectionId)
        if (collection) {
          const motifEntryIds = Array.from(new Set(
            entry.allEntries.flatMap((galleryEntry) => motifEntryIdsByEntryId.get(galleryEntry.id) ?? [galleryEntry.id])
          ))
          await onEditEntryTags(motifEntryIds, [collection.name], [])
        }
      }
    } finally {
      setSuggestedCollectionBusyKey(null)
    }
  }, [collections, motifEntryIdsByEntryId, onAddCollectionImages, onEditEntryTags])

  const handleCreateCollectionFromTag = useCallback(async () => {
    if (!activeTagOption || tagCollectionImageIds.length === 0) return

    setIsCreatingTagCollection(true)
    try {
      if (activeTagCollection) {
        await onAddCollectionImages(activeTagCollection.id, tagCollectionImageIds)
      } else {
        await onCreateCollection(
          activeTagOption.label,
          tagCollectionImageIds,
          `Automatisch aus Galerie-Tag #${activeTagOption.label} erstellt.`
        )
      }
    } finally {
      setIsCreatingTagCollection(false)
    }
  }, [activeTagCollection, activeTagOption, onAddCollectionImages, onCreateCollection, tagCollectionImageIds])

  const handleRenameTag = useCallback(async (sourceLabel: string, targetLabel: string) => {
    setTagManagerOperation('rename-tag')
    try {
      await onUpdateTags('rename', sourceLabel, targetLabel)
    } finally {
      setTagManagerOperation(null)
    }
  }, [onUpdateTags])

  const handleRemoveTag = useCallback(async (sourceLabel: string) => {
    setTagManagerOperation('remove-tag')
    try {
      await onUpdateTags('remove', sourceLabel)
    } finally {
      setTagManagerOperation(null)
    }
  }, [onUpdateTags])

  const handleEditEntryTags = useCallback(async (entryIds: string[], add: string[] = [], remove: string[] = []) => {
    const motifEntryIds = Array.from(new Set(entryIds.flatMap((entryId) => motifEntryIdsByEntryId.get(entryId) ?? [entryId])))
    setTagManagerOperation('edit-tags')
    try {
      await onEditEntryTags(motifEntryIds, add, remove)
    } finally {
      setTagManagerOperation(null)
    }
  }, [motifEntryIdsByEntryId, onEditEntryTags])

  const handleUpdateTagCategory = useCallback(async (
    labels: string[],
    categoryId: string | null
  ) => {
    setTagManagerOperation('assign-category')
    try {
      setTagCategoryCatalog(await updateTagCategoryAssignments({ labels, categoryId }))
    } finally {
      setTagManagerOperation(null)
    }
  }, [])

  const handleClassifyUnknownTags = useCallback(async (labels: string[]) => {
    if (labels.length === 0) return
    setTagManagerOperation('ai-classification')
    try {
      const result = await classifyTagCategories({ labels, allowCategorySuggestions: true })
      setTagCategoryCatalog(result.catalog)
      setTagCategorySuggestions(result.suggestions)
    } finally {
      setTagManagerOperation(null)
    }
  }, [])

  const handleCreateTagCategory = useCallback(async (
    label: string,
    iconId: TagCategoryIconId,
    assignedLabels: string[] = []
  ) => {
    setTagManagerOperation('create-category')
    try {
      let nextCatalog = await createTagCategory({ label, iconId })
      const createdCategory = nextCatalog.categories
        .find(category => categoryNameKey(category.label) === categoryNameKey(label))
      if (!createdCategory) throw new Error('Die neue Kategorie wurde nicht gefunden.')
      if (assignedLabels.length > 0) {
        // Bei einem Fehler kann die Zuordnung mit derselben Kategorie wiederholt werden.
        setTagCategoryCatalog(nextCatalog)
        nextCatalog = await updateTagCategoryAssignments({
          labels: assignedLabels,
          categoryId: createdCategory.id,
        })
      }
      setTagCategoryCatalog(nextCatalog)
      setTagCategorySuggestions((current) => current.filter((suggestion) => suggestion.label !== label))
      return createdCategory.id
    } finally {
      setTagManagerOperation(null)
    }
  }, [])

  const handleDeleteTagCategory = useCallback(async (categoryId: string) => {
    setTagManagerOperation('delete-category')
    try {
      setTagCategoryCatalog(await deleteTagCategory(categoryId))
    } finally {
      setTagManagerOperation(null)
    }
  }, [])

  const handleRetryTagging = useCallback(async (entry: SolvedGalleryEntry) => {
    setRetryingTagEntryId(entry.id)
    try {
      await onRetryTagging(entry.id)
    } finally {
      setRetryingTagEntryId((current) => current === entry.id ? null : current)
    }
  }, [onRetryTagging])

  return (
    <>
      <div
        ref={panelRef}
        id="dashboard-panel-gallery"
        className={`gallery-browser${expanded ? ' is-expanded' : ' is-browse'}`}
        role={panelRole}
        aria-labelledby={titleId}
      >
        <h3 id={titleId} className="gallery-sr">Gelöste Motive</h3>
        {isLoadingGallery ? (
          <UploadStateNotice
            icon={'\u{1F5BC}'}
            iconName="gallery"
            title="Galerie wird geladen ..."
            detail="Die zuletzt gelösten Motive und Laufdaten werden vorbereitet."
            role="status"
            ariaLive="polite"
            busy
          />
        ) : entries.length === 0 ? (
          <UploadStateNotice
            icon={'\u{1F5BC}'}
            iconName="image"
            title="Noch keine Galerie-Einträge vorhanden."
            detail="Nach jedem gelösten Puzzle landet hier automatisch ein Vorschaubild mit Zeit, Zügen und Schwierigkeit."
          />
        ) : (
          <>
            <div className="gallery-tools">
              <UploadGalleryMedalCollection
                items={medalCollection}
                totalCount={groupedEntries.length}
                activeFilter={medalFilter}
                onFilterChange={handleMedalFilterChange}
              />
              <UploadGalleryToolbar
                difficultySelectRef={primaryFilterRef ?? difficultySelectInternalRef}
                assistanceSelectRef={assistanceSelectRef}
                medalHuntSelectRef={medalHuntSelectRef}
                sortSelectRef={sortSelectRef}
                resetButtonRef={resetButtonRef}
                difficultyFilter={difficultyFilter}
                difficultyOptions={difficultyOptions}
                assistanceFilter={assistanceFilter}
                medalHuntFilter={medalHuntFilter}
                hasActiveMedalFilter={medalFilter !== 'all'}
                activeTagFilterCount={tagFilters.length}
                activeTagFilterLabel={activeTagOption?.label ?? null}
                sortOption={sortOption}
                visibleCount={visibleEntries.length}
                totalCount={groupedEntries.length}
                activeTagCollectionCount={tagCollectionImageIds.length}
                tagCollectionActionLabel={tagCollectionActionLabel}
                isCreatingTagCollection={isCreatingTagCollection}
                canManageTags={allTagOptions.length > 0}
                onDifficultyFilterChange={handleDifficultyFilterChange}
                onAssistanceFilterChange={handleAssistanceFilterChange}
                onMedalHuntFilterChange={handleMedalHuntFilterChange}
                onSortOptionChange={handleSortOptionChange}
                onCreateCollectionFromTag={() => {
                  void handleCreateCollectionFromTag()
                }}
                onManageTags={() => setIsManagingTags(true)}
                onReset={handleResetFilters}
              />
            </div>

            <div className="multi-actions">
              <button disabled={multiBusy} onClick={()=>setMulti(multi?null:[])}>{multi?'Auswahl aufheben ('+multi.length+')':'Mehrfachauswahl'}</button>
              {!!multi?.length && <>
                <button disabled={multiBusy} onClick={async ()=>{
                  const tag=window.prompt('Tag für '+multi.length+' Motive')?.trim()
                  if(!tag) return
                  setMultiBusy(true)
                  try { await handleEditEntryTags(multi,[tag]); setMulti(null) } catch { /* Fehler im Galeriepanel */ } finally {setMultiBusy(false)}
                }}>Tag hinzufügen</button>
                <select aria-label="Zur Sammlung" disabled={multiBusy} value="" onChange={async e=>{
                  const id=e.target.value
                  if (!id) return
                  setMultiBusy(true)
                  try {
                    if (id==='new') {
                      const name=window.prompt('Name der Sammlung')?.trim()
                      if(!name)return
                      await onCreateCollection(name,multi)
                    } else await onAddCollectionImages(id,multi)
                    setMulti(null)
                  } catch { /* Fehler im Galeriepanel */ } finally {setMultiBusy(false)}
                }}><option value="">Zur Sammlung …</option><option value="new">Neue Sammlung …</option>{collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </>}
            </div>
            <GalleryGrid selection={multi} toggleSelection={id=>setMulti(prev=>prev?.includes(id)?prev.filter(v=>v!==id):[...prev??[],id])}
              entries={visibleEntries}
              activeIndex={activeIndex}
              pageSize={pageSize}
              tags={visibleTagOptions}
              activeTags={tagFilters}
              tagSearch={tagSearch}
              onSearch={setTagSearch}
              onToggleTag={handleTagFilterToggle}
              onClear={handleClearTagFilters}
              onManage={() => setIsManagingTags(true)}
              onSelect={setCurrentIndex}
              onOpen={setSelectedEntry}
              nextMedals={huntMedals}
              gridRef={gridRef}
              onNavigate={navigateMotifs}
              expanded={expanded}
              onExpand={() => setExpanded(value => !value)}
            />
            {!activeEntry ? (
              <UploadStateNotice
                icon={'\u{1F50E}'}
                iconName="search"
                title="Mit den aktuellen Filtern ist gerade kein Galerie-Bild sichtbar."
                detail="Probiere eine andere Medaillen-Jagd, Medaille, Schwierigkeit, Laufart oder andere Tags, oder setze die Auswahl wieder auf alle Einträge zurück."
                className="gallery-empty-state-filtered"
              />
            ) : (
              <div className="gallery-stage">
                <UploadGalleryCard
                  entry={activeEntry}
                  showMedalHuntHint={showMedalHunt}
                  huntGroupCount={huntMedal ? medalHuntGroupCounts.get(huntMedal) : undefined}
                  onEditMotifTags={setTaggedMotif}
                  onOpenDetails={setSelectedEntry}
                  onCollectEntry={handleCollectEntryRequest}
                  onTagFilter={handleTagFilterRequest}
                  onAddSuggestedCollection={handleAddSuggestedCollection}
                  collections={collections}
                  suggestedCollectionBusyKey={suggestedCollectionBusyKey}
                  onDeleteEntry={handleDeleteEntryRequest}
                  isDeleting={deletingEntryId !== null}
                  onNavigate={navigateMotifs}
                  onPrevious={activeIndex > 0 ? () => setCurrentIndex(activeIndex - 1) : undefined}
                  onNext={activeIndex < visibleEntries.length - 1 ? () => setCurrentIndex(activeIndex + 1) : undefined}
                />
              </div>
            )}
          </>
        )}
        <footer className="gallery-foot">
          <span role="status">{activeEntry ? `Motiv ${activeIndex + 1} von ${visibleEntries.length}` : 'Keine Motive'}</span>
          {overview && (
            <details className="gallery-info" onToggle={event => {
              event.currentTarget.dataset.escapeDisclosure = String(event.currentTarget.open)
            }} onKeyDown={event => {
              if (event.key === 'Escape' && event.currentTarget.open) {
                event.stopPropagation()
                event.currentTarget.open = false
              }
            }} onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
            }}>
              <summary tabIndex={0} data-tab-actionable="true" aria-label="Galerieüberblick"><Info aria-hidden="true" /></summary>
              <div>{overview}</div>
            </details>
          )}
          <hr />
          {footerActions}
        </footer>
      </div>

      {taggedMotif && (
        <GalleryMotifTagsDialog entry={taggedMotif} paletteStyle={paletteStyle}
          busy={isUpdatingTags} onEdit={handleEditEntryTags} onClose={() => setTaggedMotif(null)} />
      )}

      {selectedEntry && (
        <UploadGalleryDetailDialog
          entry={selectedEntry}
          onReplayEntry={onReplayEntry}
          onCollectEntry={handleCollectEntryFromDetails}
          onTagFilter={handleDetailTagFilter}
          onFetchRandomImage={handleDetailTagImageSearch}
          onOpenSimilarEntry={setSelectedEntry}
          similarEntries={similarEntries}
          onRetryTagging={handleRetryTagging}
          isRetryingTagging={retryingTagEntryId === selectedEntry.representativeEntry.id}
          allTagLabels={allTagOptions.map((option) => option.label)}
          onEditTags={handleEditEntryTags}
          isEditingTags={isUpdatingTags}
          onClose={() => setSelectedEntry(null)}
        />
      )}

      {pendingDeleteEntry && pendingDeleteLabel && (
        <UploadConfirmDialog
          titleId="gallery-entry-delete-confirm-title"
          title="Galerie-Eintrag löschen?"
          subject={pendingDeleteLabel}
          detail={formatGallerySolveCount(pendingDeleteEntry.entry.totalSolveCount)}
          description={<p>Alle Läufe dieses Motivs werden gelöscht. Dieser Schritt kann nicht rückgängig gemacht werden.</p>}
          confirmLabel="Löschen"
          busyLabel="Lösche ..."
          isBusy={deletingEntryId === pendingDeleteEntry.entry.id}
          onCancel={handleCancelDeleteEntry}
          onConfirm={() => {
            void handleConfirmDeleteEntry()
          }}
          paletteStyle={paletteStyle}
        />
      )}

      {collectingEntry && (
        <UploadCollectionPickerDialog
          collections={collections}
          entry={collectingEntry.representativeEntry}
          galleryEntries={entries}
          isBusy={isSavingCollection || isLoadingCollections}
          onCreateCollection={handleCreateCollection}
          onAddToCollection={handleAddCollectionImages}
          onClose={() => {
            if (!isSavingCollection) {
              setCollectingEntry(null)
            }
          }}
          paletteStyle={paletteStyle}
        />
      )}

      {isManagingTags && (
        <UploadGalleryTagManagerDialog
          entries={entries}
          tagOptions={allTagOptions}
          activeTagFilterKeys={tagFilters}
          isBusy={isUpdatingTags}
          busyOperation={tagManagerOperation}
          onRenameTag={handleRenameTag}
          onRemoveTag={handleRemoveTag}
          onEditEntryTags={handleEditEntryTags}
          tagCategoryCatalog={tagCategoryCatalog}
          tagCategorySuggestions={tagCategorySuggestions}
          onUpdateTagCategory={handleUpdateTagCategory}
          onClassifyUnknownTags={handleClassifyUnknownTags}
          onCreateTagCategory={handleCreateTagCategory}
          onDeleteTagCategory={handleDeleteTagCategory}
          onApplyTagFilters={handleApplyTagFilters}
          onClose={() => {
            if (!isUpdatingTags) {
              setIsManagingTags(false)
            }
          }}
          paletteStyle={paletteStyle}
        />
      )}
    </>
  )
}
