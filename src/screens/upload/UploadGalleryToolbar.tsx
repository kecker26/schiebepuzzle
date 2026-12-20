import { useState, type RefObject } from 'react'
import { FolderPlus, RotateCcw, SlidersHorizontal, Tags } from 'lucide-react'
import {
  GALLERY_ASSISTANCE_FILTER_OPTIONS,
  GALLERY_MEDAL_HUNT_FILTER_OPTIONS,
  GALLERY_SORT_OPTIONS,
  GalleryAssistanceFilter,
  GalleryDifficultyFilter,
  GalleryMedalHuntFilter,
  GallerySelectOption,
  GallerySortOption,
} from './uploadUtils.ts'
import { handleSelectEnterKeyDown } from '../../app/formControlUtils.ts'
import AnimatedButton from '../../motion/AnimatedButton.tsx'

export interface GalleryTagFilterOption {
  id: string
  label: string
  count: number
  entryIds?: string[]
}

interface UploadGalleryToolbarProps {
  difficultyFilter: GalleryDifficultyFilter
  difficultyOptions: GallerySelectOption<GalleryDifficultyFilter>[]
  assistanceFilter: GalleryAssistanceFilter
  medalHuntFilter: GalleryMedalHuntFilter
  hasActiveMedalFilter: boolean
  activeTagFilterCount: number
  activeTagFilterLabel: string | null
  sortOption: GallerySortOption
  visibleCount: number
  totalCount: number
  activeTagCollectionCount: number
  tagCollectionActionLabel: string
  isCreatingTagCollection: boolean
  canManageTags: boolean
  onDifficultyFilterChange: (value: GalleryDifficultyFilter) => void
  onAssistanceFilterChange: (value: GalleryAssistanceFilter) => void
  onMedalHuntFilterChange: (value: GalleryMedalHuntFilter) => void
  onSortOptionChange: (value: GallerySortOption) => void
  onCreateCollectionFromTag: () => void
  onManageTags: () => void
  onReset: () => void
  difficultySelectRef?: RefObject<HTMLSelectElement>
  assistanceSelectRef?: RefObject<HTMLSelectElement>
  medalHuntSelectRef?: RefObject<HTMLSelectElement>
  sortSelectRef?: RefObject<HTMLSelectElement>
  resetButtonRef?: RefObject<HTMLButtonElement>
}

