import {previewSources} from '../../services/motifPreview'
import { useMemo, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from 'react'
import { Check, ChevronLeft, ChevronRight, Expand, Grid2X2, ImageOff, Layers, Search, Tag, X } from 'lucide-react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import type { ChallengeMedal, SolvedGalleryEntry } from '../../types/index'
import { formatChallengeMedalLabel, getChallengeMedalEmoji } from '../../utils/galleryChallenge.ts'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import type { GalleryDisplayEntry } from './UploadGalleryDisplayUtils.ts'
import type { GalleryTagFilterOption } from './UploadGalleryToolbar.tsx'
import { formatDate, STATS_DIFFICULTY_COLORS } from './uploadUtils.ts'

const compactQuery = '(max-height: 380px) and (orientation: landscape)'

function subscribeToCompactLayout(onChange: () => void) {
  const media = window.matchMedia(compactQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function useGalleryPageSize() {
  const compact = useSyncExternalStore(subscribeToCompactLayout, () => window.matchMedia(compactQuery).matches)
  return compact ? 6 : 12
}

interface GalleryGridProps {
  selection?: string[] | null
  toggleSelection?: (id:string)=>void
  entries: GalleryDisplayEntry[]
  activeIndex: number
  pageSize: number
  tags: GalleryTagFilterOption[]
  activeTags: string[]
  tagSearch: string
  onSearch: (value: string) => void
  onToggleTag: (key: string) => void
  onClear: () => void
  onManage: () => void
  onSelect: (index: number) => void
  onOpen: (entry: GalleryDisplayEntry) => void
  nextMedals: (ChallengeMedal | null)[]
  gridRef: RefObject<HTMLDivElement>
  onNavigate: (event: KeyboardEvent<HTMLElement>) => void
  expanded: boolean
  onExpand: () => void
}

function MotifImage({ item }: { item: SolvedGalleryEntry }) {
  const [failed, setFailed] = useState<string[]>([])
  const src = previewSources(item,null,true).find(image => image && !failed.includes(image))
  return src ? <img alt="" decoding="async" src={src} onError={() => setFailed(previous => [...previous, src])} />
    : <ImageOff aria-hidden="true" />
}

export default function GalleryGrid({
  selection, toggleSelection, entries, activeIndex, pageSize, tags, activeTags, tagSearch, onSearch, onToggleTag, onClear, onManage,
  onSelect, onOpen, nextMedals, gridRef, onNavigate, expanded, onExpand,
}: GalleryGridProps) {
  const page = Math.floor(activeIndex / pageSize)
  const pages = Math.ceil(entries.length / pageSize)
  const start = page * pageSize
  const pageNumbers = Array.from({ length: Math.min(3, pages) }, (_, index) =>
    Math.max(0, Math.min(page - 1, pages - 3)) + index)
  const covers = useMemo(() => new Map(entries.map(({ representativeEntry: item }) =>
    [item.id, item.previewImage || item.sourceImage])), [entries])
  const query = tagSearch.trim().replace(/^#/, '').toLocaleLowerCase('de-DE')
  const matches = query ? tags.filter(tag => tag.id.includes(query)) : tags
  const [focusedTag, setFocusedTag] = useState<string>()
  const tagTabStop = matches.find(tag => tag.id === focusedTag) ?? matches[0]
  const activeLabel = activeTags.map(key => '#' + (tags.find(tag => tag.id === key)?.label ?? key)).join(' ')
  const hasTags = tags.length > 0
  const showGrid = entries.length > 0 && !expanded

  return (
    <div className={`gallery-catalog${showGrid ? '' : ' is-toolbar'}`}>
      {showGrid && hasTags && (
        <aside className="catalog-tags" aria-label="Motivtags">
          <label>
            <Search aria-hidden="true" />
            <input type="search" aria-label="Tags suchen" placeholder="Tags suchen" value={tagSearch}
              onChange={event => onSearch(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && query && matches.length) {
                  event.preventDefault()
                  const match = matches.find(tag => tag.id === query) ?? matches[0]
                  onToggleTag(match.id)
                }
                if (event.key === 'Escape' && tagSearch) {
                  event.stopPropagation()
                  event.preventDefault()
                  onSearch('')
                }
              }} />
          </label>
          <strong>{query ? 'Suchergebnisse' : activeTags.length ? 'Passende Tags' : 'Häufige Tags'}</strong>
          <div className="catalog-tag-list" role="group" aria-label={activeTags.length ? 'Tags als UND-Filter' : 'Häufige Tags'}
            onKeyDown={handleDirectionalFocusNavigation}>
            {matches.map(tag => {
              const active = activeTags.includes(tag.id)
              const image = covers.get(tag.entryIds?.[0] ?? '')
              return (
                <button type="button" key={tag.id} aria-pressed={active}
                  tabIndex={tagTabStop === tag ? 0 : -1} onFocus={() => setFocusedTag(tag.id)}
                  aria-label={`Tag #${tag.label} ${active ? 'entfernen' : 'hinzufügen'}, ${tag.count} ${tag.count === 1 ? 'Motiv' : 'Motive'}`}
                  data-app-tooltip={`${active ? 'Tag aus dem UND-Filter entfernen' : 'Tag zum UND-Filter hinzufügen'}: #${tag.label}`}
                  onClick={() => onToggleTag(tag.id)}>
                  {image && <img alt="" loading="lazy" src={image} />}
                  <span>#{tag.label}</span> <small>{tag.count}</small>
                  {active ? <Check /> : <ChevronRight />}
                </button>
              )
            })}
            {!matches.length && <span role="status">Kein Tag gefunden</span>}
          </div>
          <button type="button" onClick={onManage}><Layers aria-hidden="true" />Alle Tags</button>
        </aside>
      )}
      <section className="catalog-results" aria-label="Galerieauswahl">
        <header>
          {activeTags.length > 0 && (
            <button type="button" className="catalog-clear" onClick={onClear} aria-label="Tags zurücksetzen"
              data-app-tooltip={`${activeLabel} · Tags zurücksetzen`}>
              <Tag /><span>{activeLabel}</span><X />
            </button>
          )}
          <strong>{entries.length} Treffer</strong>
          {pages > 1 && (
            <nav className={pages <= 3 ? 'few-pages' : undefined} aria-label="Motivseiten" onKeyDown={handleDirectionalFocusNavigation}>
              <button type="button" disabled={!page} aria-label="Vorherige Seite" onClick={() => onSelect(start - pageSize)}><ChevronLeft /></button>
              {pageNumbers.map(n => (
                <button type="button" key={n} aria-label={`Seite ${n + 1}`} aria-current={page === n ? 'page' : undefined}
                  onClick={() => onSelect(n * pageSize)}>{n + 1}</button>
              ))}
              <select aria-label="Direkt zur Seite" value={page} onChange={event => onSelect(Number(event.target.value) * pageSize)}>
                {Array.from({ length: pages }, (_, n) => <option key={n} value={n}>{n + 1} / {pages}</option>)}
              </select>
              <button type="button" disabled={page === pages - 1} aria-label="Nächste Seite" onClick={() => onSelect(start + pageSize)}><ChevronRight /></button>
            </nav>
          )}
          {!!entries.length && <button type="button" className="catalog-mode" onClick={onExpand}
            aria-label={expanded ? 'Motivraster anzeigen' : 'Große Vorschau anzeigen'}
            data-app-tooltip={expanded ? 'Motivraster anzeigen' : 'Große Vorschau anzeigen'}>
            {expanded ? <Grid2X2 /> : <Expand />}
          </button>}
        </header>
        {showGrid && (
          <div ref={gridRef} className="catalog-grid" role="group" aria-label="Motivraster" onKeyDown={onNavigate}>
            {entries.slice(start, start + pageSize).map((entry, offset) => {
              const index = start + offset
              const selected = index === activeIndex
              const item = entry.representativeEntry
              const level = DIFFICULTY_OPTIONS.findIndex(option => option.rows === item.config.rows && option.cols === item.config.cols)
              const difficulty = formatDifficultyLabel(item.config).replace('x', '×')
              const next = nextMedals[index]
              const medal = next ?? entry.motifReplaySummary.bestChallengeMedal
              const medalText = medal ? formatChallengeMedalLabel(medal) + (next ? '-Aufstieg' : '') : ''
              const caption = [difficulty, formatDate(item.completedAt), medalText].filter(Boolean).join(' · ')
              return (
                <button type="button" key={entry.id} tabIndex={selected ? 0 : -1} aria-pressed={selection ? selection.includes(item.id) : selected}
                  aria-label={`Motiv ${index + 1} ${selection ? 'markieren' : selected ? 'öffnen' : 'auswählen'}, ${caption}`}
                  data-app-tooltip={caption} onClick={() => selection ? toggleSelection?.(item.id) : selected ? onOpen(entry) : onSelect(index)}>
                  <MotifImage key={item.id} item={item} />
                  {(selection ? selection.includes(item.id) : selected) && <Check className="catalog-check" />}
                  <span className="catalog-legend">
                    <i style={{ backgroundColor: STATS_DIFFICULTY_COLORS[level] }} />
                    <span>{difficulty}</span>
                    {medal && <b>{getChallengeMedalEmoji(medal)} <span>{medalText}</span></b>}
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
