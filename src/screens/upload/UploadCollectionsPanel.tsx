import type { AriaRole, CSSProperties, RefObject } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, ExternalLink, Images, MoveHorizontal, Pencil, Star, Trash2, XCircle } from 'lucide-react'
import { ImageCollection, SolvedGallery, SolvedGalleryEntry } from '../../types/index'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import UploadConfirmDialog from './UploadConfirmDialog.tsx'
import UploadScreenIcon from '../../components/UploadScreenIcon.tsx'
import {
  buildCollectionDisplayEntries,
  formatCollectionImageCount,
} from './UploadCollectionDisplayUtils.ts'
import UploadGalleryDetailDialog from './UploadGalleryDetailDialog.tsx'
import {
  buildGalleryDisplayEntries,
  GalleryDisplayEntry,
  getGalleryMotifKey,
  getSimilarGalleryEntries,
} from './UploadGalleryDisplayUtils.ts'
import { STATS_DIFFICULTY_COLORS, formatDate, formatTime } from './uploadUtils.ts'
import type { GalleryReplayRequestHandler } from './galleryReplayRequest.ts'
import UploadStateNotice from './UploadStateNotice.tsx'
import { useUploadImagePalette } from './uploadImagePalette.ts'

interface UploadCollectionsPanelProps {
  collections: ImageCollection[]
  gallery: SolvedGallery | null
  isLoadingCollections: boolean
  onReplayEntry: GalleryReplayRequestHandler
  onTagFilter?: (tagLabel: string) => void
  onFetchRandomImage?: (query?: string) => Promise<void> | void
  onUpdateCollection: (
    collectionId: string,
    updates: Pick<ImageCollection, 'name'> & Partial<Pick<ImageCollection, 'description'>>
  ) => Promise<void>
  onDeleteCollection: (collectionId: string) => Promise<void>
  onRemoveCollectionImages: (collectionId: string, imageIds: string[]) => Promise<void>
  onEditEntryTags?: (entryIds: string[], add?: string[], remove?: string[]) => Promise<void>
  titleId?: string
  panelRole?: AriaRole
  primaryActionRef?: RefObject<HTMLButtonElement>
  paletteStyle?: CSSProperties
}

interface RenameState {
  collection: ImageCollection
  name: string
  description: string
}

const COLLECTION_MOTIFS_PER_PAGE = 6

