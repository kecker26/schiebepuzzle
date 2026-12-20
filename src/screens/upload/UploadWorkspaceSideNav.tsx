import { type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { ArrowLeft, Image, Layers } from 'lucide-react'
import UploadScreenIcon, { type UploadScreenIconName } from '../../components/UploadScreenIcon.tsx'
import { UploadWorkspaceWindow } from './uploadUtils.ts'

type WorkspacePage = Exclude<UploadWorkspaceWindow, 'start'>

interface WorkspaceNavItem {
  window: UploadWorkspaceWindow
  label: string
  iconName: UploadScreenIconName
  copy: string
  buttonRef?: RefObject<HTMLButtonElement>
  isReturn?: boolean
}

interface UploadWorkspaceSideNavProps {
  onFocusCurrent?: () => void
  activeWindow: WorkspacePage
  savedGamesCount: number
  statsTotalSolved: number
  gallerySolveCount?: number
  galleryCardCount: number
  collectionsCount: number
  collectedImageCount: number
  startNavButtonRef: RefObject<HTMLButtonElement>
  savedGamesNavButtonRef: RefObject<HTMLButtonElement>
  statsNavButtonRef: RefObject<HTMLButtonElement>
  collectionsNavButtonRef: RefObject<HTMLButtonElement>
  galleryNavButtonRef: RefObject<HTMLButtonElement>
  focusShortcutLabel: string
  onWindowChange: (window: UploadWorkspaceWindow) => void
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void
}

export default function UploadWorkspaceSideNav({
  onFocusCurrent,
  activeWindow,
  savedGamesCount,
  statsTotalSolved,
  gallerySolveCount = 0,
  galleryCardCount,
  collectionsCount,
  collectedImageCount,
  startNavButtonRef,
  savedGamesNavButtonRef,
  statsNavButtonRef,
  collectionsNavButtonRef,
  galleryNavButtonRef,
  focusShortcutLabel,
  onWindowChange,
  onKeyDown,
}: UploadWorkspaceSideNavProps) {
  const items: WorkspaceNavItem[] = [
    {
      window: 'start',
      label: 'Auswahl',
      iconName: 'home',
      copy: 'Zur Auswahlseite',
      buttonRef: startNavButtonRef,
      isReturn: true,
    },
    {
      window: 'savedGames',
      label: 'Spielstände',
      iconName: 'folder',
      copy: `${savedGamesCount} Partien`,
      buttonRef: savedGamesNavButtonRef,
    },
    {
      window: 'stats',
      label: 'Statistik',
      iconName: 'barChart2',
      copy: `${statsTotalSolved} Siege`,
      buttonRef: statsNavButtonRef,
    },
    {
      window: 'gallery',
      label: 'Galerie',
      iconName: 'gallery',
      copy: `${galleryCardCount} Motive`,
      buttonRef: galleryNavButtonRef,
    },
    {
      window: 'collections',
      label: 'Sammlungen',
      iconName: 'folderHeart',
      copy: `${collectionsCount} ${collectionsCount === 1 ? 'Sammlung' : 'Sammlungen'}`,
      buttonRef: collectionsNavButtonRef,
    },
  ]

  const current = items.find(item => item.window === activeWindow)!
  const isGallery = activeWindow === 'gallery'
  const isStats = activeWindow === 'stats'
  return (
    <nav className="saves-nav" aria-label="Bereiche wechseln" aria-keyshortcuts={focusShortcutLabel} onKeyDown={onKeyDown}>
      <h2 id="workspace-window-title">
        <button type="button" ref={current.buttonRef} className="workspace-window-nav-button"
          aria-current="page" data-workspace-window-nav={activeWindow} onClick={onFocusCurrent}
          data-app-tooltip={activeWindow === 'collections' ? 'Zur ausgewählten Sammlung springen.' : isGallery ? 'Zum Galeriefilter springen.' : isStats ? 'Zur Statistiknavigation springen.' : 'Zur ausgewählten Partie springen.'}>
          {current.label}
        </button>
      </h2>
      <span id="workspace-window-copy">
        {activeWindow === 'collections'
          ? `${current.copy} · ${collectedImageCount} ${collectedImageCount === 1 ? 'Motiv' : 'Motive'}`
          : isGallery
          ? `${galleryCardCount} ${galleryCardCount === 1 ? 'Motiv' : 'Motive'} · ${gallerySolveCount} ${gallerySolveCount === 1 ? 'Lauf' : 'Läufe'}`
          : isStats
          ? statsTotalSolved === 1 ? '1 Sieg' : `${statsTotalSolved} Siege`
          : savedGamesCount === 1 ? '1 offene Partie' : `${savedGamesCount} offene Partien`}
      </span>
      {items.filter(item => !item.isReturn && item.window !== activeWindow).map(item => (
        <button key={item.window} type="button" ref={item.buttonRef} className="workspace-window-nav-button"
          data-workspace-window-nav={item.window} onClick={() => onWindowChange(item.window)}
          aria-label={item.label} data-app-tooltip={`${item.label} öffnen: ${item.copy}.`}>
          {item.window === 'collections' ? <Layers aria-hidden="true" />
            : item.window === 'gallery' ? <Image aria-hidden="true" />
              : <UploadScreenIcon name={item.iconName} />}
          <span>{item.label}</span>
        </button>
      ))}
      <button type="button" ref={startNavButtonRef} className="workspace-window-nav-button"
        data-workspace-window-nav="start" onClick={() => onWindowChange('start')}
        data-app-tooltip="Fenster schließen und zur Auswahl zurückkehren (Esc).">
        <ArrowLeft aria-hidden="true" /> Zur Auswahl
      </button>
    </nav>
  )
}
