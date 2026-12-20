import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Activity,
  ArrowRight,
  Brush,
  Building2,
  Camera,
  Car,
  ArrowUpDown,
  Plus,
  Search,
  Sparkles,
  X,
  Cpu,
  Palette,
  PawPrint,
  Rocket,
  Shapes,
  Shirt,
  Smile,
  Sprout,
  Sun,
  Tags,
  TreePine,
  Type,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AsyncStatusPanel from '../../motion/AsyncStatusPanel.tsx'
import AnimatedDialog from '../../motion/AnimatedDialog.tsx'
import { categoryNameKey, resolveTagCategory } from '../../services/tagCategories/tagCategoryResolver.ts'
import type {
  TagCategoryIconId,
  TagCategoryCatalog,
  TagCategoryResolution,
  TagCategorySuggestion,
} from '../../services/tagCategories/tagCategoryTypes.ts'
import type { SolvedGalleryEntry } from '../../types/index.ts'
import type { GalleryTagFilterOption } from './UploadGalleryToolbar.tsx'

type TagImage = Pick<SolvedGalleryEntry, 'id' | 'sourceImage' | 'previewImage'>

function TagPreview({ images }: { images: TagImage[] }) {
  const [index, setIndex] = useState(0)
  const current = images[index] ?? images[0]
  if (!current) return null
  return (
    <div className="tag-preview">
      <img key={current.id} src={current.sourceImage || current.previewImage || undefined} alt="Motivvorschau"
        onError={({ currentTarget }) => {
          if (current.previewImage && currentTarget.src !== current.previewImage) currentTarget.src = current.previewImage
        }} />
      {images.length > 1 && <div>
        {images.map((image, i) => (
          <button key={image.id} type="button" aria-label={`Motiv ${i + 1} anzeigen`}
            aria-pressed={current.id === image.id} onClick={() => setIndex(i)}>
            <img src={image.previewImage || image.sourceImage || undefined} alt="" />
          </button>
        ))}
      </div>}
    </div>
  )
}

interface UploadGalleryTagManagerDialogProps {
  entries?: TagImage[]
  tagOptions: GalleryTagFilterOption[]
  activeTagFilterKeys: string[]
  isBusy: boolean
  busyOperation?: 'ai-classification' | 'rename-tag' | 'remove-tag' | 'edit-tags' | 'assign-category' | 'create-category' | 'delete-category' | null
  onRenameTag: (sourceLabel: string, targetLabel: string) => Promise<void>
  onRemoveTag: (sourceLabel: string) => Promise<void>
  onEditEntryTags: (entryIds: string[], add?: string[], remove?: string[]) => Promise<void>
  tagCategoryCatalog: TagCategoryCatalog
  tagCategorySuggestions: TagCategorySuggestion[]
  onUpdateTagCategory: (labels: string[], categoryId: string | null) => Promise<void>
  onClassifyUnknownTags: (labels: string[]) => Promise<void>
  onCreateTagCategory: (label: string, iconId: TagCategoryIconId, assignedLabels?: string[]) => Promise<string | void>
  onDeleteTagCategory: (categoryId: string) => Promise<void>
  onApplyTagFilters: (tagKeys: string[]) => void
  onClose: () => void
  paletteStyle?: CSSProperties
}

interface GalleryTagDuplicateGroup {
  id: string
  canonicalLabel: string
  sourceLabel: string
  sourceLabels: string[]
  options: GalleryTagFilterOption[]
  totalCount: number
}

type TagManagerSortMode = 'frequency' | 'alpha-asc' | 'alpha-desc'
type GalleryTagCategoryId = string

interface GalleryTagCategoryDefinition {
  id: GalleryTagCategoryId
  label: string
  icon: LucideIcon
  keywords: string[]
}

interface GalleryTagCategoryGroup {
  category: GalleryTagCategoryDefinition
  options: GalleryTagFilterOption[]
  totalCount: number
}

interface GalleryTagMergeSuggestion extends GalleryTagDuplicateGroup {
  targetLabel: string
  mergeSourceLabels: string[]
  isSelectedTagRelated: boolean
}

