import { lazy, Suspense, type ReactNode, type RefObject } from 'react'
import AnimatedStateSwap from '../../motion/AnimatedStateSwap.tsx'
import { ImageCollection, PuzzleCompletionRecord, PuzzleDifficultyStats, PuzzleStats, SolvedGallery } from '../../types/index'
import type { VisualStatsView } from './UploadStatsVisualReport.tsx'
import UploadStateNotice from './UploadStateNotice.tsx'
import type { GalleryReplayRequestHandler } from './galleryReplayRequest.ts'
import {
  HistoryFilter,
  HistoryFilterDefinition,
  StandardDifficultyStatsEntry,
} from './uploadUtils.ts'

const UploadStatsVisualReport = lazy(() => import('./UploadStatsVisualReport.tsx'))

interface UploadStatsReportProps {
  isLoadingStats: boolean
  stats: PuzzleStats | null
  gallery: SolvedGallery | null
  latestCompletion: PuzzleCompletionRecord | null
  favoriteDifficulty: PuzzleDifficultyStats | null
  fastestDifficulty: PuzzleDifficultyStats | null
  completionHistory: PuzzleCompletionRecord[]
  filteredHistory: PuzzleCompletionRecord[]
  historyFilter: HistoryFilter
  historyFilterOptions: HistoryFilterDefinition[]
  standardDifficultyStats: StandardDifficultyStatsEntry[]
  onHistoryFilterChange: (filter: HistoryFilter) => void
  onReloadView: () => void
  onBackToStart: () => void
  activeVisualView: VisualStatsView
  onActiveVisualViewChange: (view: VisualStatsView) => void
  footer: ReactNode
  summary: ReactNode
  primaryFocusRef?: RefObject<HTMLButtonElement>
  collections?: ImageCollection[]
  isLoadingCollections?: boolean
  onReplayGalleryEntry: GalleryReplayRequestHandler
  onOpenGalleryTagFilter: (tagLabel: string) => void
  onFetchRandomImage?: (query?: string) => Promise<void> | void
  onEditGalleryEntryTags?: (entryIds: string[], add?: string[], remove?: string[]) => Promise<void>
  onRetryGalleryTagging?: (entryId: string) => Promise<void>
  onCreateCollection?: (name: string, imageIds: string[], description?: string) => Promise<void>
  onAddCollectionImages?: (collectionId: string, imageIds: string[]) => Promise<void>
}

export default function UploadStatsReport({
  isLoadingStats,
  stats,
  gallery,
  latestCompletion,
  favoriteDifficulty,
  fastestDifficulty,
  completionHistory,
  filteredHistory,
  historyFilter,
  historyFilterOptions,
  standardDifficultyStats,
  onHistoryFilterChange,
  onReloadView,
  onBackToStart,
  activeVisualView,
  onActiveVisualViewChange,
  footer,
  summary,
  primaryFocusRef,
  collections,
  isLoadingCollections,
  onReplayGalleryEntry,
  onOpenGalleryTagFilter,
  onFetchRandomImage,
  onEditGalleryEntryTags,
  onRetryGalleryTagging,
  onCreateCollection,
  onAddCollectionImages,
}: UploadStatsReportProps) {
  const reportStateKey = isLoadingStats
    ? 'loading'
    : completionHistory.length === 0
      ? 'empty'
      : 'content'

  const loadingNotice = (
    <UploadStateNotice
      icon="" iconName="barChart2"
      title="Statistik wird geladen ..."
      detail="Vergleichswerte, Rekorde und Verlauf werden gerade vorbereitet."
      role="status"
      ariaLive="polite"
      busy
    />
  )

  return (
    <AnimatedStateSwap
      stateKey={reportStateKey}
      className="dashboard-panel-scroll stats-report-scroll"
    >
      {reportStateKey !== 'content' && footer}
      {isLoadingStats ? (
        loadingNotice
      ) : completionHistory.length === 0 ? (
        <UploadStateNotice
          icon="" iconName="barChart2" role="status" ariaLive="polite"
          title="Noch keine Statistikdaten vorhanden."
          detail="Nach dem ersten Sieg erscheinen hier automatisch Vergleichswerte, Schwierigkeitsdetails und dein kompletter Verlauf."
        />
      ) : (
        <Suspense fallback={loadingNotice}>
          <UploadStatsVisualReport
            footer={footer}
            summary={summary}
            primaryFocusRef={primaryFocusRef}
            stats={stats}
            gallery={gallery}
            latestCompletion={latestCompletion}
            favoriteDifficulty={favoriteDifficulty}
            fastestDifficulty={fastestDifficulty}
            completionHistory={completionHistory}
            filteredHistory={filteredHistory}
            historyFilter={historyFilter}
            historyFilterOptions={historyFilterOptions}
            standardDifficultyStats={standardDifficultyStats}
            onHistoryFilterChange={onHistoryFilterChange}
            onReloadView={onReloadView}
            onBackToStart={onBackToStart}
            activeView={activeVisualView}
            onActiveViewChange={onActiveVisualViewChange}
            collections={collections}
            isLoadingCollections={isLoadingCollections}
            onReplayGalleryEntry={onReplayGalleryEntry}
            onOpenGalleryTagFilter={onOpenGalleryTagFilter}
            onFetchRandomImage={onFetchRandomImage}
            onEditGalleryEntryTags={onEditGalleryEntryTags}
            onRetryGalleryTagging={onRetryGalleryTagging}
            onCreateCollection={onCreateCollection}
            onAddCollectionImages={onAddCollectionImages}
          />
        </Suspense>
      )}
    </AnimatedStateSwap>
  )
}
