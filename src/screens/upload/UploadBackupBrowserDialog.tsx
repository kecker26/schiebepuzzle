import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react'
import { AlertTriangle, Archive, Check, Folder, History, Image, Info, Layers, Trash2, Trophy, Upload, X } from 'lucide-react'
import AnimatedDialog from '../../motion/AnimatedDialog.tsx'
import type { PuzzleDataBackupFile } from '../../types/index'

interface UploadBackupBrowserDialogProps {
  backups: PuzzleDataBackupFile[]
  initialMode?: 'save' | 'restore'
  onSave?: () => void
  onChangeMode?: () => void
  exporting?: boolean
  status?: string | null
  error?: string | null
  current?: { saves: number; wins: number; motifs: number; collections: number }
  isLoading: boolean
  deletingFileName: string | null
  onClose: () => void
  onDeleteBackup: (backup: PuzzleDataBackupFile) => void
  onSelectBackup: (backup: PuzzleDataBackupFile) => void
  restoreFocusFallbackRef?: RefObject<HTMLElement | null>
  paletteStyle?: CSSProperties
}

function formatBackupTimestamp(value: string | null): string {
  if (!value) {
    return 'Unbekannter Zeitpunkt'
  }

  const timestamp = Date.parse(value)
  if (Number.isNaN(timestamp)) {
    return 'Unbekannter Zeitpunkt'
  }

  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp)
}