const TAG_MANAGER_FEEDBACK_MS = 2500
const TAG_CATEGORY_AI_BATCH_LIMIT = 30
const TAG_CATEGORY_ICON_OPTIONS: Array<{ id: TagCategoryIconId; label: string }> = [
  { id: 'tags', label: 'Tags' },
  { id: 'shapes', label: 'Formen' },
  { id: 'palette', label: 'Palette' },
  { id: 'activity', label: 'Aktivität' },
  { id: 'brush', label: 'Pinsel' },
  { id: 'building', label: 'Gebäude' },
  { id: 'camera', label: 'Kamera' },
  { id: 'cpu', label: 'Technik' },
  { id: 'paw', label: 'Tier' },
  { id: 'tree', label: 'Natur' },
]
const TAG_CATEGORY_ICON_MAP: Record<TagCategoryIconId, LucideIcon> = {
  activity: Activity,
  brush: Brush,
  building: Building2,
  camera: Camera,
  car: Car,
  cpu: Cpu,
  palette: Palette,
  paw: PawPrint,
  rocket: Rocket,
  shapes: Shapes,
  shirt: Shirt,
  smile: Smile,
  sprout: Sprout,
  sun: Sun,
  tags: Tags,
  tree: TreePine,
  type: Type,
  utensils: Utensils,
}
const SORT_MODE_LABELS: Record<TagManagerSortMode, string> = {
  frequency: 'Häufigkeit',
  'alpha-asc': 'A-Z',
  'alpha-desc': 'Z-A',
}
const TAG_CATEGORY_DEFINITIONS: GalleryTagCategoryDefinition[] = [
  {
    id: 'people',
    label: 'Menschen',
    icon: Smile,
    keywords: [
      'mensch',
      'person',
      'people',
      'portrait',
      'porträt',
      'gesicht',
      'face',
      'mann',
      'frau',
      'kind',
      'junge',
      'familie',
      'gruppe',
      'baby',
      'hände',
      'hand',
      'haare',
      'lächeln',
      'figur',
    ],
  },
  {
    id: 'animals',
    label: 'Tiere',
    icon: PawPrint,
    keywords: [
      'tierportrait',
      'tierporträt',
      'animalportrait',
      'tier',
      'animal',
      'wildtier',
      'wildlife',
      'hund',
      'dog',
      'katze',
      'cat',
      'vogel',
      'bird',
      'ente',
      'mandarinente',
      'gans',
      'pferd',
      'horse',
      'fisch',
      'fish',
      'biene',
      'eichhörnchen',
      'insect',
      'insekt',
      'schmetterling',
      'butterfly',
      'zoo',
    ],
  },
  {
    id: 'plants',
    label: 'Pflanzen & Blumen',
    icon: Sprout,
    keywords: [
      'pflanze',
      'plant',
      'blume',
      'flower',
      'tulpe',
      'lavendel',
      'blatt',
      'leaf',
      'frühling',
      'spring',
      'garten',
      'garden',
    ],
  },
  {
    id: 'nature',
    label: 'Natur & Landschaft',
    icon: TreePine,
    keywords: [
      'natur',
      'landschaft',
      'landscape',
      'baum',
      'baeum',
      'wald',
      'forest',
      'berg',
      'berge',
      'mountain',
      'see',
      'lake',
      'fluss',
      'river',
      'meer',
      'ocean',
      'strand',
      'beach',
      'wiese',
      'wasser',
      'water',
      'teich',
      'allee',
      'weg',
      'outdoor',
      'imfreien',
    ],
  },
  {
    id: 'weatherLight',
    label: 'Wetter & Licht',
    icon: Sun,
    keywords: [
      'himmel',
      'sky',
      'wolke',
      'wolken',
      'cloud',
      'sonne',
      'sun',
      'licht',
      'light',
      'tageslicht',
      'schatten',
      'shadow',
      'nacht',
      'night',
      'winter',
      'schnee',
      'snow',
      'eis',
      'ice',
      'luft',
      'wetter',
      'weather',
      'aussenaufnahme',
    ],
  },
  {
    id: 'places',
    label: 'Orte & Architektur',
    icon: Building2,
    keywords: [
      'architektur',
      'architecture',
      'gebäude',
      'building',
      'haus',
      'home',
      'bauwerk',
      'stadt',
      'city',
      'straße',
      'street',
      'brücke',
      'bridge',
      'turm',
      'tower',
      'kirche',
      'church',
      'museum',
      'innenraum',
      'interior',
      'fenster',
      'window',
      'tür',
      'door',
      'park',
      'dorf',
      'village',
      'fabrik',
      'industrie',
      'factory',
      'festung',
      'balkon',
      'parkplatz',
      'eingang',
      'platz',
      'ort',
      'place',
    ],
  },
  {
    id: 'art',
    label: 'Kunst & Kultur',
    icon: Brush,
    keywords: [
      'kunst',
      'art',
      'malen',
      'painting',
      'gemälde',
      'illustration',
      'zeichnung',
      'drawing',
      'skulptur',
      'sculpture',
      'design',
      'musik',
      'music',
      'kultur',
      'culture',
      'historisch',
      'history',
      'antik',
      'vintage',
    ],
  },
  {
    id: 'composition',
    label: 'Bildstil & Perspektive',
    icon: Camera,
    keywords: [
      'nahaufnahme',
      'closeup',
      'makro',
      'macro',
      'detail',
      'blick',
      'perspektive',
      'stillleben',
      'szene',
      'silhouette',
      'silhouetten',
      'formation',
      'dynamik',
      'gross',
      'large',
    ],
  },
  {
    id: 'technologyMedia',
    label: 'Technik & Medien',
    icon: Cpu,
    keywords: [
      'technik',
      'technology',
      'computer',
      'digital',
      'elektronik',
      'electronic',
      'smartphone',
      'phone',
      'telefon',
      'kamera',
      'camera',
      'foto',
      'photo',
      'video',
      'film',
      'screen',
      'bildschirm',
      'maschine',
      'machine',
      'robot',
      'ki',
      'ai',
    ],
  },
  {
    id: 'scienceSpace',
    label: 'Wissenschaft & Raumfahrt',
    icon: Rocket,
    keywords: [
      'wissenschaft',
      'science',
      'forschung',
      'research',
      'raumfahrt',
      'spaceflight',
      'raumstation',
      'weltraum',
      'space',
      'schwerelosigkeit',
      'astronaut',
      'astronautin',
    ],
  },
  {
    id: 'transportTravel',
    label: 'Verkehr & Reisen',
    icon: Car,
    keywords: [
      'verkehr',
      'transport',
      'reise',
      'travel',
      'fahrzeug',
      'vehicle',
      'auto',
      'car',
      'bus',
      'bahn',
      'zug',
      'train',
      'tram',
      'rad',
      'bike',
      'fahrrad',
      'flugzeug',
      'plane',
      'boot',
      'boat',
      'schiff',
      'ship',
      'hafen',
      'harbor',
      'straße',
      'road',
    ],
  },
  {
    id: 'activities',
    label: 'Aktivitäten',
    icon: Activity,
    keywords: [
      'aktivität',
      'activity',
      'sport',
      'spiel',
      'game',
      'spielen',
      'bewegung',
      'motion',
      'tanz',
      'dance',
      'arbeit',
      'work',
      'freizeit',
      'hobby',
      'feier',
      'party',
      'festival',
      'event',
      'urlaub',
      'vacation',
      'feierlich',
    ],
  },
  {
    id: 'food',
    label: 'Essen & Alltag',
    icon: Utensils,
    keywords: [
      'essen',
      'food',
      'gericht',
      'meal',
      'obst',
      'fruit',
      'gemüse',
      'vegetable',
      'paprika',
      'lebensmittel',
      'frisch',
      'kaffee',
      'coffee',
      'tee',
      'tea',
      'küche',
      'kitchen',
      'tisch',
      'table',
      'getränk',
      'drink',
      'alltag',
      'daily',
    ],
  },
  {
    id: 'colorMood',
    label: 'Farben & Stimmung',
    icon: Palette,
    keywords: [
      'farbe',
      'color',
      'grün',
      'green',
      'blau',
      'blue',
      'rot',
      'red',
      'gelb',
      'yellow',
      'grau',
      'gray',
      'braun',
      'brown',
      'lila',
      'purple',
      'gold',
      'weiß',
      'white',
      'schwarzweiß',
      'sepia',
      'retro',
      'schwarz',
      'black',
      'dunkel',
      'dark',
      'hell',
      'light',
      'bunt',
      'colorful',
      'warm',
      'kalt',
      'cold',
      'stimmung',
      'mood',
      'ruhig',
      'calm',
      'dramatisch',
      'dramatic',
      'lebendig',
      'luxus',
    ],
  },
  {
    id: 'fashion',
    label: 'Mode & Kleidung',
    icon: Shirt,
    keywords: [
      'mode',
      'fashion',
      'kleidung',
      'clothing',
      'outfit',
      'jumpsuit',
      'overall',
      'anzug',
      'suit',
      'kleid',
      'dress',
      'rock',
      'skirt',
      'hose',
      'pants',
      'jeans',
      'hemd',
      'shirt',
      'tshirt',
      't-shirt',
      'pullover',
      'sweater',
      'mantel',
      'coat',
      'jacke',
      'lederjacke',
      'schuh',
      'schuhe',
      'shoe',
      'sneaker',
      'hut',
      'hat',
      'mütze',
      'cap',
      'accessoire',
      'accessory',
      'schmuck',
      'jewelry',
    ],
  },
  {
    id: 'textSigns',
    label: 'Text & Zeichen',
    icon: Type,
    keywords: [
      'text',
      'schrift',
      'zeichen',
      'symbol',
      'schild',
      'beschilderung',
      'hinweißchild',
      'verkehrsschild',
      'information',
      'nummer',
      'zahl',
      'typografie',
      'logo',
    ],
  },
  {
    id: 'materials',
    label: 'Materialien & Texturen',
    icon: Shapes,
    keywords: [
      'material',
      'metall',
      'metal',
      'holz',
      'wood',
      'stein',
      'stone',
      'glas',
      'glass',
      'samt',
      'stoff',
      'fabric',
      'leder',
      'leather',
      'struktur',
      'textur',
      'texture',
      'muster',
      'pattern',
      'keramik',
      'gefäß',
    ],
  },
  {
    id: 'objects',
    label: 'Objekte & Formen',
    icon: Shapes,
    keywords: [
      'objekt',
      'object',
      'ding',
      'item',
      'form',
      'shape',
      'werkzeug',
      'tool',
      'möbel',
      'furniture',
      'stuhl',
      'chair',
      'sofa',
      'lampe',
      'lamp',
      'uhr',
      'clock',
      'krug',
      'vase',
      'schmuck',
      'tasche',
      'bag',
    ],
  },
  {
    id: 'themes',
    label: 'Themen & Motive',
    icon: Tags,
    keywords: [],
  },
  {
    id: 'unresolved',
    label: 'Ungeordnet',
    icon: Tags,
    keywords: [],
  },
]

