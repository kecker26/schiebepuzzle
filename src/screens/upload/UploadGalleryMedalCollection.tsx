import { Medal } from 'lucide-react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import {
  formatChallengeMedalLabel,
  getChallengeMedalEmoji,
} from '../../utils/galleryChallenge.ts'
import type {
  GalleryMedalCollectionItem,
  GalleryMedalFilter,
} from './UploadGalleryDisplayUtils.ts'

interface UploadGalleryMedalCollectionProps {
  totalCount: number
  items: GalleryMedalCollectionItem[]
  activeFilter: GalleryMedalFilter
  onFilterChange: (filter: GalleryMedalFilter) => void
}

export default function UploadGalleryMedalCollection({
  items,
  totalCount,
  activeFilter,
  onFilterChange,
}: UploadGalleryMedalCollectionProps) {
  return (
    <div className="gallery-medals" role="group" aria-label="Galerie nach bester Medaille filtern"
      onKeyDown={handleDirectionalFocusNavigation}>
      <button type="button" aria-pressed={activeFilter === 'all'} onClick={() => onFilterChange('all')}>
        <Medal aria-hidden="true" /> Alle {totalCount}
      </button>
      {items.map(({ medal, count }) => {
        const label = formatChallengeMedalLabel(medal)
        const isActive = activeFilter === medal

        return (
          <button
            key={medal}
            type="button"
            aria-pressed={isActive}
            aria-label={`${label}-Medaillen filtern, ${count} ${count === 1 ? 'Motiv' : 'Motive'}`}
            disabled={count === 0}
            onClick={() => onFilterChange(isActive ? 'all' : medal)}
            data-app-tooltip={`${count} ${count === 1 ? 'Motiv hat' : 'Motive haben'} als beste Challenge-Medaille ${label}.`}
            data-app-tooltip-position="top"
          >
            <span aria-hidden="true">
              {getChallengeMedalEmoji(medal)}
            </span>
            <span>{label}</span> {count}
          </button>
        )
      })}
    </div>
  )
}
