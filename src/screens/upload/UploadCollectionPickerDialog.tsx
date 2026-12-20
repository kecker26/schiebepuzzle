import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Check, ChevronLeft, ChevronRight, Images, Info, Layers, Plus, X } from 'lucide-react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedDialog from '../../motion/AnimatedDialog.tsx'
import type { ImageCollection, SolvedGalleryEntry } from '../../types/index'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import { buildCollectionDisplayEntries, formatCollectionImageCount } from './UploadCollectionDisplayUtils.ts'
import { getGalleryMotifKey } from './UploadGalleryDisplayUtils.ts'
import { formatDate, STATS_DIFFICULTY_COLORS } from './uploadUtils.ts'

interface UploadCollectionPickerDialogProps {
  collections: ImageCollection[]
  entry: SolvedGalleryEntry
  galleryEntries: SolvedGalleryEntry[]
  isBusy: boolean
  onCreateCollection: (name: string, imageIds: string[]) => Promise<void>
  onAddToCollection: (collectionId: string, imageIds: string[]) => Promise<void>
  onClose: () => void
  paletteStyle?: CSSProperties
}

const PAGE_SIZE = 5

export default function UploadCollectionPickerDialog({
  collections,
  entry,
  galleryEntries,
  isBusy,
  onCreateCollection,
  onAddToCollection,
  onClose,
  paletteStyle,
}: UploadCollectionPickerDialogProps) {
  const initialFocusRef = useRef<HTMLButtonElement | HTMLInputElement | null>(null)
  const setFocusTarget = (element: HTMLButtonElement | HTMLInputElement | null) => {
    initialFocusRef.current = element
  }
  const [pageIndex, setPageIndex] = useState(0)
  const [selectedId, setSelectedId] = useState<string>()
  const [creating, setCreating] = useState(!isBusy && collections.length === 0)
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string>()
  const date = formatDate(entry.completedAt)
  const image = entry.sourceImage ?? entry.previewImage
  const level = DIFFICULTY_OPTIONS.findIndex(option =>
    option.rows === entry.config.rows && option.cols === entry.config.cols
  )
  const items = useMemo(() => {
    const motif = getGalleryMotifKey(entry)
    return buildCollectionDisplayEntries(collections, galleryEntries).map(({ collection, entries, previewEntry }) => ({
      id: collection.id,
      name: collection.name,
      count: entries.length,
      cover: previewEntry?.sourceImage ?? previewEntry?.previewImage,
      included: collection.imageIds.includes(entry.id) || entries.some(item => getGalleryMotifKey(item) === motif),
    }))
  }, [collections, galleryEntries, entry])
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const page = Math.min(pageIndex, pageCount - 1)
  const visible = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const selected = visible.find(item => item.id === selectedId && !item.included) ?? visible.find(item => !item.included)
  const trimmedName = newName.trim()
  const submitLabel = creating ? 'Neu anlegen' : selected ? `Zu ${selected.name} hinzufügen` : 'Hinzufügen'

  function changePage(next: number) {
    setPageIndex(next)
    requestAnimationFrame(() => initialFocusRef.current?.focus())
    setSelectedId(undefined)
    setError(undefined)
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isBusy) return
    setError(undefined)
    try {
      if (creating) {
        if (!trimmedName) return
        await onCreateCollection(trimmedName, [entry.id])
      } else if (selected) {
        await onAddToCollection(selected.id, [entry.id])
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Das Motiv konnte nicht gespeichert werden.')
    }
  }

  return (
    <AnimatedDialog
      overlayClassName="collection-dialog-overlay"
      dialogClassName="collection-picker"
      titleId="collection-picker-title"
      descriptionId="collection-picker-description"
      onClose={isBusy ? undefined : onClose}
      closeOnEscape={!isBusy}
      trapFocus
      restoreFocus
      lockScroll
      overlayStyle={paletteStyle}
      initialFocusRef={initialFocusRef}
    >
      <header className="picker-heading">
        <h3 id="collection-picker-title">Zu Sammlung hinzufügen</h3>
        <button type="button" className="run-control" disabled={isBusy} onClick={onClose} aria-label="Schließen">
          <X aria-hidden="true" />
        </button>
      </header>

      <div className="picker-motif" id="collection-picker-description">
        {image ? <img src={image} alt="" /> : <Images aria-hidden="true" />}
        <div>
          <strong>
            <i style={{ backgroundColor: STATS_DIFFICULTY_COLORS[level] }} />
            {formatDifficultyLabel(entry.config)} · <time dateTime={entry.completedAt} title={date}>
              {date.split(',')[0]}
            </time>
          </strong>
          <span><Info aria-hidden="true" />Das Original bleibt in der Galerie.</span>
        </div>
      </div>

      <form className="picker-form" onSubmit={save}>
        {creating ? (
          <label className="picker-create">
            Neue Sammlung
            <input ref={setFocusTarget} value={newName} maxLength={80} disabled={isBusy}
              placeholder="z. B. Weltraum, Kunst, Favoriten"
              onChange={event => {
                setNewName(event.target.value)
                setError(undefined)
              }} />
          </label>
        ) : (
          <div className="picker-grid" role="group" aria-label="Sammlung wählen" onKeyDown={event => handleDirectionalFocusNavigation(event, { requireCrossAxisOverlap: true })}>
            {visible.map(item => (
              <button
                key={item.id}
                type="button"
                ref={item.id === selected?.id ? setFocusTarget : undefined}
                className="picker-tile"
                aria-pressed={item.id === selected?.id}
                disabled={isBusy || item.included}
                data-app-tooltip={item.name}
                onClick={() => {
                  setError(undefined)
                  setSelectedId(item.id)
                }}
              >
                {item.cover ? <img src={item.cover} alt="" decoding="async" /> : <Images aria-hidden="true" />}
                <span>
                  <strong>{item.name}</strong>{' '}
                  <small>{item.included ? 'Schon enthalten' : formatCollectionImageCount(item.count)}</small>
                </span>
                {item.id === selected?.id && <Check className="picker-check" aria-hidden="true" />}
              </button>
            ))}
            <button type="button" className="picker-tile picker-new" disabled={isBusy}
              ref={!selected ? setFocusTarget : undefined}
              onClick={() => {
                setCreating(true)
                requestAnimationFrame(() => initialFocusRef.current?.focus())
                setError(undefined)
              }}>
              <Plus aria-hidden="true" />Neue Sammlung
            </button>
          </div>
        )}
        {error && <p className="picker-error" role="alert">{error}</p>}
        <footer className="picker-actions">
          <button type="button" className="run-control" disabled={isBusy}
            onClick={() => {
              if (!creating || !items.length) return onClose()
              setCreating(false)
              setError(undefined)
              requestAnimationFrame(() => initialFocusRef.current?.focus())
            }}>
            {creating && items.length ? 'Zurück' : 'Abbrechen'}
          </button>
          {!creating && pageCount > 1 && (
            <div className="picker-pages">
              <button type="button" className="run-control" disabled={isBusy || page === 0}
                aria-label="Vorherige Sammlungen" onClick={() => changePage(page - 1)}>
                <ChevronLeft aria-hidden="true" />
              </button>
              <span aria-live="polite">{page + 1} / {pageCount}</span>
              <button type="button" className="run-control" disabled={isBusy || page + 1 === pageCount}
                aria-label="Weitere Sammlungen" onClick={() => changePage(page + 1)}>
                <ChevronRight aria-hidden="true" />
              </button>
            </div>
          )}
          <AnimatedButton type="submit" className="run-control run-primary" busy={isBusy}
            busyLabel={creating ? 'Speichere Sammlung ...' : 'Füge zur Sammlung hinzu ...'}
            disabled={creating ? !trimmedName : !selected} data-app-tooltip={submitLabel}>
            <Layers aria-hidden="true" />
            {selected && !creating
              ? <span className="picker-submit-label">Zu <b>{selected.name}</b> hinzufügen</span>
              : submitLabel}
          </AnimatedButton>
        </footer>
      </form>
    </AnimatedDialog>
  )
}