export default function UploadGalleryToolbar({
  difficultyFilter,
  difficultyOptions,
  assistanceFilter,
  medalHuntFilter,
  hasActiveMedalFilter,
  activeTagFilterCount,
  activeTagFilterLabel,
  sortOption,
  visibleCount,
  totalCount,
  activeTagCollectionCount,
  tagCollectionActionLabel,
  isCreatingTagCollection,
  canManageTags,
  onDifficultyFilterChange,
  onAssistanceFilterChange,
  onMedalHuntFilterChange,
  onSortOptionChange,
  onCreateCollectionFromTag,
  onManageTags,
  onReset,
  difficultySelectRef,
  assistanceSelectRef,
  medalHuntSelectRef,
  sortSelectRef,
  resetButtonRef,
}: UploadGalleryToolbarProps) {
  const hasSingleActiveTag = activeTagFilterCount === 1 && activeTagFilterLabel !== null
  const hasActiveTagCollection = hasSingleActiveTag && activeTagCollectionCount > 0
  const activeMedalHuntOption = GALLERY_MEDAL_HUNT_FILTER_OPTIONS.find((option) => option.id === medalHuntFilter)
  const isUpgradePotentialSort = sortOption === 'upgrade-potential'
  const medalHuntSummary = medalHuntFilter !== 'all'
    ? {
        title: activeMedalHuntOption?.label ?? 'Medaillen-Jagd',
        detail: medalHuntFilter === 'no-medal'
          ? 'Diese Motive warten noch auf ihre erste Challenge-Medaille.'
          : medalHuntFilter === 'no-gold'
            ? 'Diese Motive haben noch keine Gold- oder Diamant-Medaille.'
            : 'Diese Motive besitzen noch eine erreichbare nächste Medaillenstufe.',
      }
    : isUpgradePotentialSort
      ? {
          title: 'Bestes Upgrade-Potenzial',
          detail: 'Upgradefähige Motive und besonders nahe Ziele stehen zuerst.',
        }
      : null
  const hasActiveCriteria =
    difficultyFilter !== 'all' ||
    assistanceFilter !== 'all' ||
    medalHuntFilter !== 'all' ||
    hasActiveMedalFilter ||
    activeTagFilterCount > 0 ||
    sortOption !== 'latest'
  const [areMoreFiltersOpen, setAreMoreFiltersOpen] = useState(
    medalHuntFilter !== 'all' || assistanceFilter !== 'all'
  )

  return (
    <div className="motif-tools" role="group" aria-label="Galerie filtern und sortieren">
      <div className="gallery-sr">
        <strong className="motif-tools-count">
          {visibleCount} von {totalCount} Motiven sichtbar
        </strong>
        <span className="motif-tools-copy">
          Gleiches Motiv auf derselben Schwierigkeit wird als ein Eintrag zusammengefasst. Auf anderen Stufen bleibt es separat sichtbar.
        </span>
      </div>

      {medalHuntSummary ? (
        <div className="motif-tools-medal-hunt-status" role="status" data-app-tooltip={medalHuntSummary.detail}>
          <span>
            <small>Medaillen-Jagd aktiv</small>
            <strong>{medalHuntSummary.title}</strong>
            <span className="gallery-sr">{medalHuntSummary.detail}</span>
          </span>
        </div>
      ) : null}

      <div className="motif-tools-controls">
        <div className="motif-tools-filters">
          <label
            className="motif-tools-field"
            data-app-tooltip="Galerie auf eine Puzzle-Schwierigkeit einschränken."
            data-app-tooltip-align="start"
          >
            <span className="gallery-sr">Schwierigkeit</span>
            <select
              ref={difficultySelectRef}
              value={difficultyFilter}
              title={difficultyOptions.find(option => option.id === difficultyFilter)?.label}
              onKeyDown={handleSelectEnterKeyDown}
              onChange={(event) => onDifficultyFilterChange(event.target.value as GalleryDifficultyFilter)}
              data-app-tooltip="Galerie auf eine Puzzle-Schwierigkeit einschränken."
              data-app-tooltip-align="start"
            >
              {difficultyOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.id === 'all' ? 'Alle Stufen' : option.label.split(' (')[0]}
                </option>
              ))}
            </select>
          </label>

          <label
            className="motif-tools-field"
            data-app-tooltip="Reihenfolge der sichtbaren Galerie-Motive festlegen."
            data-app-tooltip-align="start"
          >
            <span className="gallery-sr">Sortierung</span>
            <select
              ref={sortSelectRef}
              value={sortOption}
              title={GALLERY_SORT_OPTIONS.find(option => option.id === sortOption)?.label}
              onKeyDown={handleSelectEnterKeyDown}
              onChange={(event) => onSortOptionChange(event.target.value as GallerySortOption)}
              data-app-tooltip="Reihenfolge der sichtbaren Galerie-Motive festlegen."
              data-app-tooltip-align="start"
            >
              {GALLERY_SORT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <details
            className="motif-tools-more-filters"
            data-escape-disclosure={areMoreFiltersOpen}
            open={areMoreFiltersOpen}
            onToggle={(event) => setAreMoreFiltersOpen(event.currentTarget.open)}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setAreMoreFiltersOpen(false)
            }}
            onKeyDown={event => {
              if (event.key === 'Escape' && areMoreFiltersOpen) {
                event.stopPropagation()
                event.preventDefault()
                setAreMoreFiltersOpen(false)
                event.currentTarget.querySelector('summary')?.focus()
              }
            }}
          >
            <summary tabIndex={0} data-tab-actionable="true" aria-label="Weitere Filter" data-app-tooltip="Medaillen-Ziel und Laufart filtern." data-active={medalHuntFilter !== 'all' || assistanceFilter !== 'all'}><SlidersHorizontal aria-hidden="true" /><span>Weitere Filter</span></summary>
            <div className="motif-tools-more-filter-grid">
              <label className="motif-tools-field">
                <span>Medaillen-Ziel</span>
                <select
                  ref={medalHuntSelectRef}
                  value={medalHuntFilter}
                  onKeyDown={handleSelectEnterKeyDown}
                  onChange={(event) => onMedalHuntFilterChange(event.target.value as GalleryMedalHuntFilter)}
                >
                  {GALLERY_MEDAL_HUNT_FILTER_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="motif-tools-field">
                <span>Laufart</span>
                <select
                  ref={assistanceSelectRef}
                  value={assistanceFilter}
                  onKeyDown={handleSelectEnterKeyDown}
                  onChange={(event) => onAssistanceFilterChange(event.target.value as GalleryAssistanceFilter)}
                >
                  {GALLERY_ASSISTANCE_FILTER_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>
        </div>

        <div className="motif-tools-actions">
          {activeTagFilterCount > 0 ? (
            <AnimatedButton
              className="secondary motif-tools-tag-collection"
              aria-label={tagCollectionActionLabel}
              onClick={onCreateCollectionFromTag}
              disabled={!hasActiveTagCollection}
              busy={isCreatingTagCollection}
              busyLabel="Sortiere Motive ..."
              data-app-tooltip={activeTagFilterLabel
                ? `Sammlung aus #${activeTagFilterLabel} erstellen.`
                : 'Nur für einen einzelnen Tag verfügbar.'}
              data-app-tooltip-position="top"
            >
              <FolderPlus aria-hidden="true" /><span>{tagCollectionActionLabel}</span>
            </AnimatedButton>
          ) : null}

          {canManageTags ? (
            <button
              type="button"
              className="secondary motif-tools-tag-manager"
              aria-label="Tags verwalten"
              onClick={onManageTags}
              data-app-tooltip="Tags durchsuchen, kombinieren und als Galerie-Filter anwenden."
              data-app-tooltip-position="top"
            >
              <Tags aria-hidden="true" /><span>Tags verwalten</span>
            </button>
          ) : null}

          {hasActiveCriteria ? (
            <button
              ref={resetButtonRef}
              type="button"
              className="secondary motif-tools-reset"
              onClick={onReset}
              data-app-tooltip="Alle Galerie-Filter und die Sortierung auf Standard zurücksetzen."
              data-app-tooltip-position="top"
            >
              <RotateCcw aria-hidden="true" /><span className="gallery-sr">Alle Filter zurücksetzen</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