export function normalizeGermanTagBaseKey(label: string): string {
  return label
    .trim()
    .toLocaleLowerCase('de-DE')
    .replace(/\u00e4/g, 'ae')
    .replace(/\u00f6/g, 'oe')
    .replace(/\u00fc/g, 'ue')
    .replace(/\u00df/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '')
}

export function normalizeGermanTagConceptKey(label: string): string {
  const baseKey = normalizeGermanTagBaseKey(label)
  let conceptKey = baseKey.replace(/aeu/g, 'au')

  if (conceptKey.length > 4 && conceptKey.endsWith('en')) {
    conceptKey = conceptKey.slice(0, -2)
  } else if (conceptKey.length > 4 && conceptKey.endsWith('e')) {
    conceptKey = conceptKey.slice(0, -1)
  } else if (conceptKey.length > 4 && conceptKey.endsWith('s')) {
    conceptKey = conceptKey.slice(0, -1)
  }

  return conceptKey
}

export function getGalleryTagCategoryId(
  label: string,
  catalog?: Pick<TagCategoryCatalog, 'assignments' | 'categories'>
): GalleryTagCategoryId {
  const resolution = resolveTagCategory(label, catalog)
  return resolution.status === 'resolved' ? resolution.categoryId : 'unresolved'
}

export function getCanonicalTagOption(options: GalleryTagFilterOption[]): GalleryTagFilterOption {
  return [...options].sort((a, b) => {
    const lengthDelta = normalizeGermanTagBaseKey(a.label).length - normalizeGermanTagBaseKey(b.label).length
    if (lengthDelta !== 0) return lengthDelta

    const aHasNativeGermanCharacter = /[\u00e4\u00f6\u00fc\u00df]/i.test(a.label)
    const bHasNativeGermanCharacter = /[\u00e4\u00f6\u00fc\u00df]/i.test(b.label)
    if (aHasNativeGermanCharacter !== bHasNativeGermanCharacter) return aHasNativeGermanCharacter ? -1 : 1

    return b.count - a.count || a.label.localeCompare(b.label, 'de')
  })[0]
}

export function countUniqueTaggedEntries(options: GalleryTagFilterOption[]): number {
  const entryIds = new Set(options.flatMap((option) => option.entryIds ?? []))
  if (entryIds.size > 0) return entryIds.size

  return options.reduce((sum, option) => sum + option.count, 0)
}

export function getDuplicateGroups(tagOptions: GalleryTagFilterOption[]): GalleryTagDuplicateGroup[] {
  const groups = new Map<string, GalleryTagFilterOption[]>()

  for (const option of tagOptions) {
    const key = normalizeGermanTagConceptKey(option.label)
    if (!key) continue

    const current = groups.get(key)
    if (current) {
      current.push(option)
    } else {
      groups.set(key, [option])
    }
  }

  return Array.from(groups.entries())
    .flatMap(([id, options]) => {
      if (options.length < 2) return []

      const canonicalOption = getCanonicalTagOption(options)
      const sortedOptions = [
        canonicalOption,
        ...options
          .filter((option) => option.label !== canonicalOption.label)
          .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'de')),
      ]
      const sourceLabels = sortedOptions
        .filter((option) => option.label !== canonicalOption.label)
        .map((option) => option.label)
      if (sourceLabels.length === 0) return []

      return [{
        id,
        canonicalLabel: canonicalOption.label,
        sourceLabel: sourceLabels[0],
        sourceLabels,
        options: sortedOptions,
        totalCount: countUniqueTaggedEntries(sortedOptions),
      }]
    })
    .sort((a, b) => b.totalCount - a.totalCount || a.canonicalLabel.localeCompare(b.canonicalLabel, 'de'))
}

function getTagUsageCount(option: GalleryTagFilterOption): number {
  return option.entryIds?.length ?? option.count
}

function sortTagOptions(options: GalleryTagFilterOption[], sortMode: TagManagerSortMode): GalleryTagFilterOption[] {
  return [...options].sort((a, b) => {
    switch (sortMode) {
      case 'alpha-asc':
        return a.label.localeCompare(b.label, 'de') || getTagUsageCount(b) - getTagUsageCount(a)
      case 'alpha-desc':
        return b.label.localeCompare(a.label, 'de') || getTagUsageCount(b) - getTagUsageCount(a)
      case 'frequency':
      default:
        return getTagUsageCount(b) - getTagUsageCount(a) || a.label.localeCompare(b.label, 'de')
    }
  })
}

function getNextSortMode(sortMode: TagManagerSortMode): TagManagerSortMode {
  if (sortMode === 'frequency') return 'alpha-asc'
  if (sortMode === 'alpha-asc') return 'alpha-desc'
  return 'frequency'
}

function formatTagCount(count: number): string {
  return `${count} ${count === 1 ? 'Motiv' : 'Motive'}`
}

function getTagManagerErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Aktion konnte nicht abgeschlossen werden.'
}

