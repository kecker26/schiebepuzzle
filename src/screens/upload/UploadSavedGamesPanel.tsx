import { needsSaveTitle, type SaveTitleActions } from '../../app/useSaveTitles.ts'
import { type AriaRole, type KeyboardEvent, type RefObject, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRightLeft, ArrowUpDown, ChevronDown, Clock3, LayoutGrid, Pencil, Pin, PinOff, Play, Search, Sparkles, Trash2 } from 'lucide-react'
import BusyIndicator from '../../motion/BusyIndicator.tsx'
import { getSavedGamePreviewUrl } from '../../services/SaveService.ts'
import type { SavedGameSummary } from '../../types/index'
import { getDifficultyOption } from '../../utils/puzzleDifficulty.ts'
import UploadPageNavigation from './UploadPageNavigation.tsx'
import UploadSavedGameItem from './UploadSavedGameItem.tsx'
import UploadStateNotice from './UploadStateNotice.tsx'
import { formatDate, formatDuration, formatTime } from './uploadUtils.ts'

interface UploadSavedGamesPanelProps {
  isLoadingSavedGames: boolean
  saveTitles?: SaveTitleActions
  savedGames: SavedGameSummary[]
  savedGamesCount: number
  loadingSaveId: string | null
  deletingSaveId: string | null
  isDeletingAllSavedGames: boolean
  onMotifSelect?: (save: SavedGameSummary | undefined) => void
  onLoadSave: (saveId: string) => void
  onDeleteRequest: (save: SavedGameSummary) => void
  onDeleteAllRequest: () => void
  titleId?: string
  panelRole?: AriaRole
  primaryActionRef?: RefObject<HTMLButtonElement>
}

const SAVED_GAMES_PER_PAGE = 5

