import { Recordings } from '../../components/Recording'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import {
  Maximize2, ChartNoAxesColumn, ChevronDown, ChevronRight, Crosshair, Image, Layers,
  List, Pencil, Play, Plus, Search, TrendingUp, X,
} from 'lucide-react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import { FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE } from '../../app/focusVisibility.ts'
import AnimatedDialog from '../../motion/AnimatedDialog.tsx'
import AsyncStatusPanel from '../../motion/AsyncStatusPanel.tsx'
import BusyIndicator from '../../motion/BusyIndicator.tsx'
import { type AiMetadataProvider, type ImageThemePalette, type SolvedGalleryEntry } from '../../types/index'
import { formatChallengeMedalLabel, getBestChallengeMedal, getBestMedalForSeries, getChallengeMedalEmoji } from '../../utils/galleryChallenge.ts'
import { getMedalSeriesRecords, getMedalTargetForRun } from '../../utils/puzzleEstimates.ts'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import {
  buildGalleryChallengeSeries,
  buildGalleryStartStateSeries,
  formatGallerySolveCount,
  type GalleryDisplayEntry,
} from './UploadGalleryDisplayUtils.ts'
import {
  STATS_DIFFICULTY_COLORS,
  formatDate,
  formatTime,
} from './uploadUtils.ts'
import type { GalleryReplayRequestHandler } from './galleryReplayRequest.ts'
import GalleryRunComparison from './GalleryRunComparison.tsx'
import GalleryStartStateRuns, { defaultRunList } from './GalleryStartStateRuns.tsx'
import { buildRunChoices } from './galleryRunSelection.ts'
import GalleryStartBoardPreview from './GalleryStartBoardPreview.tsx'
import GalleryChallengeStartDialog from './GalleryChallengeStartDialog.tsx'
import { useUploadImagePalette } from './uploadImagePalette.ts'

const runViews = [
  { id: 'all', label: 'Übersicht', icon: List },
  { id: 'compare', label: 'Vergleich', icon: ChartNoAxesColumn },
  { id: 'medals', label: 'Medaillenverlauf', icon: TrendingUp },
] as const

type RunView = typeof runViews[number]['id']

interface UploadGalleryDetailDialogProps {
  entry: GalleryDisplayEntry
  onReplayEntry: GalleryReplayRequestHandler
  onCollectEntry?: (entry: GalleryDisplayEntry) => void
  onTagFilter?: (tagLabel: string) => void
  onFetchRandomImage?: (tagLabel: string) => void
  onOpenSimilarEntry?: (entry: GalleryDisplayEntry) => void
  similarEntries?: GalleryDisplayEntry[]
  onRetryTagging?: (entry: SolvedGalleryEntry) => Promise<void>
  isRetryingTagging?: boolean
  allTagLabels?: string[]
  onEditTags?: (entryIds: string[], add?: string[], remove?: string[]) => Promise<void>
  isEditingTags?: boolean
  onClose: () => void
}

function getConfigKey(entry: SolvedGalleryEntry): string {
  return `${entry.config.rows}x${entry.config.cols}`
}

function findStoredDetailPalette(entry: GalleryDisplayEntry): ImageThemePalette | null {
  return (
    entry.representativeEntry.imageTheme
    ?? entry.visibleEntries.find((galleryEntry) => galleryEntry.imageTheme)?.imageTheme
    ?? entry.allEntries.find((galleryEntry) => galleryEntry.imageTheme)?.imageTheme
    ?? null
  )
}

function formatAiProviderLabel(provider?: AiMetadataProvider | null): string {
  if (provider === 'openrouter') return 'OpenRouter'
  if (provider === 'openai-compatible') return 'der LLM-Dienst'
  if (provider === 'groq') return 'Groq'
  return 'Gemini'
}

