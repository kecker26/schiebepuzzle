import {
  memo,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'
import { ChevronLeft, ChevronRight, Ellipsis, ExternalLink, ImageOff, Layers, LockKeyhole, Tag, Trash2 } from 'lucide-react'
import {
  ensureElementVisible,
  FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE,
} from '../../app/focusVisibility.ts'
import UploadScreenIcon from '../../components/UploadScreenIcon.tsx'
import BusyIndicator from '../../motion/BusyIndicator.tsx'
import { ImageCollection, ImageThemePalette } from '../../types/index'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import {
  formatChallengeMedalLabel,
  getChallengeMedalEmoji,
  getChallengeMedalProgress,
} from '../../utils/galleryChallenge.ts'
import {
  GalleryDisplayEntry,
  getGalleryMedalHuntRecommendation,
  getGalleryMedalHuntStatus,
} from './UploadGalleryDisplayUtils.ts'
import { getTagCollectionSuggestions } from './galleryTagCollectionSync.ts'
import { useUploadImagePalette } from './uploadImagePalette.ts'
import { STATS_DIFFICULTY_COLORS, formatDate } from './uploadUtils.ts'

interface UploadGalleryCardProps {
  entry: GalleryDisplayEntry
  onOpenDetails: (entry: GalleryDisplayEntry) => void
  onCollectEntry?: (entry: GalleryDisplayEntry) => void
  onEditMotifTags?: (entry: GalleryDisplayEntry) => void
  onTagFilter?: (tagLabel: string) => void
  onAddSuggestedCollection?: (
    collectionId: string,
    entry: GalleryDisplayEntry,
    source: 'tag' | 'ai'
  ) => void
  collections?: ImageCollection[]
  suggestedCollectionBusyKey?: string | null
  onDeleteEntry: (entry: GalleryDisplayEntry) => void
  isDeleting: boolean
  showMedalHuntHint?: boolean
  huntGroupCount?: number
  onPrevious?: () => void
  onNext?: () => void
  onNavigate?: (event: ReactKeyboardEvent<HTMLElement>) => void
}

function findStoredCardPalette(entry: GalleryDisplayEntry): ImageThemePalette | null {
  return (
    entry.representativeEntry.imageTheme
    ?? entry.visibleEntries.find((galleryEntry) => galleryEntry.imageTheme)?.imageTheme
    ?? entry.allEntries.find((galleryEntry) => galleryEntry.imageTheme)?.imageTheme
    ?? null
  )
}

const UploadGalleryCard = memo(function UploadGalleryCard({
  entry,
  onOpenDetails,
  onCollectEntry,
  onEditMotifTags,
  onTagFilter,
  onAddSuggestedCollection,
  collections = [],
  suggestedCollectionBusyKey = null,
  onDeleteEntry,
  isDeleting,
  showMedalHuntHint = false,
  huntGroupCount,
  onPrevious,
  onNext,
  onNavigate,
}: UploadGalleryCardProps) {
  const representativeEntry = entry.representativeEntry
  const storedPalette = useMemo(() => findStoredCardPalette(entry), [entry])
  const difficultyLabel = formatDifficultyLabel(representativeEntry.config)
  const completedAtLabel = formatDate(representativeEntry.completedAt)
  const runs = entry.motifReplaySummary.totalSolveCount
  const level = DIFFICULTY_OPTIONS.findIndex(option => option.rows === representativeEntry.config.rows && option.cols === representativeEntry.config.cols)
  const [failedImage, setFailedImage] = useState<string | null>(null)
  const source = representativeEntry.sourceImage
  const preview = source && source !== failedImage ? source : representativeEntry.previewImage
  const [menuEntry, setMenuEntry] = useState<string | null>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const menuOpen = menuEntry === entry.id
  const bestChallengeMedal = entry.motifReplaySummary.bestChallengeMedal
  const medalProgress = useMemo(
    () => getChallengeMedalProgress(entry.motifReplaySummary.allEntries),
    [entry.motifReplaySummary.allEntries]
  )
  const medalHuntStatus = useMemo(
    () => getGalleryMedalHuntStatus(entry),
    [entry]
  )
  const medalHuntRecommendation = useMemo(
    () => getGalleryMedalHuntRecommendation(medalHuntStatus),
    [medalHuntStatus]
  )
  const aiTags = representativeEntry.tags ?? []
  const aiTagging = representativeEntry.aiTagging ?? null
  const motifEntryIds = new Set(entry.allEntries.map((galleryEntry) => galleryEntry.id))
  const tagCollectionSuggestions = getTagCollectionSuggestions(collections, entry.allEntries)
    .map(({ collection, tagLabel }) => ({
      collection,
      reason: `Tag-Vorschlag: Das Motiv ist mit #${tagLabel} getaggt.`,
      source: 'tag' as const,
    }))
  const tagCollectionIds = new Set(tagCollectionSuggestions.map(({ collection }) => collection.id))
  const aiCollectionSuggestions = (aiTagging?.collectionSuggestions ?? [])
    .map((suggestion) => ({
      reason: suggestion.reason
        ? `KI-Vorschlag: ${suggestion.reason}`
        : 'KI-Vorschlag auf Grundlage der Bildanalyse.',
      collection: collections.find((collection) => collection.id === suggestion.collectionId) ?? null,
      source: 'ai' as const,
    }))
    .filter(({ collection }) =>
      collection
      && !tagCollectionIds.has(collection.id)
      && !collection.imageIds.some((imageId) => motifEntryIds.has(imageId))
    )
  const remainingAiSuggestionSlots = Math.max(0, 2 - tagCollectionSuggestions.length)
  const collectionSuggestions = [
    ...tagCollectionSuggestions,
    ...aiCollectionSuggestions.slice(0, remainingAiSuggestionSlots),
  ]
  const { activePalette, paletteStyle: cardPaletteStyle } = useUploadImagePalette({
    paletteSource: representativeEntry.previewImage ?? representativeEntry.sourceImage,
    storedPalette,
  })

  const focusButton = useCallback((button: HTMLButtonElement | undefined) => {
    if (!button) {
      return
    }

    button.focus({ preventScroll: true })
    const visibleTarget = button.closest<HTMLElement>('.gallery-viewer') ?? button
    ensureElementVisible(visibleTarget)
  }, [])

  const handleActionKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const currentButton = event.currentTarget
    const action = currentButton.dataset.galleryAction
    const card = currentButton.closest<HTMLElement>('.gallery-viewer')
    if (!action || !card) return
    const buttons = Array.from(card.querySelectorAll<HTMLButtonElement>('button[data-gallery-action]:not([disabled])'))
    const index = buttons.indexOf(currentButton)
    const next = event.key === 'ArrowLeft' ? buttons[index - 1]
      : event.key === 'ArrowRight' ? buttons[index + 1]
      : event.key === 'Home' ? buttons.find(button => button.dataset.galleryAction === action)
      : event.key === 'End' ? buttons.reverse().find(button => button.dataset.galleryAction === action) : null
    if (next) {
      event.preventDefault()
      focusButton(next)
    }
  }, [focusButton])

  const handleOpenDetails = useCallback(() => {
    onOpenDetails(entry)
  }, [entry, onOpenDetails])

  const handleDelete = useCallback(() => {
    setMenuEntry(null)
    onDeleteEntry(entry)
  }, [entry, onDeleteEntry])

  const handleCollect = useCallback(() => {
    onCollectEntry?.(entry)
  }, [entry, onCollectEntry])


  return (
    <article
      className="gallery-viewer"
      style={cardPaletteStyle}
      data-image-mood={activePalette?.mood}
      data-image-palette-source={activePalette?.source}
    >
      <div className="gallery-photo" onKeyDown={onNavigate}>
        <button type="button" className="gallery-open"
          data-gallery-action="preview"
          data-gallery-entry-id={entry.id}
          {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-viewer' }}
          onClick={handleOpenDetails}
          disabled={isDeleting}
          aria-label={`Details zu ${difficultyLabel} vom ${completedAtLabel} anzeigen`}
          data-app-tooltip="Galerie-Details, Laufverlauf und Replay-Optionen öffnen."
          data-app-tooltip-align="start"
        >
          {preview ? (
            <img key={representativeEntry.id} src={preview} alt={`Gelöstes Puzzle ${difficultyLabel} vom ${completedAtLabel}`}
              onError={() => setFailedImage(source)} />
          ) : <ImageOff aria-hidden="true" />}
          {activePalette ? (
            <span
              className="gallery-card-palette"
              aria-hidden="true"
              data-app-tooltip={`Lokale Bildstimmung: ${activePalette.mood}.`}
              data-app-tooltip-position="top"
            >
              <span className="gallery-card-palette-swatch gallery-card-palette-swatch-primary" />
              <span className="gallery-card-palette-swatch gallery-card-palette-swatch-accent" />
              <span className="gallery-card-palette-swatch gallery-card-palette-swatch-glow" />
            </span>
          ) : null}
        </button>
        {onNavigate && <button type="button" className="gallery-prev" aria-label="Vorheriges Motiv" tabIndex={onPrevious ? 0 : -1} aria-disabled={!onPrevious} onClick={onPrevious}>
          <ChevronLeft aria-hidden="true" />
        </button>}
        {onNavigate && <button type="button" className="gallery-next" aria-label="Nächstes Motiv" tabIndex={onNext ? 0 : -1} aria-disabled={!onNext} onClick={onNext}>
          <ChevronRight aria-hidden="true" />
        </button>}
      </div>

      <div className="gallery-caption">
        <div className="gallery-metadata" key={entry.id} tabIndex={0} data-tab-actionable="true" role="region" aria-label="Motivinformationen">
          <div className="gallery-headline">
            <h4><i style={{ backgroundColor: STATS_DIFFICULTY_COLORS[level] }} />{difficultyLabel.replace('x', '×')}</h4>
            {bestChallengeMedal && (
              <strong aria-label={`Beste Challenge-Medaille: ${formatChallengeMedalLabel(bestChallengeMedal)}`}>
                <span aria-hidden="true">{getChallengeMedalEmoji(bestChallengeMedal)}</span> {formatChallengeMedalLabel(bestChallengeMedal)}
              </strong>
            )}
          </div>
          <div className="gallery-facts">
            <span>{runs} {runs === 1 ? 'Lauf' : 'Läufe'}</span>
            <time dateTime={representativeEntry.completedAt} data-app-tooltip={completedAtLabel}>Zuletzt am {completedAtLabel.split(',')[0]}</time>
          </div>
          {showMedalHuntHint && (
            <div className="gallery-hunt" aria-label={`Medaillen-Jagd: ${medalHuntRecommendation.label}. ${medalHuntRecommendation.detail}`}>
              <div>
                <strong>Jagd-Ziel</strong>
                {medalHuntStatus.nextMedal && <span>{getChallengeMedalEmoji(medalHuntStatus.nextMedal)} {formatChallengeMedalLabel(medalHuntStatus.nextMedal)}</span>}
                {huntGroupCount && <small>{huntGroupCount} {huntGroupCount === 1 ? 'Motiv' : 'Motive'}</small>}
              </div>
              <strong>{medalHuntRecommendation.label}</strong>
              <p>{medalHuntRecommendation.detail}</p>
            </div>
          )}

          {aiTags.length > 0 ? (
            <div className="gallery-labels"><Tag aria-hidden="true" />
              {aiTags.map((tag) => (
                <button
                  key={tag.label}
                  type="button"
                  data-gallery-action="tag"
                  data-gallery-entry-id={entry.id}
                  {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-viewer' }}
                  onClick={() => onTagFilter?.(tag.label)}
                  onKeyDown={handleActionKeyDown}
                  disabled={isDeleting || !onTagFilter}
                  data-app-tooltip={`Galerie nach #${tag.label} filtern.`}
                  data-app-tooltip-position="top"
                >
                  #{tag.label}
                </button>
              ))}
            </div>
          ) : null}

          {collectionSuggestions.length > 0 ? (
            <div className="gallery-card-ai-suggestions">
              {collectionSuggestions.map(({ reason, collection, source }) => {
                if (!collection) return null

                const busyKey = `${entry.id}:${collection.id}`
                const isBusy = suggestedCollectionBusyKey === busyKey
                const isAiSuggestion = source === 'ai'

                return (
                  <button
                    key={collection.id}
                    type="button"
                    className={`gallery-card-ai-suggestion${isAiSuggestion ? ' is-ai' : ' is-tag-match'}`}
                    data-gallery-action="suggestion"
                    data-gallery-entry-id={entry.id}
                    data-suggestion-source={source}
                    {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-viewer' }}
                    aria-label={`${isAiSuggestion ? 'KI-Vorschlag' : 'Tag-Vorschlag'} ${collection.name}`}
                    onClick={() => onAddSuggestedCollection?.(collection.id, entry, source)}
                    onKeyDown={handleActionKeyDown}
                    disabled={isDeleting || isBusy || !onAddSuggestedCollection}
                    data-app-tooltip={reason || `Dieses Motiv zur Sammlung ${collection.name} hinzufügen.`}
                    data-app-tooltip-position="top"
                  >
                    <UploadScreenIcon name="sparkles" className="gallery-card-action-icon" />
                    {isAiSuggestion ? <span className="gallery-card-ai-suggestion-label">KI</span> : null}
                    <span>{isBusy ? <BusyIndicator label="Sortiere ..." /> : collection.name}</span>
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>

        <div className="gallery-progress" role="img" aria-label={medalProgress.label} data-app-tooltip={medalProgress.label}>
          <strong>Medaillen-Fortschritt</strong>
          <div aria-hidden="true">
            {medalProgress.stages.map(stage => (
              <span key={stage.medal} className={stage.status}>
                <span>{getChallengeMedalEmoji(stage.medal)}</span>
                {stage.status !== 'completed' && stage.status !== 'current' && <LockKeyhole />}
              </span>
            ))}
          </div>
        </div>

        <div className="gallery-actions">
          <button
            type="button"
            data-gallery-action="details"
            data-gallery-entry-id={entry.id}
            {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-viewer' }}
            onClick={handleOpenDetails}
            onKeyDown={handleActionKeyDown}
            disabled={isDeleting}
            aria-label={`Laufdetails zu ${difficultyLabel} vom ${completedAtLabel} öffnen`}
            data-app-tooltip="Laufdetails öffnen, Lauf vergleichen oder Motiv erneut spielen."
            data-app-tooltip-position="top"
          >
            <ExternalLink aria-hidden="true" />
            <span>Laufdetails</span>
          </button>
          <button
            type="button"
            className="secondary"
            data-gallery-action="collect"
            data-gallery-entry-id={entry.id}
            {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-viewer' }}
            onClick={handleCollect}
            onKeyDown={handleActionKeyDown}
            disabled={isDeleting || !onCollectEntry}
            aria-label={`Galerie-Bild ${difficultyLabel} vom ${completedAtLabel} zu einer Sammlung hinzufügen`}
            data-app-tooltip="Motiv zu einer bestehenden oder neuen Sammlung hinzufügen."
            data-app-tooltip-position="top"
          >
            <Layers aria-hidden="true" />
            <span>Sammeln</span>
          </button>
          {onEditMotifTags && <button type="button" className="secondary" data-gallery-action="edit-tags"
            data-gallery-entry-id={entry.id} onClick={() => onEditMotifTags(entry)}
            onKeyDown={handleActionKeyDown} disabled={isDeleting} aria-haspopup="dialog"
            aria-label="Tags für dieses Motiv bearbeiten" data-app-tooltip="Tags für dieses Motiv hinzufügen oder entfernen.">
            <Tag aria-hidden="true" /><span>Tags</span>
          </button>}
          <div className="gallery-more" data-escape-disclosure={menuOpen} onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setMenuEntry(null)
          }} onKeyDown={event => {
            if (event.key === 'Escape' && menuOpen) {
              event.stopPropagation()
              setMenuEntry(null)
              moreRef.current?.focus()
            }
          }}>
            <button type="button" ref={moreRef} data-gallery-action="more" data-gallery-entry-id={entry.id}
              onKeyDown={handleActionKeyDown} aria-label="Weitere Motivaktionen" aria-expanded={menuOpen}
              onClick={() => setMenuEntry(menuOpen ? null : entry.id)} disabled={isDeleting}>
              <Ellipsis aria-hidden="true" />
            </button>
            {menuOpen && (
              <button type="button" data-gallery-action="delete" data-gallery-entry-id={entry.id}
                onClick={handleDelete} disabled={isDeleting} aria-label={`Galerie-Bild ${difficultyLabel} vom ${completedAtLabel} löschen`}>
                <Trash2 aria-hidden="true" /> Motiv löschen
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
})

export default UploadGalleryCard
