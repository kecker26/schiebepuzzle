import { getSavedGamePreviewUrl } from '../services/SaveService'
import PlayerHub, { Tutorial } from '../components/PlayerHub'
import { BoardFrame } from '../components/PracticeBoard'
import { loadPreference } from '../app/playerProfile'
import { requestJson } from '../services/api/apiClient'
import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { type AppContextMenuHandler, type AppContextMenuRequest } from '../app/appContextMenu.ts'
import { ChevronDown, ChevronRight, Clock, Gem, Grid2X2, Medal, Play, Power, RotateCcw } from 'lucide-react'
import panorama from '../assets/start-panorama.webp'
import { handleDirectionalFocusNavigation } from '../app/directionalFocusNavigation.ts'
import CompactContextMenu, { type ContextMenuItem, type ContextMenuPosition } from '../components/CompactContextMenu.tsx'
import StartScreenBrand from '../components/StartScreenBrand.tsx'
import '../styles/screens/start.css'
import AnimatedButton from '../motion/AnimatedButton.tsx'
import AnimatedStaggerGroup from '../motion/AnimatedStaggerGroup.tsx'
import StartScreenIcon from '../components/StartScreenIcon.tsx'
import StartScreenAnimatedBoard from '../components/StartScreenAnimatedBoard.tsx'
import { shouldPreserveNativeContextMenu } from '../utils/contextWindow.ts'
import type { ChallengeMedal, ImageThemePalette, SavedGameSummary } from '../types/index.ts'
import { useUploadImagePalette } from './upload/uploadImagePalette.ts'
import { formatChallengeMedalLabel } from '../utils/galleryChallenge.ts'

interface StartScreenMedalCount {
  medal: ChallengeMedal
  count: number
}

interface StartScreenMedalHuntAction {
  medal: ChallengeMedal | null
  label: string
  detail: string
  medalCounts?: StartScreenMedalCount[]
}

interface StartScreenProps {
  goals?: React.ReactNode
  onStart: () => void
  onResumeSession?: () => void
  onOpenGalleryMedalFilter?: (medal: ChallengeMedal) => void
  onOpenMedalHuntRecommendation?: () => void
  onQuit: () => void
  onOpenHelp: () => void
  quitHint: string | null
  heroImage: string | null
  startPalette?: ImageThemePalette | null
  startPaletteSource?: string | null
  registerAppContextMenuHandler: (handler: AppContextMenuHandler | null) => void
  resumeGame?: { id?: string } & Pick<SavedGameSummary, 'name' | 'config' | 'previewImage'> & { time: string }
  resumeActionLabel?: string | null
  resumeActionDetail?: string | null
  resumeActionMedalDetail?: string | null
  medalCounts?: StartScreenMedalCount[]
  medalHuntAction?: StartScreenMedalHuntAction | null
  savedGamesCount: number
  solvedCount: number
  galleryCount: number
}

const FEATURE_TAGLINE = ['3x3-6x6', '15 Musikstile', 'Eigenes Bild & Zufall']

const START_FEATURE_LIST = [
  {
    title: 'Upload, Zufallsbild und Zuschnitt',
    copy: 'Eigene Motive laden, Quellen wechseln und den Ausschnitt frei setzen.',
    icon: 'crop',
  },
  {
    title: 'Hinweise, Solver, Undo und Redo',
    copy: 'Beim Knobeln helfen lassen, Züge zurücknehmen und sauber weiterdenken.',
    icon: 'wandSparkles',
  },
  {
    title: 'Spielstände, Statistik und Galerie',
    copy: 'Fortschritt sichern, gelöste Runden vergleichen und Motive wiederfinden.',
    icon: 'barChart2',
  },
  {
    title: 'Backup, Import und Musik',
    copy: 'Lokale Daten sichern, wiederherstellen und mit 15 Musikstilen spielen.',
    icon: 'archiveRestore',
  },
] satisfies Array<{
  title: string
  copy: string
  icon: 'archiveRestore' | 'barChart2' | 'crop' | 'wandSparkles'
}>

const getCountLabel = (value: number, singular: string, plural: string) => (
  value === 1 ? singular : plural
)

