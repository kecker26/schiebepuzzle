import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { Plus, X } from 'lucide-react'
import AnimatedDialog from '../../motion/AnimatedDialog.tsx'
import type { GalleryDisplayEntry } from './UploadGalleryDisplayUtils.ts'

interface Props {
  entry: GalleryDisplayEntry
  paletteStyle?: CSSProperties
  busy: boolean
  onEdit: (entryIds: string[], add: string[], remove: string[]) => Promise<void>
  onClose: () => void
}

const key = (label: string) => label.trim().toLocaleLowerCase('de-DE')

export default function GalleryMotifTagsDialog({ entry, paletteStyle, busy, onEdit, onClose }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const { representativeEntry: motif, allEntries } = entry
  const image = motif.sourceImage || motif.previewImage
  const original = useMemo(() => new Map(allEntries.flatMap(run =>
    (run.tags ?? []).map(tag => [key(tag.label), tag.label] as const)
  )), [allEntries])
  const [tags, setTags] = useState(() => new Map(original))
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const label = draft.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim()
  const duplicate = tags.has(key(label))
  const pending = new Map(tags)
  if (label && !duplicate) pending.set(key(label), label)
  const add = [...pending.values()].filter(tag => !original.has(key(tag)))
  const remove = [...original.values()].filter(tag => !pending.has(key(tag)))
  const tooMany = add.length > 30 || remove.length > 30 || allEntries.some(run =>
    (run.tags ?? []).filter(tag => pending.has(key(tag.label))).length + add.length > 30)
  const invalid = draft.trim() && !label
  const hint = error || (duplicate ? 'Dieser Tag ist bereits vorhanden.'
    : invalid ? 'Bitte gib einen Tag ein.' : tooMany ? 'Pro Lauf sind bis zu 30 Tags möglich.' : '')

  const save = async () => {
    try {
      // Der Galerie-Handler erweitert die ID auf alle Läufe dieses Motivs.
      await onEdit([motif.id], add, remove)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Die Tags konnten nicht gespeichert werden.')
    }
  }

  return (
    <AnimatedDialog overlayClassName="collection-dialog-overlay" dialogClassName="collection-picker motif-tags"
      titleId="motif-tags-heading" descriptionId="motif-tags-description" initialFocusRef={input}
      onClose={busy ? undefined : onClose} closeOnEscape={!busy} trapFocus restoreFocus lockScroll overlayStyle={paletteStyle}>
      <header className="picker-heading">
        <h3 id="motif-tags-heading">Tags für dieses Motiv</h3>
        <button type="button" className="run-control" aria-label="Schließen" onClick={onClose} disabled={busy}><X /></button>
      </header>
      <div className="motif-tag-body">
        {image && <img src={image} alt="Ausgewähltes Motiv" />}
        <div>
          <p id="motif-tags-description">{allEntries.length === 1 ? 'Nur für dieses Motiv.' :
            `Für alle ${allEntries.length} Läufe dieses Motivs.`}</p>
          <form onSubmit={event => {
            event.preventDefault()
            if (!label || duplicate || tooMany || busy) return
            setTags(pending)
            setDraft('')
            setError('')
            input.current?.focus()
          }}>
            <input ref={input} aria-label="Neuer Tag" placeholder="Neuer Tag…" value={draft} maxLength={40}
              disabled={busy} onChange={event => { setDraft(event.target.value); setError('') }} />
            <button type="submit" className="run-control" disabled={busy || !label || duplicate || tooMany}>
              <Plus aria-hidden="true" /> Hinzufügen
            </button>
          </form>
          <div className="motif-tag-list">
            {[...tags].map(([id, name]) => (
              <button type="button" className="run-control" key={id} disabled={busy}
                aria-label={`#${name} entfernen`} onClick={() => {
                  const next = new Map(tags)
                  next.delete(id)
                  setTags(next)
                  setError('')
                  input.current?.focus()
                }}>
                <span>#{name}</span><X aria-hidden="true" />
              </button>
            ))}
            {!tags.size && <span>Keine Tags</span>}
          </div>
          <small role="status">{hint || (remove.length ? `Zum Entfernen vorgemerkt: ${remove.length}` : '')}</small>
        </div>
      </div>
      <footer className="picker-actions">
        <button type="button" className="run-control" disabled={busy} onClick={onClose}>Abbrechen</button>
        <button type="button" className="run-control run-primary" onClick={() => void save()}
          disabled={busy || duplicate || Boolean(invalid) || tooMany || !(add.length || remove.length)}>
          {busy ? 'Speichert …' : 'Speichern'}
        </button>
      </footer>
    </AnimatedDialog>
  )
}