export default function UploadGalleryDetailDialog({
  entry,
  onReplayEntry,
  onCollectEntry,
  onTagFilter,
  onFetchRandomImage,
  onOpenSimilarEntry,
  similarEntries = [],
  onRetryTagging,
  isRetryingTagging = false,
  allTagLabels = [],
  onEditTags,
  isEditingTags = false,
  onClose,
}: UploadGalleryDetailDialogProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const replayButtonRef = useRef<HTMLButtonElement>(null)
  const collectButtonRef = useRef<HTMLButtonElement>(null)
  const [manualTagInput, setManualTagInput] = useState('')
  const [pendingChallengeTarget, setPendingChallengeTarget] = useState<SolvedGalleryEntry | null>(null)
  const representativeEntry = entry.representativeEntry
  const detailImage = representativeEntry.sourceImage ?? representativeEntry.previewImage
  const storedPalette = useMemo(() => findStoredDetailPalette(entry), [entry])
  const { paletteStyle: detailPaletteStyle } = useUploadImagePalette({
    paletteSource: representativeEntry.previewImage ?? representativeEntry.sourceImage,
    storedPalette,
  })
  const motifReplaySummary = entry.motifReplaySummary
  const aiTags = representativeEntry.tags ?? []
  const aiTagging = representativeEntry.aiTagging ?? null
  const aiProviderLabel = formatAiProviderLabel(aiTagging?.provider)
  const canRetryAiTagging = aiTagging?.status === 'failed' || aiTagging?.status === 'unavailable'
  const timelineEntries = motifReplaySummary.allEntries.length > 0
    ? motifReplaySummary.allEntries
    : entry.allEntries
  const pendingMedalGoal = pendingChallengeTarget
    ? getMedalTargetForRun(pendingChallengeTarget, timelineEntries) : null
  const choices = useMemo(() => {
    const challenges = buildGalleryChallengeSeries(timelineEntries)
    const assignedIds = new Set(challenges.flatMap(series => [
      series.targetEntry, series.templateEntry, ...series.attempts,
      ...series.preTemplateEntries, ...series.relatedStartStateEntries,
    ].flatMap(run => run ? [run.id] : [])))
    const startStates = buildGalleryStartStateSeries(timelineEntries, assignedIds)
    for (const series of startStates) {
      for (const run of series.entries) assignedIds.add(run.id)
    }
    const standalone = timelineEntries.filter(run => !assignedIds.has(run.id))
    return buildRunChoices(challenges, startStates, standalone)
  }, [timelineEntries])
  const [view, setActiveView] = useState<RunView>('all')
  const [tool, setTool] = useState<'tags' | 'similar' | 'photo' | null>(null)
  const [list, setList] = useState(defaultRunList)
  const [all, setAll] = useState(true)
  const [comparison, setComparison] = useState({ run: '', against: '' })
  const panel = useRef<HTMLDivElement>(null)
  const scroll = useRef({ all: 0, compare: 0, medals: 0 })
  const setView = (next: RunView) => {
    if (panel.current) scroll.current[view] = panel.current.scrollTop
    setActiveView(next)
  }
  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = scroll.current[view]
  }, [view])
  const compareOrigin = useRef<HTMLButtonElement | null>(null)
  const [choiceId, setChoiceId] = useState<string>()
  const startStateHeading = useRef<HTMLHeadingElement>(null)
  const focusStartState = useRef(false)
  const focusSelectedMotif = useRef(false)
  const choicesById = useMemo(() => new Map(choices.map(item => [item.id, item])), [choices])
  const representativeChoice = choices.find(item => item.entries.some(run => run.id === representativeEntry.id))
  const choice = (choiceId ? choicesById.get(choiceId) : undefined)
    ?? (representativeChoice?.practice || representativeChoice?.history?.length ? representativeChoice : undefined)
    ?? choices.find(item => item.practice && getConfigKey(item.anchor) === getConfigKey(representativeEntry))
    ?? representativeChoice
    ?? choices[0]
  const start = choice?.practice
  const currentMedalGoal = useMemo(
    () => start ? getMedalTargetForRun(start, timelineEntries) : null,
    [start, timelineEntries]
  )
  const revealStartStateCard = () => {
    if (all) setList(defaultRunList)
    setAll(false)
    focusStartState.current = true
    setView('all')
  }

  useEffect(() => {
    if (view === 'all' && !focusStartState.current && compareOrigin.current) {
      compareOrigin.current.focus({ preventScroll: true })
    }
    if (view === 'all') compareOrigin.current = null
    if (view === 'all' && focusStartState.current) {
      startStateHeading.current?.focus()
      focusStartState.current = false
    }
  }, [view])
  const config = choice?.anchor.config ?? representativeEntry.config
  const level = DIFFICULTY_OPTIONS.findIndex(option => option.rows === config.rows && option.cols === config.cols)
  const motifReplayEntry = representativeEntry.sourceImage || representativeEntry.previewImage
    ? representativeEntry
    : motifReplaySummary.lastReplayableEntry
  const canReplayMotif = Boolean(motifReplayEntry?.sourceImage ?? motifReplayEntry?.previewImage)
  const descriptionId = 'gallery-detail-description'
  const initialFocusRef = canReplayMotif
    ? replayButtonRef
    : onCollectEntry
      ? collectButtonRef
    : closeButtonRef
  useEffect(() => {
    if (!focusSelectedMotif.current) return
    initialFocusRef.current?.focus()
    focusSelectedMotif.current = false
  }, [initialFocusRef, representativeEntry.id])
  const canUseInteractiveTags = Boolean(onTagFilter)
  const canSearchTags = Boolean(onFetchRandomImage)
  const canEditTags = Boolean(onEditTags)
  const motifEntryIds = useMemo(() => entry.allEntries.map((galleryEntry) => galleryEntry.id), [entry.allEntries])
  const normalizedManualTagInput = manualTagInput.replace(/^#+/, '').replace(/\s+/g, ' ').trim()
  const canAddManualTag = Boolean(
    canEditTags &&
    normalizedManualTagInput &&
    !aiTags.some((tag) => tag.label.localeCompare(normalizedManualTagInput, 'de', { sensitivity: 'accent' }) === 0)
  )

  const handleAddManualTag = useCallback(async () => {
    if (!canAddManualTag || !onEditTags) return
    await onEditTags(motifEntryIds, [normalizedManualTagInput], [])
    setManualTagInput('')
  }, [canAddManualTag, motifEntryIds, normalizedManualTagInput, onEditTags])

  const handleActionKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const actionRow = event.currentTarget.closest<HTMLElement>('[data-gallery-detail-action-group="true"]')
    if (!actionRow) {
      return
    }

    const buttons = Array.from(actionRow.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
    const currentIndex = buttons.indexOf(event.currentTarget)
    if (currentIndex < 0) {
      return
    }

    const focusButtonAtIndex = (nextIndex: number) => {
      const targetButton = buttons[nextIndex]
      if (!targetButton) {
        return
      }

      event.preventDefault()
      targetButton.focus()
    }

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        if (currentIndex > 0) {
          focusButtonAtIndex(currentIndex - 1)
        }
        return
      case 'ArrowRight':
      case 'ArrowDown':
        if (currentIndex < buttons.length - 1) {
          focusButtonAtIndex(currentIndex + 1)
        }
        return
      case 'Home':
        focusButtonAtIndex(0)
        return
      case 'End':
        focusButtonAtIndex(buttons.length - 1)
        return
    }
  }, [])

  const showTags = aiTags.length > 0 || aiTagging || canEditTags
  const showSelector = view !== 'all' || choices.length > 1
  const wholeMotif = all && choices.length > 1
  const chooseBoard = (id: string) => {
    setList(defaultRunList)
    setAll(!id)
    setChoiceId(id || undefined)
    setComparison({ run: '', against: '' })
  }

  return (
    <AnimatedDialog
      overlayClassName="gallery-detail-overlay"
      dialogClassName="run-dialog"
      overlayStyle={detailPaletteStyle}
      dialogStyle={detailPaletteStyle}
      titleId="gallery-detail-title"
      descriptionId={descriptionId}
      onClose={onClose}
      closeOnEscape
      trapFocus
      restoreFocus
      lockScroll
      initialFocusRef={initialFocusRef}
    >
      <header className="run-head">
        <h3 id="gallery-detail-title">
          Laufdetails
          {(!wholeMotif || view !== 'all') && <span><i style={{ backgroundColor: STATS_DIFFICULTY_COLORS[level] }} />{formatDifficultyLabel(config)}</span>}
        </h3>
        <span id={descriptionId}>{timelineEntries.length} {timelineEntries.length === 1 ? 'Lauf' : 'Läufe'} insgesamt</span>
        <button ref={closeButtonRef} type="button" className="run-control" onClick={onClose}
          aria-label="Schließen" data-page-primary-focus={!canReplayMotif && !onCollectEntry ? 'true' : undefined}>
          <X aria-hidden="true" /><span>Schließen</span>
        </button>
      </header>

      <div className="run-body">
        <aside className="run-motif">
          <div className="run-photo">
            {detailImage ? (
              <img src={detailImage} alt={`Gelöstes Puzzle ${formatDifficultyLabel(representativeEntry.config)} vom ${formatDate(representativeEntry.completedAt)}`} />
            ) : 'Archiv'}
            {detailImage && <button className="run-control run-zoom" type="button" aria-label="Motiv vergrößern" onClick={() => setTool('photo')}><Maximize2 /></button>}
          </div>
          {showTags && (
            <button type="button" className="run-control run-tag-toggle" aria-label="Tags & Sortierung"
              aria-haspopup="dialog" onClick={() => setTool('tags')}>
              <span><small>Tags</small>
                {aiTags.length ? aiTags.slice(0, 3).map(tag => '#' + tag.label).join('   ') : 'Tags & Sortierung'}
                {aiTags.length > 3 && `  +${aiTags.length - 3}`}
              </span>
              <Pencil aria-hidden="true" />
            </button>
          )}
          {similarEntries.length > 0 && (
            <button type="button" className="run-control run-similar" aria-haspopup="dialog"
              onClick={() => setTool('similar')}>
              <Image aria-hidden="true" />Ähnliche Motive<ChevronRight aria-hidden="true" />
            </button>
          )}
          <div className="run-actions" role="group" aria-label="Motivaktionen" data-gallery-detail-action-group="true">
            {onCollectEntry && (
              <button ref={collectButtonRef} type="button" className="run-control" onClick={() => onCollectEntry(entry)}
                data-page-primary-focus={!canReplayMotif ? 'true' : undefined} onKeyDown={handleActionKeyDown}
                aria-label={`Galerie-Bild ${formatDifficultyLabel(representativeEntry.config)} vom ${formatDate(representativeEntry.completedAt)} zu einer Sammlung hinzufügen`}>
                <Layers aria-hidden="true" />Zur Sammlung hinzufügen
              </button>
            )}
            <button ref={replayButtonRef} type="button" className="run-control run-new" disabled={!canReplayMotif}
              onClick={() => motifReplayEntry && onReplayEntry(motifReplayEntry, 'motif')} onKeyDown={handleActionKeyDown}
              aria-label={motifReplayEntry
                ? `Motiv ${formatDifficultyLabel(motifReplayEntry.config)} vom ${formatDate(motifReplayEntry.completedAt)} komplett neu spielen`
                : 'Motiv neu spielen derzeit nicht verfügbar'}
              data-page-primary-focus={canReplayMotif ? 'true' : undefined}
              data-app-tooltip="Motiv neu in den Zuschnitt laden. Schwierigkeit und Ausschnitt können angepasst werden.">
              <Play aria-hidden="true" />Motiv neu konfigurieren
            </button>
          </div>
        </aside>

        <section className="run-main">
          <div className="run-views" role="group" aria-label="Auswertung" data-gallery-detail-action-group="true">
            {runViews.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" className="run-control" aria-pressed={view === id}
                onClick={() => setView(id)} onKeyDown={handleActionKeyDown}>
                <Icon aria-hidden="true" />{label}
              </button>
            ))}
          </div>
          <div ref={panel} tabIndex={-1} className={`run-panel run-${view}`}>
            {choice && showSelector && (
              <div className="run-choice">
                <label>
                  <span aria-hidden="true">{wholeMotif && view === 'all' ? 'Alle Läufe des Motivs' : `${choice.practice ? 'Startbrett' : 'Lauf'} ${choices.indexOf(choice) + 1} von ${choices.length}`}</span>
                  <select aria-label="Serie oder Lauf auswählen" value={wholeMotif && view === 'all' ? '' : choice.id} onChange={event => chooseBoard(event.target.value)}>
                    {view === 'all' && <option value="">Alle Läufe des Motivs</option>}
                    {choices.map((item, index) => (
                      <option key={item.id} value={item.id}>
                        {item.practice ? 'Startbrett' : 'Lauf'} {index + 1}
                        {choices.length > 1 && ` · ${formatDifficultyLabel(item.anchor.config)} · ${formatDate(item.anchor.completedAt)}`}
                      </option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" />
                </label>
                {view === 'compare' && choice.practice && (
                  <div className="run-board">Startbrett<GalleryStartBoardPreview entry={choice.practice} /></div>
                )}
              </div>
            )}
            {view === 'compare' && <Recordings entries={timelineEntries} />}
            {view === 'compare' && choice && (
              <GalleryRunComparison
                choice={choice}
                entries={timelineEntries}
                goal={currentMedalGoal}
                selection={comparison}
                onChange={setComparison}
                records={choice.estimate?.medalRulesVersion === 2 ? getMedalSeriesRecords(timelineEntries, choice.estimate.entryId) : null}
              />
            )}
            {(view === 'compare' || view === 'medals') && choice?.practice && (
              <button type="button" className="run-control run-to-start" onClick={revealStartStateCard}>
                <Crosshair aria-hidden="true" />Zum Startbrett
              </button>
            )}
            {view === 'medals' && (
              <>
                <h4>Beste Medaillen dieses Motivs je Raster</h4>
                <p className="run-medals-by-size" aria-label="Beste Medaillen je Raster">
                  {DIFFICULTY_OPTIONS.map(({ rows, cols }) => {
                    const medal = getBestChallengeMedal(timelineEntries.filter((run) => run.config.rows === rows && run.config.cols === cols))
                    return <span key={`${rows}x${cols}`}>{rows}×{cols} {medal ? formatChallengeMedalLabel(medal) : '–'}</span>
                  })}
                </p>
                <h4>Medaillenverlauf der ausgewählten Serie</h4>
                {choice?.history.length ? (
                <ol className="run-history" aria-label="Medaillen nach Datum">
                  {choice.history.map(({ attempt, attemptNumber, medal, trend }) => (
                    <li key={attempt.id}>
                      <span aria-hidden="true">{getChallengeMedalEmoji(medal)}</span>
                      <span>{formatChallengeMedalLabel(medal)}<small>Versuch {attemptNumber} · {formatDate(attempt.completedAt)}</small></span>
                      <span>{{ start: 'Erste Medaille', confirmed: 'Bestätigt', upgrade: 'Aufstieg', downgrade: 'Unter Vorwert' }[trend]}</span>
                      <span>{formatTime(attempt.time)} · {attempt.moves} Netto-Züge</span>
                    </li>
                  ))}
                </ol>
                ) : <p>Für diesen Startzustand gibt es noch keine Medaillenläufe.</p>}
              </>
            )}
            <div key="overview" hidden={view !== 'all'} className="run-overview">
            {choice ? (
              <GalleryStartStateRuns
                list={list}
                onListChange={setList}
                key={wholeMotif ? 'motif' : choice.id}
                entries={timelineEntries}
                choices={choices}
                all={wholeMotif}
                onCompare={(run, button) => {
                  compareOrigin.current = button
                  const owner = choices.find(item => item.entries.some(entry => entry.id === run.id))
                  setChoiceId(owner?.id)
                  setComparison({ run: run.id, against: '' })
                  scroll.current.compare = 0
                  setView('compare')
                  panel.current?.focus()
                }}
                choice={choice}
                goal={currentMedalGoal}
                headingRef={startStateHeading}
                onMedal={setPendingChallengeTarget}
                onPractice={run => onReplayEntry(run, 'practice')}
                onReplay={run => onReplayEntry(run, 'run')}
                onActionKeyDown={handleActionKeyDown}
              />
            ) : <p>Für dieses Motiv sind keine Läufe gespeichert.</p>}
            </div>
          </div>
        </section>
      </div>
      {tool && (
        <AnimatedDialog overlayClassName="gallery-detail-overlay run-tool-overlay" dialogClassName="run-dialog run-tool"
          titleId="run-tool-title" overlayStyle={detailPaletteStyle} dialogStyle={detailPaletteStyle}
          onClose={() => setTool(null)} trapFocus closeOnEscape restoreFocus lockScroll>
          <header className="run-head">
            <h3 id="run-tool-title">{tool === 'photo' ? 'Motiv' : tool === 'tags' ? 'Tags bearbeiten' : 'Ähnliche Motive'}</h3>
            <button type="button" className="run-control" aria-label="Zurück zu den Laufdetails" onClick={() => setTool(null)}><X /></button>
          </header>
          <div className="run-panel">
            {tool === 'photo' && detailImage && <img className="run-full-image" src={detailImage} alt="Gelöstes Motiv" />}
            {tool === 'tags' && (
            <section className="gallery-detail-ai" aria-labelledby="gallery-detail-ai-title">
              <div className="gallery-detail-replay-header">
                <span id="gallery-detail-ai-title" className="saved-games-kicker">Tags & Sortierung</span>
                <p className="gallery-detail-replay-copy">
                  {aiTagging?.status === 'tagged'
                    ? `${aiProviderLabel} hat Tags und passende Sammlungsvorschläge für dieses Motiv erstellt.`
                    : aiTagging?.status === 'unavailable'
                      ? `${aiProviderLabel}-Tagging ist noch nicht konfiguriert.`
                      : `${aiProviderLabel} konnte dieses Motiv noch nicht taggen.`}
                </p>
                {aiTagging?.status === 'failed' && aiTagging.error && (
                  <div className="gallery-detail-ai-error">
                    <strong>Fehler:</strong> {aiTagging.error}
                  </div>
                )}
                {canRetryAiTagging ? (
                  <button
                    type="button"
                    className="secondary gallery-detail-ai-retry"
                    onClick={() => {
                      void onRetryTagging?.(representativeEntry)
                    }}
                    disabled={isRetryingTagging || !onRetryTagging}
                    data-app-tooltip={aiTagging.error || 'KI-Tagging für dieses Motiv erneut anfragen.'}
                    data-app-tooltip-position="top"
                  >
                    {isRetryingTagging ? <BusyIndicator label="Prüft ..." /> : 'KI-Tagging erneut versuchen'}
                  </button>
                ) : null}
                {isRetryingTagging ? (
                  <AsyncStatusPanel
                    compact
                    title="KI analysiert das Galeriebild"
                    phase="Bildinhalt, Tags und Sammlungsvorschläge werden geprüft."
                    longWaitDetail="Die Bildanalyse läuft noch. Das Motiv bleibt währenddessen in der Galerie erhalten."
                  />
                ) : null}
              </div>

              {aiTags.length > 0 ? (
                <div className="gallery-detail-ai-tags" aria-label="Bild-Tags" onKeyDown={handleDirectionalFocusNavigation}>
                  {aiTags.map((tag) => (
                    <span
                      key={tag.label}
                      className={`gallery-detail-ai-tag-chip${tag.source === 'manual' ? ' is-manual' : ''}`}
                      title={tag.source === 'manual' ? 'Manueller Tag' : tag.source === 'imported' ? 'Importierter Tag' : 'KI-Tag'}
                    >
                      <button
                        type="button"
                        className="gallery-detail-ai-tag-filter"
                        {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-detail-ai' }}
                        onClick={() => onTagFilter?.(tag.label)}
                        disabled={!canUseInteractiveTags}
                        data-app-tooltip={`Galerie nach #${tag.label} filtern.`}
                        data-app-tooltip-position="top"
                      >
                        #{tag.label}
                      </button>
                      <button
                        type="button"
                        className="gallery-detail-ai-tag-search"
                        {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-detail-ai' }}
                        onClick={() => onFetchRandomImage?.(tag.label)}
                        disabled={!canSearchTags}
                        aria-label={`Neues Online-Motiv zu ${tag.label} suchen`}
                        data-app-tooltip={`Online nach einem neuen Motiv zu #${tag.label} suchen.`}
                        data-app-tooltip-position="top"
                      >
                        <Search aria-hidden="true" size={13} strokeWidth={2.4} />
                        <span className="gallery-detail-ai-tag-search-label">Online</span>
                      </button>
                      {canEditTags ? (
                        <button
                          type="button"
                          className="gallery-detail-ai-tag-remove"
                          {...{ [FOCUS_VISIBILITY_ANCHOR_ATTRIBUTE]: '.gallery-detail-ai' }}
                          onClick={() => void onEditTags?.(motifEntryIds, [], [tag.label])}
                          disabled={isEditingTags}
                          aria-label={`Tag ${tag.label} entfernen`}
                          data-app-tooltip={`#${tag.label} von diesem Motiv entfernen.`}
                          data-app-tooltip-position="top"
                        >
                          <X aria-hidden="true" size={13} strokeWidth={2.5} />
                        </button>
                      ) : null}
                    </span>
                  ))}
                </div>
              ) : null}

              {canEditTags ? (
                <form
                  className="gallery-detail-manual-tag-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void handleAddManualTag()
                  }}
                >
                  <label htmlFor="gallery-detail-manual-tag">Eigenen Tag hinzufügen</label>
                  <div>
                    <input
                      id="gallery-detail-manual-tag"
                      list="gallery-detail-tag-suggestions"
                      value={manualTagInput}
                      onChange={(event) => setManualTagInput(event.target.value)}
                      onKeyDown={(event) => {
                        if ((event.key === ',' || event.key === ';') && canAddManualTag) {
                          event.preventDefault()
                          void handleAddManualTag()
                        }
                      }}
                      placeholder="Zum Beispiel Lieblingsbild"
                      maxLength={40}
                      disabled={isEditingTags}
                    />
                    <datalist id="gallery-detail-tag-suggestions">
                      {allTagLabels.map((label) => <option key={label} value={label} />)}
                    </datalist>
                    <button
                      type="submit"
                      className="secondary"
                      disabled={isEditingTags || !canAddManualTag}
                      aria-label="Eigenen Tag hinzufügen"
                    >
                      <Plus aria-hidden="true" size={15} strokeWidth={2.5} />
                      {isEditingTags ? <BusyIndicator label="Speichert ..." /> : 'Hinzufügen'}
                    </button>
                  </div>
                  <small>Manuelle Tags bleiben bei einer neuen KI-Analyse erhalten.</small>
                </form>
              ) : null}
            </section>
            )}
            {tool === 'similar' && (
            <section className="gallery-detail-similar-motifs" aria-labelledby="gallery-detail-similar-title">
              <div className="gallery-detail-replay-header">
                <span id="gallery-detail-similar-title" className="saved-games-kicker">Ähnliche Motive</span>
                <p className="gallery-detail-replay-copy">
                  Motive mit überschneidenden Tags aus deiner lokalen Galerie.
                </p>
              </div>

              <div
                className="gallery-detail-similar-strip"
                aria-label="Ähnliche Galerie-Motive"
                onKeyDown={handleDirectionalFocusNavigation}
              >
                {similarEntries.map((similarEntry) => {
                  const similarRepresentativeEntry = similarEntry.representativeEntry
                  const similarImage = similarRepresentativeEntry.previewImage ?? similarRepresentativeEntry.sourceImage
                  const similarTags = (similarRepresentativeEntry.tags ?? []).slice(0, 3)

                  return (
                    <button
                      key={similarEntry.id}
                      type="button"
                      className="gallery-detail-similar-motif"
                      onClick={() => {
                        focusSelectedMotif.current = true
                        setTool(null)
                        chooseBoard('')
                        setView('all')
                        setManualTagInput('')
                        onOpenSimilarEntry?.(similarEntry)
                      }}
                      aria-label={`Ähnliches Motiv ${formatDifficultyLabel(similarRepresentativeEntry.config)} vom ${formatDate(similarRepresentativeEntry.completedAt)} anzeigen`}
                      data-app-tooltip="Ähnliches Motiv aus der Galerie anzeigen."
                      data-app-tooltip-position="top"
                    >
                      {similarImage ? (
                        <img
                          src={similarImage}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span className="gallery-detail-similar-placeholder">Archiv</span>
                      )}
                      <span className="gallery-detail-similar-overlay">
                        <strong>{formatDifficultyLabel(similarRepresentativeEntry.config)}</strong>
                        <span>{formatGallerySolveCount(similarEntry.totalSolveCount)}</span>
                        {similarTags.length > 0 ? (
                          <small>{similarTags.map((tag) => `#${tag.label}`).join(' ')}</small>
                        ) : null}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
            )}
          </div>
        </AnimatedDialog>
      )}
      {pendingChallengeTarget && pendingMedalGoal ? (
        <GalleryChallengeStartDialog
          target={pendingChallengeTarget}
          goal={pendingMedalGoal}
          bestMedal={getBestMedalForSeries(timelineEntries, pendingMedalGoal.entryId)}
          onCancel={() => setPendingChallengeTarget(null)}
          onConfirm={() => {
            const target = pendingChallengeTarget
            setPendingChallengeTarget(null)
            onReplayEntry(target, 'run')
          }}
        />
      ) : null}
    </AnimatedDialog>
  )
}