export default function StartScreen({
  goals,
  onStart,
  onResumeSession,
  onOpenGalleryMedalFilter,
  onOpenMedalHuntRecommendation,
  onQuit,
  onOpenHelp,
  quitHint,
  heroImage,
  startPalette = null,
  startPaletteSource = null,
  registerAppContextMenuHandler,
  resumeGame,
  resumeActionLabel = null,
  resumeActionDetail = null,
  resumeActionMedalDetail = null,
  medalCounts = [],
  medalHuntAction = null,
  savedGamesCount,
  solvedCount,
  galleryCount,
}: StartScreenProps) {
  const [snapshot, setSnapshot] = useState<{id: string; board: number[]} | null>(null)
  useEffect(() => {
    const id = resumeGame?.id
    if (!id || loadPreference('hideBoard',false)) return
    let active = true
    void requestJson<number[]>('/api/saves/' + encodeURIComponent(id) + '/board')
      .then(board => { if (active && Array.isArray(board)) setSnapshot({ id, board }) }).catch(() => undefined)
    return () => { active = false }
  }, [resumeGame?.id])
  const startButtonRef = useRef<HTMLButtonElement | null>(null)
  const resumeDetailId = useId()
  const [contextMenuPosition, setContextMenuPosition] = useState<ContextMenuPosition | null>(null)
  const hasResumeAction = Boolean(onResumeSession && resumeActionLabel)
  const sessionTitle = hasResumeAction
    ? resumeGame?.name || resumeActionDetail || resumeActionLabel
    : 'Foto rein. Puzzle los.'
  const hasMedalCounts = medalCounts.length > 0
  const hasMedalHuntAction = Boolean(medalHuntAction && onOpenMedalHuntRecommendation)
  const goalCount = medalHuntAction?.medalCounts?.find((item) => item.medal === medalHuntAction.medal)?.count
  const { activePalette, paletteStyle } = useUploadImagePalette({
    paletteSource: startPaletteSource ?? heroImage,
    storedPalette: startPalette,
  })
  const startStats = useMemo(() => [
    {
      key: 'saved-games',
      value: savedGamesCount,
      label: getCountLabel(savedGamesCount, 'Offene Partie', 'Offene Partien'),
    },
    {
      key: 'solved',
      value: solvedCount,
      label: getCountLabel(solvedCount, 'Sieg', 'Siege'),
    },
    {
      key: 'gallery',
      value: galleryCount,
      label: getCountLabel(galleryCount, 'Motiv', 'Motive'),
    },
  ], [galleryCount, savedGamesCount, solvedCount])

  const openContextWindow = useCallback((request: AppContextMenuRequest) => {
    if (shouldPreserveNativeContextMenu(request.target)) return

    request.preventDefault?.()
    setContextMenuPosition({ x: request.clientX, y: request.clientY })
  }, [])

  useEffect(() => {
    registerAppContextMenuHandler(openContextWindow)
    return () => registerAppContextMenuHandler(null)
  }, [openContextWindow, registerAppContextMenuHandler])

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      if (document.activeElement === document.body) {
        startButtonRef.current?.focus({ preventScroll: true })
      }
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [])

  const handleOpenContextWindow = useCallback((event: React.MouseEvent<HTMLElement>) => {
    openContextWindow({
      clientX: event.clientX,
      clientY: event.clientY,
      target: event.target,
      preventDefault: () => event.preventDefault(),
    })
  }, [openContextWindow])

  const startActions = useMemo<ContextMenuItem[]>(() => [
    {
      groupTitle: 'Spiel',
    },
    ...(hasResumeAction ? [{
      label: resumeActionLabel ?? 'Letzte Sitzung fortsetzen',
      icon: 'play',
      meta: 'Zuletzt',
      onClick: onResumeSession!,
    } satisfies ContextMenuItem] : []),
    {
      label: 'Spiel starten',
      icon: 'play',
      meta: 'Los',
      onClick: onStart,
    },
    {
      groupTitle: 'App',
    },
    {
      label: 'Shortcuts und Bedienung',
      icon: 'helpCircle',
      meta: 'F1',
      onClick: onOpenHelp,
    },
    {
      label: 'Beenden',
      icon: 'power',
      meta: 'Fenster',
      onClick: onQuit,
    },
  ], [hasResumeAction, onOpenHelp, onQuit, onResumeSession, onStart, resumeActionLabel])

  return (
    <section
      className="start-screen"
      data-page-focus-root="true"
      data-image-mood={activePalette?.mood}
      data-image-palette-source={activePalette?.source}
      style={paletteStyle}
      onContextMenu={handleOpenContextWindow}
    >
      <StartScreenBrand />

      <div className="start-screen-panorama">
        <div className="start-screen-session" id={resumeDetailId}>
          {hasResumeAction && <span className="start-screen-kicker">Letzte Sitzung</span>}
          <h2 className={sessionTitle && sessionTitle.length > 28 ? 'is-long' : undefined} title={sessionTitle ?? undefined}>
            {sessionTitle}
          </h2>
          {hasResumeAction && resumeGame && (
            <p className="start-screen-session-meta">
              <Grid2X2 aria-hidden="true" /> {resumeGame.config.rows} × {resumeGame.config.cols}
              <Clock aria-hidden="true" /> {resumeGame.time}
            </p>
          )}
          {hasResumeAction && resumeActionMedalDetail && <p>{resumeActionMedalDetail}</p>}
          {!hasResumeAction && (
            <p>Eigene Bilder oder Zufallsbild laden, frei zuschneiden und mit Spielständen, Statistik und Galerie dranbleiben.</p>
          )}
        </div>
        <div className="start-screen-board">
          {resumeGame && loadPreference('hideBoard',false) ? <span>Vorschau verdeckt</span>
            : resumeGame && snapshot && snapshot.id === resumeGame.id && resumeGame.previewImage
              ? <BoardFrame board={snapshot.board} config={resumeGame.config} image={resumeGame.previewImage} original={getSavedGamePreviewUrl(resumeGame.id)} />
              : <StartScreenAnimatedBoard imageSrc={resumeGame?.previewImage || heroImage || panorama} />}
        </div>
      </div>

      <AnimatedStaggerGroup className="start-screen-actions" level="subtle" onKeyDown={handleDirectionalFocusNavigation}>
        <AnimatedButton
          ref={startButtonRef}
          className="start-screen-button start-screen-button-primary"
          data-page-primary-focus="true"
          onClick={onStart}
          data-app-tooltip="Zur Bildauswahl wechseln und ein neues Puzzle vorbereiten."
          reveal
        >
          <Play aria-hidden="true" /> Spiel starten
        </AnimatedButton>
        {hasResumeAction && (
          <AnimatedButton
            className="start-screen-button start-screen-resume"
            aria-describedby={resumeDetailId}
            onClick={onResumeSession}
            data-app-tooltip={resumeGame ? 'Stellt die zuletzt automatisch gesicherte Runde wieder her.' : resumeActionDetail}
            reveal
          >
            <RotateCcw aria-hidden="true" /> Fortsetzen
          </AnimatedButton>
        )}
        {goals}
        <PlayerHub />
        <AnimatedButton
          className="start-screen-button start-screen-exit"
          onClick={onQuit}
          data-app-tooltip="App schließen oder zurück zur Umgebung wechseln."
          data-app-tooltip-align="end"
          reveal
        >
          <Power aria-hidden="true" /> Beenden
        </AnimatedButton>
      </AnimatedStaggerGroup>
      {quitHint && <p className="start-screen-quit-hint" aria-live="polite">{quitHint}</p>}

      <div className="start-screen-progress">
        <section>
          <h2>Dein Fortschritt</h2>
          {!solvedCount ? <div className="player-row"><Tutorial /><span>Verschiebe benachbarte Kacheln ins Leerfeld. Nach dem ersten Sieg siehst du hier deinen Fortschritt.</span></div> :
          <dl className="start-screen-stats">
            {startStats.map((stat) => (
              <div key={stat.key}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}{stat.key === 'saved-games' && savedGamesCount>=28 ? ' / 30' : ''}</dd>
              </div>
            ))}
          </dl>}
        </section>

        {(hasMedalHuntAction || (hasMedalCounts && solvedCount > 0)) && (
          <section aria-label="Medaillen und nächste Ziele">
            {hasMedalHuntAction && medalHuntAction ? (
              <AnimatedButton
                className="start-screen-medal-hunt"
                onClick={onOpenMedalHuntRecommendation}
                data-app-tooltip={medalHuntAction.label + ' · ' + medalHuntAction.detail}
                data-app-tooltip-align="end"
              >
                <span>Nächstes Medaillenziel <ChevronRight aria-hidden="true" /></span>
                <small>{goalCount && medalHuntAction.medal
                  ? `${goalCount} ${getCountLabel(goalCount, 'Motiv', 'Motive')} für ${formatChallengeMedalLabel(medalHuntAction.medal)}`
                  : medalHuntAction.label}</small>
              </AnimatedButton>
            ) : (
              <>
                <h2>Erreichte Medaillen</h2>
                <p>Beste Stufe pro Motiv</p>
              </>
            )}
            {hasMedalCounts && (
              <div className="start-screen-medals" role="group" aria-label="Erreichte Medaillen – beste Stufe pro Motiv">
                {medalCounts.map(({ medal, count }) => {
                  const label = formatChallengeMedalLabel(medal)
                  const Icon = medal === 'diamond' ? Gem : Medal
                  return (
                    <button
                      key={medal}
                      type="button"
                      className={'start-screen-medal is-' + medal}
                      onClick={() => onOpenGalleryMedalFilter?.(medal)}
                      aria-label={`Galerie nach ${label} filtern: ${count} ${getCountLabel(count, 'Motiv', 'Motive')}`}
                      data-app-tooltip={`Galerie mit ${label}-Motiven öffnen.`}
                    >
                      <Icon aria-hidden="true" /><strong>{count}</strong> {label}
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </div>

      <details className="start-screen-features" onToggle={(event) => {
        if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' })
      }}>
        <summary data-tab-actionable="true"><ChevronDown aria-hidden="true" /> Wichtigste Features</summary>
        <ul>
          {START_FEATURE_LIST.map((feature) => (
            <li key={feature.title}>
              <StartScreenIcon name={feature.icon} />
              <div><strong>{feature.title}</strong><p>{feature.copy}</p></div>
            </li>
          ))}
        </ul>
        <p>{FEATURE_TAGLINE.join(' · ')}</p>
      </details>

      <AnimatePresence initial={false}>
        {contextMenuPosition && (
          <CompactContextMenu
            position={contextMenuPosition}
            items={startActions}
            onClose={() => setContextMenuPosition(null)}
            paletteStyle={paletteStyle}
          />
        )}
      </AnimatePresence>
    </section>
  )
}