export function groupTagOptionsByCategory(
  options: GalleryTagFilterOption[],
  catalog?: Pick<TagCategoryCatalog, 'assignments' | 'categories'>
): GalleryTagCategoryGroup[] {
  const groupedOptions = new Map<GalleryTagCategoryId, GalleryTagFilterOption[]>()

  for (const option of options) {
    const categoryId = getGalleryTagCategoryId(option.label, catalog)
    const group = groupedOptions.get(categoryId)
    if (group) group.push(option)
    else groupedOptions.set(categoryId, [option])
  }

  const catalogCategories = catalog?.categories ?? []
  const definitions: GalleryTagCategoryDefinition[] = catalogCategories.length > 0
    ? [
        ...catalogCategories.map((category) => ({
          id: category.id,
          label: category.label,
          icon: TAG_CATEGORY_ICON_MAP[category.iconId] ?? Tags,
          keywords: category.keywords,
        })),
        { id: 'unresolved', label: 'Ungeordnet', icon: Tags, keywords: [] },
      ]
    : TAG_CATEGORY_DEFINITIONS

  return definitions.flatMap((category) => {
    const categoryOptions = groupedOptions.get(category.id) ?? []
    if (categoryOptions.length === 0) return []

    return [{
      category,
      options: categoryOptions,
      totalCount: countUniqueTaggedEntries(categoryOptions),
    }]
  })
}

function createMergeSuggestion(
  group: GalleryTagDuplicateGroup,
  selectedOption: GalleryTagFilterOption | null
): GalleryTagMergeSuggestion {
  return {
    ...group,
    targetLabel: group.canonicalLabel,
    mergeSourceLabels: group.sourceLabels,
    isSelectedTagRelated: selectedOption
      ? group.options.some((option) => option.label === selectedOption.label)
      : false,
  }
}