export default function UploadSavedGamesPanel({
  isLoadingSavedGames,
  saveTitles,
  savedGames: catalog,
  savedGamesCount,
  loadingSaveId,
  deletingSaveId,
  isDeletingAllSavedGames,
  onMotifSelect,
  onLoadSave,
  onDeleteRequest,
  onDeleteAllRequest,
  titleId,
  panelRole = 'region',
  primaryActionRef,
}: UploadSavedGamesPanelProps) {
  const [pinnedFirst,setPinnedFirst]=useState(true)
  const [query, setQuery] = useState('')
  const savedGames = useMemo(() => catalog.filter(s =>
    (s.name + ' ' + s.config.rows + 'x' + s.config.cols).toLocaleLowerCase('de').includes(query.trim().toLocaleLowerCase('de').replace('×','x')))
    .sort((a,b) => pinnedFirst ? Number(!!b.pinned) - Number(!!a.pinned) : Date.parse(b.updatedAt)-Date.parse(a.updatedAt)), [catalog, query,pinnedFirst])
  const panelRef = useRef<HTMLDivElement>(null)
  const deleteRef = useRef<HTMLButtonElement>(null)
  const loadRef = useRef<HTMLButtonElement>(null)
  const playButton = primaryActionRef ?? loadRef
  const deletion = useRef<{ id: string | null } | null>(null)
  const [selection, setSelection] = useState({ id: savedGames[0]?.id, index: 0 })
  const found = savedGames.findIndex(save => save.id === selection.id)
  // Nach dem Löschen rückt die nächste Partie nach, am Listenende die vorherige.
  const index = found >= 0 ? found : Math.max(0, Math.min(selection.index, savedGames.length - 1))
  const save = savedGames[index]
  useEffect(() => { onMotifSelect?.(save) }, [onMotifSelect, save])
  const page = Math.floor(index / SAVED_GAMES_PER_PAGE) + 1
  const start = (page - 1) * SAVED_GAMES_PER_PAGE
  const visible = savedGames.slice(start, start + SAVED_GAMES_PER_PAGE)
  const busy = isLoadingSavedGames || isDeletingAllSavedGames || loadingSaveId !== null || deletingSaveId !== null
  const missing = catalog.filter(needsSaveTitle)
  const available = missing.filter(item => !saveTitles?.pending.has(item.id)).length
  const titlePending = saveTitles?.pending.has(save?.id)
  const levels = new Set(savedGames.map(item => `${item.config.rows}x${item.config.cols}`))
  const moves = savedGames.reduce((sum, item) => sum + item.moves, 0)
  const duration = savedGames.reduce((sum, item) => sum + item.elapsedTime, 0)

  useEffect(() => {
    if (!isLoadingSavedGames && (selection.id !== save?.id || selection.index !== index)) {
      setSelection({ id: save?.id, index })
    }
  }, [index, isLoadingSavedGames, save?.id, selection.id, selection.index])

  useEffect(() => {
    if (deletingSaveId || isDeletingAllSavedGames) {
      deletion.current = { id: deletingSaveId }
    } else if (deletion.current && !isLoadingSavedGames) {
      const { id } = deletion.current
      const wasDeleted = id === null ? savedGames.length === 0 : !savedGames.some(item => item.id === id)
      deletion.current = null
      if (wasDeleted) {
        const nav = panelRef.current?.closest('.workspace-window-shell')
          ?.querySelector<HTMLButtonElement>('.workspace-window-nav-button[aria-current="page"]')
        const target = deleteRef.current ?? nav
        target?.focus({ preventScroll: true })
      }
    }
  }, [deletingSaveId, isDeletingAllSavedGames, isLoadingSavedGames, savedGames])

  useEffect(() => {
    const row = panelRef.current?.querySelector<HTMLElement>('.save-choice[aria-pressed="true"]')
    const list = row?.closest<HTMLElement>('.save-choices')
    if (list && list.scrollHeight > list.clientHeight) {
      row?.scrollIntoView({ block: 'nearest' })
    }
  }, [index, isLoadingSavedGames])

  const select = (next: number) => {
    if (savedGames[next]) setSelection({ id: savedGames[next].id, index: next })
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, row?: number) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || busy) return
    const action = event.currentTarget.dataset.saveAction
    const choices = panelRef.current?.querySelectorAll<HTMLButtonElement>('.save-choice')
    const current = row ?? index - start
    let next = current
    switch (event.key) {
      case 'ArrowDown': next = Math.min(visible.length - 1, current + 1); break
      case 'ArrowUp': next = Math.max(0, current - 1); break
      case 'Home': next = 0; break
      case 'End': next = visible.length - 1; break
      case 'ArrowRight':
        event.preventDefault()
        if (row !== undefined) select(start + row)
        if (action === 'load') deleteRef.current?.focus()
        else if (!action) playButton.current?.focus()
        return
      case 'ArrowLeft':
        event.preventDefault()
        if (action === 'delete') playButton.current?.focus()
        else choices?.[current]?.focus()
        return
      case 'Enter':
        if (row !== undefined && start + row === index && save) {
          event.preventDefault()
          if (!event.repeat) onLoadSave(save.id)
        }
        return
      default: return
    }
    event.preventDefault()
    select(start + next)
    if (row !== undefined) choices?.[next]?.focus()
  }

  return (
    <div ref={panelRef} id="dashboard-panel-savedGames" className="saves-panel"
      role={panelRole} aria-labelledby={titleId} aria-busy={busy}>
      {isLoadingSavedGames ? (
        <UploadStateNotice icon="" iconName="timer" title="Spielstände werden geladen ..."
          detail="Die zuletzt gesicherten Partien werden gerade eingelesen." role="status" ariaLive="polite" busy />
      ) : !save && query ? (
        <div className="saves-browser">
          <div className="save-tools">
            <label className="save-search"><Search aria-hidden />
              <input autoFocus aria-label="Spielstände suchen" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
            <button type="button" onClick={() => setQuery('')}>Suche löschen</button>
          </div>
          <p role="status">Keine passenden Spielstände.</p>
        </div>
      ) : !save ? (
        <UploadStateNotice icon="" iconName="folder" title="Keine Spielstände vorhanden."
          detail="Starte auf der Auswahlseite ein neues Puzzle. Dein Fortschritt landet danach automatisch hier im Bereich."
          role="status" ariaLive="polite" />
      ) : (
        <>
          <div className="saves-browser">
            {saveTitles?.edit && <div className="save-tools">
              <label className="save-search"><Search aria-hidden />
                <input aria-label="Spielstände suchen" placeholder="Name oder 4x4" value={query} onChange={e => setQuery(e.target.value)} />
              </label>
              <label className="save-sort" data-app-tooltip={pinnedFirst ? 'Angeheftet zuerst' : 'Zuletzt gespielt'}>
                <ArrowUpDown aria-hidden />
                <select aria-label="Spielstände sortieren" value={pinnedFirst ? 'pins' : 'date'} onChange={e => setPinnedFirst(e.target.value === 'pins')}>
                  <option value="pins">Angeheftet zuerst</option><option value="date">Zuletzt gespielt</option>
                </select>
                <ChevronDown aria-hidden />
              </label>
              <span className="save-capacity" data-app-tooltip="Belegte Speicherplätze">{catalog.length}/30</span>
              <button type="button" aria-pressed={!!save.pinned} aria-label={save.pinned ? 'Lösen' : 'Anheften'}
                data-app-tooltip={save.pinned
                  ? 'Lösen – Der Spielstand verliert seinen Vorrang in der Liste und kann bei 30 belegten Plätzen nach Rückfrage ersetzt werden.'
                  : 'Anheften – Bei „Angeheftet zuerst“ steht der Spielstand oben. Sind alle 30 Plätze belegt, wird er nicht zum Ersetzen vorgeschlagen.'}
                onClick={() => saveTitles.edit?.(save.id, { pinned: !save.pinned })}>
                {save.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
                <span>{save.pinned ? 'Lösen' : 'Anheften'}</span>
              </button>
              <button type="button" aria-label="Umbenennen" data-app-tooltip="Umbenennen" onClick={() => {
                const name = window.prompt('Name des Spielstands', save.name)?.trim()
                if (name) saveTitles.edit?.(save.id, { name })
              }}><Pencil aria-hidden /><span>Umbenennen</span></button>
            </div>}
            {saveTitles && (missing.length > 0 || saveTitles.progress || saveTitles.result) && (
              <div className="save-title-batch">
                <span role="status">{saveTitles.progress ?? saveTitles.result ?? (missing.length === 1 ? '1 Titel fehlt' : `${missing.length} Titel fehlen`)}</span>
                {missing.length > 0 && (
                  <button type="button" className="save-title-action"
                    disabled={busy || Boolean(saveTitles.progress) || !available}
                    data-app-tooltip="Fehlende Titel auf allen Seiten erstellen. Vorhandene Titel bleiben erhalten."
                    onClick={() => saveTitles.retry()}>
                    <Sparkles aria-hidden />
                    {saveTitles.progress || !available ? 'In Arbeit …' : available > 1 ? `Alle ${available} mit KI erstellen` : '1 Titel mit KI erstellen'}
                  </button>
                )}
              </div>
            )}
            <ul className="save-choices" aria-label={`Offene Partien (${savedGamesCount})`}>
              {visible.map((item, row) => (
                <UploadSavedGameItem key={item.id} save={item} selected={item.id === save.id}
                  disabled={busy} onSelect={() => select(start + row)}
                  onKeyDown={event => handleKeyDown(event, row)} />
              ))}
            </ul>
            <UploadPageNavigation activePage={page} ariaLabel="Spielstandseiten" isDisabled={busy}
              onPageChange={number => select((number - 1) * SAVED_GAMES_PER_PAGE)}
              pageCount={Math.ceil(savedGames.length / SAVED_GAMES_PER_PAGE)} />
            <div className="save-summary">
              <button type="button" onClick={onDeleteAllRequest} disabled={busy || !!query}
                data-app-tooltip="Alle gespeicherten Zwischenstände löschen. Statistik und Galerie bleiben erhalten.">
                <Trash2 aria-hidden="true" />
                {isDeletingAllSavedGames ? <BusyIndicator label="Lösche alle ..." /> : 'Alle löschen'}
              </button>
              <span data-app-tooltip={`${savedGamesCount} Partien auf ${levels.size} Schwierigkeitsstufen`}>
                <ArrowRightLeft aria-hidden="true" />{moves} {moves === 1 ? 'Zug' : 'Züge'}
              </span>
              <span><Clock3 aria-hidden="true" />{formatDuration(duration)} <span>Spielzeit</span></span>
            </div>
          </div>
          <section className="save-details" id="save-details" aria-labelledby="selected-save-name">
            <img
              key={save.id}
              className="save-motif"
              src={getSavedGamePreviewUrl(save.id)}
              alt={`Vorschau ${save.name}`}
              onError={({ currentTarget }) => {
                if (save.previewImage && currentTarget.getAttribute('src') !== save.previewImage) {
                  currentTarget.src = save.previewImage
                }
              }}
            />
            <div className="save-info" aria-live="polite" aria-atomic="true">
              <div className="save-title-line">
                <h3 id="selected-save-name" title={save.name}>{needsSaveTitle(save) ? 'Ohne Titel' : save.name}</h3>
                {saveTitles && needsSaveTitle(save) && (
                  <button type="button" className="save-title-action"
                    disabled={busy || titlePending || Boolean(saveTitles.progress)}
                    onClick={() => saveTitles.retry(save.id)}>
                    <Sparkles aria-hidden />{titlePending ? 'In Arbeit …' : 'Titel mit KI erstellen'}
                  </button>
                )}
              </div>
              <p>Zuletzt gespielt am {formatDate(save.updatedAt)}</p>
              <div className="save-metrics">
                <span><LayoutGrid aria-hidden="true" /><b>{save.config.rows} × {save.config.cols}</b> {getDifficultyOption(save.config)?.label}</span>
                <span><ArrowRightLeft aria-hidden="true" /><b>{save.moves}</b> {save.moves === 1 ? 'Zug' : 'Züge'}</span>
                <span><Clock3 aria-hidden="true" /><b>{formatTime(save.elapsedTime)}</b> <span>Spielzeit</span></span>
              </div>
            </div>
            <div className="save-buttons">
              <button type="button" ref={playButton} data-save-id={save.id} data-save-action="load"
                data-page-primary-focus="true" aria-describedby="selected-save-name" disabled={busy}
                onClick={() => onLoadSave(save.id)} onKeyDown={event => handleKeyDown(event)}>
                <Play aria-hidden="true" />
                {loadingSaveId === save.id ? <BusyIndicator label="Lade Spielstand ..." /> : 'Weiterspielen'}
              </button>
              <button type="button" ref={deleteRef} data-save-id={save.id} data-save-action="delete"
                aria-describedby="selected-save-name" disabled={busy} aria-label="Löschen"
                onClick={() => onDeleteRequest(save)} onKeyDown={event => handleKeyDown(event)}>
                <Trash2 aria-hidden="true" />
                <span>{deletingSaveId === save.id ? <BusyIndicator label="Lösche ..." /> : 'Löschen'}</span>
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