function formatBackupSize(size: number): string {
  if (size < 1024) {
    return `${size} B`
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1).replace('.', ',')} KB`
  }

  return `${(size / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

function formatBackupMotifsCount(backup: PuzzleDataBackupFile): string {
  const motifCount = backup.galleryMotifsCount ?? backup.galleryEntriesCount
  return `${motifCount} ${motifCount === 1 ? 'Motiv' : 'Motive'}`
}

export default function UploadBackupBrowserDialog({
  backups, initialMode = 'restore', onSave, onChangeMode, exporting, current, error, status,
  isLoading, deletingFileName, onClose, onDeleteBackup, onSelectBackup, restoreFocusFallbackRef, paletteStyle,
}: UploadBackupBrowserDialogProps) {
  const [mode, setMode] = useState(initialMode)
  const [selection, setSelection] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const close = useRef<HTMLButtonElement>(null)
  const save = useRef<HTMLButtonElement>(null)
  const remove = useRef<HTMLButtonElement>(null)
  const busy = Boolean(exporting || isLoading || deletingFileName)
  const saving = mode === 'save'
  const selected = backups.find(item => item.fileName === selection) ?? backups[0]
  const limit = backups[0]?.retentionLimit || 3
  const oldest = backups[backups.length - 1]
  const keyboardTarget = useRef<HTMLButtonElement>(null)
  const focusSelection = useRef(false)
  const focusSave = useRef(false)
  useLayoutEffect(() => {
    if (focusSave.current && !busy) {
      focusSave.current = false
      save.current?.focus()
    }
    if (focusSelection.current && !busy) {
      focusSelection.current = false
      const target = selected ? keyboardTarget.current : close.current
      target?.focus()
    }
  })

  const cancel = () => {
    if (!confirmDelete) return onClose()
    setConfirmDelete(false)
    requestAnimationFrame(() => remove.current?.focus())
  }
  const navigate = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next: Record<string, number> = {
      ArrowLeft: index - 1, ArrowUp: index - 1, ArrowRight: index + 1, ArrowDown: index + 1,
      Home: 0, End: backups.length - 1,
    }
    const target = next[event.key]
    if (!backups[target] || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    focusSelection.current = true
    setSelection(backups[target].fileName)
  }

  return (
    <AnimatedDialog overlayClassName="backup-browser-overlay" dialogClassName="backup-picker"
      titleId="backup-browser-title" descriptionId="backup-browser-description"
      onClose={busy ? undefined : cancel} closeOnEscape={!busy} trapFocus restoreFocus
      restoreFocusFallbackRef={restoreFocusFallbackRef} lockScroll overlayStyle={paletteStyle}
      initialFocusRef={saving ? save : selected ? keyboardTarget : close}>
      <header>
        <h3 id="backup-browser-title">Backups</h3>
        <div className="backup-modes" role="group" aria-label="Backup-Aktion">
          <button type="button" aria-pressed={saving} disabled={busy || confirmDelete || !onSave}
            onClick={() => { setMode('save'); onChangeMode?.() }}><Upload /> Sichern</button>
          <button type="button" aria-pressed={!saving} disabled={busy || confirmDelete}
            onClick={() => { setMode('restore'); onChangeMode?.() }}><History /> Wiederherstellen</button>
        </div>
        <button ref={close} type="button" aria-label="Schließen" disabled={busy} onClick={onClose}><X /></button>
      </header>
      <section>
        <h4 id="backup-browser-description">{saving ? 'Aktuellen Stand sichern' :
          confirmDelete ? 'Dieses Backup wirklich löschen?' : 'Welchen Stand möchtest du wiederherstellen?'}</h4>
        {saving && current ? (
          <div className="backup-current">
            <span><Folder />{current.saves} {current.saves === 1 ? 'Spielstand' : 'Spielstände'}</span>
            <span><Trophy />{current.wins} {current.wins === 1 ? 'Sieg' : 'Siege'}</span>
            <span><Image />{current.motifs} {current.motifs === 1 ? 'Motiv' : 'Motive'}</span>
            <span><Layers />{current.collections} {current.collections === 1 ? 'Sammlung' : 'Sammlungen'}</span>
            <p>Bilddaten, Tags und Kategorien werden mitgesichert.</p>
          </div>
        ) : isLoading ? <p role="status">Lade Backups …</p> : selected ? (
          <div className="backup-cards" role="group" aria-label="Lokale Backups">
            {backups.map((item, index) => {
              const active = selected.fileName === item.fileName
              const stamp = formatBackupTimestamp(item.exportedAt ?? item.modifiedAt)
              const [date, time] = stamp.split(', ')
              return (
                <button key={item.fileName} type="button" ref={active ? keyboardTarget : undefined}
                  aria-pressed={active} disabled={busy || confirmDelete}
                  onClick={() => setSelection(item.fileName)} onKeyDown={event => navigate(event, index)}
                  data-app-tooltip={item.fileName + ' · Zuletzt gespeichert am ' + formatBackupTimestamp(item.modifiedAt)}>
                  <span className="backup-badge">
                    {index === 0 ? <small>Neuestes Backup</small> : item === oldest ? <small>Ältestes Backup</small> : null}
                    {active && <Check aria-hidden="true" />}
                  </span>
                  <strong>{date}</strong>
                  <span className="backup-time">{time && time + ' · '}{formatBackupSize(item.size)}</span>
                  <span><Folder />{item.savedGamesCount} {item.savedGamesCount === 1 ? 'Spielstand' : 'Spielstände'}</span>
                  <span><Trophy />{item.totalSolved} {item.totalSolved === 1 ? 'Sieg' : 'Siege'}</span>
                  <span><Image />{formatBackupMotifsCount(item)}</span>
                </button>
              )
            })}
          </div>
        ) : <p>Keine lokalen Backups vorhanden. Unter „Sichern“ kannst du das erste Backup erstellen.</p>}
        {confirmDelete && selected ? (
          <p role="alert" className="backup-warning"><AlertTriangle />{selected.fileName} wird endgültig gelöscht. Dein aktueller Spielstand bleibt erhalten.</p>
        ) : (
          <>
            {!status && <p><Info />{oldest && backups.length >= limit
              ? `Bei einem neuen Backup entfällt die älteste Sicherung vom ${formatBackupTimestamp(oldest.exportedAt ?? oldest.modifiedAt)}.`
              : `${backups.length} von ${limit} lokalen Backups vorhanden.`}</p>}
            {saving && !status && <p><Archive />Bei unveränderten Daten bleibt die vorhandene Sicherung erhalten.</p>}
            {!saving && selected && <p className="backup-warning"><AlertTriangle />Die Wiederherstellung ersetzt deine aktuellen Daten.</p>}
            {error ? <p role="alert">{error}</p> : status && <p role="status">{status}</p>}
          </>
        )}
      </section>
      <footer>
        {!saving && selected && !confirmDelete && (
          <button type="button" className="backup-trash" ref={remove} disabled={busy}
            onClick={() => setConfirmDelete(true)}><Trash2 />{deletingFileName ? 'Lösche …' : 'Backup löschen'}</button>
        )}
        <button type="button" disabled={busy} className="backup-cancel" onClick={cancel}
          autoFocus={confirmDelete} key={String(confirmDelete)}>Abbrechen</button>
        {saving ? (
          <button ref={save} type="button" className="backup-primary" disabled={busy} onClick={() => { focusSave.current = true; onSave?.() }}>
            {exporting ? 'Sichere …' : 'Backup erstellen'}
          </button>
        ) : selected && (confirmDelete ? (
          <button type="button" className="backup-trash" disabled={busy} onClick={() => {
            setConfirmDelete(false)
            focusSelection.current = true
            onDeleteBackup(selected)
          }}>Endgültig löschen</button>
        ) : (
          <button type="button" className="backup-primary" disabled={busy} onClick={() => onSelectBackup(selected)}>
            {formatBackupTimestamp(selected.exportedAt ?? selected.modifiedAt).split(', ')[0]} prüfen
          </button>
        ))}
      </footer>
    </AnimatedDialog>
  )
}
