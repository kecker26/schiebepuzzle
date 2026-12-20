import type { RefObject } from 'react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import { ChartNoAxesColumn, ChevronRight, Folder, Image, Layers } from 'lucide-react'
import AnimatedCardButton from '../../motion/AnimatedCardButton.tsx'
import AnimatedStaggerGroup from '../../motion/AnimatedStaggerGroup.tsx'
import SpringNumber from '../../motion/SpringNumber.tsx'
import { formatDate } from './uploadUtils.ts'

interface UploadWorkspaceLauncherProps {
  savedGamesCount: number
  totalSolved: number
  activeDays: number
  galleryEntriesCount: number
  gallerySolveCount: number
  collectionsCount?: number
  collectedImagesCount?: number
  latestActivityAt: string | null
  latestGalleryAt: string | null
  isLoadingSavedGames: boolean
  isLoadingStats: boolean
  isLoadingGallery: boolean
  isLoadingCollections?: boolean
  onOpenSavedGames: () => void
  onOpenStats: () => void
  onOpenGallery: () => void
  onOpenCollections?: () => void
  savedGamesActionRef?: RefObject<HTMLButtonElement>
  statsActionRef?: RefObject<HTMLButtonElement>
  galleryActionRef?: RefObject<HTMLButtonElement>
  collectionsActionRef?: RefObject<HTMLButtonElement>
}

export default function UploadWorkspaceLauncher({
  savedGamesCount,
  totalSolved,
  activeDays,
  galleryEntriesCount,
  gallerySolveCount,
  collectionsCount = 0,
  collectedImagesCount = 0,
  latestActivityAt,
  latestGalleryAt,
  isLoadingSavedGames,
  isLoadingStats,
  isLoadingGallery,
  isLoadingCollections = false,
  onOpenSavedGames,
  onOpenStats,
  onOpenGallery,
  onOpenCollections = () => undefined,
  savedGamesActionRef,
  statsActionRef,
  galleryActionRef,
  collectionsActionRef,
}: UploadWorkspaceLauncherProps) {
  const latestActivityLabel = latestActivityAt ? formatDate(latestActivityAt) : 'Noch keine Aktivität'
  const latestGalleryLabel = latestGalleryAt ? formatDate(latestGalleryAt) : 'Noch kein Galerie-Eintrag'
  const savedGamesMeta = latestActivityAt ? `Aktiv ${latestActivityLabel}` : 'Bereit für offene Partien'
  const statsMeta = activeDays > 0 ? `${activeDays} aktive Tage` : 'Noch keine Sieges-Serie'
  const galleryMeta = latestGalleryAt ? `Letzter Sieg ${latestGalleryLabel}` : 'Wird mit jedem gelösten Bild gefüllt'
  const collectionsMeta = collectionsCount > 0 ? `${collectedImagesCount} Motive gesammelt` : 'Favoriten sammeln'

  const areas = [
    {
      title: 'Spielstände', Icon: Folder, count: savedGamesCount, unit: 'offen',
      loading: isLoadingSavedGames, action: onOpenSavedGames, ref: savedGamesActionRef,
      detail: savedGamesMeta,
    },
    {
      title: 'Statistik', Icon: ChartNoAxesColumn, count: totalSolved, unit: totalSolved === 1 ? 'Sieg' : 'Siege',
      loading: isLoadingStats, action: onOpenStats, ref: statsActionRef,
      detail: `${statsMeta} · ${latestActivityLabel}`,
    },
    {
      title: 'Galerie', Icon: Image, count: galleryEntriesCount, unit: galleryEntriesCount === 1 ? 'Motiv' : 'Motive',
      loading: isLoadingGallery, action: onOpenGallery, ref: galleryActionRef,
      detail: `${gallerySolveCount} Lösungen · ${galleryMeta}`,
    },
    {
      title: 'Sammlungen', Icon: Layers, count: collectionsCount, unit: 'aktiv',
      loading: isLoadingCollections, action: onOpenCollections, ref: collectionsActionRef,
      detail: collectionsMeta,
    },
  ]

  return (
    <AnimatedStaggerGroup
      as="section"
      aria-label="Datenbereiche"
      className="selection-areas"
      level="medium"
      onKeyDown={handleDirectionalFocusNavigation}
    >
      {areas.map(({ title, Icon, count, unit, loading, action, ref, detail }) => (
        <AnimatedCardButton
          key={title}
          ref={ref}
          onClick={action}
          disabled={loading}
          data-app-tooltip={detail}
          data-app-tooltip-position="top"
          aria-description={detail}
          reveal
          revealLevel="medium"
        >
          <Icon aria-hidden="true" />
          <span>
            <strong>{title}</strong>
            <span>
              <SpringNumber value={loading ? null : count} from={0} durationMs={900} fallback="Lade ..." />
              {!loading && ` ${unit}`}
            </span>
          </span>
          <ChevronRight aria-hidden="true" />
        </AnimatedCardButton>
      ))}
    </AnimatedStaggerGroup>
  )
}