export default function UploadCollectionsPanel({
  collections,
  gallery,
  isLoadingCollections,
  onReplayEntry,
  onTagFilter,
  onFetchRandomImage,
  onUpdateCollection,
  onDeleteCollection,
  onRemoveCollectionImages,
  onEditEntryTags,
  titleId = 'workspace-window-collections-title',
  panelRole = 'region',
  primaryActionRef,
  paletteStyle,
}: UploadCollectionsPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const restoreSelectionFocus = useRef(false)
  const [selectedImageId, setSelectedImageId] = useState<string>()
  const [selectionIndex, setSelectionIndex] = useState(0)
  const galleryEntries = useMemo(() => gallery?.entries ?? [], [gallery])
  const displayEntries = useMemo(
    () => buildCollectionDisplayEntries(collections, galleryEntries),
    [collections, galleryEntries]
  )
  const galleryDetailEntries = useMemo(
    () => buildGalleryDisplayEntries(galleryEntries, {
      difficultyFilter: 'all',
      assistanceFilter: 'all',
    }),
    [galleryEntries]
  )
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(displayEntries[0]?.collection.id ?? null)
  const [selectedDetailEntry, setSelectedDetailEntry] = useState<GalleryDisplayEntry | null>(null)
  const [renamingCollection, setRenamingCollection] = useState<RenameState | null>(null)
  const [pendingDeleteCollection, setPendingDeleteCollection] = useState<ImageCollection | null>(null)
  const [busyCollectionId, setBusyCollectionId] = useState<string | null>(null)
  const [isEditingTags, setIsEditingTags] = useState(false)
  const [currentCollectionPage, setCurrentCollectionPage] = useState(1)
  const selectedDisplayEntry =
    displayEntries.find((entry) => entry.collection.id === selectedCollectionId)
    ?? displayEntries[0]
    ?? null
  const collectionPageCount = Math.max(
    1,
    Math.ceil((selectedDisplayEntry?.entries.length ?? 0) / COLLECTION_MOTIFS_PER_PAGE)
  )
  const activeCollectionPage = Math.min(currentCollectionPage, collectionPageCount)
  const similarDetailEntries = useMemo(
    () => selectedDetailEntry ? getSimilarGalleryEntries(selectedDetailEntry, galleryDetailEntries) : [],
    [galleryDetailEntries, selectedDetailEntry]
  )
  const allTagLabels = useMemo(
    () => Array.from(new Set(galleryEntries.flatMap((entry) => (entry.tags ?? []).map((tag) => tag.label)))),
    [galleryEntries]
  )
  const pagedCollectionEntries = useMemo(() => {
    const entries = selectedDisplayEntry?.entries ?? []
    const startIndex = (activeCollectionPage - 1) * COLLECTION_MOTIFS_PER_PAGE
    return entries.slice(startIndex, startIndex + COLLECTION_MOTIFS_PER_PAGE)
  }, [activeCollectionPage, selectedDisplayEntry])
  const selectedImage = pagedCollectionEntries.find(item => item.id === selectedImageId)
    ?? pagedCollectionEntries[Math.min(selectionIndex, pagedCollectionEntries.length - 1)]
  const album = selectedDisplayEntry?.collection
  const editedAlbum = displayEntries.find(item => item.collection.id === renamingCollection?.collection.id)
  const removedAlbum = displayEntries.find(item => item.collection.id === pendingDeleteCollection?.id)
  useEffect(() => {
    setCurrentCollectionPage(1)
    setSelectedImageId(undefined)
    setSelectionIndex(0)
  }, [selectedDisplayEntry?.collection.id])

  useEffect(() => {
    setCurrentCollectionPage((page) => Math.min(page, collectionPageCount))
  }, [collectionPageCount])

  useEffect(() => {
    if (!selectedDetailEntry) return

    const nextSelectedDetailEntry =
      galleryDetailEntries.find((entry) => entry.id === selectedDetailEntry.id) ?? null

    if (!nextSelectedDetailEntry) {
      setSelectedDetailEntry(null)
      return
    }

    if (nextSelectedDetailEntry !== selectedDetailEntry) {
      setSelectedDetailEntry(nextSelectedDetailEntry)
    }
  }, [galleryDetailEntries, selectedDetailEntry])

  useEffect(() => {
    if (!restoreSelectionFocus.current || busyCollectionId) return
    const frame = requestAnimationFrame(() => {
      restoreSelectionFocus.current = false
      const panel = panelRef.current
      const target = panel?.querySelector<HTMLButtonElement>('.album-tile[aria-pressed=true]')
      const fallback = panel?.querySelector<HTMLButtonElement>('.album-list button[aria-current=true]')
        ?? panel?.closest('.workspace-window-shell')?.querySelector<HTMLButtonElement>('[aria-current=page]')
      const focusTarget = target ?? fallback
      focusTarget?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [busyCollectionId, selectedImage, album])

  function changePage(page: number) {
    restoreSelectionFocus.current = true
    setSelectedImageId(undefined)
    setSelectionIndex(0)
    setCurrentCollectionPage(page)
  }

  async function handleRenameSubmit() {
    if (!renamingCollection || !renamingCollection.name.trim()) {
      return
    }

    setBusyCollectionId(renamingCollection.collection.id)
    try {
      await onUpdateCollection(renamingCollection.collection.id, {
        name: renamingCollection.name,
        description: renamingCollection.description,
      })
      setRenamingCollection(null)
    } finally {
      setBusyCollectionId(null)
    }
  }

  async function handleDeleteConfirm() {
    if (!pendingDeleteCollection) {
      return
    }

    setBusyCollectionId(pendingDeleteCollection.id)
    try {
      await onDeleteCollection(pendingDeleteCollection.id)
      restoreSelectionFocus.current = true
      setPendingDeleteCollection(null)
      setSelectedCollectionId(null)
    } finally {
      setBusyCollectionId(null)
    }
  }

  async function handleRemoveImage(collectionId: string, imageId: string) {
    restoreSelectionFocus.current = true
    setSelectionIndex(Math.max(0, pagedCollectionEntries.findIndex(item => item.id === imageId)))
    setBusyCollectionId(collectionId)
    try {
      await onRemoveCollectionImages(collectionId, [imageId])
    } finally {
      setBusyCollectionId(null)
    }
  }

  function handleOpenImageDetails(galleryEntry: SolvedGalleryEntry) {
    const motifKey = getGalleryMotifKey(galleryEntry)
    const detailEntry = galleryDetailEntries.find((entry) => entry.id === motifKey)
    if (detailEntry) {
      setSelectedDetailEntry(detailEntry)
    }
  }

  const handleDetailTagFilter = useCallback((tagLabel: string) => {
    setSelectedDetailEntry(null)
    onTagFilter?.(tagLabel)
  }, [onTagFilter])

  const handleDetailTagImageSearch = useCallback((tagLabel: string) => {
    setSelectedDetailEntry(null)
    void onFetchRandomImage?.(tagLabel)
  }, [onFetchRandomImage])

  const handleEditEntryTags = useCallback(async (
    entryIds: string[],
    add: string[] = [],
    remove: string[] = []
  ) => {
    if (!onEditEntryTags) return

    setIsEditingTags(true)
    try {
      await onEditEntryTags(entryIds, add, remove)
    } finally {
      setIsEditingTags(false)
    }
  }, [onEditEntryTags])

  return (
    <>
      <div
        ref={panelRef}
        id="dashboard-panel-collections"
        className="album-browser"
        role={panelRole}
        aria-labelledby={titleId}
      >
        {isLoadingCollections ? (
          <UploadStateNotice
            icon={'\u{1F5C2}'}
            iconName="folder"
            title="Sammlungen werden geladen ..."
            detail="Favoriten und Motivgruppen werden aus dem lokalen Speicher vorbereitet."
            role="status"
            ariaLive="polite"
            busy
          />
        ) : displayEntries.length === 0 ? (
          <UploadStateNotice
            icon={'\u{1F5C2}'}
            iconName="folder"
            title="Noch keine Sammlung vorhanden."
            detail="Füge in der Galerie ein gelöstes Motiv zu einer neuen Sammlung hinzu."
          />
        ) : (
          album && selectedDisplayEntry && (
            <>
              <div className="album-list" role="group" aria-label="Sammlungen" onKeyDown={handleDirectionalFocusNavigation}>
                {displayEntries.map(({ collection, previewEntry, entries }) => (
                  <button type="button" key={collection.id} aria-current={album.id === collection.id}
                    ref={album.id === collection.id ? primaryActionRef : undefined}
                    data-app-tooltip={collection.name} onClick={() => setSelectedCollectionId(collection.id)}>
                    {previewEntry ? <AlbumImage key={previewEntry.id} entry={previewEntry} thumbnail /> : <UploadScreenIcon name="folderHeart" />}
                    <span><strong>{collection.name}</strong> <small>{formatCollectionImageCount(entries.length)}</small></span>
                    <ChevronRight aria-hidden="true" />
                  </button>
                ))}
              </div>
              <section className="album-main" aria-label={`Sammlung ${album.name}`}>
                <header className="album-heading">
                  <div className="album-copy">
                    <h3 data-app-tooltip={album.name}><Star aria-hidden="true" />{album.name}</h3>
                    {album.description && <p tabIndex={0}>{album.description}</p>}
                    <small data-app-tooltip={formatDate(album.updatedAt)}><CalendarDays aria-hidden="true" />
                      Aktualisiert am {formatDate(album.updatedAt).split(',')[0]}
                      {selectedDisplayEntry.missingImageCount > 0 && ` · ${selectedDisplayEntry.missingImageCount} bereinigt`}
                    </small>
                  </div>
                  <div className="album-controls" onKeyDown={handleDirectionalFocusNavigation}>
                    <button type="button" disabled={!!busyCollectionId} onClick={() => setRenamingCollection({
                      collection: album, name: album.name, description: album.description ?? '',
                    })}><Pencil aria-hidden="true" />Bearbeiten</button>
                    <button type="button" className="album-delete" disabled={!!busyCollectionId}
                      data-app-tooltip="Sammlung löschen. Die Galerie-Motive bleiben erhalten."
                      onClick={() => setPendingDeleteCollection(album)}><Trash2 aria-hidden="true" />Löschen</button>
                  </div>
                </header>
                {selectedImage ? (
                  <div className={selectedDisplayEntry.entries.length === 1 ? 'album-grid is-single' : 'album-grid'}
                    role="group" aria-label="Motive in dieser Sammlung"
                    onKeyDown={event => handleDirectionalFocusNavigation(event, { requireCrossAxisOverlap: true })}>
                    {pagedCollectionEntries.map((item, index) => (
                      <AlbumTile key={item.id} thumbnail={selectedDisplayEntry.entries.length > 1} entry={item} selected={selectedImage.id === item.id}
                        onSelect={() => { setSelectedImageId(item.id); setSelectionIndex(index) }}
                        onOpen={() => handleOpenImageDetails(item)} />
                    ))}
                  </div>
                ) : (
                  <UploadStateNotice iconName="image" icon="Bild" title="Diese Sammlung ist leer."
                    detail="Füge in der Galerie wieder Motive hinzu oder lösche diese Sammlung." />
                )}
              </section>
              <footer className="album-footer">
                <nav aria-label="Sammlungsmotivseiten" onKeyDown={handleDirectionalFocusNavigation}>
                  <button type="button" aria-label="Vorherige Motivseite" disabled={activeCollectionPage === 1 || !!busyCollectionId}
                    onClick={() => changePage(activeCollectionPage - 1)}><ChevronLeft /></button>
                  <span aria-live="polite">{activeCollectionPage} / {collectionPageCount}</span>
                  <button type="button" aria-label="Nächste Motivseite" disabled={activeCollectionPage === collectionPageCount || !!busyCollectionId}
                    onClick={() => changePage(activeCollectionPage + 1)}><ChevronRight /></button>
                </nav>
                {selectedImage && (
                  <div className="album-selection">
                    <div className="album-stats" aria-live="polite">
                      <AlbumLevel entry={selectedImage} />
                      <span data-app-tooltip={formatDate(selectedImage.completedAt)}><CalendarDays />{formatDate(selectedImage.completedAt).split(',')[0]}</span>
                      <span><Clock />{formatTime(selectedImage.time)}</span>
                      <span><MoveHorizontal />{selectedImage.moves} Netto-Züge</span>
                    </div>
                    <div className="album-controls" onKeyDown={handleDirectionalFocusNavigation}>
                      <button className="album-details" type="button" disabled={!!busyCollectionId}
                        onClick={() => handleOpenImageDetails(selectedImage)}><ExternalLink aria-hidden="true" />Details</button>
                      <button type="button" disabled={!!busyCollectionId} data-app-tooltip="Motiv aus dieser Sammlung entfernen. Der Galerie-Eintrag bleibt erhalten."
                        onClick={() => void handleRemoveImage(album.id, selectedImage.id)}><XCircle aria-hidden="true" />Entfernen</button>
                    </div>
                  </div>
                )}
              </footer>
            </>
          )
        )}
      </div>

      {renamingCollection ? (
        <UploadConfirmDialog
          titleId="collection-rename-title"
          title="Sammlung bearbeiten"
          kind="edit"
          description={
            <div className="collection-edit-form">
              {editedAlbum && (
                <div className="album-edit-preview">
                  {editedAlbum.previewEntry && <AlbumImage entry={editedAlbum.previewEntry} thumbnail />}
                  <span>{editedAlbum.entries.length === 1 ? '1 Motiv' : `${editedAlbum.entries.length} Motive`}</span>
                </div>
              )}
              <label
                className="collection-dialog-field"
                data-app-tooltip="Anzeigename der Sammlung."
                data-app-tooltip-align="start"
              >
                <span>Name</span>
                <input
                  value={renamingCollection.name}
                  onChange={(event) => setRenamingCollection((current) =>
                    current ? { ...current, name: event.target.value } : current
                  )}
                  maxLength={80}
                  disabled={busyCollectionId === renamingCollection.collection.id}
                />
              </label>
              <label
                className="collection-dialog-field"
                data-app-tooltip="Optionale Notiz für diese Sammlung."
                data-app-tooltip-align="start"
              >
                <span>Notiz</span>
                <textarea
                  value={renamingCollection.description}
                  onChange={(event) => setRenamingCollection((current) =>
                    current ? { ...current, description: event.target.value } : current
                  )}
                  maxLength={220}
                  disabled={busyCollectionId === renamingCollection.collection.id}
                />
              </label>
            </div>
          }
          confirmLabel="Speichern"
          busyLabel="Speichere ..."
          isBusy={busyCollectionId === renamingCollection.collection.id}
          onCancel={() => setRenamingCollection(null)}
          onConfirm={() => void handleRenameSubmit()}
          paletteStyle={paletteStyle}
        />
      ) : null}

      {pendingDeleteCollection ? (
        <UploadConfirmDialog
          titleId="collection-delete-title"
          title="Sammlung löschen?"
          subject={pendingDeleteCollection.name}
          detail={removedAlbum?.entries.length === 1 ? '1 Motiv' : `${removedAlbum?.entries.length ?? 0} Motive`}
          description={<p>Die Galerie-Bilder bleiben erhalten.</p>}
          confirmLabel="Löschen"
          busyLabel="Lösche ..."
          isBusy={busyCollectionId === pendingDeleteCollection.id}
          onCancel={() => setPendingDeleteCollection(null)}
          onConfirm={() => void handleDeleteConfirm()}
          paletteStyle={paletteStyle}
        />
      ) : null}

      {selectedDetailEntry ? (
        <UploadGalleryDetailDialog
          entry={selectedDetailEntry}
          onReplayEntry={onReplayEntry}
          onTagFilter={onTagFilter ? handleDetailTagFilter : undefined}
          onFetchRandomImage={onFetchRandomImage ? handleDetailTagImageSearch : undefined}
          onOpenSimilarEntry={setSelectedDetailEntry}
          similarEntries={similarDetailEntries}
          allTagLabels={allTagLabels}
          onEditTags={onEditEntryTags ? handleEditEntryTags : undefined}
          isEditingTags={isEditingTags}
          onClose={() => setSelectedDetailEntry(null)}
        />
      ) : null}
    </>
  )
}

function AlbumImage({ entry, thumbnail }: { entry: SolvedGalleryEntry; thumbnail?: boolean }) {
  const [failed, setFailed] = useState<string[]>([])
  const candidates = thumbnail ? [entry.previewImage, entry.sourceImage] : [entry.sourceImage, entry.previewImage]
  const src = candidates.find(image => image && !failed.includes(image))
  return src
    ? <img alt="" src={src} decoding="async" onError={() => setFailed(previous => [...previous, src])} />
    : <Images aria-hidden="true" />
}

function AlbumLevel({ entry }: { entry: SolvedGalleryEntry }) {
  const level = DIFFICULTY_OPTIONS.findIndex(option => option.rows === entry.config.rows && option.cols === entry.config.cols)
  return <span><i style={{ backgroundColor: STATS_DIFFICULTY_COLORS[level] }} />{formatDifficultyLabel(entry.config).replace('x', '×')}</span>
}

function AlbumTile({ entry, thumbnail, selected, onSelect, onOpen }: {
  thumbnail: boolean
  entry: SolvedGalleryEntry
  selected: boolean
  onSelect: () => void
  onOpen: () => void
}) {
  const { activePalette, paletteStyle } = useUploadImagePalette({
    paletteSource: entry.previewImage ?? entry.sourceImage,
    storedPalette: entry.imageTheme ?? null,
  })
  return (
    <button className="album-tile" type="button" style={paletteStyle} aria-pressed={selected}
      data-app-tooltip={`${selected ? 'Details öffnen' : 'Motiv auswählen'} · ${formatDate(entry.completedAt)} · ${formatTime(entry.time)} · ${entry.moves} Netto-Züge`}
      onClick={selected ? onOpen : onSelect}>
      <AlbumImage entry={entry} thumbnail={thumbnail} />
      {selected && <Check className="album-check" aria-hidden="true" />}
      {activePalette && <span className="image-card-palette" aria-hidden="true">
        <span className="image-card-palette-swatch image-card-palette-swatch-primary" />
        <span className="image-card-palette-swatch image-card-palette-swatch-accent" />
        <span className="image-card-palette-swatch image-card-palette-swatch-glow" />
      </span>}
      <span className="album-legend">
        <AlbumLevel entry={entry} />
        <span><CalendarDays />{formatDate(entry.completedAt).split(',')[0]}</span>
      </span>
    </button>
  )
}