export default function UploadGalleryTagManagerDialog({
  entries = [],
  tagOptions,
  activeTagFilterKeys,
  isBusy,
  busyOperation = null,
  onRenameTag,
  onRemoveTag,
  onEditEntryTags,
  tagCategoryCatalog,
  tagCategorySuggestions,
  onUpdateTagCategory,
  onClassifyUnknownTags,
  onCreateTagCategory,
  onDeleteTagCategory,
  onApplyTagFilters,
  onClose,
  paletteStyle,
}: UploadGalleryTagManagerDialogProps) {
  const [aiPhaseIndex, setAiPhaseIndex] = useState(0)
  const isClassifyingUnknownTags = busyOperation === 'ai-classification'

  useEffect(() => {
    if (!isClassifyingUnknownTags) {
      setAiPhaseIndex(0)
      return
    }

    const phaseTimers = [
      window.setTimeout(() => setAiPhaseIndex(1), 1200),
      window.setTimeout(() => setAiPhaseIndex(2), 4200),
    ]
    return () => phaseTimers.forEach((timer) => window.clearTimeout(timer))
  }, [isClassifyingUnknownTags])
  const [searchQuery, setSearchQuery] = useState('')
  const [sortMode, setSortMode] = useState<TagManagerSortMode>('alpha-asc')
  const [selectedTagKey, setSelectedTagKey] = useState<string | null>(null)
  const [targetLabel, setTargetLabel] = useState('')
  const [manualTagLabel, setManualTagLabel] = useState('')
  const [newCategoryLabel, setNewCategoryLabel] = useState('')
  const [newCategoryIconId, setNewCategoryIconId] = useState<TagCategoryIconId>('tags')
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [isMobileDetailOpen, setIsMobileDetailOpen] = useState(false)
  const [checkedTagKeys, setCheckedTagKeys] = useState<Set<string>>(() => new Set(activeTagFilterKeys))
  const [categoryId, setCategoryId] = useState('')
  const [creating, setCreating] = useState(false)
  const [editor, setEditor] = useState<'rename' | 'merge' | 'more' | null>(null)
  const createButton = useRef<HTMLButtonElement>(null)
  const totalTaggedEntries = useMemo(() => countUniqueTaggedEntries(tagOptions), [tagOptions])
  const imageMap = useMemo(() => new Map(entries.map(entry => [entry.id, entry])), [entries])
  const queryKey = normalizeGermanTagBaseKey(searchQuery)
  const groups = useMemo(() => {
    const result = groupTagOptionsByCategory(tagOptions, tagCategoryCatalog)
    for (const category of tagCategoryCatalog.categories) {
      if (category.source === 'manual' && !result.some(group => group.category.id === category.id)) {
        result.push({ category: { ...category, icon: TAG_CATEGORY_ICON_MAP[category.iconId] ?? Tags }, options: [], totalCount: 0 })
      }
    }
    return result.map(group => {
      if (!queryKey || normalizeGermanTagBaseKey(group.category.label).includes(queryKey)) return group
      const options = group.options.filter(option => normalizeGermanTagBaseKey(option.label).includes(queryKey))
      return { ...group, options }
    }).filter(group => !queryKey || group.options.length || normalizeGermanTagBaseKey(group.category.label).includes(queryKey))
  }, [tagOptions, tagCategoryCatalog, queryKey])
  const activeGroup = groups.find(group => group.category.id === categoryId)
    ?? (queryKey && groups.length === 1 && !groups[0].options.length ? groups[0] : undefined)
  const emptyCategory = activeGroup?.options.length === 0 ? activeGroup.category : undefined
  const visibleTagOptions = useMemo(() => {
    const options = emptyCategory ? tagOptions : activeGroup?.options ?? groups.flatMap(group => group.options)
    return sortTagOptions(options, sortMode)
  }, [activeGroup, emptyCategory, groups, sortMode, tagOptions])
  const selectedOption = visibleTagOptions.find(option => option.id === selectedTagKey) ?? visibleTagOptions[0]
  const previews = (selectedOption?.entryIds ?? []).map(id => imageMap.get(id))
    .filter((entry): entry is TagImage => Boolean(entry?.sourceImage || entry?.previewImage)).slice(0, 3)
  const selectedTagCount = selectedOption ? getTagUsageCount(selectedOption) : 0
  const selectedTagShare = totalTaggedEntries > 0
    ? Math.round((selectedTagCount / totalTaggedEntries) * 100)
    : 0
  const duplicateGroups = useMemo(() => getDuplicateGroups(tagOptions), [tagOptions])
  const activeMergeSuggestion = useMemo<GalleryTagMergeSuggestion | null>(() => {
    const selectedGroup = selectedOption
      ? duplicateGroups.find((duplicateGroup) =>
        duplicateGroup.options.some((option) => option.label === selectedOption.label)
      )
      : null
    const group = selectedGroup ?? duplicateGroups[0] ?? null
    if (!group) return null

    return createMergeSuggestion(group, selectedOption)
  }, [duplicateGroups, selectedOption])
  const normalizedTarget = targetLabel.replace(/\s+/g, ' ').trim()
  const canRename = Boolean(selectedOption && normalizedTarget && normalizedTarget !== selectedOption.label)
  const selectedEntryIds = useMemo(() => Array.from(new Set(
    tagOptions
      .filter((option) => checkedTagKeys.has(option.id))
      .flatMap((option) => option.entryIds ?? [])
  )), [checkedTagKeys, tagOptions])
  const normalizedManualTagLabel = manualTagLabel.replace(/^#+/, '').replace(/\s+/g, ' ').trim()
  const normalizedNewCategoryLabel = newCategoryLabel.replace(/\s+/g, ' ').trim()
  const existingCategory = tagCategoryCatalog.categories.find(category =>
    categoryNameKey(category.label) === categoryNameKey(normalizedNewCategoryLabel))
  const unresolvedTagLabels = useMemo(
    () => tagOptions
      .filter((option) => resolveTagCategory(option.label, tagCategoryCatalog).status === 'unresolved')
      .map((option) => option.label),
    [tagCategoryCatalog, tagOptions]
  )
  const selectedCategoryResolution: TagCategoryResolution = selectedOption
    ? resolveTagCategory(selectedOption.label, tagCategoryCatalog)
    : { status: 'unresolved' }
  const selectedCategoryId = selectedCategoryResolution.status === 'resolved'
    ? selectedCategoryResolution.categoryId
    : ''

  useEffect(() => {
    if (!feedbackMessage) return undefined

    const timeoutId = window.setTimeout(() => setFeedbackMessage(null), TAG_MANAGER_FEEDBACK_MS)
    return () => window.clearTimeout(timeoutId)
  }, [feedbackMessage])

  useEffect(() => {
    const availableTagKeys = new Set(tagOptions.map((option) => option.id))
    setCheckedTagKeys((current) => {
      const nextKeys = Array.from(current).filter((key) => availableTagKeys.has(key))
      if (nextKeys.length === current.size) return current

      return new Set(nextKeys)
    })
  }, [tagOptions])

  useEffect(() => {
    setSelectedTagKey(selectedOption?.id ?? null)
    setTargetLabel(selectedOption?.label ?? '')
    setConfirmingRemove(false)
    setEditor(null)
    if (!selectedOption?.id) setIsMobileDetailOpen(false)
  }, [selectedOption?.id, selectedOption?.label])

  const currentCategory = tagCategoryCatalog.categories.find(category => category.id === selectedCategoryId)
  const sameCategory = existingCategory?.id === selectedCategoryId
  const CurrentIcon = currentCategory ? TAG_CATEGORY_ICON_MAP[currentCategory.iconId] ?? Tags : Tags
  const TargetIcon = TAG_CATEGORY_ICON_MAP[existingCategory?.iconId ?? newCategoryIconId] ?? Tags

  const closeCreate = () => {
    setCreating(false)
    setNewCategoryLabel('')
    setNewCategoryIconId('tags')
    requestAnimationFrame(() => createButton.current?.focus())
  }

  const selectTag = (option: GalleryTagFilterOption) => {
    setSelectedTagKey(option.id)
    setTargetLabel(option.label)
    setConfirmingRemove(false)
    setIsMobileDetailOpen(true)
  }

  const toggleTagFilter = (option: GalleryTagFilterOption, checked: boolean) => {
    setCheckedTagKeys((current) => {
      const nextKeys = new Set(current)
      if (checked) {
        nextKeys.add(option.id)
      } else {
        nextKeys.delete(option.id)
      }

      return nextKeys
    })
  }


  const handleApplyTagFilters = () => {
    onApplyTagFilters(Array.from(checkedTagKeys))
  }

  const handleResetTagFilters = () => {
    setCheckedTagKeys(new Set())
  }

  const handleRename = async () => {
    if (!selectedOption || !canRename) return

    const sourceLabel = selectedOption.label
    await onRenameTag(sourceLabel, normalizedTarget)
    setFeedbackMessage(`#${sourceLabel} wurde in #${normalizedTarget} umbenannt.`)
    setSelectedTagKey(normalizedTarget.toLocaleLowerCase('de-DE'))
    setTargetLabel(normalizedTarget)
    setConfirmingRemove(false)
  }

  const handleRemove = async () => {
    if (!selectedOption) return

    const removedLabel = selectedOption.label
    await onRemoveTag(removedLabel)
    setFeedbackMessage(`#${removedLabel} wurde entfernt.`)
    setConfirmingRemove(false)

    const nextOption = visibleTagOptions.find((option) => option.id !== selectedOption.id)
      ?? tagOptions.find((option) => option.id !== selectedOption.id)
      ?? null
    setSelectedTagKey(nextOption?.id ?? null)
    setTargetLabel(nextOption?.label ?? '')
    setIsMobileDetailOpen(Boolean(nextOption))
  }

  const handleMergeSimilar = async () => {
    if (!activeMergeSuggestion) return

    for (const source of activeMergeSuggestion.mergeSourceLabels) {
      await onRenameTag(source, activeMergeSuggestion.targetLabel)
    }

    setFeedbackMessage(
      `${activeMergeSuggestion.mergeSourceLabels.length} ${activeMergeSuggestion.mergeSourceLabels.length === 1 ? 'Tag' : 'Tags'} wurden zu #${activeMergeSuggestion.targetLabel} zusammengeführt.`
    )
    setSelectedTagKey(activeMergeSuggestion.targetLabel.toLocaleLowerCase('de-DE'))
    setTargetLabel(activeMergeSuggestion.targetLabel)
    setConfirmingRemove(false)
  }

  const handleAddManualTag = async () => {
    if (!normalizedManualTagLabel || selectedEntryIds.length === 0) return
    await onEditEntryTags(selectedEntryIds, [normalizedManualTagLabel], [])
    setFeedbackMessage(`#${normalizedManualTagLabel} wurde ${formatTagCount(selectedEntryIds.length)} hinzugefügt.`)
    setManualTagLabel('')
  }

  const handleCategoryChange = async (categoryId: string) => {
    if (!selectedOption) return
    try {
      await onUpdateTagCategory([selectedOption.label], categoryId || null)
      if (emptyCategory && categoryId) {
        setCategoryId(categoryId)
        setSearchQuery('')
      }
    } catch (error) {
      setFeedbackMessage(`Zuordnung fehlgeschlagen: ${getTagManagerErrorMessage(error)}`)
      return
    }
    setFeedbackMessage(
      categoryId
        ? `#${selectedOption.label} wurde manuell eingeordnet.`
        : `Manuelle Kategorie für #${selectedOption.label} wurde entfernt.`
    )
  }

  const handleCreateCategory = async () => {
    if (!selectedOption || !normalizedNewCategoryLabel || sameCategory || isBusy) return
    const labels = [selectedOption.label]
    try {
      let id = existingCategory?.id
      if (id) {
        await onUpdateTagCategory(labels, id)
      } else {
        const createdId = await onCreateTagCategory(normalizedNewCategoryLabel, newCategoryIconId, labels)
        if (!createdId) throw new Error('Kategorie nicht gefunden.')
        id = createdId
      }
      setCategoryId(id)
      setSelectedTagKey(selectedOption.id)
      setSearchQuery('')
      setFeedbackMessage(`#${selectedOption.label} wurde „${existingCategory?.label ?? normalizedNewCategoryLabel}“ zugeordnet.`)
      closeCreate()
    } catch (error) {
      setFeedbackMessage(`Zuordnung fehlgeschlagen: ${getTagManagerErrorMessage(error)}`)
    }
  }

  const handleClassifyUnknownTags = async () => {
    try {
      const batchLabels = unresolvedTagLabels.slice(0, TAG_CATEGORY_AI_BATCH_LIMIT)
      await onClassifyUnknownTags(batchLabels)
      setFeedbackMessage(`${batchLabels.length} unbekannte Tags wurden mit der KI-Kategorisierung abgeglichen.`)
    } catch (error) {
      setFeedbackMessage(`KI-Kategorisierung nicht verfügbar: ${getTagManagerErrorMessage(error)}`)
    }
  }

  const handleConfirmSuggestion = async (suggestion: TagCategorySuggestion) => {
    try {
      await onCreateTagCategory(suggestion.label, suggestion.iconId, suggestion.matchingTags)
      setFeedbackMessage(`Kategorie ${suggestion.label} wurde bestätigt.`)
    } catch (error) {
      setFeedbackMessage(`Vorschlag konnte nicht bestätigt werden: ${getTagManagerErrorMessage(error)}`)
    }
  }

  return (
    <AnimatedDialog
      overlayClassName="gallery-tag-manager-overlay"
      dialogClassName={creating ? 'gallery-tag-manager-dialog is-creating' : 'gallery-tag-manager-dialog'}
      titleId="gallery-tag-manager-title"
      descriptionId="gallery-tag-manager-description"
      onClose={isBusy ? undefined : creating ? closeCreate : onClose}
      closeOnEscape={!isBusy}
      trapFocus
      restoreFocus
      lockScroll
      overlayStyle={paletteStyle}
    >
      <header className="tag-heading">
        <h3 id="gallery-tag-manager-title"><Tags /> Tags verwalten</h3>
        <span id="gallery-tag-manager-description">{tagOptions.length} {tagOptions.length === 1 ? 'Tag' : 'Tags'} · {formatTagCount(totalTaggedEntries)}</span>
        <button type="button" onClick={onClose} disabled={isBusy} aria-label="Schließen"><X /></button>
      </header>
      <div className="gallery-tag-manager-search">
        <Search aria-hidden="true" />
        <label
          className="gallery-tag-manager-search-field"
          data-app-tooltip={creating ? 'Suche nach dem Speichern oder Abbrechen wieder verfügbar.' : 'Tags nach Name oder Kategorie durchsuchen.'}
          data-app-tooltip-align="start"
        >
          <input
            aria-label="Tags durchsuchen"
            value={searchQuery}
            onChange={(event) => { setSearchQuery(event.target.value); setCategoryId(''); setIsMobileDetailOpen(false) }}
            placeholder="Tags durchsuchen..."
            readOnly={creating}
            disabled={(isBusy && !isClassifyingUnknownTags) || tagOptions.length === 0}
          />
        </label>
        {!creating && (
          <AnimatedButton
            className="secondary"
            onClick={() => {
              void handleClassifyUnknownTags()
            }}
            disabled={isBusy || unresolvedTagLabels.length === 0}
            data-app-tooltip={`Bis zu ${TAG_CATEGORY_AI_BATCH_LIMIT} unbekannte Tags pro Durchlauf zuordnen.`}
            busy={isClassifyingUnknownTags}
            busyLabel={`KI analysiert ${Math.min(unresolvedTagLabels.length, TAG_CATEGORY_AI_BATCH_LIMIT)} Tags ...`}
          >
            <Sparkles /> Unbekannte mit KI sortieren ({unresolvedTagLabels.length})
          </AnimatedButton>
        )}
      </div>

      {isClassifyingUnknownTags ? (
        <AsyncStatusPanel
          className="gallery-tag-manager-ai-status"
          floating
          title={`KI sortiert ${Math.min(unresolvedTagLabels.length, TAG_CATEGORY_AI_BATCH_LIMIT)} unbekannte Tags`}
          phase={[
            'Anfrage wird vorbereitet.',
            'Die KI ordnet Begriffe passenden Kategorien zu.',
            'Ergebnisse werden geprüft und lokal gespeichert.',
          ][aiPhaseIndex]}
          detail="Bereits geöffnete Kategorien und die Suche bleiben nutzbar."
          longWaitDetail="Die KI arbeitet noch. Bei vielen oder seltenen Begriffen kann die Zuordnung etwas länger dauern."
        />
      ) : null}

      {!creating && tagCategorySuggestions.length > 0 ? (
        <div className="gallery-tag-manager-suggestions">
          <span className="saved-games-kicker">Neue Kategorien vorgeschlagen</span>
          {tagCategorySuggestions.map((suggestion) => (
            <div key={suggestion.temporaryId}>
              <span>
                <strong>{suggestion.label}</strong>
                <small>{suggestion.matchingTags.map((tag) => `#${tag}`).join(', ')}</small>
              </span>
              <p>{suggestion.reason}</p>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  void handleConfirmSuggestion(suggestion)
                }}
                disabled={isBusy}
              >
                Kategorie bestätigen
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <div className={`gallery-tag-manager-body${isMobileDetailOpen ? ' is-detail-open' : ''}`}>
        <nav className="tag-nav" aria-label="Kategorien">
          <h4>Kategorien</h4>
          <div className="tag-categories">
            <button disabled={creating} aria-pressed={!activeGroup} onClick={() => setCategoryId('')}><Tags /> Alle Tags</button>
            {groups.map(({ category, options }) => {
              const Icon = category.icon
              const count = options.filter(option => checkedTagKeys.has(option.id)).length
              return (
                <button disabled={creating} key={category.id} aria-pressed={category.id === activeGroup?.category.id} onClick={() => setCategoryId(category.id)}>
                  <Icon /> {category.label} {!creating && count > 0 && <small aria-label={`${count} ausgewählt`}>{count}</small>}
                </button>
              )
            })}
          </div>

        </nav>
        <section className="tag-results" aria-label="Tag-Liste">
          <div>
            <h4>{activeGroup?.category.label ?? 'Alle Tags'}</h4>
            <button
              type="button"
              className="secondary gallery-tag-manager-sort-button"
              onClick={() => setSortMode((current) => getNextSortMode(current))}
              disabled={(isBusy && !isClassifyingUnknownTags) || tagOptions.length === 0}
              aria-label={`Sortierung wechseln, aktuell ${SORT_MODE_LABELS[sortMode]}`}
              data-app-tooltip={`Sortierung wechseln. Aktuell: ${SORT_MODE_LABELS[sortMode]}.`}
              data-app-tooltip-position="top"
            >
              <ArrowUpDown /> {SORT_MODE_LABELS[sortMode]}
            </button>
          </div>
          {emptyCategory && tagOptions.length > 0 && (
            <p className="tag-empty-hint">Noch keine Tags zugeordnet. Wähle einen Tag aus der Galerie, um seine Motive zu übernehmen.</p>
          )}
          <div className="tag-rows" key={categoryId + queryKey}>
            {visibleTagOptions.map(option => {
              const image = imageMap.get(option.entryIds?.[0] ?? '')
              return (
                <div key={option.id} className={selectedOption?.id === option.id ? 'is-active' : ''}>
                  <label>
                    <input type="checkbox" checked={checkedTagKeys.has(option.id)}
                      onChange={(event) => toggleTagFilter(option, event.target.checked)} disabled={isBusy}
                      aria-label={`#${option.label} für Galerie-Filter auswählen`} />
                  </label>
                  <button type="button" onClick={() => selectTag(option)} disabled={isBusy || creating}
                    aria-current={selectedOption?.id === option.id}>
                    {image?.previewImage && <img loading="lazy" src={image.previewImage} alt="" />}
                    <span>#{option.label}</span>
                    <small>{getTagUsageCount(option)}</small>
                  </button>
                </div>
              )
            })}
            {!visibleTagOptions.length && <p role="status">{tagOptions.length
              ? 'Keine passenden Tags.' : 'Noch keine Tags in der Galerie.'}</p>}
          </div>
        </section>
        <section className="gallery-tag-manager-detail" aria-label="Tag-Details">
          <button
            type="button"
            className="secondary gallery-tag-manager-back-button"
            onClick={creating ? closeCreate : () => setIsMobileDetailOpen(false)}
            disabled={isBusy}
            data-app-tooltip="Auf kleinen Bildschirmen zur Tag-Liste zurückkehren."
            data-app-tooltip-position="top"
          >
            {creating ? 'Zurück zum Tag' : 'Zur Tag-Liste'}
          </button>

          {selectedOption ? (
            <>
              <div className="tag-heading">
                <h4>#{selectedOption.label}</h4>
                <span>{formatTagCount(selectedTagCount)} · {selectedTagShare}%</span>
              </div>
              {!editor && <TagPreview key={selectedOption.id} images={previews} />}
              {creating ? (
                <form className="tag-create" onSubmit={event => {
                  event.preventDefault()
                  void handleCreateCategory()
                }}>
                  <h4>Neue Kategorie für #{selectedOption.label}</h4>
                  <label htmlFor="tag-category-name">Name</label>
                  <div className="tag-name">
                    <input id="tag-category-name" autoFocus maxLength={60} disabled={isBusy}
                      value={newCategoryLabel} onChange={event => setNewCategoryLabel(event.target.value)}
                      placeholder="Kategoriename…" />
                    <label>
                      <TargetIcon aria-hidden="true" />
                      <select aria-label="Symbol der Kategorie" value={existingCategory?.iconId ?? newCategoryIconId}
                        disabled={isBusy || Boolean(existingCategory)}
                        onChange={event => setNewCategoryIconId(event.target.value as TagCategoryIconId)}>
                        {TAG_CATEGORY_ICON_OPTIONS.map(option => (
                          <option key={option.id} value={option.id}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="tag-change" aria-live="polite">
                    <span><CurrentIcon />{currentCategory?.label ?? 'Ungeordnet'}</span>
                    <ArrowRight />
                    <span><TargetIcon />{existingCategory?.label ?? (normalizedNewCategoryLabel || 'Neue Kategorie')}</span>
                  </div>
                  <p>{sameCategory
                    ? `#${selectedOption.label} ist bereits dieser Kategorie zugeordnet.`
                    : `${existingCategory ? 'Diese Kategorie existiert bereits. ' : ''}Nur #${selectedOption.label} wechselt die Kategorie. ${selectedTagCount === 1 ? 'Das Motiv bleibt' : 'Die ' + selectedTagCount + ' Motive bleiben'} unverändert.`}</p>
                  <div className="tag-create-actions">
                    <button type="button" disabled={isBusy} onClick={closeCreate}>Abbrechen</button>
                    <button type="submit" className="gallery-tag-manager-apply-filter"
                      disabled={isBusy || !normalizedNewCategoryLabel || sameCategory}>
                      {isBusy ? 'Speichert …' : existingCategory ? 'Zuordnen' : 'Anlegen und zuordnen'}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="gallery-tag-manager-category-editor">
                    <label>
                      <span>Kategorie</span>
                      <select
                        value={selectedCategoryId}
                        onChange={(event) => {
                          void handleCategoryChange(event.target.value)
                        }}
                        disabled={isBusy}
                      >
                        <option value="">Ungeordnet</option>
                        {tagCategoryCatalog.categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="button" className="tag-new" ref={createButton} disabled={isBusy}
                      onClick={() => {
                        setEditor(null)
                        setFeedbackMessage(null)
                        setCreating(true)
                        setIsMobileDetailOpen(true)
                      }}>
                      <Plus /> Neue Kategorie für #{selectedOption.label}
                    </button>
                    <small>
                      Quelle: {
                        selectedCategoryResolution.status === 'unresolved'
                          ? 'noch nicht zugeordnet'
                          : selectedCategoryResolution.source === 'manual'
                            ? 'manuell bestätigt'
                            : selectedCategoryResolution.source === 'ai'
                              ? 'gelernter Cache'
                              : 'statische Taxonomie'
                      }
                    </small>
                  </div>

                  {emptyCategory && (
                    <button className="gallery-tag-manager-apply-filter" disabled={isBusy}
                      onClick={() => void handleCategoryChange(emptyCategory.id)}>
                      #{selectedOption.label} „{emptyCategory.label}“ zuordnen
                    </button>
                  )}
                  <div className="tag-tools">
                    <button aria-expanded={editor === 'rename'} onClick={() => setEditor(editor === 'rename' ? null : 'rename')}>Umbenennen</button>
                    <button aria-expanded={editor === 'merge'} onClick={() => {
                      setTargetLabel(selectedOption.label)
                      setEditor(editor === 'merge' ? null : 'merge')
                    }}>Zusammenführen</button>
                    <button aria-expanded={editor === 'more'} aria-label="Weitere Aktionen" onClick={() => {
                      setConfirmingRemove(false)
                      setEditor(editor === 'more' ? null : 'more')
                    }}>•••</button>
                  </div>
                  {editor === 'merge' && activeMergeSuggestion && (
                    <div className="gallery-tag-manager-detail-similar">
                      <span className="saved-games-kicker">Ähnliche Tags</span>
                      <strong>
                        Zu #{activeMergeSuggestion.targetLabel} zusammenführen
                      </strong>
                      <p>
                        {activeMergeSuggestion.isSelectedTagRelated
                          ? 'Diese Varianten gehören zum ausgewählten Tag.'
                          : 'Nächster gefundener Vorschlag in deiner Tagliste.'}
                      </p>
                      <div>
                        {activeMergeSuggestion.mergeSourceLabels.map((source) => (
                          <span key={source}>#{source}</span>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          void handleMergeSimilar()
                        }}
                        disabled={isBusy}
                        data-app-tooltip="Ähnliche Tag-Varianten zu einem Tag zusammenführen."
                        data-app-tooltip-position="top"
                      >
                        Zusammenführen
                      </button>
                    </div>
                  )}
                  {(editor === 'rename' || editor === 'merge') && (
                    <div className="tag-edit">
                      <label
                        className="gallery-tag-manager-detail-field"
                        data-app-tooltip="Tag umbenennen oder mehrere Varianten auf denselben Namen setzen."
                        data-app-tooltip-align="start"
                      >
                        <span>{editor === 'merge' ? 'Name des Ziel-Tags' : 'Neuer Name'}</span>
                        {editor === 'merge' ? (
                          <select value={targetLabel} disabled={isBusy} onChange={event => setTargetLabel(event.target.value)}>
                            <option value={selectedOption.label}>Tag auswählen</option>
                            {tagOptions.filter(option => option.id !== selectedOption.id).map(option => (
                              <option key={option.id} value={option.label}>#{option.label}</option>
                            ))}
                          </select>
                        ) : <input
                          value={targetLabel}
                          onChange={(event) => {
                            setTargetLabel(event.target.value)
                            setConfirmingRemove(false)
                          }}
                          disabled={isBusy}
                          maxLength={40}
                        />}
                      </label>
                      <AnimatedButton
                        onClick={() => {
                          void handleRename()
                        }}
                        disabled={!canRename || isClassifyingUnknownTags}
                        busy={isBusy && !isClassifyingUnknownTags}
                        busyLabel="Speichert ..."
                        data-app-tooltip="Ausgewählten Tag auf den neuen Namen umbenennen."
                        data-app-tooltip-position="top"
                      >
                        {editor === 'merge' ? 'Mit Ziel zusammenführen' : 'Umbenennen'}
                      </AnimatedButton>
                    </div>
                  )}
                  {editor === 'more' && (
                    <>
                      {selectedCategoryResolution.status === 'resolved'
                        && selectedCategoryResolution.source !== 'static' ? (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => {
                              void handleCategoryChange('')
                            }}
                            disabled={isBusy}
                          >
                            Manuelle Zuordnung entfernen
                          </button>
                        ) : null}
                      {selectedCategoryResolution.status === 'resolved'
                        && tagCategoryCatalog.categories.find((category) => category.id === selectedCategoryId)?.source === 'manual' ? (
                          <button
                            type="button"
                            className="danger"
                            onClick={() => {
                              void onDeleteTagCategory(selectedCategoryId)
                            }}
                            disabled={isBusy}
                          >
                            Eigene Kategorie löschen
                          </button>
                        ) : null}
                      {confirmingRemove ? (
                        <div className="gallery-tag-manager-confirm-remove" role="alert">
                          <strong>#{selectedOption.label} entfernen?</strong>
                          <p>Der Tag wird aus {formatTagCount(selectedTagCount)} entfernt.</p>
                          <div>
                            <button
                              type="button"
                              className="danger"
                              onClick={() => {
                                void handleRemove()
                              }}
                              disabled={isBusy}
                              data-app-tooltip="Tag aus allen betroffenen Galerie-Einträgen entfernen."
                              data-app-tooltip-position="top"
                            >
                              Ja, entfernen
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              onClick={() => setConfirmingRemove(false)}
                              disabled={isBusy}
                              data-app-tooltip="Entfernen abbrechen."
                              data-app-tooltip-position="top"
                            >
                              Abbrechen
                            </button>
                          </div>
                        </div>
                      ) : null}
                        <AnimatedButton
                          className="secondary"
                          onClick={() => setConfirmingRemove(true)}
                          disabled={isBusy}
                          data-app-tooltip="Entfernen bestätigen lassen."
                          data-app-tooltip-position="top"
                        >
                          Entfernen
                        </AnimatedButton>
                      <form
                        className="gallery-tag-manager-manual-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          void handleAddManualTag()
                        }}
                      >
                        <span className="saved-games-kicker">Manueller Batch-Tag</span>
                        <p>
                          Fügt einen eigenen Tag zu den Motiven hinzu, die mit mindestens einem der angehakten Tags versehen sind.
                        </p>
                        <input
                          value={manualTagLabel}
                          onChange={(event) => setManualTagLabel(event.target.value)}
                          placeholder="Eigenen Tag eingeben..."
                          maxLength={40}
                          disabled={isBusy}
                        />
                        <button
                          type="submit"
                          className="secondary"
                          disabled={isBusy || !normalizedManualTagLabel || selectedEntryIds.length === 0}
                        >
                          Zu {formatTagCount(selectedEntryIds.length)} hinzufügen
                        </button>
                      </form>
                    </>
                  )}
                </>
              )}
            </>
          ) : (
            <div className="gallery-tag-manager-empty" role="status">
              Kein Tag ausgewählt.
            </div>
          )}
        </section>
      </div>

      {feedbackMessage ? (
        <div className="gallery-tag-manager-feedback" role="status" aria-live="polite">
          {feedbackMessage}
        </div>
      ) : null}

      {!creating && (
        <div className="gallery-tag-manager-actions">
          <div className="tag-chips">
            {tagOptions.filter(option => checkedTagKeys.has(option.id)).map((option, i) => (
              <span key={option.id}>
                {i > 0 && 'UND'}
                <button onClick={() => toggleTagFilter(option, false)} disabled={isBusy}
                  aria-label={`#${option.label} aus Filter entfernen`}>#{option.label} <X /></button>
              </span>
            ))}
          </div>
          <div className="gallery-tag-manager-filter-actions">
            <AnimatedButton
              className="secondary"
              onClick={handleResetTagFilters}
              disabled={isBusy || checkedTagKeys.size === 0}
              data-app-tooltip="Alle im Tag-Manager ausgewählten Tag-Filter entfernen."
              data-app-tooltip-position="top"
            >
              Auswahl zurücksetzen
            </AnimatedButton>
            <AnimatedButton
              className="gallery-tag-manager-apply-filter"
              onClick={handleApplyTagFilters}
              disabled={isBusy}
              data-app-tooltip="Ausgewählte Tags als UND-Filter auf die Galerie anwenden."
              data-app-tooltip-position="top"
            >
              Filter anwenden ({checkedTagKeys.size})
            </AnimatedButton>
          </div>
        </div>
      )}
    </AnimatedDialog>
  )
}
