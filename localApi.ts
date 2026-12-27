import { packGallery } from './src/services/api/galleryTransport.ts'
import { atomicFile, commitSave, dataDir, inDirectory, removeSaveDirectory, replaceDirectory, withStorage } from './server/storage.ts'
import { createHash, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'
import MusicProviderCoordinator from './src/services/music/MusicProviderCoordinator.ts'
import { isMusicStyleId } from './src/services/musicStyles.ts'
import type { MusicProviderId } from './src/services/music/types.ts'
import { categoryNameKey, normalizeTagCategoryKey, uniqueCategoryCatalog } from './src/services/tagCategories/tagCategoryResolver.ts'
import { STATIC_TAG_CATEGORIES } from './src/services/tagCategories/staticTagTaxonomy.ts'
import type {
  ClassifyTagCategoriesResult,
  TagCategoryId,
  TagCategoryIconId,
  TagCategorySuggestion,
  StaticTagCategoryId,
  TagCategoryAssignment,
  TagCategoryCatalog,
  TagCategoryDefinition,
} from './src/services/tagCategories/tagCategoryTypes.ts'

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url))
const gameFile = (name: string) => path.join(dataDir(), name)
const sibling = (name: string) => path.join(path.dirname(dataDir()), name)
const LEGACY_BACKUP_FILE_EXTENSION = '.spbkp'
const COMPRESSED_BACKUP_FILE_EXTENSION = '.spbkp.gz'
const BACKUP_FILE_EXTENSION = COMPRESSED_BACKUP_FILE_EXTENSION
const SAVE_ID_PATTERN = /^[a-zA-Z0-9_-]+$/
const BACKUP_FILE_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*\.spbkp(?:\.gz)?$/
const STATS_EXPORT_FILE_NAME_PATTERN = /^schiebepuzzle-statistik-[a-zA-Z0-9._-]+\.(?:csv|json)$/
const MAX_BODY_SIZE = 40 * 1024 * 1024
const IMAGE_PROXY_MAX_BYTES = 12 * 1024 * 1024
const IMAGE_PROXY_ALLOWED_HOSTS = new Set([
  'images.unsplash.com',
  'live.staticflickr.com',
  'openaccess-cdn.clevelandart.org',
])
const IMAGE_PROXY_ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])
const MAX_SAVED_GAMES = 30
const MAX_BACKUP_FILES = 3
const BACKUP_FORMAT_VERSION = 4
const RECENT_COMPLETION_PREVIEW_LIMIT = 8
const RECENT_MEDIAN_SAMPLE_SIZE = 5
const GZIP_MAGIC_BYTE_1 = 0x1f
const GZIP_MAGIC_BYTE_2 = 0x8b
const CLIPBOARD_COMMAND_MAX_BUFFER = 64 * 1024 * 1024
const POLLINATIONS_BASE_URL = 'https://gen.pollinations.ai'
const POLLINATIONS_GENERATED_IMAGE_MODEL = 'zimage'
const POLLINATIONS_GENERATED_IMAGE_WIDTH = 1280
const POLLINATIONS_GENERATED_IMAGE_HEIGHT = 960
const POLLINATIONS_GENERATED_IMAGE_TIMEOUT_MS = 120000
const GENERATED_IMAGE_MAX_SEED = 999999999
const CLOUDFLARE_BASE_URL = 'https://api.cloudflare.com'
const CLOUDFLARE_GENERATED_IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell'
const CLOUDFLARE_GENERATED_IMAGE_STEPS = 4
const CLOUDFLARE_GENERATED_IMAGE_TIMEOUT_MS = 120000
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com'
const GEMINI_GALLERY_MODEL = 'gemini-2.5-flash'
const OPENROUTER_DEFAULT_MODEL = 'openrouter/free'
const OPENROUTER_FREE_MODEL_FALLBACKS = [
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
]
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1'
const GROQ_MAX_BASE64_IMAGE_BYTES = 4 * 1024 * 1024
const GEMINI_GALLERY_TIMEOUT_MS = 75000
const GEMINI_GALLERY_MAX_INLINE_IMAGE_BYTES = 18 * 1024 * 1024
const GEMINI_SAVE_TITLE_TIMEOUT_MS = 30000
const TAG_CATEGORY_AI_TIMEOUT_MS = 45000
const TAG_CATEGORY_AI_BATCH_LIMIT = 30
const TAG_CATEGORY_SUGGESTION_LIMIT = 4
const GEMINI_SAVE_TITLE_MAX_INLINE_IMAGE_BYTES = 18 * 1024 * 1024
const LLM_CONTENT_RETRY_ATTEMPTS = 1
const GALLERY_AI_MIN_TAG_LIMIT = 4
const GALLERY_AI_TAG_LIMIT = 8
const GALLERY_TOTAL_TAG_LIMIT = 30
const GALLERY_AI_COLLECTION_SUGGESTION_LIMIT = 4
const SAVE_AI_TITLE_MAX_LENGTH = 64
const MAX_GENERATED_IMAGE_PROMPT_LENGTH = 1000
const POWERSHELL_PATH = process.platform === 'win32'
  ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  : 'powershell'
const execFileAsync = promisify(execFile)

interface LocalApiPluginOptions {
  jamendoClientId?: string
  pollinationsApiKey?: string
  pollinationsImageModel?: string
  cloudflareAccountId?: string
  cloudflareApiToken?: string
  cloudflareImageModel?: string
  geminiApiKey?: string
  geminiGalleryModel?: string
  llmFallbackProvider?: string
  llmProvider?: string
  llmApiKey?: string
  llmBaseUrl?: string
  llmModel?: string
  groqApiKey?: string
  groqModel?: string
}

interface PollinationsGeneratedImageConfig {
  apiKey: string
  model: string
}

interface CloudflareGeneratedImageConfig {
  accountId: string
  apiToken: string
  model: string
}

interface GeneratedImageConfig {
  pollinations: PollinationsGeneratedImageConfig
  cloudflare: CloudflareGeneratedImageConfig
}

type StoredAiProvider = 'gemini' | 'openrouter' | 'openai-compatible' | 'groq'
type ParsedDataUrlImage = { mimeType: string; base64Data: string; byteLength: number }

interface GroqFallbackConfig {
  apiKey: string
  model: string
}

interface GeminiGalleryConfig {
  apiKey: string
  model: string
  provider: StoredAiProvider
  baseUrl?: string
  openRouterFallback?: GeminiGalleryConfig
  groqFallback?: GroqFallbackConfig | null
}

const POWERSHELL_CLIPBOARD_IMAGE_STATUS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  '$image = Get-Clipboard -Format Image -ErrorAction SilentlyContinue',
  'try {',
  "  if ($null -eq $image) { [Console]::Out.Write('NO_IMAGE'); exit 0 }",
  "  [Console]::Out.Write('HAS_IMAGE')",
  '} finally {',
  "  if ($image -is [System.IDisposable]) { $image.Dispose() }",
  '}',
].join('\n')

const POWERSHELL_CLIPBOARD_IMAGE_READ_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.Drawing',
  '$image = Get-Clipboard -Format Image -ErrorAction SilentlyContinue',
  'if ($null -eq $image) { throw "NO_IMAGE" }',
  '$stream = New-Object System.IO.MemoryStream',
  'try {',
  '  $image.Save($stream, [System.Drawing.Imaging.ImageFormat]::Png)',
  '  [Console]::Out.Write([Convert]::ToBase64String($stream.ToArray()))',
  '} finally {',
  '  $stream.Dispose()',
  "  if ($image -is [System.IDisposable]) { $image.Dispose() }",
  '}',
].join('\n')

const POWERSHELL_CLIPBOARD_TEXT_READ_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  '$text = Get-Clipboard -Raw -Format Text -ErrorAction SilentlyContinue',
  'if ($null -eq $text) { exit 0 }',
  '[Console]::Out.Write($text)',
].join('\n')

interface StoredPuzzleConfig {
  rows: number
  cols: number
}

type StoredAssistanceMode = 'clean' | 'hinted' | 'auto-assisted'
type StoredChallengeMedal = 'bronze' | 'silver' | 'gold' | 'diamond'

interface StoredRunMetrics {
  actionMoves: number
  undoCount: number
  redoCount: number
  hintCount: number
  suggestedMoveCount: number
  ghostUsageCount?: number
  ghostUsageDurationMs?: number
  ghostUsageByMode?: Partial<Record<'image' | 'contours' | 'edges', number>>
  heatmapUsageCount?: number
  heatmapUsageDurationMs?: number
  heatmapUsageByMode?: Partial<Record<'classic' | 'arrows' | 'delta', number>>
}

type StoredSaveTitleSource = 'gemini' | 'reused' | 'fallback' | 'manual'
type StoredSaveAiTitleStatus = 'generated' | 'reused' | 'failed' | 'unavailable' | 'pending'

interface StoredSaveAiTitle {
  status: StoredSaveAiTitleStatus
  provider: StoredAiProvider
  model: string | null
  generatedAt: string | null
  error: string | null
  reusedFromSaveId?: string | null
}

type StoredImageThemeMoodId =
  | 'joyful'
  | 'melancholic'
  | 'dark'
  | 'energetic'
  | 'calm'
  | 'dramatic'
  | 'nostalgic'
  | 'dreamy'
  | 'epic'
  | 'minimal'

type StoredImageThemePaletteSource = 'local-color' | 'fallback'

interface StoredImageThemePalette {
  accentSolid: string
  accentSoft: string
  accentStrong: string
  glow: string
  primaryColor: string
  primaryHover: string
  primaryShadow: string
  primaryShadowHover: string
  mood: StoredImageThemeMoodId
  moodLabel: string
  confidence: number
  source: StoredImageThemePaletteSource
  reason: string | null
  analyzedAt: string
}

interface StoredSaveProgress {
  moveCount: number
  elapsedTime: number
  runMetrics?: StoredRunMetrics
  [key: string]: unknown
}

interface StoredGalleryChallengeTarget {
  entryId: string
  completedAt: string
  time: number
  moves: number
  actionMoves: number
  assistanceMode: StoredAssistanceMode
  optimalStartMoveCount?: number | null
  optimalStartMoveCountKind?: 'exact' | 'lower-bound' | 'unavailable'
  synthetic?: boolean
  medalRulesVersion?: 2
  medalCrop?: { cropTransform: StoredCropTransform | null; useFullImage: boolean }
  estimate?: {
    version: 1
    method: 'heuristic-personal-v1'
    heuristicScore: number
    createdAt: string
    personalMedianApplied: boolean
  }
}

interface StoredSaveFile {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  image: string
  croppedImage: string
  previewImage: string
  config: StoredPuzzleConfig
  progress: StoredSaveProgress
  imageFingerprint?: string
  pinned?: boolean
  titleSource?: StoredSaveTitleSource
  aiTitle?: StoredSaveAiTitle
  imageTheme?: StoredImageThemePalette
}

interface StoredSaveMetaFile {
  generation?: string
  id: string
  name: string
  createdAt: string
  updatedAt: string
  previewImage: string
  config: StoredPuzzleConfig
  imageFingerprint?: string
  pinned?: boolean
  titleSource?: StoredSaveTitleSource
  aiTitle?: StoredSaveAiTitle
  imageTheme?: StoredImageThemePalette
}

interface StoredSaveProgressFile {
  generation?: string
  progress: StoredSaveProgress
}

interface SaveSummary {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  previewImage: string
  config: StoredPuzzleConfig
  moves: number
  elapsedTime: number
  runMetrics?: StoredRunMetrics
  challengeTarget?: StoredGalleryChallengeTarget | null
  challengeMode?: 'soft' | 'qualification' | 'medal' | null
  imageFingerprint?: string
  pinned?: boolean
  titleSource?: StoredSaveTitleSource
  aiTitle?: StoredSaveAiTitle
  imageTheme?: StoredImageThemePalette
}

interface StoredCompletionRecord {
  id: string
  completedAt: string
  previewImage: string | null
  config: StoredPuzzleConfig
  moves: number
  actionMoves: number
  time: number
  undoCount: number
  redoCount: number
  hintCount: number
  suggestedMoveCount: number
  ghostUsageCount?: number
  ghostUsageDurationMs?: number
  ghostUsageByMode?: Partial<Record<'image' | 'contours' | 'edges', number>>
  heatmapUsageCount?: number
  heatmapUsageDurationMs?: number
  heatmapUsageByMode?: Partial<Record<'classic' | 'arrows' | 'delta', number>>
  assistanceMode: StoredAssistanceMode
  hasDetailedProfile: boolean
}

interface StoredDifficultyStats {
  config: StoredPuzzleConfig
  solveCount: number
  cleanSolveCount: number
  assistedSolveCount: number
  autoAssistedSolveCount: number
  totalMoves: number
  totalActionMoves: number
  totalTime: number
  bestMoves: number | null
  bestCleanMoves: number | null
  bestTime: number | null
  bestCleanTime: number | null
  lastCompletedAt: string | null
}

interface StoredStatsFile {
  totalSolved: number
  cleanSolvedCount: number
  assistedSolvedCount: number
  autoAssistedSolvedCount: number
  totalMoves: number
  totalTime: number
  bestMoves: number | null
  bestCleanMoves: number | null
  bestTime: number | null
  bestCleanTime: number | null
  byDifficulty: StoredDifficultyStats[]
  completionHistory: StoredCompletionRecord[]
  lastUpdatedAt: string | null
}

interface StoredGalleryEntry {
  id: string
  completedAt: string
  previewImage: string | null
  sourceImage: string | null
  config: StoredPuzzleConfig
  moves: number
  time: number
  actionMoves: number
  assistanceMode: StoredAssistanceMode
  hasDetailedProfile: boolean
  tags?: StoredGalleryImageTag[]
  rejectedAiTags?: string[]
  aiTagging?: StoredGalleryAiTagging
  cropTransform?: StoredCropTransform | null
  useFullImage?: boolean
  replaySetup?: StoredGalleryReplaySetup
  imageTheme?: StoredImageThemePalette
  challengeTargetId?: string
  challengeMedal?: StoredChallengeMedal
  estimatedChallengeTarget?: StoredGalleryChallengeTarget
  challengeRunKind?: 'medal' | 'qualification'
  qualificationResult?: 'created-template' | 'failed'
}

type StoredGalleryTagSource = 'gemini' | 'imported' | 'manual'

interface StoredCropTransform {
  zoom: number
  rotationDeg: number
  offsetX: number
  offsetY: number
}

interface StoredGalleryReplaySetup {
  version: 1
  startBoard: number[]
  emptyIndex: number
  shuffleMoves: string[]
  optimalStartMoveCount?: number | null
  optimalStartMoveCountKind?: 'exact' | 'lower-bound' | 'unavailable'
  optimalStartMoveCountSolverVersion?: string
}

interface StoredGalleryImageTag {
  label: string
  confidence: number
  source: StoredGalleryTagSource
}

type StoredGalleryAiTaggingStatus = 'tagged' | 'failed' | 'unavailable' | 'pending'

interface StoredGalleryCollectionSuggestion {
  collectionId: string
  collectionName: string
  reason: string
  confidence: number
  source: 'gemini'
}

interface StoredGalleryAiTagging {
  status: StoredGalleryAiTaggingStatus
  provider: StoredAiProvider
  model: string | null
  generatedAt: string | null
  error: string | null
  collectionSuggestions: StoredGalleryCollectionSuggestion[]
}

interface StoredGalleryFile {
  entries: StoredGalleryEntry[]
  lastUpdatedAt: string | null
}

interface StoredImageCollection {
  id: string
  name: string
  description?: string
  createdAt: string
  updatedAt: string
  imageIds: string[]
}

interface StoredImageCollectionsFile {
  collections: StoredImageCollection[]
  lastUpdatedAt: string | null
}

interface StoredTagCategoryCacheFile {
  version: 1
  assignments: TagCategoryAssignment[]
  lastUpdatedAt: string | null
}

interface StoredCustomTagCategoriesFile {
  version: 1
  categories: TagCategoryDefinition[]
  lastUpdatedAt: string | null
}

interface DifficultyStatsResponse extends StoredDifficultyStats {
  averageMoves: number
  averageActionMoves: number | null
  averageTime: number
  medianMoves: number
  medianActionMoves: number | null
  medianTime: number
  averageExtraMoves: number | null
  medianExtraMoves: number | null
  recentMedianMoves: number
  recentMedianTime: number
  profiledSolveCount: number
  legacySolveCount: number
  lastMoves: number | null
  lastActionMoves: number | null
  lastExtraMoves: number | null
  lastTime: number | null
  lastAssistanceMode: StoredAssistanceMode | null
  lastHasDetailedProfile: boolean | null
}

interface StatsResponse {
  totalSolved: number
  cleanSolvedCount: number
  assistedSolvedCount: number
  autoAssistedSolvedCount: number
  profiledSolvedCount: number
  legacySolvedCount: number
  totalMoves: number
  totalTime: number
  averageMoves: number
  averageTime: number
  medianMoves: number
  medianTime: number
  currentStreak: number
  bestStreak: number
  activeDays: number
  bestMoves: number | null
  bestCleanMoves: number | null
  bestTime: number | null
  bestCleanTime: number | null
  byDifficulty: DifficultyStatsResponse[]
  recentCompletions: StoredCompletionRecord[]
  completionHistory: StoredCompletionRecord[]
  lastCompletedAt: string | null
  lastUpdatedAt: string | null
}

interface GalleryResponse {
  entries: StoredGalleryEntry[]
  totalEntries: number
  lastCompletedAt: string | null
  lastUpdatedAt: string | null
}

interface ImageCollectionsResponse {
  collections: StoredImageCollection[]
  totalCollections: number
  lastUpdatedAt: string | null
}

interface BackupImageAssetRef {
  assetId: string
}

type BackupImageValue = string | BackupImageAssetRef | null

type BackupAssetMap = Record<string, string>

interface BackupCompletionRecord extends Omit<StoredCompletionRecord, 'previewImage'> {
  previewImage: BackupImageValue
}

interface BackupGalleryResponse extends Omit<GalleryResponse, 'entries'> {
  entries: BackupGalleryEntry[]
}

interface BackupGalleryEntry extends Omit<StoredGalleryEntry, 'previewImage' | 'sourceImage'> {
  previewImage: BackupImageValue
  sourceImage: BackupImageValue
}

interface BackupStatsResponse extends Omit<StatsResponse, 'recentCompletions' | 'completionHistory'> {
  recentCompletions: BackupCompletionRecord[]
  completionHistory: BackupCompletionRecord[]
}

interface BackupSaveResponse extends Omit<SaveSummary, 'previewImage'> {
  previewImage: BackupImageValue
  image: BackupImageValue
  croppedImage: BackupImageValue
  progress: StoredSaveProgress
}

interface BackupResponse {
  preferences?: Record<string, string>
  app: 'schiebepuzzle'
  version: 1 | 2 | 3 | 4
  exportedAt: string
  savedGames: BackupSaveResponse[]
  stats: BackupStatsResponse
  gallery: BackupGalleryResponse
  collections?: ImageCollectionsResponse | null
  tagCategoryCache?: StoredTagCategoryCacheFile | null
  customTagCategories?: StoredCustomTagCategoriesFile | null
  assets?: BackupAssetMap
}

interface BackupImportResponse {
  importedAt: string
  savedGames: SaveSummary[]
  stats: StatsResponse
  gallery: GalleryResponse
  collections: ImageCollectionsResponse
  tagCategoryCatalog: TagCategoryCatalog
}

interface BackupFileResponse {
  preferences?: Record<string, string>
  skipped?: string[]
  fileName: string
  exportedAt: string | null
  savedGamesCount: number
  totalSolved: number
  galleryEntriesCount: number
  galleryMotifsCount: number
  size: number
  modifiedAt: string
  alreadyCurrent: boolean
  deletedBackupFileNames: string[]
  retentionLimit: number
}

interface ClipboardImageStatusResponse {
  hasImage: boolean
}

interface ClipboardImageResponse {
  imageDataUrl: string
}

interface ClipboardTextResponse {
  text: string
}

interface RecordCompletionResponse {
  stats: StatsResponse
  completion: StoredCompletionRecord
  difficultyStats: DifficultyStatsResponse
  previousCompletion: StoredCompletionRecord | null
  previousRecentMedianMoves: number | null
  previousRecentMedianTime: number | null
  isNewBestMoves: boolean
  isNewBestTime: boolean
  isNewBestCleanMoves: boolean
  isNewBestCleanTime: boolean
}

interface StatsExportFileResponse {
  fileName: string
  directory: string
  relativePath: string
  size: number
  savedAt: string
  mimeType: 'text/csv' | 'application/json'
}

interface GeneratedImageRequest {
  prompt: string
}

interface ImageProxyRequest {
  url: string
}

interface ImageProxyResponse {
  imageDataUrl: string
}

interface GeneratedImageResponse {
  imageSrc: string
  source: {
    label: string
    url: string
  }
}

interface CloudflareAiResponse {
  success?: boolean
  errors?: Array<{ message?: string }>
  messages?: Array<{ message?: string }>
  result?: {
    image?: string
    dataURI?: string
  }
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>
    }
  }>
  error?: {
    message?: string
  }
}

interface GeminiGalleryAnalysisPayload {
  tags?: unknown
  collectionSuggestions?: unknown
}

interface GeminiSaveTitlePayload {
  title?: unknown
}

interface TagCategoryClassificationPayload {
  assignments?: unknown
  suggestions?: unknown
}

interface RawTagCategoryClassification {
  label?: unknown
  categoryId?: unknown
  confidence?: unknown
}

interface RawTagCategorySuggestion {
  label?: unknown
  iconId?: unknown
  matchingTags?: unknown
  reason?: unknown
}

interface AnalyzeGalleryEntryResponse {
  gallery: GalleryResponse
  entry: StoredGalleryEntry
}

interface AnalyzeWinEffectImageResponse {
  tags: StoredGalleryImageTag[]
}

type UpdateGalleryTagsAction = 'rename' | 'remove'

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(payload))
}

function bufferToDataUrl(buffer: Buffer, contentType: string): string {
  return `data:${contentType};base64,${buffer.toString('base64')}`
}

function isValidSaveId(id: string): boolean {
  return SAVE_ID_PATTERN.test(id) && !/^__(stats|gallery|collections|tag_category_cache|custom_tag_categories)$/i.test(id)
}

function isValidPuzzleConfig(config: unknown): config is StoredPuzzleConfig {
  if (!config || typeof config !== 'object') return false
  const input = config as { rows?: unknown; cols?: unknown }

  return (
    typeof input.rows === 'number' &&
    Number.isInteger(input.rows) &&
    input.rows > 0 &&
    typeof input.cols === 'number' &&
    Number.isInteger(input.cols) &&
    input.cols > 0
  )
}

function sanitizeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.round(value))
}

function sanitizeOptionalCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.max(0, Math.round(value))
}

function getBestOptionalValue(values: Array<number | null | undefined>): number | null {
  const candidates = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
  if (candidates.length === 0) return null
  return Math.min(...candidates)
}

function normalizeCleanBestValue(input: {
  explicitValue: unknown
  generalValue: number | null
  cleanCount: number
  assistedCount: number
  autoAssistedCount: number
  derivedValue?: number | null
}): number | null {
  if (input.cleanCount === 0) return null

  const explicitValue = sanitizeOptionalCount(input.explicitValue)
  if (explicitValue !== null) return explicitValue

  if (input.assistedCount === 0 && input.autoAssistedCount === 0) {
    return input.generalValue
  }

  return input.derivedValue ?? null
}
function comparePuzzleConfig(a: StoredPuzzleConfig, b: StoredPuzzleConfig): number {
  const areaDiff = a.rows * a.cols - b.rows * b.cols
  if (areaDiff !== 0) return areaDiff

  const rowDiff = a.rows - b.rows
  if (rowDiff !== 0) return rowDiff

  return a.cols - b.cols
}

function getIsoTimestampValue(value: string | null | undefined): number {
  if (!value) return 0
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

async function ensureSavesDir(): Promise<void> {
  await mkdir(dataDir(), { recursive: true })
}

async function ensureBackupsDir(): Promise<void> {
  await mkdir(sibling('backups'), { recursive: true })
}

async function ensureStatsExportsDir(): Promise<void> {
  await mkdir(sibling('statistik-exporte'), { recursive: true })
}

function legacySaveFilePath(saveId: string): string {
  if (!isValidSaveId(saveId)) {
    throw new Error('Ungueltige Spielstand-ID')
  }

  return path.join(dataDir(), `${saveId}.json`)
}

function saveDirPath(saveId: string): string {
  if (!isValidSaveId(saveId)) {
    throw new Error('Ungueltige Spielstand-ID')
  }

  return path.join(dataDir(), saveId)
}

function saveMetaPath(saveId: string): string {
  return path.join(saveDirPath(saveId), 'meta.json')
}

function saveProgressPath(saveId: string): string {
  return path.join(saveDirPath(saveId), 'progress.json')
}

function saveImagePath(saveId: string): string {
  return path.join(saveDirPath(saveId), 'image.txt')
}

function saveCroppedImagePath(saveId: string): string {
  return path.join(saveDirPath(saveId), 'cropped-image.txt')
}

function isValidBackupFileName(fileName: string): boolean {
  return BACKUP_FILE_NAME_PATTERN.test(fileName)
}

function backupFilePath(fileName: string): string {
  if (!isValidBackupFileName(fileName)) {
    throw new Error('Ungueltiger Backup-Dateiname')
  }

  return path.join(sibling('backups'), fileName)
}

function isValidStatsExportFileName(fileName: string): boolean {
  return STATS_EXPORT_FILE_NAME_PATTERN.test(fileName)
}

function statsExportFilePath(fileName: string): string {
  if (!isValidStatsExportFileName(fileName)) {
    throw new Error('Ungueltiger Statistik-Export-Dateiname')
  }

  return path.join(sibling('statistik-exporte'), fileName)
}

function isCompressedBackupFileName(fileName: string): boolean {
  return fileName.endsWith(COMPRESSED_BACKUP_FILE_EXTENSION)
}

function isLegacyBackupFileName(fileName: string): boolean {
  return fileName.endsWith(LEGACY_BACKUP_FILE_EXTENSION) && !isCompressedBackupFileName(fileName)
}

function isGzipBuffer(value: Uint8Array): boolean {
  return value.length >= 2 && value[0] === GZIP_MAGIC_BYTE_1 && value[1] === GZIP_MAGIC_BYTE_2
}

function parseBackupPayloadFromFileContent(content: Uint8Array, fileName: string): unknown {
  const useCompressedContent = isCompressedBackupFileName(fileName) || (!isLegacyBackupFileName(fileName) && isGzipBuffer(content))
  const rawJson = useCompressedContent
    ? gunzipSync(content).toString('utf-8')
    : Buffer.from(content).toString('utf-8')

  return JSON.parse(rawJson) as unknown
}

function serializeBackupPayload(backup: BackupResponse): Buffer {
  return gzipSync(JSON.stringify(backup))
}

function isReservedDataFilename(filename: string): boolean {
  return (
    filename === path.basename(gameFile('__stats.json'))
    || filename === path.basename(gameFile('__gallery.json'))
    || filename === path.basename(gameFile('__collections.json'))
    || filename === path.basename(gameFile('__tag_category_cache.json'))
    || filename === path.basename(gameFile('__custom_tag_categories.json'))
  )
}
async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = ''

    req.on('data', (chunk) => {
      raw += chunk.toString()
      if (raw.length > MAX_BODY_SIZE) {
        reject(new Error('Anfrage zu gross'))
      }
    })

    req.on('end', () => {
      if (!raw) {
        resolve({})
        return
      }

      try {
        resolve(JSON.parse(raw))
      } catch {
        reject(new Error('Ungueltiges JSON'))
      }
    })

    req.on('error', reject)
  })
}

function isGeneratedImageRequest(value: unknown): value is GeneratedImageRequest {
  if (!value || typeof value !== 'object') return false
  const input = value as { prompt?: unknown }
  return typeof input.prompt === 'string'
}

function isImageProxyRequest(value: unknown): value is ImageProxyRequest {
  if (!value || typeof value !== 'object') return false
  const input = value as { url?: unknown }
  return typeof input.url === 'string'
}

function isAllowedImageProxyUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && IMAGE_PROXY_ALLOWED_HOSTS.has(url.hostname)
  } catch {
    return false
  }
}

function normalizeGeneratedImagePrompt(prompt: string): string {
  return prompt.trim().replace(/\s+/g, ' ')
}

function createGeneratedImageSeed(): number {
  return Math.floor(Math.random() * GENERATED_IMAGE_MAX_SEED)
}

function getErrorDetail(error: unknown): string {
  if (!(error instanceof Error)) return 'Unbekannter Fehler'

  const cause = (error as Error & { cause?: unknown }).cause
  if (cause && typeof cause === 'object') {
    const causeInput = cause as {
      code?: unknown
      hostname?: unknown
      host?: unknown
      port?: unknown
      message?: unknown
    }
    const causeCode = typeof causeInput.code === 'string' ? causeInput.code : null
    const causeHost = typeof causeInput.hostname === 'string'
      ? causeInput.hostname
      : typeof causeInput.host === 'string'
        ? causeInput.host
        : null
    const causePort = typeof causeInput.port === 'number' || typeof causeInput.port === 'string'
      ? String(causeInput.port)
      : null
    const causeMessage = typeof causeInput.message === 'string' && causeInput.message.length > 0
      ? causeInput.message
      : null
    const causeDetails = [causeCode, causeHost, causePort ? `Port ${causePort}` : null]
      .filter((detail): detail is string => Boolean(detail))
      .join(' ')

    if (causeDetails) return `${error.message} (${causeDetails})`
    if (causeMessage) return `${error.message} (${causeMessage})`
  }

  return error.message
}

async function parsePollinationsError(response: Response): Promise<string> {
  try {
    const payload = await response.json() as {
      error?: string | { message?: string }
      message?: string
    }

    if (typeof payload.error === 'string') return payload.error
    if (payload.error?.message) return payload.error.message
    if (payload.message) return payload.message
  } catch {
    // Fall through to a generic status message.
  }

  return `Pollinations API antwortete mit Fehler ${response.status}`
}

async function parseCloudflareError(response: Response): Promise<string> {
  try {
    const payload = await response.json() as CloudflareAiResponse
    const errorMessage = payload.errors?.map((entry) => entry.message).filter(Boolean).join('; ')
    if (errorMessage) return errorMessage
    const message = payload.messages?.map((entry) => entry.message).filter(Boolean).join('; ')
    if (message) return message
  } catch {
    // Fall through to a generic status message.
  }

  return `Cloudflare Workers AI antwortete mit Fehler ${response.status}`
}

async function generatePollinationsImage(
  prompt: string,
  config: PollinationsGeneratedImageConfig
): Promise<GeneratedImageResponse> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), POLLINATIONS_GENERATED_IMAGE_TIMEOUT_MS)
  const url = new URL(`/image/${encodeURIComponent(prompt)}`, POLLINATIONS_BASE_URL)
  url.searchParams.set('model', config.model)
  url.searchParams.set('width', `${POLLINATIONS_GENERATED_IMAGE_WIDTH}`)
  url.searchParams.set('height', `${POLLINATIONS_GENERATED_IMAGE_HEIGHT}`)
  url.searchParams.set('seed', `${createGeneratedImageSeed()}`)

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Cache-Control': 'no-cache',
      },
      cache: 'no-store',
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(await parsePollinationsError(response))
    }

    const contentType = response.headers.get('content-type') ?? 'image/jpeg'
    if (!contentType.startsWith('image/')) {
      throw new Error('Pollinations hat kein Bild zurueckgegeben')
    }

    const arrayBuffer = await response.arrayBuffer()
    const imageBuffer = Buffer.from(arrayBuffer)
    if (imageBuffer.length === 0) {
      throw new Error('Pollinations hat ein leeres Bild zurueckgegeben')
    }

    return {
      imageSrc: bufferToDataUrl(imageBuffer, contentType.split(';')[0] || 'image/jpeg'),
      source: {
        label: 'Pollinations Z-Image Turbo',
        url: 'https://gen.pollinations.ai/image/models',
      },
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Pollinations hat zu lange fuer die Bildgenerierung gebraucht')
    }

    throw error
  } finally {
    clearTimeout(timeout)
  }
}

async function generateCloudflareImage(
  prompt: string,
  config: CloudflareGeneratedImageConfig
): Promise<GeneratedImageResponse> {
  if (!config.accountId || !config.apiToken) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID oder CLOUDFLARE_API_TOKEN ist nicht konfiguriert')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), CLOUDFLARE_GENERATED_IMAGE_TIMEOUT_MS)
  const url = `${CLOUDFLARE_BASE_URL}/client/v4/accounts/${encodeURIComponent(config.accountId)}/ai/run/${config.model}`

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        steps: CLOUDFLARE_GENERATED_IMAGE_STEPS,
        seed: createGeneratedImageSeed(),
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(await parseCloudflareError(response))
    }

    const payload = await response.json() as CloudflareAiResponse
    if (payload.success === false) {
      const message = payload.errors?.map((entry) => entry.message).filter(Boolean).join('; ')
      throw new Error(message || 'Cloudflare Workers AI konnte kein Bild erzeugen')
    }

    const image = payload.result?.image
    if (!image) {
      throw new Error('Cloudflare Workers AI hat kein Bild zurueckgegeben')
    }

    return {
      imageSrc: image.startsWith('data:')
        ? image
        : `data:image/jpeg;charset=utf-8;base64,${image}`,
      source: {
        label: 'Cloudflare Workers AI Flux Schnell',
        url: 'https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/',
      },
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Cloudflare Workers AI hat zu lange fuer die Bildgenerierung gebraucht')
    }

    throw error
  } finally {
    clearTimeout(timeout)
  }
}

async function generateImageWithFallback(prompt: string, config: GeneratedImageConfig): Promise<GeneratedImageResponse> {
  try {
    return await generatePollinationsImage(prompt, config.pollinations)
  } catch (pollinationsError) {
    try {
      return await generateCloudflareImage(prompt, config.cloudflare)
    } catch (cloudflareError) {
      throw new Error(
        `Pollinations fehlgeschlagen: ${getErrorDetail(pollinationsError)}. Cloudflare Workers AI fehlgeschlagen: ${getErrorDetail(cloudflareError)}`
      )
    }
  }
}

async function parseGeminiError(response: Response): Promise<string> {
  try {
    const payload = await response.json() as GeminiGenerateContentResponse
    if (payload.error?.message) return payload.error.message
  } catch {
    // Fall through to a generic status message.
  }

  return `Gemini API antwortete mit Fehler ${response.status}`
}

function extractGeminiText(payload: GeminiGenerateContentResponse): string {
  return payload.candidates
    ?.flatMap((candidate) => candidate.content?.parts ?? [])
    .map((part) => part.text)
    .filter((text): text is string => typeof text === 'string' && text.length > 0)
    .join('\n')
    .trim() ?? ''
}

function parseGeminiJson<T>(text: string): T {
  const trimmedText = text.trim()
  const unfencedText = trimmedText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  try {
    return JSON.parse(unfencedText) as T
  } catch (error) {
    const objectStart = unfencedText.indexOf('{')
    const objectEnd = unfencedText.lastIndexOf('}')
    if (objectStart >= 0 && objectEnd > objectStart) {
      return JSON.parse(unfencedText.slice(objectStart, objectEnd + 1)) as T
    }
    throw error
  }
}

function createTagCategoryClassificationPrompt(
  labels: string[],
  catalog: TagCategoryCatalog,
  allowCategorySuggestions: boolean
): string {
  const categoryLines = catalog.categories
    .map((category) => `- ${category.id}: ${category.label}`)
    .join('\n')
  return [
    'Ordne kurze deutsche oder englische Galerie-Tags passenden Kategorien zu.',
    'Nutze bevorzugt exakt eine der vorhandenen categoryId-Werte.',
    'Wenn keine Kategorie sinnvoll passt, verwende categoryId "unresolved".',
    allowCategorySuggestions
      ? `Schlage nur bei einer klaren thematischen Luecke hoechstens ${TAG_CATEGORY_SUGGESTION_LIMIT} neue Kategorien vor.`
      : 'Schlage keine neuen Kategorien vor.',
    'Neue Kategorien muessen kurz, auf Deutsch und fuer mehrere Tags wiederverwendbar sein.',
    'Antworte ausschliesslich als JSON ohne Markdown.',
    '',
    'Vorhandene Kategorien:',
    categoryLines,
    '',
    'Tags:',
    ...labels.map((label) => `- ${label}`),
    '',
    'Schema: {"assignments":[{"label":"Tag","categoryId":"bestehende-id-oder-unresolved","confidence":0.0}],"suggestions":[{"label":"Neue Kategorie","iconId":"tags","matchingTags":["Tag"],"reason":"Grund"}]}',
  ].join('\n')
}

function createTagCategoryClassificationSchema(): object {
  return {
    type: 'object',
    properties: {
      assignments: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            categoryId: { type: 'string' },
            confidence: { type: 'number' },
          },
          required: ['label', 'categoryId', 'confidence'],
        },
      },
      suggestions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            iconId: { type: 'string' },
            matchingTags: { type: 'array', items: { type: 'string' } },
            reason: { type: 'string' },
          },
          required: ['label', 'iconId', 'matchingTags', 'reason'],
        },
      },
    },
    required: ['assignments', 'suggestions'],
  }
}

function normalizeTagCategorySuggestions(
  value: unknown,
  requestedLabels: string[]
): TagCategorySuggestion[] {
  if (!Array.isArray(value)) return []
  const requestedByKey = new Map(requestedLabels.map((label) => [normalizeTagCategoryKey(label), label]))
  return value.flatMap((raw, index) => {
    if (!raw || typeof raw !== 'object') return []
    const suggestion = raw as RawTagCategorySuggestion
    const label = sanitizeTagCategoryLabel(suggestion.label)
    const reason = typeof suggestion.reason === 'string' ? suggestion.reason.trim().slice(0, 180) : ''
    const matchingTags = normalizeRejectedAiTags(suggestion.matchingTags)
      .map((tag) => requestedByKey.get(normalizeTagCategoryKey(tag)))
      .filter((tag): tag is string => Boolean(tag))
    if (!label || matchingTags.length === 0) return []
    return [{
      temporaryId: `suggestion-${index + 1}`,
      label,
      iconId: isTagCategoryIconId(suggestion.iconId) ? suggestion.iconId : 'tags',
      matchingTags,
      reason,
    }]
  }).slice(0, TAG_CATEGORY_SUGGESTION_LIMIT)
}

async function classifyTagCategories(
  labels: string[],
  allowCategorySuggestions: boolean,
  config: GeminiGalleryConfig
): Promise<ClassifyTagCategoriesResult> {
  if (!config.apiKey) throw new Error('Kein API-Key fuer die KI-Kategoriezuordnung konfiguriert')
  const requestedLabels = normalizeRejectedAiTags(labels).slice(0, TAG_CATEGORY_AI_BATCH_LIMIT)
  const catalog = await readTagCategoryCatalog()
  const validCategoryIds = new Set(catalog.categories.map((category) => category.id))
  const requestedByKey = new Map(requestedLabels.map((label) => [normalizeTagCategoryKey(label), label]))
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TAG_CATEGORY_AI_TIMEOUT_MS)

  try {
    const response = await callLlmService(
      null,
      createTagCategoryClassificationPrompt(requestedLabels, catalog, allowCategorySuggestions),
      createTagCategoryClassificationSchema(),
      config,
      controller.signal
    )
    const payload = parseGeminiJson<TagCategoryClassificationPayload>(response.text)
    const classifications = new Map<string, { label: string; categoryId: string; confidence: number }>()
    if (Array.isArray(payload.assignments)) {
      for (const raw of payload.assignments) {
        if (!raw || typeof raw !== 'object') continue
        const assignment = raw as RawTagCategoryClassification
        const key = typeof assignment.label === 'string' ? normalizeTagCategoryKey(assignment.label) : ''
        const originalLabel = requestedByKey.get(key)
        if (!originalLabel || typeof assignment.categoryId !== 'string') continue
        if (assignment.categoryId !== 'unresolved' && !validCategoryIds.has(assignment.categoryId)) continue
        classifications.set(key, {
          label: originalLabel,
          categoryId: assignment.categoryId,
          confidence: clampConfidence(assignment.confidence),
        })
      }
    }

    const cache = await readTagCategoryCacheFile()
    const assignmentMap = new Map(cache.assignments.map((assignment) => [assignment.tagKey, assignment]))
    const nowIso = new Date().toISOString()
    let classifiedCount = 0
    for (const classification of classifications.values()) {
      if (classification.categoryId === 'unresolved') continue
      const tagKey = normalizeTagCategoryKey(classification.label)
      const existing = assignmentMap.get(tagKey)
      if (existing?.source === 'manual') continue
      assignmentMap.set(tagKey, {
        tagKey,
        categoryId: classification.categoryId,
        source: 'ai',
        confirmed: false,
        confidence: classification.confidence,
        originalLabels: normalizeRejectedAiTags([...(existing?.originalLabels ?? []), classification.label]),
        updatedAt: nowIso,
      })
      classifiedCount += 1
    }
    const nextCache: StoredTagCategoryCacheFile = {
      version: 1,
      assignments: Array.from(assignmentMap.values()).sort((a, b) => a.tagKey.localeCompare(b.tagKey, 'de')),
      lastUpdatedAt: classifiedCount > 0 ? nowIso : cache.lastUpdatedAt,
    }
    if (classifiedCount > 0) await writeTagCategoryCacheFile(nextCache)
    const customCategories = await readCustomTagCategoriesFile()
    const unresolvedLabels = requestedLabels.filter((label) => {
      const classification = classifications.get(normalizeTagCategoryKey(label))
      return !classification || classification.categoryId === 'unresolved'
    })

    return {
      catalog: toTagCategoryCatalog(nextCache, customCategories),
      classifiedCount,
      unresolvedLabels,
      suggestions: allowCategorySuggestions
        ? normalizeTagCategorySuggestions(payload.suggestions, unresolvedLabels)
        : [],
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('KI-Kategoriezuordnung hat zu lange gebraucht')
    }
    throw error
  } finally {
    clearTimeout(timeout)
  }
}

function createGalleryAnalysisPrompt(
  entry: StoredGalleryEntry,
  collections: StoredImageCollection[]
): string {
  const collectionContext = collections.length > 0
    ? collections
      .map((collection) => {
        const description = collection.description ? ` - ${collection.description}` : ''
        return `- ${collection.id}: ${collection.name}${description}`
      })
      .join('\n')
    : '- Keine bestehenden Sammlungen vorhanden.'

  return [
    'Analysiere dieses geloeste Schiebepuzzle-Motiv fuer eine lokale deutsche Galerie.',
    'Erzeuge kurze deutsche Motiv-Tags ohne fuehrendes #, zum Beispiel Landschaft, Architektur, Dunkel, Portrait, Natur, Stadt, Kunst, Tiere, Wasser oder Nacht.',
    'Nutze nur sichtbare Bildinhalte und offensichtliche Stimmung/Farbwirkung. Keine personenbezogenen sensiblen Vermutungen.',
    `Erzeuge mindestens ${GALLERY_AI_MIN_TAG_LIMIT} und maximal ${GALLERY_AI_TAG_LIMIT} unterschiedliche Tags.`,
    'Schlage nur bestehende Sammlungen vor, wenn das Bild gut dazu passt. Nutze dabei exakt die vorhandenen collectionId-Werte.',
    '',
    `Puzzle-Groesse: ${entry.config.rows}x${entry.config.cols}`,
    'Bestehende Sammlungen:',
    collectionContext,
    '',
    `Antwortformat: Nur JSON, keine Markdown-Fences. Schema: {"tags":[{"label":"kurzer deutscher Tag","confidence":0.0}],"collectionSuggestions":[{"collectionId":"bestehende-id","collectionName":"Name","reason":"kurzer Grund","confidence":0.0}]}. Mindestens ${GALLERY_AI_MIN_TAG_LIMIT} und maximal ${GALLERY_AI_TAG_LIMIT} tags, maximal ${GALLERY_AI_COLLECTION_SUGGESTION_LIMIT} collectionSuggestions.`,
  ].join('\n')
}

function createGeminiGallerySchema(): object {
  return {
    type: 'object',
    properties: {
      tags: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            confidence: { type: 'number' },
          },
          required: ['label', 'confidence'],
        },
      },
      collectionSuggestions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            collectionId: { type: 'string' },
            collectionName: { type: 'string' },
            reason: { type: 'string' },
            confidence: { type: 'number' },
          },
          required: ['collectionId', 'collectionName', 'reason', 'confidence'],
        },
      },
    },
    required: ['tags', 'collectionSuggestions'],
  }
}

interface LlmResponse {
  provider: StoredAiProvider
  text: string
  model: string | null
}

interface CustomLlmErrorPayload {
  error?: {
    message?: string
    code?: string | number
    metadata?: {
      raw?: unknown
      provider_name?: unknown
    }
  }
}

interface CustomLlmResponsePayload {
  error?: CustomLlmErrorPayload['error']
  model?: string
  choices?: Array<{
    message?: {
      content?: CustomLlmMessageContent
    }
  }>
}

type CustomLlmMessageContent = string | Array<{
  text?: unknown
  type?: unknown
}> | undefined

function normalizeAiProvider(value: unknown, baseUrl?: unknown): StoredAiProvider {
  if (value === 'gemini') return value
  if (value === 'openrouter' || (typeof baseUrl === 'string' && /(^|\.)openrouter\.ai\b/i.test(baseUrl))) {
    return 'openrouter'
  }
  return value === 'openai-compatible' ? value : 'gemini'
}

function getAiProviderLabel(provider: StoredAiProvider): string {
  if (provider === 'openrouter') return 'OpenRouter'
  if (provider === 'openai-compatible') return 'OpenAI-kompatibler LLM'
  if (provider === 'groq') return 'Groq'
  return 'Gemini'
}

function shouldTryNextOpenRouterModel(message: string): boolean {
  return /\bno endpoints found\b|no longer available|support image input/i.test(message)
}

function isOpenRouterAccountRateLimit(message: string): boolean {
  return /free-models-per-min|free-models-per-day|rate limit exceeded/i.test(message)
}

function getOpenRouterModelCandidates(primaryModel: string): string[] {
  const models = primaryModel === OPENROUTER_DEFAULT_MODEL
    ? [...OPENROUTER_FREE_MODEL_FALLBACKS, primaryModel]
    : [primaryModel, OPENROUTER_DEFAULT_MODEL, ...OPENROUTER_FREE_MODEL_FALLBACKS]

  return Array.from(new Set(models))
}

function isTransientOpenRouterProviderError(message: string): boolean {
  return !isOpenRouterAccountRateLimit(message)
    && /temporarily rate-limited upstream|provider returned error|no instances available|upstream error|enginecore|502|503/i.test(message)
}

function extractRawLlmErrorMessage(value: unknown): string | null {
  if (!value) return null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return null
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        return extractRawLlmErrorMessage(JSON.parse(trimmed)) ?? trimmed
      } catch {
        return trimmed
      }
    }
    return trimmed
  }
  if (typeof value !== 'object') return null

  const input = value as {
    error?: unknown
    detail?: unknown
    message?: unknown
  }
  return extractRawLlmErrorMessage(input.error)
    ?? extractRawLlmErrorMessage(input.detail)
    ?? extractRawLlmErrorMessage(input.message)
}

async function parseCustomLlmError(response: Response): Promise<string> {
  try {
    const payload = await response.json() as CustomLlmErrorPayload
    return getCustomLlmErrorMessage(payload, `LLM API antwortete mit Fehler ${response.status}`)
  } catch {
    // Fall through to the generic status message.
  }
  return `LLM API antwortete mit Fehler ${response.status}`
}

function getCustomLlmErrorMessage(payload: CustomLlmErrorPayload, fallback: string): string {
  const providerName = typeof payload?.error?.metadata?.provider_name === 'string'
    ? payload.error.metadata.provider_name
    : null
  const rawDetail = extractRawLlmErrorMessage(payload?.error?.metadata?.raw)
  if (rawDetail) {
    if (isOpenRouterAccountRateLimit(rawDetail)) {
      return 'OpenRouter-Free-Limit erreicht. Bitte warte kurz und versuche es erneut.'
    }
    return providerName ? `${providerName}: ${rawDetail}` : rawDetail
  }
  if (payload?.error?.message) {
    if (isOpenRouterAccountRateLimit(payload.error.message)) {
      return 'OpenRouter-Free-Limit erreicht. Bitte warte kurz und versuche es erneut.'
    }
    return providerName ? `${providerName}: ${payload.error.message}` : payload.error.message
  }
  return fallback
}

async function callOpenAiCompatibleLlm(
  image: ParsedDataUrlImage | null,
  promptText: string,
  config: GeminiGalleryConfig,
  signal: AbortSignal,
  model: string
): Promise<LlmResponse> {
  const baseUrl = (config.baseUrl || 'https://openrouter.ai/api/v1').replace(/\/+$/, '')
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
      ...(config.provider === 'openrouter'
        ? {
            'HTTP-Referer': 'https://github.com/kecker26/schiebepuzzle',
            'X-Title': 'Schiebepuzzle Web-App',
          }
        : {}),
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: image
            ? [
                { type: 'text', text: promptText },
                {
                  type: 'image_url',
                  image_url: { url: `data:${image.mimeType};base64,${image.base64Data}` },
                },
              ]
            : promptText,
        },
      ],
      ...(config.provider === 'openrouter' && model === OPENROUTER_DEFAULT_MODEL
        ? {}
        : { response_format: { type: 'json_object' } }),
    }),
    signal,
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} · ${await parseCustomLlmError(response)}`)
  }

  const payload = await response.json() as CustomLlmResponsePayload
  if (payload.error) {
    throw new Error(getCustomLlmErrorMessage(payload, 'LLM API hat einen Fehler ohne Detail zurueckgegeben'))
  }

  return {
    provider: config.provider,
    text: extractCustomLlmMessageText(payload.choices?.[0]?.message?.content),
    model: typeof payload.model === 'string' && payload.model.length > 0 ? payload.model : model,
  }
}

function extractCustomLlmMessageText(content: CustomLlmMessageContent): string {
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''

  return content
    .map((part) => typeof part?.text === 'string' ? part.text : '')
    .filter((text) => text.length > 0)
    .join('\n')
    .trim()
}

async function callGroqFallback(
  image: ParsedDataUrlImage | null,
  promptText: string,
  fallback: GroqFallbackConfig,
  signal: AbortSignal
): Promise<LlmResponse> {
  if (image && image.byteLength > GROQ_MAX_BASE64_IMAGE_BYTES) {
    throw new Error(`Bild ist zu gross fuer Groq-Fallback (max ${Math.round(GROQ_MAX_BASE64_IMAGE_BYTES / 1024 / 1024)} MB base64)`)
  }
  const groqConfig: GeminiGalleryConfig = {
    apiKey: fallback.apiKey,
    model: fallback.model,
    provider: 'groq',
    baseUrl: GROQ_BASE_URL,
  }
  return callOpenAiCompatibleLlm(image, promptText, groqConfig, signal, fallback.model)
}

async function callLlmService(
  image: ParsedDataUrlImage | null,
  promptText: string,
  schema: object,
  config: GeminiGalleryConfig,
  signal: AbortSignal
): Promise<LlmResponse> {
  const fallback = config.openRouterFallback
  if (!fallback) return callProvider(image, promptText, schema, config, signal)

  // Einen Teil des gemeinsamen Zeitlimits für den Ersatzdienst reservieren.
  const primary = new AbortController()
  const abort = () => primary.abort()
  const timer = setTimeout(abort, 18000)
  signal.addEventListener('abort', abort, { once: true })
  try {
    return await callProvider(image, promptText, schema, config, primary.signal)
  } catch (error) {
    const message = getErrorDetail(error)
    if (signal.aborted || !(primary.signal.aborted || error instanceof TypeError || /^HTTP (408|429|5\d\d)\b/.test(message))) {
      throw error
    }
    try {
      return await callProvider(image, promptText, schema, fallback, signal)
    } catch (fallbackError) {
      if (signal.aborted) throw fallbackError
      throw new Error(`Gemini: ${message.slice(0, 90)} · OpenRouter: ${getErrorDetail(fallbackError).slice(0, 110)}`)
    }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}

async function callProvider(
  image: ParsedDataUrlImage | null,
  promptText: string,
  schema: object,
  config: GeminiGalleryConfig,
  signal: AbortSignal
): Promise<LlmResponse> {
  const isCustomLlm = config.provider === 'openrouter' || config.provider === 'openai-compatible'

  if (isCustomLlm) {
    const primaryModel = config.model || (config.provider === 'openrouter' ? OPENROUTER_DEFAULT_MODEL : '')
    if (!primaryModel) {
      throw new Error('LLM_MODEL ist nicht konfiguriert')
    }
    let lastError: unknown = null
    const modelCandidates = config.provider === 'openrouter'
      ? getOpenRouterModelCandidates(primaryModel)
      : [primaryModel]

    for (const model of modelCandidates) {
      try {
        return await callOpenAiCompatibleLlm(image, promptText, config, signal, model)
      } catch (error) {
        lastError = error
        const message = getErrorDetail(error)
        if (
          config.provider !== 'openrouter'
          || isOpenRouterAccountRateLimit(message)
          || (!shouldTryNextOpenRouterModel(message) && !isTransientOpenRouterProviderError(message))
        ) {
          // Before giving up, try Groq fallback if configured and not a rate-limit
          if (
            config.groqFallback?.apiKey
            && !isOpenRouterAccountRateLimit(message)
          ) {
            try {
              return await callGroqFallback(image, promptText, config.groqFallback, signal)
            } catch {
              // Groq fallback also failed, throw the original error
            }
          }
          throw error
        }
      }
    }

    // All model candidates exhausted – try Groq fallback before giving up
    if (config.groqFallback?.apiKey) {
      try {
        return await callGroqFallback(image, promptText, config.groqFallback, signal)
      } catch {
        // Groq fallback also failed, throw the original OpenRouter error
      }
    }
    throw lastError
  } else {
    // Default Gemini path
    const url = `${GEMINI_BASE_URL}/v1beta/models/${encodeURIComponent(config.model)}:generateContent`
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey,
      },
      body: JSON.stringify({
        contents: [{
          parts: image
            ? [
                {
                  inline_data: {
                    mime_type: image.mimeType,
                    data: image.base64Data,
                  },
                },
                { text: promptText },
              ]
            : [{ text: promptText }],
        }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: schema,
        },
      }),
      signal,
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} · ${await parseGeminiError(response)}`)
    }

    const payload = await response.json() as GeminiGenerateContentResponse
    const text = extractGeminiText(payload)
    return { text, model: config.model, provider: config.provider }
  }
}

async function analyzeGalleryImageWithGemini(
  entry: StoredGalleryEntry,
  collections: StoredImageCollection[],
  config: GeminiGalleryConfig
): Promise<Pick<StoredGalleryEntry, 'tags' | 'aiTagging'>> {
  const isCustomLlm = config.provider === 'openrouter' || config.provider === 'openai-compatible'
  const providerLabel = getAiProviderLabel(config.provider)
  const generatedAt = new Date().toISOString()

  if (!config.apiKey) {
    return {
      tags: entry.tags,
      aiTagging: {
        status: 'unavailable',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: isCustomLlm ? `API-Key fuer ${providerLabel} ist nicht konfiguriert` : 'GEMINI_API_KEY ist nicht konfiguriert',
        collectionSuggestions: [],
      },
    }
  }

  const image = parseDataUrlImage(entry.previewImage ?? entry.sourceImage ?? '')
  if (!image) {
    return {
      tags: entry.tags,
      aiTagging: {
        status: 'failed',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: 'Kein unterstuetztes Galerie-Bild fuer KI-Tagging gefunden',
        collectionSuggestions: [],
      },
    }
  }

  if (image.byteLength > GEMINI_GALLERY_MAX_INLINE_IMAGE_BYTES) {
    return {
      tags: entry.tags,
      aiTagging: {
        status: 'failed',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: `Galerie-Bild ist zu gross fuer ${providerLabel} Inline-Analyse`,
        collectionSuggestions: [],
      },
    }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), GEMINI_GALLERY_TIMEOUT_MS)

  try {
    const prompt = createGalleryAnalysisPrompt(entry, collections)
    const schema = createGeminiGallerySchema()
    const maxAttempts = config.provider === 'openrouter' ? LLM_CONTENT_RETRY_ATTEMPTS : 1
    let lastContentError: unknown = null
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const response = await callLlmService(image, prompt, schema, config, controller.signal)

        if (!response.text) {
          throw new Error('LLM hat keine Analyse zurueckgegeben')
        }

        const analysis = parseGeminiJson<GeminiGalleryAnalysisPayload>(response.text)
        const generatedTags = normalizeGalleryTags(analysis.tags).slice(0, GALLERY_AI_TAG_LIMIT)
        if (generatedTags.length < GALLERY_AI_MIN_TAG_LIMIT) {
          throw new Error(`LLM hat nur ${generatedTags.length} nutzbare Tags erzeugt`)
        }
        const rejectedAiTagKeys = new Set((entry.rejectedAiTags ?? []).map(getGalleryTagMatchKey))
        const tags = normalizeGalleryTags([
          ...(entry.tags ?? []).filter((tag) => tag.source !== 'gemini'),
          ...generatedTags.filter((tag) => !rejectedAiTagKeys.has(getGalleryTagMatchKey(tag.label))),
        ])
        const collectionSuggestions = normalizeGalleryCollectionSuggestions(analysis.collectionSuggestions, collections)

        return {
          tags,
          aiTagging: {
            status: 'tagged',
            provider: response.provider,
            model: response.model ?? config.model,
            generatedAt,
            error: null,
            collectionSuggestions,
          },
        }
      } catch (error) {
        lastContentError = error
        if (attempt >= maxAttempts - 1 || error instanceof DOMException && error.name === 'AbortError') {
          throw error
        }
      }
    }
    throw lastContentError
  } catch (error) {
    const message = error instanceof DOMException && error.name === 'AbortError'
      ? 'LLM hat zu lange fuer das Galerie-Tagging gebraucht'
      : getErrorDetail(error)

    return {
      tags: entry.tags,
      aiTagging: {
        status: 'failed',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: message,
        collectionSuggestions: [],
      },
    }
  } finally {
    clearTimeout(timeout)
  }
}

function createSaveTitlePrompt(config: StoredPuzzleConfig): string {
  return [
    'Gib diesem Schiebepuzzle-Motiv einen kurzen, kreativen deutschen Titel.',
    'Der Titel soll 2 bis 6 Woerter haben, gut in eine Spielstandliste passen und auf sichtbaren Bildinhalten oder offensichtlicher Stimmung basieren.',
    'Keine Dateinamen, keine technischen Begriffe, keine Anfuehrungszeichen, keine sensiblen personenbezogenen Vermutungen.',
    '',
    `Puzzle-Groesse: ${config.rows}x${config.cols}`,
    'Antwortformat: Nur JSON, keine Markdown-Fences. Schema: {"title":"Kurzer deutscher Titel"}.',
  ].join('\n')
}

function createGeminiSaveTitleSchema(): object {
  return {
    type: 'object',
    properties: {
      title: { type: 'string' },
    },
    required: ['title'],
  }
}

function parseSaveTitlePayload(text: string): GeminiSaveTitlePayload {
  try {
    return parseGeminiJson<GeminiSaveTitlePayload>(text)
  } catch {
    return { title: sanitizeGeneratedSaveTitle(text) }
  }
}

async function generateSaveTitleWithGemini(
  save: StoredSaveFile,
  config: GeminiGalleryConfig
): Promise<{
  title: string | null
  aiTitle: StoredSaveAiTitle
}> {
  const generatedAt = new Date().toISOString()
  const isCustomLlm = config.provider === 'openrouter' || config.provider === 'openai-compatible'
  const providerLabel = getAiProviderLabel(config.provider)

  if (!config.apiKey) {
    return {
      title: null,
      aiTitle: {
        status: 'unavailable',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: isCustomLlm ? `API-Key fuer ${providerLabel} ist nicht konfiguriert` : 'GEMINI_API_KEY ist nicht konfiguriert',
      },
    }
  }

  const image = parseDataUrlImage(save.previewImage || save.croppedImage || save.image)
  if (!image) {
    return {
      title: null,
      aiTitle: {
        status: 'failed',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: 'Kein unterstuetztes Spielstand-Bild fuer KI-Titel gefunden',
      },
    }
  }

  if (image.byteLength > GEMINI_SAVE_TITLE_MAX_INLINE_IMAGE_BYTES) {
    return {
      title: null,
      aiTitle: {
        status: 'failed',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: `Spielstand-Bild ist zu gross fuer ${providerLabel} Inline-Analyse`,
      },
    }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), GEMINI_SAVE_TITLE_TIMEOUT_MS)

  try {
    const prompt = createSaveTitlePrompt(save.config)
    const schema = createGeminiSaveTitleSchema()
    const maxAttempts = config.provider === 'openrouter' ? LLM_CONTENT_RETRY_ATTEMPTS : 1
    let lastContentError: unknown = null
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const response = await callLlmService(image, prompt, schema, config, controller.signal)

        if (!response.text) {
          throw new Error('LLM hat keinen Spielstand-Titel zurueckgegeben')
        }

        const analysis = parseSaveTitlePayload(response.text)
        const title = sanitizeGeneratedSaveTitle(analysis.title)
        if (!title) {
          throw new Error('LLM hat keinen nutzbaren Spielstand-Titel erzeugt')
        }

        return {
          title,
          aiTitle: {
            status: 'generated',
            provider: response.provider,
            model: response.model ?? config.model,
            generatedAt,
            error: null,
          },
        }
      } catch (error) {
        lastContentError = error
        if (attempt >= maxAttempts - 1 || error instanceof DOMException && error.name === 'AbortError') {
          throw error
        }
      }
    }
    throw lastContentError
  } catch (error) {
    const message = error instanceof DOMException && error.name === 'AbortError'
      ? 'LLM hat zu lange fuer den Spielstand-Titel gebraucht'
      : getErrorDetail(error)

    return {
      title: null,
      aiTitle: {
        status: 'failed',
        provider: config.provider,
        model: config.model,
        generatedAt,
        error: message,
      },
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch (error) {
    if (!isMissingFileError(error)) throw Error('Datei nicht lesbar: ' + path.basename(filePath) + '. Bitte ein Backup wiederherstellen.')
    return null
  }
}

async function readTextFile(filePath: string): Promise<string | null> {
  try {
    return await readFile(filePath, 'utf-8')
  } catch {
    return null
  }
}

function sanitizeRunMetrics(input: unknown, fallbackMoveCount: number = 0): StoredRunMetrics {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  const ghostUsageByMode = sanitizeGhostUsageByMode(source.ghostUsageByMode)
  const heatmapUsageByMode = sanitizeHeatmapUsageByMode(source.heatmapUsageByMode)
  return {
    actionMoves: Math.max(fallbackMoveCount, sanitizeCount(source.actionMoves)),
    undoCount: sanitizeCount(source.undoCount),
    redoCount: sanitizeCount(source.redoCount),
    hintCount: sanitizeCount(source.hintCount),
    suggestedMoveCount: sanitizeCount(source.suggestedMoveCount),
    ghostUsageCount: sanitizeCount(source.ghostUsageCount),
    ghostUsageDurationMs: sanitizeCount(source.ghostUsageDurationMs),
    ghostUsageByMode: Object.keys(ghostUsageByMode).length > 0 ? ghostUsageByMode : undefined,
    heatmapUsageCount: sanitizeCount(source.heatmapUsageCount),
    heatmapUsageDurationMs: sanitizeCount(source.heatmapUsageDurationMs),
    heatmapUsageByMode: Object.keys(heatmapUsageByMode).length > 0 ? heatmapUsageByMode : undefined,
  }
}

function sanitizeGhostUsageByMode(input: unknown): Partial<Record<'image' | 'contours' | 'edges', number>> {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  return {
    ...(source.image !== undefined ? { image: sanitizeCount(source.image) } : {}),
    ...(source.contours !== undefined ? { contours: sanitizeCount(source.contours) } : {}),
    ...(source.edges !== undefined ? { edges: sanitizeCount(source.edges) } : {}),
  }
}

function sanitizeHeatmapUsageByMode(input: unknown): Partial<Record<'classic' | 'arrows' | 'delta', number>> {
  const source = input && typeof input === 'object' ? (input as Record<string, unknown>) : {}
  return {
    ...(source.classic !== undefined ? { classic: sanitizeCount(source.classic) } : {}),
    ...(source.arrows !== undefined ? { arrows: sanitizeCount(source.arrows) } : {}),
    ...(source.delta !== undefined ? { delta: sanitizeCount(source.delta) } : {}),
  }
}

function sanitizeProgress(progress: unknown): StoredSaveProgress {
  const input = progress && typeof progress === 'object' ? (progress as Record<string, unknown>) : {}
  const moveCount = sanitizeCount(input.moveCount)
  const challengeTarget = sanitizeGalleryChallengeTarget(input.challengeTarget)
  const challengeMode = sanitizeChallengeMode(input.challengeMode)
  const normalizedProgress: StoredSaveProgress = {
    ...input,
    moveCount,
    elapsedTime: sanitizeCount(input.elapsedTime),
    runMetrics: sanitizeRunMetrics(input.runMetrics, moveCount),
  }
  if (challengeTarget) {
    normalizedProgress.challengeTarget = challengeTarget
    if (challengeTarget.medalRulesVersion === 2) {
      normalizedProgress.challengeMode = 'medal'
    } else if (challengeMode) {
      normalizedProgress.challengeMode = challengeMode
    } else if (challengeTarget.synthetic) {
      normalizedProgress.challengeMode = 'soft'
    }
  } else {
    delete normalizedProgress.challengeTarget
    delete normalizedProgress.challengeMode
  }
  return normalizedProgress
}

function sanitizeSaveTitleSource(value: unknown): StoredSaveTitleSource | undefined {
  return value === 'manual' || value === 'gemini' || value === 'reused' || value === 'fallback'
    ? value
    : undefined
}

function sanitizeSaveAiTitle(value: unknown): StoredSaveAiTitle | undefined {
  if (!value || typeof value !== 'object') return undefined

  const input = value as {
    status?: unknown
    provider?: unknown
    model?: unknown
    generatedAt?: unknown
    error?: unknown
    reusedFromSaveId?: unknown
  }
  const status: StoredSaveAiTitleStatus =
    input.status === 'generated'
    || input.status === 'reused'
    || input.status === 'failed'
    || input.status === 'unavailable'
    || input.status === 'pending'
      ? input.status
      : 'generated'

  return {
    status,
    provider: input.provider === 'groq' ? 'groq' : normalizeAiProvider(input.provider),
    model: typeof input.model === 'string' && input.model.length > 0 ? input.model : null,
    generatedAt: typeof input.generatedAt === 'string' && input.generatedAt.length > 0 ? input.generatedAt : null,
    error: typeof input.error === 'string' && input.error.length > 0 ? input.error.slice(0, 240) : null,
    reusedFromSaveId: typeof input.reusedFromSaveId === 'string' && input.reusedFromSaveId.length > 0
      ? input.reusedFromSaveId
      : null,
  }
}

function sanitizeImageFingerprint(value: unknown): string | undefined {
  return typeof value === 'string' && /^sha256:[a-f0-9]{64}$/i.test(value)
    ? value.toLocaleLowerCase()
    : undefined
}

function toSummary(save: Pick<StoredSaveFile, 'id' | 'name' | 'createdAt' | 'updatedAt' | 'previewImage' | 'config' | 'progress'>): SaveSummary {
  const titleSource = sanitizeSaveTitleSource((save as Partial<StoredSaveFile>).titleSource)
  const aiTitle = sanitizeSaveAiTitle((save as Partial<StoredSaveFile>).aiTitle)
  const imageFingerprint = sanitizeImageFingerprint((save as Partial<StoredSaveFile>).imageFingerprint)
  const imageTheme = sanitizeImageThemePalette((save as Partial<StoredSaveFile>).imageTheme)

  return {
    id: save.id,
    name: save.name,
    ...((save as StoredSaveFile).pinned ? { pinned: true } : {}),
    createdAt: save.createdAt,
    updatedAt: save.updatedAt,
    previewImage: save.previewImage,
    config: save.config,
    moves: sanitizeCount(save.progress?.moveCount),
    elapsedTime: sanitizeCount(save.progress?.elapsedTime),
    ...(save.progress?.runMetrics ? { runMetrics: save.progress.runMetrics } : {}),
    ...(save.progress?.challengeTarget ? { challengeTarget: save.progress.challengeTarget as StoredGalleryChallengeTarget } : {}),
    ...(save.progress?.challengeMode ? { challengeMode: save.progress.challengeMode as 'soft' | 'qualification' | 'medal' } : {}),
    ...(imageFingerprint ? { imageFingerprint } : {}),
    ...(titleSource ? { titleSource } : {}),
    ...(aiTitle ? { aiTitle } : {}),
    ...(imageTheme ? { imageTheme } : {}),
  }
}

async function readStructuredSaveMeta(saveId: string): Promise<StoredSaveMetaFile | null> {
  const meta = await readJsonFile<StoredSaveMetaFile>(saveMetaPath(saveId))
  if (!meta || typeof meta.id !== 'string' || !isValidPuzzleConfig(meta.config)) {
    return null
  }

  const imageFingerprint = sanitizeImageFingerprint(meta.imageFingerprint)
  const titleSource = sanitizeSaveTitleSource(meta.titleSource)
  const aiTitle = sanitizeSaveAiTitle(meta.aiTitle)
  const imageTheme = sanitizeImageThemePalette(meta.imageTheme)

  return {
    id: meta.id,
    generation: meta.generation,
    ...(meta.pinned ? { pinned: true } : {}),
    name: sanitizeTextValue(meta.name, generateSaveName()),
    createdAt: sanitizeTextValue(meta.createdAt, new Date().toISOString()),
    updatedAt: sanitizeTextValue(meta.updatedAt, meta.createdAt),
    previewImage: sanitizeTextValue(meta.previewImage, ''),
    config: meta.config,
    ...(imageFingerprint ? { imageFingerprint } : {}),
    ...(titleSource ? { titleSource } : {}),
    ...(aiTitle ? { aiTitle } : {}),
    ...(imageTheme ? { imageTheme } : {}),
  }
}

async function readStructuredSaveProgress(saveId: string, generation?: string): Promise<StoredSaveProgress> {
  const progressFile = await readJsonFile<StoredSaveProgressFile>(saveProgressPath(saveId))
  if (!progressFile?.progress || (generation && progressFile.generation !== generation)) {
    throw Error('Unvollständiger Spielstand. Die vorherige Fassung bleibt erhalten.')
  }
  return sanitizeProgress(progressFile.progress)
}

async function readLegacySaveById(saveId: string): Promise<StoredSaveFile | null> {
  try {
    const raw = await readFile(legacySaveFilePath(saveId), 'utf-8')
    return JSON.parse(raw) as StoredSaveFile
  } catch (error) {
    if (!isMissingFileError(error)) throw Error('Älterer Spielstand nicht lesbar: ' + saveId)
    return null
  }
}

async function readSaveById(saveId: string): Promise<StoredSaveFile | null> {
  const meta = await readStructuredSaveMeta(saveId)
  if (meta) {
    const [progress, image, croppedImage] = await Promise.all([
      readStructuredSaveProgress(saveId, meta.generation),
      readTextFile(saveImagePath(saveId)),
      readTextFile(saveCroppedImagePath(saveId)),
    ])

    if (!image || !croppedImage) {
      return null
    }

    return {
      ...meta,
      image,
      croppedImage,
      progress,
    }
  }

  return readLegacySaveById(saveId)
}

async function writeStructuredSave(save: StoredSaveFile): Promise<void> {
  await ensureSavesDir()


  const meta: StoredSaveMetaFile = {
    id: save.id,
    name: save.name,
    createdAt: save.createdAt,
    updatedAt: save.updatedAt,
    previewImage: save.previewImage,
    config: save.config,
    ...(save.imageFingerprint ? { imageFingerprint: save.imageFingerprint } : {}),
    ...(save.pinned ? { pinned: true } : {}),
    ...(save.titleSource ? { titleSource: save.titleSource } : {}),
    ...(save.aiTitle ? { aiTitle: save.aiTitle } : {}),
    ...(save.imageTheme ? { imageTheme: save.imageTheme } : {}),
  }
  const progressFile: StoredSaveProgressFile = {
    progress: sanitizeProgress(save.progress),
  }

  await commitSave(saveDirPath(save.id), meta, progressFile, [save.image, save.croppedImage])
  await rm(legacySaveFilePath(save.id), { force: true })
}

async function updateSaveProgress(saveId: string, progress: StoredSaveProgress): Promise<SaveSummary | null> {
  const meta = await readStructuredSaveMeta(saveId)
  if (meta) {
    await readStructuredSaveProgress(saveId,meta.generation)
    const nextUpdatedAt = new Date().toISOString()
    const nextMeta: StoredSaveMetaFile = {
      ...meta,
      updatedAt: nextUpdatedAt,
    }
    const nextProgress = sanitizeProgress(progress)

    await commitSave(saveDirPath(saveId), nextMeta, { progress: nextProgress })

    return toSummary({
      ...nextMeta,
      progress: nextProgress,
    })
  }

  const legacy = await readLegacySaveById(saveId)
  if (!legacy) {
    return null
  }

  const migrated: StoredSaveFile = {
    ...legacy,
    progress: sanitizeProgress(progress),
    updatedAt: new Date().toISOString(),
  }
  await writeStructuredSave(migrated)
  return toSummary(migrated)
}

async function deleteAllSaves(): Promise<void> {
  await ensureSavesDir()
  const entries = await readdir(dataDir(), { withFileTypes: true })
  const deleteTasks: Array<Promise<void>> = []

  for (const entry of entries) {
    if (entry.isDirectory() && isValidSaveId(entry.name)) {
      deleteTasks.push(removeSaveDirectory(saveDirPath(entry.name)))
      continue
    }

    if (!entry.isFile() || !entry.name.endsWith('.json') || isReservedDataFilename(entry.name)) {
      continue
    }

    const saveId = entry.name.slice(0, -5)
    if (!isValidSaveId(saveId)) continue
    deleteTasks.push(rm(legacySaveFilePath(saveId), { force: true }))
  }

  await Promise.all(deleteTasks)
}

async function deleteSaveById(saveId: string): Promise<void> {
  await Promise.all([
    removeSaveDirectory(saveDirPath(saveId)),
    rm(legacySaveFilePath(saveId), { force: true }),
  ])
}

function listSaveCatalog(mode: 'metadata'): Promise<StoredSaveMetaFile[]>
function listSaveCatalog(mode: 'summary'): Promise<SaveSummary[]>
async function listSaveCatalog(mode: 'metadata' | 'summary'): Promise<StoredSaveMetaFile[]> {
  await ensureSavesDir()
  const entries = await readdir(dataDir(), { withFileTypes: true })
  const summaries: StoredSaveMetaFile[] = []

  async function readSummary(entry: typeof entries[number]) {
    if (entry.isDirectory() && isValidSaveId(entry.name)) {
      const meta = await readStructuredSaveMeta(entry.name)
      if (!meta || mode === 'metadata') return meta
      return toSummary({...meta, progress: await readStructuredSaveProgress(entry.name,meta.generation)})
    }

    if (!entry.isFile() || !entry.name.endsWith('.json') || isReservedDataFilename(entry.name)) {
      return null
    }

    const saveId = entry.name.slice(0, -5)
    if (!isValidSaveId(saveId)) return null
    const legacy = await readLegacySaveById(saveId)
    return legacy ? toSummary(legacy) : null
  }

  // Limit concurrent reads because legacy files also contain the full images.
  const batchSize = 4
  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = await Promise.all(entries.slice(i, i + batchSize).map(readSummary))
    for (const summary of batch) if (summary) summaries.push(summary)
  }

  summaries.sort((a, b) => getIsoTimestampValue(b.updatedAt) - getIsoTimestampValue(a.updatedAt))
  return summaries
}

async function listAllSaveData(): Promise<StoredSaveFile[]> {
  const summaries = await listSaveCatalog('metadata')
  const loadedSaves = await Promise.all(summaries.map((summary) => readSaveById(summary.id)))

  return loadedSaves
    .filter((save): save is StoredSaveFile => save !== null)
    .sort((a, b) => getIsoTimestampValue(b.updatedAt) - getIsoTimestampValue(a.updatedAt))
}

function limitSavesToRetention<T extends { updatedAt: string }>(saves: T[], limit: number): T[] {
  if (limit < 1) {
    return []
  }

  return [...saves]
    .sort((a, b) => getIsoTimestampValue(b.updatedAt) - getIsoTimestampValue(a.updatedAt))
    .slice(0, limit)
}

function hasReusableSaveTitle(save: Pick<StoredSaveFile, 'name'> & Partial<StoredSaveFile>): boolean {
  const titleSource = sanitizeSaveTitleSource(save.titleSource)
  const aiTitle = sanitizeSaveAiTitle(save.aiTitle)
  return (
    !!sanitizeGeneratedSaveTitle(save.name)
    && titleSource !== 'fallback'
    && (titleSource === 'gemini' || titleSource === 'reused' || aiTitle?.status === 'generated' || aiTitle?.status === 'reused')
  )
}

async function findReusableSaveTitleByFingerprint(
  imageFingerprint: string,
  excludeSaveId?: string
): Promise<StoredSaveMetaFile | null> {
  const saves = await listSaveCatalog('metadata')
  return saves.find((save) => (
    save.id !== excludeSaveId
    && save.imageFingerprint === imageFingerprint
    && hasReusableSaveTitle(save)
  )) ?? null
}

async function updateSaveTitleMetadata(
  saveId: string,
  updates: {
    name?: string
    imageFingerprint?: string
    titleSource?: StoredSaveTitleSource
    aiTitle?: StoredSaveAiTitle
  }
): Promise<SaveSummary | null> {
  return withStorage(dataDir(), async () => {
  const save = await readSaveById(saveId)
  if (!save) return null
  if (updates.imageFingerprint && save.imageFingerprint && updates.imageFingerprint !== save.imageFingerprint) return toSummary(save)
  if (save.titleSource === "manual") return toSummary(save)
  const nextSave: StoredSaveFile = {
    ...save,
    ...(updates.name ? { name: updates.name } : {}),
    ...(updates.imageFingerprint ? { imageFingerprint: updates.imageFingerprint } : {}),
    ...(updates.titleSource ? { titleSource: updates.titleSource } : {}),
    ...(updates.aiTitle ? { aiTitle: updates.aiTitle } : {}),
  }

  await writeStructuredSave(nextSave)
  return toSummary(nextSave)
  })
}

function toBackupSaveResponse(
  save: StoredSaveFile,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupSaveResponse {
  return {
    ...toSummary(save),
    previewImage: assetRegistry.store(save.previewImage),
    image: assetRegistry.store(save.image),
    croppedImage: assetRegistry.store(save.croppedImage),
    progress: sanitizeProgress(save.progress),
  }
}

function sanitizeTextValue(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback
}

function normalizeImportedSave(
  entry: unknown,
  index: number,
  usedIds: Set<string>,
  assets: BackupAssetMap = {}
): StoredSaveFile | null {
  if (!entry || typeof entry !== 'object') return null

  const input = entry as Record<string, unknown>
  if (
    !isValidPuzzleConfig(input.config)
    || typeof input.progress !== 'object'
    || input.progress === null
  ) {
    return null
  }

  const image = resolveBackupImageValue(input.image, assets)
  const croppedImage = resolveBackupImageValue(input.croppedImage, assets)
  if (!image || !croppedImage) {
    return null
  }

  const requestedId = typeof input.id === 'string' && isValidSaveId(input.id) ? input.id : null
  const saveId = requestedId && !usedIds.has(requestedId) ? requestedId : randomUUID()
  usedIds.add(saveId)

  const createdAt = sanitizeTextValue(input.createdAt, new Date().toISOString())
  const updatedAt = sanitizeTextValue(input.updatedAt, createdAt)
  const previewImage = resolveBackupImageValue(input.previewImage, assets) ?? croppedImage
  const imageFingerprint = sanitizeImageFingerprint(input.imageFingerprint) ?? createImageFingerprint(previewImage)
  const titleSource = sanitizeSaveTitleSource(input.titleSource)
  const aiTitle = sanitizeSaveAiTitle(input.aiTitle)
  const imageTheme = sanitizeImageThemePalette(input.imageTheme)

  return {
    id: saveId,
    ...(input.pinned === true ? { pinned: true } : {}),
    name: sanitizeTextValue(input.name, `Importierter Spielstand ${index + 1}`),
    createdAt,
    updatedAt,
    image,
    croppedImage,
    previewImage,
    config: input.config,
    progress: sanitizeProgress(input.progress),
    ...(imageFingerprint ? { imageFingerprint } : {}),
    ...(titleSource ? { titleSource } : {}),
    ...(aiTitle ? { aiTitle } : {}),
    ...(imageTheme ? { imageTheme } : {}),
  }
}

function validateBackupPayload(payload: unknown): payload is {
  app?: unknown
  version?: unknown
  savedGames?: unknown
  stats?: unknown
  gallery?: unknown
  collections?: unknown
  tagCategoryCache?: unknown
  customTagCategories?: unknown
  assets?: unknown
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as Record<string, unknown>
  return (
    (input.app === undefined || input.app === 'schiebepuzzle')
    && (
      input.version === undefined
      || input.version === 1
      || input.version === 2
      || input.version === 3
      || input.version === 4
    )
    && (input.savedGames === undefined || Array.isArray(input.savedGames))
  )
}

async function buildBackupResponse(): Promise<BackupResponse> {
  const [saves, stats, gallery, tagCategoryCache, customTagCategories] = await Promise.all([
    listAllSaveData(),
    readStatsFile(),
    readGalleryFile(),
    readTagCategoryCacheFile(),
    readCustomTagCategoriesFile(),
  ])
  const retainedSaves = limitSavesToRetention(saves, MAX_SAVED_GAMES)
  const collections = await readCollectionsFile(gallery)
  const assetRegistry = createBackupAssetRegistry()
  const rawSavedGames = retainedSaves.map((save) => toBackupSaveResponse(save, assetRegistry))
  const rawStatsResponse = toBackupStatsResponse(stats, assetRegistry)
  const rawGalleryResponse = toBackupGalleryResponse(gallery, assetRegistry)
  assetRegistry.finalize()

  const savedGames = rawSavedGames.map((save) => materializeBackupSaveResponse(save, assetRegistry))
  const statsResponse = materializeBackupStatsResponse(rawStatsResponse, assetRegistry)
  const galleryResponse = materializeBackupGalleryResponse(rawGalleryResponse, assetRegistry)
  const assets = normalizeBackupAssetMap(assetRegistry.assets)

  return {
    app: 'schiebepuzzle',
    version: BACKUP_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    savedGames,
    stats: statsResponse,
    gallery: galleryResponse,
    collections: toCollectionsResponse(collections),
    tagCategoryCache,
    customTagCategories,
    ...(Object.keys(assets).length > 0 ? { assets } : {}),
  }
}

async function importBackupPayload(payload: {
  savedGames?: unknown
  stats?: unknown
  gallery?: unknown
  collections?: unknown
  tagCategoryCache?: unknown
  customTagCategories?: unknown
  assets?: unknown
}): Promise<BackupImportResponse> {
  const importedAt = new Date().toISOString()
  const assets = normalizeBackupAssetMap(payload.assets)
  const rawSaves = Array.isArray(payload.savedGames) ? payload.savedGames : []
  const usedIds = new Set<string>()
  const importedSaves = rawSaves
    .map((entry, index) => normalizeImportedSave(entry, index, usedIds, assets))
    .filter((entry): entry is StoredSaveFile => entry !== null)
  const retainedImportedSaves = limitSavesToRetention(importedSaves, MAX_SAVED_GAMES)

  const importedStats = normalizeStatsFile(payload.stats, assets)
  const importedGallery = payload.gallery === null || payload.gallery === undefined
    ? createGalleryFileFromCompletionHistory(importedStats.completionHistory, importedStats.lastUpdatedAt)
    : normalizeGalleryFile(payload.gallery, assets)
  const importedCollections = normalizeCollectionsFile(payload.collections, importedGallery)
  const importedCustomTagCategories = normalizeCustomTagCategoriesFile(payload.customTagCategories)
  const importedTagCategoryCache = normalizeTagCategoryCacheFile(
    payload.tagCategoryCache,
    new Set([
      ...STATIC_TAG_CATEGORY_IDS,
      ...importedCustomTagCategories.categories.map((category) => category.id),
    ])
  )

  await replaceDirectory(dataDir(), stage => inDirectory(stage, async () => {
    for (const save of retainedImportedSaves) await writeStructuredSave(save)
    await writeStatsFile(importedStats)
    await writeGalleryFile(importedGallery)
    await writeCollectionsFile(importedCollections)
    await writeTagCategoryCacheFile(importedTagCategoryCache)
    await writeCustomTagCategoriesFile(importedCustomTagCategories)
    if ((await listAllSaveData()).length !== retainedImportedSaves.length) throw Error('Importprüfung fehlgeschlagen.')
    for (const name of await readdir(stage)) {
      if (name.endsWith('.json')) JSON.parse(await readFile(gameFile(name), 'utf8'))
    }
  }))

  return {
    importedAt,
    savedGames: (await listSaveCatalog('summary')).slice(0, MAX_SAVED_GAMES),
    stats: toStatsResponse(importedStats),
    gallery: toGalleryResponse(importedGallery),
    collections: toCollectionsResponse(importedCollections),
    tagCategoryCatalog: toTagCategoryCatalog(importedTagCategoryCache, importedCustomTagCategories),
  }
}

function createBackupFileName(exportedAt: string): string {
  const stamp = exportedAt.replace(/[:.]/g, '-').replace('T', '_').replace('Z', '')
  return `schiebepuzzle-backup-${stamp}${BACKUP_FILE_EXTENSION}`
}

function getBackupFileGalleryEntriesCount(gallery: unknown): number {
  if (!gallery || typeof gallery !== 'object') {
    return 0
  }

  const input = gallery as { totalEntries?: unknown; entries?: unknown }
  if (typeof input.totalEntries === 'number' && Number.isFinite(input.totalEntries)) {
    return Math.max(0, Math.round(input.totalEntries))
  }

  return Array.isArray(input.entries) ? input.entries.length : 0
}

function getBackupGalleryImageKey(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) {
    return `image:${value}`
  }

  if (!value || typeof value !== 'object') {
    return null
  }

  const input = value as { assetId?: unknown }
  return typeof input.assetId === 'string' && input.assetId.trim()
    ? `asset:${input.assetId}`
    : null
}

function getBackupFileGalleryMotifsCount(gallery: unknown): number {
  if (!gallery || typeof gallery !== 'object') {
    return 0
  }

  const input = gallery as { entries?: unknown }
  if (!Array.isArray(input.entries)) {
    return 0
  }

  const motifs = new Set<string>()
  input.entries.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      motifs.add(`missing:${index}`)
      return
    }

    const galleryEntry = entry as { id?: unknown; previewImage?: unknown; sourceImage?: unknown }
    const motifKey = getBackupGalleryImageKey(galleryEntry.sourceImage)
      ?? getBackupGalleryImageKey(galleryEntry.previewImage)
      ?? `missing:${typeof galleryEntry.id === 'string' ? galleryEntry.id : index}`
    motifs.add(motifKey)
  })

  return motifs.size
}

function safePreferences(input: unknown) {
  if (!input || typeof input !== 'object') return undefined
  const allowed = ['puzzle-theme-mode','puzzle-theme-intensity','puzzle-emotion-theme-enabled',
    'schiebepuzzle.emptyTileLevel','schiebepuzzle.musicVolume','schiebepuzzle.musicStyle','schiebepuzzle.musicMuted',
    'largeText','contrast','still','hideBoard','spokenBoard','askAid','silentEffects']
  return Object.fromEntries(Object.entries(input).filter(([key,value]) =>
    allowed.includes(key) && typeof value === 'string' && value.length < 100))
}

function buildBackupFileResponse(
  fileName: string,
  backup: {
    exportedAt?: unknown
    savedGames?: unknown
    stats?: unknown
    gallery?: unknown
  },
  size: number,
  modifiedAt: string,
  alreadyCurrent: boolean = false,
  deletedBackupFileNames: string[] = [],
  retentionLimit: number = MAX_BACKUP_FILES
): BackupFileResponse {
  const extra = backup as {preferences?: unknown; assets?: unknown}
  const assets = normalizeBackupAssetMap(extra.assets)
  const skipped: string[] = []
  const ids = new Set<string>()
  const saves = (Array.isArray(backup.savedGames) ? backup.savedGames : []).flatMap((raw,i) => {
    const save = normalizeImportedSave(raw,i,ids,assets)
    if (!save) skipped.push('Ungültiger Eintrag ' + (i + 1))
    return save ? [save] : []
  })
  skipped.push(...limitSavesToRetention(saves,saves.length).slice(MAX_SAVED_GAMES).map(s => s.name))
  const stats = backup.stats && typeof backup.stats === 'object'
    ? (backup.stats as { totalSolved?: unknown })
    : null

  return {
    fileName,
    exportedAt: typeof backup.exportedAt === 'string' ? backup.exportedAt : null,
    savedGamesCount: Math.min(MAX_SAVED_GAMES, saves.length),
    preferences: safePreferences(extra.preferences),
    skipped,
    totalSolved: sanitizeCount(stats?.totalSolved),
    galleryEntriesCount: getBackupFileGalleryEntriesCount(backup.gallery),
    galleryMotifsCount: getBackupFileGalleryMotifsCount(backup.gallery),
    size: Math.max(0, Math.round(size)),
    modifiedAt,
    alreadyCurrent,
    deletedBackupFileNames,
    retentionLimit,
  }
}

function createBackupComparisonHash(backup: {
  app?: unknown
  version?: unknown
  savedGames?: unknown
  stats?: unknown
  gallery?: unknown
  collections?: unknown
  assets?: unknown
}): string {
  const comparableBackup = {
    app: backup.app === 'schiebepuzzle' ? backup.app : 'schiebepuzzle',
    version: backup.version === 3 ? 3 : backup.version === 2 ? 2 : 1,
    preferences: (backup as BackupResponse).preferences,
    tagCache: (backup as BackupResponse).tagCategoryCache,
    customTags: (backup as BackupResponse).customTagCategories,
    assets: normalizeBackupAssetMap(backup.assets),
    savedGames: Array.isArray(backup.savedGames) ? backup.savedGames : [],
    stats: backup.stats ?? null,
    gallery: backup.gallery ?? null,
    collections: backup.collections ?? null,
  }

  return createHash('sha256').update(JSON.stringify(comparableBackup)).digest('hex')
}

async function findMatchingBackupFile(backup: BackupResponse): Promise<BackupFileResponse | null> {
  await ensureBackupsDir()
  const entries = await readdir(sibling('backups'), { withFileTypes: true })
  const targetHash = createBackupComparisonHash(backup)
  let newestMatch: BackupFileResponse | null = null

  for (const entry of entries) {
    if (!entry.isFile() || !isValidBackupFileName(entry.name)) {
      continue
    }

    try {
      const filePath = backupFilePath(entry.name)
      const [raw, fileStats] = await Promise.all([
        readFile(filePath),
        stat(filePath),
      ])
      const payload = parseBackupPayloadFromFileContent(raw, entry.name)
      if (!validateBackupPayload(payload)) {
        continue
      }

      if (createBackupComparisonHash(payload as {
        app?: unknown
        version?: unknown
        savedGames?: unknown
        stats?: unknown
        gallery?: unknown
        collections?: unknown
        assets?: unknown
      }) !== targetHash) {
        continue
      }

      const match = buildBackupFileResponse(
        entry.name,
        payload as {
          exportedAt?: unknown
          savedGames?: unknown
          stats?: unknown
          gallery?: unknown
        },
        fileStats.size,
        fileStats.mtime.toISOString(),
        true
      )

      if (!newestMatch || getIsoTimestampValue(match.modifiedAt) > getIsoTimestampValue(newestMatch.modifiedAt)) {
        newestMatch = match
      }
    } catch {
      continue
    }
  }

  return newestMatch
}

async function listBackupFiles(): Promise<BackupFileResponse[]> {
  await ensureBackupsDir()
  const entries = await readdir(sibling('backups'), { withFileTypes: true })

  const backups = await Promise.all(entries.map(async (entry) => {
    if (!entry.isFile() || !isValidBackupFileName(entry.name)) {
      return null
    }

    try {
      const filePath = backupFilePath(entry.name)
      const [raw, fileStats] = await Promise.all([
        readFile(filePath),
        stat(filePath),
      ])
      const payload = parseBackupPayloadFromFileContent(raw, entry.name)
      if (!validateBackupPayload(payload)) {
        return null
      }

      return buildBackupFileResponse(
        entry.name,
        payload as {
          exportedAt?: unknown
          savedGames?: unknown
          stats?: unknown
          gallery?: unknown
        },
        fileStats.size,
        fileStats.mtime.toISOString()
      )
    } catch {
      return null
    }
  }))

  return backups
    .filter((entry): entry is BackupFileResponse => entry !== null)
    .sort((a, b) => {
      const modifiedDiff = getIsoTimestampValue(b.modifiedAt) - getIsoTimestampValue(a.modifiedAt)
      if (modifiedDiff !== 0) {
        return modifiedDiff
      }

      const exportedDiff = getIsoTimestampValue(b.exportedAt) - getIsoTimestampValue(a.exportedAt)
      if (exportedDiff !== 0) {
        return exportedDiff
      }

      return b.fileName.localeCompare(a.fileName)
    })
}

async function pruneBackupFilesToRetentionLimit(limit: number): Promise<string[]> {
  if (limit < 1) {
    return []
  }

  const backups = await listBackupFiles()
  const backupsToDelete = backups.slice(limit)
  if (backupsToDelete.length === 0) {
    return []
  }

  await Promise.all(backupsToDelete.map((backup) => rm(backupFilePath(backup.fileName), { force: true })))
  return backupsToDelete.map((backup) => backup.fileName)
}

async function createBackupFile(settings?: unknown): Promise<BackupFileResponse> {
  const backup = await buildBackupResponse()
  backup.preferences = safePreferences(settings)
  const existingMatch = await findMatchingBackupFile(backup)
  if (existingMatch) {
    return existingMatch
  }

  const fileName = createBackupFileName(backup.exportedAt)
  const filePath = backupFilePath(fileName)

  await ensureBackupsDir()
  await atomicFile(filePath, serializeBackupPayload(backup))

  const deletedBackupFileNames = await pruneBackupFilesToRetentionLimit(MAX_BACKUP_FILES)
  const fileStats = await stat(filePath)
  return buildBackupFileResponse(
    fileName,
    backup,
    fileStats.size,
    fileStats.mtime.toISOString(),
    false,
    deletedBackupFileNames,
    MAX_BACKUP_FILES
  )
}

async function deleteBackupFile(fileName: string): Promise<void> {
  await rm(backupFilePath(fileName))
}

async function importBackupFile(fileName: string): Promise<BackupImportResponse> {
  const raw = await readFile(backupFilePath(fileName))
  const payload = parseBackupPayloadFromFileContent(raw, fileName)

  if (!validateBackupPayload(payload)) {
    throw new Error('Ungueltige Backup-Datei')
  }

  return importBackupPayload(payload)
}

function isMissingFileError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('code' in error)) {
    return false
  }

  return (error as { code?: unknown }).code === 'ENOENT'
}

function generateSaveName(): string {
  const now = new Date()
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `Spielstand ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`
}

function createEmptyStatsFile(): StoredStatsFile {
  return {
    totalSolved: 0,
    cleanSolvedCount: 0,
    assistedSolvedCount: 0,
    autoAssistedSolvedCount: 0,
    totalMoves: 0,
    totalTime: 0,
    bestMoves: null,
    bestCleanMoves: null,
    bestTime: null,
    bestCleanTime: null,
    byDifficulty: [],
    completionHistory: [],
    lastUpdatedAt: null,
  }
}

function createEmptyGalleryFile(): StoredGalleryFile {
  return {
    entries: [],
    lastUpdatedAt: null,
  }
}

function createEmptyCollectionsFile(): StoredImageCollectionsFile {
  return {
    collections: [],
    lastUpdatedAt: null,
  }
}

function createEmptyTagCategoryCacheFile(): StoredTagCategoryCacheFile {
  return {
    version: 1,
    assignments: [],
    lastUpdatedAt: null,
  }
}

function createEmptyCustomTagCategoriesFile(): StoredCustomTagCategoriesFile {
  return {
    version: 1,
    categories: [],
    lastUpdatedAt: null,
  }
}
function deriveAssistanceMode(
  runMetrics: Pick<
    StoredRunMetrics,
    'hintCount' | 'suggestedMoveCount' | 'ghostUsageCount' | 'heatmapUsageCount'
  >
): StoredAssistanceMode {
  if (runMetrics.suggestedMoveCount > 0) return 'auto-assisted'
  if (
    runMetrics.hintCount > 0
    || (runMetrics.ghostUsageCount ?? 0) > 0
    || (runMetrics.heatmapUsageCount ?? 0) > 0
  ) return 'hinted'
  return 'clean'
}

function sanitizeAssistanceMode(
  input: unknown,
  runMetrics: Pick<
    StoredRunMetrics,
    'hintCount' | 'suggestedMoveCount' | 'ghostUsageCount' | 'heatmapUsageCount'
  >
): StoredAssistanceMode {
  if (input === 'auto-assisted') return input

  const derivedMode = deriveAssistanceMode(runMetrics)
  if (derivedMode !== 'clean') return derivedMode

  if (input === 'clean' || input === 'hinted') {
    return input
  }

  return derivedMode
}

function countExtraMoves(entry: Pick<StoredCompletionRecord, 'moves' | 'actionMoves'>): number {
  return Math.max(0, entry.actionMoves - entry.moves)
}

function sanitizeOptionalPreviewImage(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null
}

function clampConfidence(value: unknown): number {
  const numericValue = typeof value === 'number' && Number.isFinite(value) ? value : 0
  return Math.max(0, Math.min(1, numericValue))
}

function isImageThemeMoodId(value: unknown): value is StoredImageThemeMoodId {
  return (
    value === 'joyful'
    || value === 'melancholic'
    || value === 'dark'
    || value === 'energetic'
    || value === 'calm'
    || value === 'dramatic'
    || value === 'nostalgic'
    || value === 'dreamy'
    || value === 'epic'
    || value === 'minimal'
  )
}

function sanitizeImageThemeSource(value: unknown): StoredImageThemePaletteSource {
  if (value === 'local-color') return 'local-color'
  if (value === 'gemini') return 'local-color'
  return 'fallback'
}

function sanitizeCssColorValue(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const color = value.trim()
  if (/^#[a-f0-9]{6}$/i.test(color) || /^#[a-f0-9]{3}$/i.test(color)) return color
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(color)) return color
  return null
}

function sanitizeImageThemePalette(value: unknown): StoredImageThemePalette | undefined {
  if (!value || typeof value !== 'object') return undefined
  const input = value as Record<string, unknown>
  const accentSolid = sanitizeCssColorValue(input.accentSolid)
  const accentSoft = sanitizeCssColorValue(input.accentSoft)
  const accentStrong = sanitizeCssColorValue(input.accentStrong)
  const glow = sanitizeCssColorValue(input.glow)
  const primaryColor = sanitizeCssColorValue(input.primaryColor)
  const primaryHover = sanitizeCssColorValue(input.primaryHover)
  const primaryShadow = sanitizeCssColorValue(input.primaryShadow)
  const primaryShadowHover = sanitizeCssColorValue(input.primaryShadowHover)

  if (!accentSolid || !accentSoft || !accentStrong || !glow || !primaryColor || !primaryHover || !primaryShadow || !primaryShadowHover) {
    return undefined
  }

  const mood = isImageThemeMoodId(input.mood) ? input.mood : 'calm'
  const moodLabel = typeof input.moodLabel === 'string' && input.moodLabel.trim().length > 0
    ? input.moodLabel.replace(/\s+/g, ' ').trim().slice(0, 40)
    : 'Ruhig'
  const analyzedAt = typeof input.analyzedAt === 'string' && input.analyzedAt.length > 0
    ? input.analyzedAt
    : new Date().toISOString()

  return {
    accentSolid,
    accentSoft,
    accentStrong,
    glow,
    primaryColor,
    primaryHover,
    primaryShadow,
    primaryShadowHover,
    mood,
    moodLabel,
    confidence: clampConfidence(input.confidence),
    source: sanitizeImageThemeSource(input.source),
    reason: typeof input.reason === 'string' && input.reason.trim().length > 0
      ? input.reason.replace(/\s+/g, ' ').trim().slice(0, 180)
      : null,
    analyzedAt,
  }
}

function sanitizeGalleryTagLabel(value: unknown): string | null {
  if (typeof value !== 'string') return null

  const normalizedLabel = value
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40)

  if (!normalizedLabel) return null

  return normalizedLabel.charAt(0).toLocaleUpperCase('de-DE') + normalizedLabel.slice(1)
}

function normalizeGalleryTags(value: unknown): StoredGalleryImageTag[] {
  if (!Array.isArray(value)) return []

  const tags = new Map<string, StoredGalleryImageTag>()
  for (const item of value) {
    const input = typeof item === 'string'
      ? { label: item, confidence: 0.72, source: 'gemini' }
      : item && typeof item === 'object'
        ? item as {
            label?: unknown
            confidence?: unknown
            source?: unknown
          }
        : null
    if (!input) continue

    const label = sanitizeGalleryTagLabel(input.label)
    if (!label) continue

    const key = label.toLocaleLowerCase('de-DE')
    const tag: StoredGalleryImageTag = {
      label,
      confidence: clampConfidence(input.confidence),
      source: input.source === 'manual' ? 'manual' : input.source === 'imported' ? 'imported' : 'gemini',
    }

    const existing = tags.get(key)
    const sourcePriority = tag.source === 'manual' ? 3 : tag.source === 'imported' ? 2 : 1
    const existingPriority = existing?.source === 'manual' ? 3 : existing?.source === 'imported' ? 2 : 1
    if (!existing || sourcePriority > existingPriority || sourcePriority === existingPriority && tag.confidence > existing.confidence) {
      tags.set(key, tag)
    }
  }

  return Array.from(tags.values())
    .sort((a, b) => {
      const priority = (tag: StoredGalleryImageTag) => tag.source === 'manual' ? 3 : tag.source === 'imported' ? 2 : 1
      return priority(b) - priority(a) || b.confidence - a.confidence || a.label.localeCompare(b.label, 'de')
    })
    .slice(0, GALLERY_TOTAL_TAG_LIMIT)
}

function normalizeRejectedAiTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []

  const labels = new Map<string, string>()
  for (const item of value) {
    const label = sanitizeGalleryTagLabel(item)
    if (label) labels.set(getGalleryTagMatchKey(label), label)
  }

  return Array.from(labels.values()).slice(0, GALLERY_TOTAL_TAG_LIMIT)
}

function sanitizeGallerySuggestionReason(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, 140)
}

function normalizeGalleryCollectionSuggestions(
  value: unknown,
  collections?: StoredImageCollection[] | null
): StoredGalleryCollectionSuggestion[] {
  if (!Array.isArray(value)) return []

  const hasCollectionContext = Array.isArray(collections) && collections.length > 0
  const collectionsById = new Map((collections ?? []).map((collection) => [collection.id, collection]))
  const collectionsByName = new Map(
    (collections ?? []).map((collection) => [collection.name.toLocaleLowerCase('de-DE'), collection])
  )
  const suggestions = new Map<string, StoredGalleryCollectionSuggestion>()

  for (const item of value) {
    if (!item || typeof item !== 'object') continue

    const input = item as {
      collectionId?: unknown
      collectionName?: unknown
      reason?: unknown
      confidence?: unknown
    }
    const collectionId = typeof input.collectionId === 'string' ? input.collectionId : ''
    const collectionName = typeof input.collectionName === 'string' ? input.collectionName.trim() : ''
    const collection =
      collectionsById.get(collectionId)
      ?? collectionsByName.get(collectionName.toLocaleLowerCase('de-DE'))

    if (!collection && hasCollectionContext) continue

    const resolvedCollectionId = collection?.id ?? collectionId
    const resolvedCollectionName = collection?.name ?? collectionName
    if (!resolvedCollectionId || !resolvedCollectionName || suggestions.has(resolvedCollectionId)) continue

    suggestions.set(resolvedCollectionId, {
      collectionId: resolvedCollectionId,
      collectionName: resolvedCollectionName,
      reason: sanitizeGallerySuggestionReason(input.reason),
      confidence: clampConfidence(input.confidence),
      source: 'gemini',
    })
  }

  return Array.from(suggestions.values())
    .sort((a, b) => b.confidence - a.confidence || a.collectionName.localeCompare(b.collectionName, 'de'))
    .slice(0, GALLERY_AI_COLLECTION_SUGGESTION_LIMIT)
}

function normalizeGalleryAiTagging(value: unknown): StoredGalleryAiTagging | undefined {
  if (!value || typeof value !== 'object') return undefined

  const input = value as {
    status?: unknown
    provider?: unknown
    model?: unknown
    generatedAt?: unknown
    error?: unknown
    collectionSuggestions?: unknown
  }

  const status: StoredGalleryAiTaggingStatus =
    input.status === 'failed' || input.status === 'unavailable' || input.status === 'tagged' || input.status === 'pending'
      ? input.status
      : 'tagged'

  return {
    status,
    provider: input.provider === 'groq' ? 'groq' : normalizeAiProvider(input.provider),
    model: typeof input.model === 'string' && input.model.length > 0 ? input.model : null,
    generatedAt: typeof input.generatedAt === 'string' && input.generatedAt.length > 0 ? input.generatedAt : null,
    error: typeof input.error === 'string' && input.error.length > 0 ? input.error.slice(0, 240) : null,
    collectionSuggestions: normalizeGalleryCollectionSuggestions(input.collectionSuggestions),
  }
}

function getGalleryTagMatchKey(label: string): string {
  return label.trim().toLocaleLowerCase('de-DE')
}

function parseDataUrlImage(value: string): ParsedDataUrlImage | null {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([a-zA-Z0-9+/=]+)$/i.exec(value)
  if (!match) return null

  const mimeType = match[1].toLocaleLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLocaleLowerCase()
  const base64Data = match[2]
  return {
    mimeType,
    base64Data,
    byteLength: Buffer.byteLength(base64Data, 'base64'),
  }
}

function createImageFingerprint(value: string | null | undefined): string | undefined {
  if (!value) return undefined

  const image = parseDataUrlImage(value)
  if (!image) return undefined

  const hash = createHash('sha256')
    .update(image.mimeType)
    .update(':')
    .update(image.base64Data)
    .digest('hex')

  return `sha256:${hash}`
}

function sanitizeGeneratedSaveTitle(value: unknown): string | null {
  if (typeof value !== 'string') return null

  const title = value
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SAVE_AI_TITLE_MAX_LENGTH)

  if (title.length < 3) return null
  if (/^spielstand\b/i.test(title)) return null
  return title
}

function isBackupImageAssetRef(value: unknown): value is BackupImageAssetRef {
  return (
    !!value
    && typeof value === 'object'
    && typeof (value as { assetId?: unknown }).assetId === 'string'
    && (value as { assetId: string }).assetId.length > 0
  )
}

function normalizeBackupAssetMap(value: unknown): BackupAssetMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([assetId, assetValue]) => assetId.length > 0 && typeof assetValue === 'string' && assetValue.length > 0)
      .sort(([leftId], [rightId]) => leftId.localeCompare(rightId))
  )
}

function resolveBackupImageValue(value: unknown, assets: BackupAssetMap): string | null {
  if (typeof value === 'string') {
    return sanitizeOptionalPreviewImage(value)
  }

  if (!isBackupImageAssetRef(value)) {
    return null
  }

  return sanitizeOptionalPreviewImage(assets[value.assetId])
}

function createBackupAssetRegistry(): {
  assets: BackupAssetMap
  store: (value: string | null | undefined) => BackupImageValue
  finalize: () => void
  resolve: (value: BackupImageValue) => BackupImageValue
} {
  const assets: BackupAssetMap = {}
  const counts = new Map<string, number>()
  const orderedValues: string[] = []
  const assetIds = new Map<string, string>()

  return {
    assets,
    store: (value) => {
      const normalizedValue = sanitizeOptionalPreviewImage(value)
      if (!normalizedValue) {
        return null
      }

      const nextCount = (counts.get(normalizedValue) ?? 0) + 1
      counts.set(normalizedValue, nextCount)
      if (nextCount === 1) {
        orderedValues.push(normalizedValue)
      }

      return normalizedValue
    },
    finalize: () => {
      assetIds.clear()
      for (const assetId of Object.keys(assets)) {
        delete assets[assetId]
      }

      let nextAssetIndex = 1
      for (const value of orderedValues) {
        if ((counts.get(value) ?? 0) < 2) {
          continue
        }

        const assetId = `a${nextAssetIndex}`
        nextAssetIndex += 1
        assetIds.set(value, assetId)
        assets[assetId] = value
      }
    },
    resolve: (value) => {
      const normalizedValue = sanitizeOptionalPreviewImage(value)
      if (!normalizedValue) {
        return null
      }

      const assetId = assetIds.get(normalizedValue)
      return assetId ? { assetId } : normalizedValue
    },
  }
}

function materializeBackupCompletionRecord(
  entry: BackupCompletionRecord,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupCompletionRecord {
  return {
    ...entry,
    previewImage: assetRegistry.resolve(entry.previewImage),
  }
}

function materializeBackupGalleryEntry(
  entry: BackupGalleryEntry,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupGalleryEntry {
  return {
    ...entry,
    previewImage: assetRegistry.resolve(entry.previewImage),
    sourceImage: assetRegistry.resolve(entry.sourceImage),
  }
}

function materializeBackupSaveResponse(
  entry: BackupSaveResponse,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupSaveResponse {
  return {
    ...entry,
    previewImage: assetRegistry.resolve(entry.previewImage),
    image: assetRegistry.resolve(entry.image),
    croppedImage: assetRegistry.resolve(entry.croppedImage),
  }
}

function materializeBackupStatsResponse(
  response: BackupStatsResponse,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupStatsResponse {
  return {
    ...response,
    recentCompletions: response.recentCompletions.map((entry) => materializeBackupCompletionRecord(entry, assetRegistry)),
    completionHistory: response.completionHistory.map((entry) => materializeBackupCompletionRecord(entry, assetRegistry)),
  }
}

function materializeBackupGalleryResponse(
  response: BackupGalleryResponse,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupGalleryResponse {
  return {
    ...response,
    entries: response.entries.map((entry) => materializeBackupGalleryEntry(entry, assetRegistry)),
  }
}

function toBackupCompletionRecord(
  entry: StoredCompletionRecord,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupCompletionRecord {
  return {
    ...entry,
    previewImage: assetRegistry.store(entry.previewImage),
  }
}

function toBackupGalleryEntry(
  entry: StoredGalleryEntry,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupGalleryEntry {
  return {
    ...entry,
    previewImage: assetRegistry.store(entry.previewImage),
    sourceImage: assetRegistry.store(entry.sourceImage),
  }
}

function toBackupStatsResponse(
  stats: StoredStatsFile,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupStatsResponse {
  const response = toStatsResponse(stats)

  return {
    ...response,
    recentCompletions: response.recentCompletions.map((entry) => toBackupCompletionRecord(entry, assetRegistry)),
    completionHistory: response.completionHistory.map((entry) => toBackupCompletionRecord(entry, assetRegistry)),
  }
}

function toBackupGalleryResponse(
  gallery: StoredGalleryFile,
  assetRegistry: ReturnType<typeof createBackupAssetRegistry>
): BackupGalleryResponse {
  const response = toGalleryResponse(gallery)

  return {
    ...response,
    entries: response.entries.map((entry) => toBackupGalleryEntry(entry, assetRegistry)),
  }
}

function hasDetailedProfileData(input: {
  actionMoves?: unknown
  undoCount?: unknown
  redoCount?: unknown
  hintCount?: unknown
  suggestedMoveCount?: unknown
  ghostUsageCount?: unknown
  ghostUsageDurationMs?: unknown
  ghostUsageByMode?: unknown
  heatmapUsageCount?: unknown
  heatmapUsageDurationMs?: unknown
  heatmapUsageByMode?: unknown
  assistanceMode?: unknown
  hasDetailedProfile?: unknown
}): boolean {
  return (
    input.hasDetailedProfile === true
    || input.actionMoves !== undefined
    || input.undoCount !== undefined
    || input.redoCount !== undefined
    || input.hintCount !== undefined
    || input.suggestedMoveCount !== undefined
    || input.ghostUsageCount !== undefined
    || input.ghostUsageDurationMs !== undefined
    || input.ghostUsageByMode !== undefined
    || input.heatmapUsageCount !== undefined
    || input.heatmapUsageDurationMs !== undefined
    || input.heatmapUsageByMode !== undefined
    || input.assistanceMode !== undefined
  )
}

function sanitizeCropTransform(value: unknown): StoredCropTransform | undefined {
  if (!value || typeof value !== 'object') return undefined

  const input = value as Record<string, unknown>
  const zoom = typeof input.zoom === 'number' && Number.isFinite(input.zoom) ? input.zoom : null
  const rotationDeg = typeof input.rotationDeg === 'number' && Number.isFinite(input.rotationDeg) ? input.rotationDeg : null
  const offsetX = typeof input.offsetX === 'number' && Number.isFinite(input.offsetX) ? input.offsetX : null
  const offsetY = typeof input.offsetY === 'number' && Number.isFinite(input.offsetY) ? input.offsetY : null

  if (zoom === null || rotationDeg === null || offsetX === null || offsetY === null) {
    return undefined
  }

  return { zoom, rotationDeg, offsetX, offsetY }
}

function sanitizeStoredPuzzleBoard(value: unknown, tileCount: number): number[] | undefined {
  if (!Array.isArray(value) || value.length !== tileCount) return undefined

  const seen = new Set<number>()
  const board: number[] = []
  for (const entry of value) {
    if (typeof entry !== 'number' || !Number.isInteger(entry) || entry < 0 || entry >= tileCount) {
      return undefined
    }

    if (seen.has(entry)) {
      return undefined
    }

    seen.add(entry)
    board.push(entry)
  }

  return seen.size === tileCount ? board : undefined
}

function sanitizeOptimalStartMoveCountKind(value: unknown): StoredGalleryReplaySetup['optimalStartMoveCountKind'] | undefined {
  return value === 'exact' || value === 'lower-bound' || value === 'unavailable'
    ? value
    : undefined
}

function sanitizeChallengeMedal(value: unknown): StoredChallengeMedal | undefined {
  return value === 'bronze' || value === 'silver' || value === 'gold' || value === 'diamond'
    ? value
    : undefined
}

function sanitizeChallengeRunKind(value: unknown): StoredGalleryEntry['challengeRunKind'] | undefined {
  return value === 'medal' || value === 'qualification' ? value : undefined
}

function sanitizeChallengeMode(value: unknown): 'soft' | 'qualification' | 'medal' | undefined {
  return value === 'soft' || value === 'qualification' || value === 'medal' ? value : undefined
}

function sanitizeQualificationResult(value: unknown): StoredGalleryEntry['qualificationResult'] | undefined {
  return value === 'created-template' || value === 'failed' ? value : undefined
}

function sanitizeGalleryChallengeEstimate(value: unknown): StoredGalleryChallengeTarget['estimate'] | undefined {
  if (!value || typeof value !== 'object') return undefined

  const input = value as Record<string, unknown>
  if (
    input.version !== 1
    || input.method !== 'heuristic-personal-v1'
    || typeof input.heuristicScore !== 'number'
    || !Number.isFinite(input.heuristicScore)
    || typeof input.createdAt !== 'string'
    || input.createdAt.length === 0
    || typeof input.personalMedianApplied !== 'boolean'
  ) {
    return undefined
  }

  return {
    version: 1,
    method: 'heuristic-personal-v1',
    heuristicScore: input.heuristicScore,
    createdAt: input.createdAt,
    personalMedianApplied: input.personalMedianApplied,
  }
}

function sanitizeGalleryChallengeTarget(value: unknown): StoredGalleryChallengeTarget | undefined {
  if (!value || typeof value !== 'object') return undefined

  const input = value as Record<string, unknown>
  if (
    typeof input.entryId !== 'string'
    || input.entryId.trim().length === 0
    || typeof input.completedAt !== 'string'
    || input.completedAt.length === 0
  ) {
    return undefined
  }

  const moves = sanitizeCount(input.moves)
  const optimalStartMoveCount = sanitizeOptionalCount(input.optimalStartMoveCount)
  const optimalStartMoveCountKind = sanitizeOptimalStartMoveCountKind(input.optimalStartMoveCountKind)
  const estimate = sanitizeGalleryChallengeEstimate(input.estimate)
  const medalCrop = input.medalCrop as Record<string, unknown> | null | undefined

  return {
    entryId: input.entryId,
    completedAt: input.completedAt,
    time: sanitizeCount(input.time),
    moves,
    actionMoves: Math.max(moves, sanitizeCount(input.actionMoves)),
    assistanceMode: sanitizeAssistanceMode(input.assistanceMode, { hintCount: 0, suggestedMoveCount: 0 }),
    ...(input.optimalStartMoveCount === null
      ? { optimalStartMoveCount: null }
      : optimalStartMoveCount !== null
        ? { optimalStartMoveCount }
        : {}),
    ...(optimalStartMoveCountKind ? { optimalStartMoveCountKind } : {}),
    ...(input.synthetic === true ? { synthetic: true } : {}),
    ...(input.synthetic === true && input.medalRulesVersion === 2 ? { medalRulesVersion: 2 as const } : {}),
    ...(input.medalRulesVersion === 2 && medalCrop && typeof medalCrop.useFullImage === 'boolean' && {
      medalCrop: {
        cropTransform: sanitizeCropTransform(medalCrop.cropTransform) ?? null,
        useFullImage: medalCrop.useFullImage,
      },
    }),
    ...(estimate ? { estimate } : {}),
  }
}

function sanitizeGalleryReplaySetup(value: unknown, config: StoredPuzzleConfig): StoredGalleryReplaySetup | undefined {
  if (!value || typeof value !== 'object') return undefined

  const input = value as Record<string, unknown>
  if (input.version !== 1) return undefined

  const tileCount = config.rows * config.cols
  const startBoard = sanitizeStoredPuzzleBoard(input.startBoard, tileCount)
  const emptyIndex = typeof input.emptyIndex === 'number' && Number.isInteger(input.emptyIndex)
    ? input.emptyIndex
    : -1

  if (!startBoard || emptyIndex < 0 || emptyIndex >= tileCount || startBoard[emptyIndex] !== tileCount - 1) {
    return undefined
  }

  const shuffleMoves = Array.isArray(input.shuffleMoves)
    ? input.shuffleMoves.filter((move): move is string => typeof move === 'string' && move.length > 0)
    : []
  const optimalStartMoveCount = sanitizeOptionalCount(input.optimalStartMoveCount)
  const optimalStartMoveCountKind = sanitizeOptimalStartMoveCountKind(input.optimalStartMoveCountKind)
  const optimalStartMoveCountSolverVersion =
    typeof input.optimalStartMoveCountSolverVersion === 'string' && input.optimalStartMoveCountSolverVersion.trim().length > 0
      ? input.optimalStartMoveCountSolverVersion.trim()
      : undefined

  return {
    version: 1,
    startBoard,
    emptyIndex,
    shuffleMoves,
    ...(input.optimalStartMoveCount === null
      ? { optimalStartMoveCount: null }
      : optimalStartMoveCount !== null
        ? { optimalStartMoveCount }
        : {}),
    ...(optimalStartMoveCountKind ? { optimalStartMoveCountKind } : {}),
    ...(optimalStartMoveCountSolverVersion ? { optimalStartMoveCountSolverVersion } : {}),
  }
}

function normalizeCompletionRecord(entry: unknown, assets: BackupAssetMap = {}): StoredCompletionRecord | null {
  if (!entry || typeof entry !== 'object') return null
  const input = entry as {
    id?: unknown
    completedAt?: unknown
    previewImage?: unknown
    config?: unknown
    moves?: unknown
    actionMoves?: unknown
    time?: unknown
    undoCount?: unknown
    redoCount?: unknown
    hintCount?: unknown
    suggestedMoveCount?: unknown
    ghostUsageCount?: unknown
    ghostUsageDurationMs?: unknown
    ghostUsageByMode?: unknown
    heatmapUsageCount?: unknown
    heatmapUsageDurationMs?: unknown
    heatmapUsageByMode?: unknown
    assistanceMode?: unknown
  }

  if (typeof input.id !== 'string' || typeof input.completedAt !== 'string' || !isValidPuzzleConfig(input.config)) {
    return null
  }

  const moves = sanitizeCount(input.moves)
  const runMetrics = sanitizeRunMetrics(
    {
      actionMoves: input.actionMoves,
      undoCount: input.undoCount,
      redoCount: input.redoCount,
      hintCount: input.hintCount,
      suggestedMoveCount: input.suggestedMoveCount,
      ghostUsageCount: input.ghostUsageCount,
      ghostUsageDurationMs: input.ghostUsageDurationMs,
      ghostUsageByMode: input.ghostUsageByMode,
      heatmapUsageCount: input.heatmapUsageCount,
      heatmapUsageDurationMs: input.heatmapUsageDurationMs,
      heatmapUsageByMode: input.heatmapUsageByMode,
    },
    moves
  )
  const hasDetailedProfile = hasDetailedProfileData(input)

  return {
    id: input.id,
    completedAt: input.completedAt,
    previewImage: resolveBackupImageValue(input.previewImage, assets),
    config: input.config,
    moves,
    actionMoves: runMetrics.actionMoves,
    time: sanitizeCount(input.time),
    undoCount: runMetrics.undoCount,
    redoCount: runMetrics.redoCount,
    hintCount: runMetrics.hintCount,
    suggestedMoveCount: runMetrics.suggestedMoveCount,
    ghostUsageCount: runMetrics.ghostUsageCount,
    ghostUsageDurationMs: runMetrics.ghostUsageDurationMs,
    ghostUsageByMode: runMetrics.ghostUsageByMode,
    heatmapUsageCount: runMetrics.heatmapUsageCount,
    heatmapUsageDurationMs: runMetrics.heatmapUsageDurationMs,
    heatmapUsageByMode: runMetrics.heatmapUsageByMode,
    assistanceMode: sanitizeAssistanceMode(input.assistanceMode, runMetrics),
    hasDetailedProfile,
  }
}

function normalizeDifficultyStats(entry: unknown): StoredDifficultyStats | null {
  if (!entry || typeof entry !== 'object') return null
  const input = entry as {
    config?: unknown
    solveCount?: unknown
    cleanSolveCount?: unknown
    assistedSolveCount?: unknown
    autoAssistedSolveCount?: unknown
    totalMoves?: unknown
    totalActionMoves?: unknown
    totalTime?: unknown
    bestMoves?: unknown
    bestCleanMoves?: unknown
    bestTime?: unknown
    bestCleanTime?: unknown
    lastCompletedAt?: unknown
  }

  if (!isValidPuzzleConfig(input.config)) return null

  const solveCount = sanitizeCount(input.solveCount)
  const cleanSolveCount = input.cleanSolveCount === undefined
    ? solveCount
    : Math.min(solveCount, sanitizeCount(input.cleanSolveCount))
  const autoAssistedSolveCount = input.autoAssistedSolveCount === undefined
    ? 0
    : Math.min(solveCount, sanitizeCount(input.autoAssistedSolveCount))
  const rawAssistedSolveCount = input.assistedSolveCount === undefined
    ? Math.max(0, solveCount - cleanSolveCount)
    : Math.max(autoAssistedSolveCount, Math.min(solveCount, sanitizeCount(input.assistedSolveCount)))
  // Ensure clean + assisted never exceeds total
  const assistedSolveCount = Math.min(rawAssistedSolveCount, Math.max(0, solveCount - cleanSolveCount))
  const bestMoves = sanitizeOptionalCount(input.bestMoves)
  const bestTime = sanitizeOptionalCount(input.bestTime)

  return {
    config: input.config,
    solveCount,
    cleanSolveCount,
    assistedSolveCount,
    autoAssistedSolveCount,
    totalMoves: sanitizeCount(input.totalMoves),
    totalActionMoves: Math.max(sanitizeCount(input.totalMoves), sanitizeCount(input.totalActionMoves)),
    totalTime: sanitizeCount(input.totalTime),
    bestMoves,
    bestCleanMoves: normalizeCleanBestValue({
      explicitValue: input.bestCleanMoves,
      generalValue: bestMoves,
      cleanCount: cleanSolveCount,
      assistedCount: assistedSolveCount,
      autoAssistedCount: autoAssistedSolveCount,
    }),
    bestTime,
    bestCleanTime: normalizeCleanBestValue({
      explicitValue: input.bestCleanTime,
      generalValue: bestTime,
      cleanCount: cleanSolveCount,
      assistedCount: assistedSolveCount,
      autoAssistedCount: autoAssistedSolveCount,
    }),
    lastCompletedAt: typeof input.lastCompletedAt === 'string' ? input.lastCompletedAt : null,
  }
}

function normalizeStatsFile(payload: unknown, assets: BackupAssetMap = {}): StoredStatsFile {
  if (!payload || typeof payload !== 'object') {
    return createEmptyStatsFile()
  }

  const input = payload as {
    totalSolved?: unknown
    cleanSolvedCount?: unknown
    assistedSolvedCount?: unknown
    autoAssistedSolvedCount?: unknown
    totalMoves?: unknown
    totalTime?: unknown
    bestMoves?: unknown
    bestCleanMoves?: unknown
    bestTime?: unknown
    bestCleanTime?: unknown
    byDifficulty?: unknown
    recentCompletions?: unknown
    completionHistory?: unknown
    lastUpdatedAt?: unknown
  }

  const byDifficulty = Array.isArray(input.byDifficulty)
    ? input.byDifficulty
        .map((entry) => normalizeDifficultyStats(entry))
        .filter((entry): entry is StoredDifficultyStats => entry !== null)
        .sort((a, b) => comparePuzzleConfig(a.config, b.config))
    : []

  const rawHistory = Array.isArray(input.completionHistory)
    ? input.completionHistory
    : Array.isArray(input.recentCompletions)
      ? input.recentCompletions
      : []

  const completionHistory = rawHistory
    .map((entry) => normalizeCompletionRecord(entry, assets))
    .filter((entry): entry is StoredCompletionRecord => entry !== null)
    .sort((a, b) => getIsoTimestampValue(b.completedAt) - getIsoTimestampValue(a.completedAt))

  const totalSolved = sanitizeCount(input.totalSolved)
  const hasProfiledHistory = completionHistory.some((entry) => entry.hasDetailedProfile)
  const derivedCleanSolvedCount = completionHistory.filter((entry) => entry.assistanceMode === 'clean').length
  const derivedAssistedSolvedCount = completionHistory.filter((entry) => entry.assistanceMode !== 'clean').length
  const derivedAutoAssistedSolvedCount = completionHistory.filter((entry) => entry.assistanceMode === 'auto-assisted').length
  const cleanSolvedCount = Math.min(
    totalSolved,
    input.cleanSolvedCount === undefined
      ? completionHistory.length > 0
        ? hasProfiledHistory
          ? derivedCleanSolvedCount
          : totalSolved
        : totalSolved
      : sanitizeCount(input.cleanSolvedCount)
  )
  const rawAssistedSolvedCount = Math.min(
    totalSolved,
    input.assistedSolvedCount === undefined
      ? completionHistory.length > 0 && hasProfiledHistory
        ? derivedAssistedSolvedCount
        : 0
      : sanitizeCount(input.assistedSolvedCount)
  )
  // Ensure clean + assisted never exceeds total
  const assistedSolvedCount = Math.min(rawAssistedSolvedCount, Math.max(0, totalSolved - cleanSolvedCount))
  const autoAssistedSolvedCount = Math.min(
    assistedSolvedCount,
    input.autoAssistedSolvedCount === undefined
      ? completionHistory.length > 0 && hasProfiledHistory
        ? derivedAutoAssistedSolvedCount
        : 0
      : sanitizeCount(input.autoAssistedSolvedCount)
  )
  const derivedBestMoves = getBestOptionalValue(byDifficulty.map((entry) => entry.bestMoves))
  const derivedBestCleanMoves = getBestOptionalValue(byDifficulty.map((entry) => entry.bestCleanMoves))
  const derivedBestTime = getBestOptionalValue(byDifficulty.map((entry) => entry.bestTime))
  const derivedBestCleanTime = getBestOptionalValue(byDifficulty.map((entry) => entry.bestCleanTime))
  const bestMoves = sanitizeOptionalCount(input.bestMoves) ?? derivedBestMoves
  const bestTime = sanitizeOptionalCount(input.bestTime) ?? derivedBestTime

  return {
    totalSolved,
    cleanSolvedCount,
    assistedSolvedCount,
    autoAssistedSolvedCount,
    totalMoves: sanitizeCount(input.totalMoves),
    totalTime: sanitizeCount(input.totalTime),
    bestMoves,
    bestCleanMoves: normalizeCleanBestValue({
      explicitValue: input.bestCleanMoves,
      generalValue: bestMoves,
      cleanCount: cleanSolvedCount,
      assistedCount: assistedSolvedCount,
      autoAssistedCount: autoAssistedSolvedCount,
      derivedValue: derivedBestCleanMoves,
    }),
    bestTime,
    bestCleanTime: normalizeCleanBestValue({
      explicitValue: input.bestCleanTime,
      generalValue: bestTime,
      cleanCount: cleanSolvedCount,
      assistedCount: assistedSolvedCount,
      autoAssistedCount: autoAssistedSolvedCount,
      derivedValue: derivedBestCleanTime,
    }),
    byDifficulty,
    completionHistory,
    lastUpdatedAt: typeof input.lastUpdatedAt === 'string' ? input.lastUpdatedAt : null,
  }
}
function toGalleryEntryFromCompletion(entry: StoredCompletionRecord): StoredGalleryEntry {
  return {
    id: entry.id,
    completedAt: entry.completedAt,
    previewImage: entry.previewImage,
    sourceImage: entry.previewImage,
    config: entry.config,
    moves: entry.moves,
    time: entry.time,
    actionMoves: entry.actionMoves,
    assistanceMode: entry.assistanceMode,
    hasDetailedProfile: entry.hasDetailedProfile,
  }
}

function normalizeGalleryEntry(entry: unknown, assets: BackupAssetMap = {}): StoredGalleryEntry | null {
  if (!entry || typeof entry !== 'object') return null

  const input = entry as {
    id?: unknown
    completedAt?: unknown
    previewImage?: unknown
    sourceImage?: unknown
    config?: unknown
    moves?: unknown
    time?: unknown
    actionMoves?: unknown
    assistanceMode?: unknown
    hasDetailedProfile?: unknown
    tags?: unknown
    rejectedAiTags?: unknown
    aiTagging?: unknown
    cropTransform?: unknown
    useFullImage?: unknown
    replaySetup?: unknown
    imageTheme?: unknown
    challengeTargetId?: unknown
    challengeMedal?: unknown
    estimatedChallengeTarget?: unknown
    challengeRunKind?: unknown
    qualificationResult?: unknown
  }

  if (typeof input.id !== 'string' || typeof input.completedAt !== 'string' || !isValidPuzzleConfig(input.config)) {
    return null
  }

  const moves = sanitizeCount(input.moves)
  const previewImage = resolveBackupImageValue(input.previewImage, assets)
  const sourceImage = resolveBackupImageValue(input.sourceImage, assets) ?? previewImage
  const tags = normalizeGalleryTags(input.tags)
  const rejectedAiTags = normalizeRejectedAiTags(input.rejectedAiTags)
  const aiTagging = normalizeGalleryAiTagging(input.aiTagging)
  const cropTransform = sanitizeCropTransform(input.cropTransform)
  const replaySetup = sanitizeGalleryReplaySetup(input.replaySetup, input.config)
  const imageTheme = sanitizeImageThemePalette(input.imageTheme)
  const challengeTargetId = typeof input.challengeTargetId === 'string' && input.challengeTargetId.trim().length > 0
    ? input.challengeTargetId
    : undefined
  const challengeMedal = challengeTargetId ? sanitizeChallengeMedal(input.challengeMedal) : undefined
  const estimatedChallengeTarget = sanitizeGalleryChallengeTarget(input.estimatedChallengeTarget)
  const challengeRunKind = sanitizeChallengeRunKind(input.challengeRunKind)
  const qualificationResult = sanitizeQualificationResult(input.qualificationResult)

  return {
    id: input.id,
    completedAt: input.completedAt,
    previewImage,
    sourceImage,
    config: input.config,
    moves,
    time: sanitizeCount(input.time),
    actionMoves: Math.max(moves, sanitizeCount(input.actionMoves)),
    assistanceMode: sanitizeAssistanceMode(input.assistanceMode, { hintCount: 0, suggestedMoveCount: 0 }),
    hasDetailedProfile: input.hasDetailedProfile === false ? false : true,
    ...(tags.length > 0 ? { tags } : {}),
    ...(rejectedAiTags.length > 0 ? { rejectedAiTags } : {}),
    ...(aiTagging ? { aiTagging } : {}),
    ...(cropTransform ? { cropTransform } : {}),
    ...(typeof input.useFullImage === 'boolean' ? { useFullImage: input.useFullImage } : {}),
    ...(replaySetup ? { replaySetup } : {}),
    ...(imageTheme ? { imageTheme } : {}),
    ...(challengeTargetId ? { challengeTargetId } : {}),
    ...(challengeMedal ? { challengeMedal } : {}),
    ...(estimatedChallengeTarget ? { estimatedChallengeTarget } : {}),
    ...(challengeRunKind ? { challengeRunKind } : {}),
    ...(qualificationResult ? { qualificationResult } : {}),
  }
}

function isSyntheticGalleryChallengeReference(entry: StoredGalleryEntry): boolean {
  return Boolean(
    entry.challengeTargetId
    && (
      entry.estimatedChallengeTarget?.entryId === entry.challengeTargetId
      || entry.challengeRunKind === 'qualification'
      || entry.qualificationResult !== undefined
    )
  )
}

function reconcileGalleryChallengeReferences(entries: StoredGalleryEntry[]): StoredGalleryEntry[] {
  const validEntryIds = new Set(entries.map((entry) => entry.id))

  return entries.map((entry) => {
    if (!entry.challengeTargetId || validEntryIds.has(entry.challengeTargetId) || isSyntheticGalleryChallengeReference(entry)) {
      return entry
    }

    const nextEntry: StoredGalleryEntry = { ...entry }
    delete nextEntry.challengeTargetId
    delete nextEntry.challengeMedal
    delete nextEntry.challengeRunKind
    delete nextEntry.qualificationResult
    return nextEntry
  })
}

function hasDanglingGalleryChallengeReferences(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as { entries?: unknown }
  if (!Array.isArray(input.entries)) return false

  const validEntryIds = new Set(
    input.entries
      .map((entry) => entry && typeof entry === 'object' ? (entry as { id?: unknown }).id : null)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
  )

  return input.entries.some((entry) => {
    if (!entry || typeof entry !== 'object') return false

    const candidate = entry as {
      challengeTargetId?: unknown
      estimatedChallengeTarget?: { entryId?: unknown }
      challengeRunKind?: unknown
      qualificationResult?: unknown
    }
    const targetId = candidate.challengeTargetId
    if (typeof targetId !== 'string' || targetId.trim().length === 0 || validEntryIds.has(targetId)) {
      return false
    }

    return !(
      candidate.estimatedChallengeTarget?.entryId === targetId
      || candidate.challengeRunKind === 'qualification'
      || candidate.qualificationResult !== undefined
    )
  })
}

function createGalleryFileFromCompletionHistory(
  history: StoredCompletionRecord[],
  lastUpdatedAt: string | null
): StoredGalleryFile {
  return {
    entries: history
      .map((entry) => toGalleryEntryFromCompletion(entry))
      .sort((a, b) => getIsoTimestampValue(b.completedAt) - getIsoTimestampValue(a.completedAt)),
    lastUpdatedAt,
  }
}

function normalizeGalleryFile(payload: unknown, assets: BackupAssetMap = {}): StoredGalleryFile {
  if (!payload || typeof payload !== 'object') {
    return createEmptyGalleryFile()
  }

  const input = payload as {
    entries?: unknown
    lastUpdatedAt?: unknown
  }

  const normalizedEntries = Array.isArray(input.entries)
    ? input.entries
      .map((entry) => normalizeGalleryEntry(entry, assets))
      .filter((entry): entry is StoredGalleryEntry => entry !== null)
      .sort((a, b) => getIsoTimestampValue(b.completedAt) - getIsoTimestampValue(a.completedAt))
    : []
  const entries = reconcileGalleryChallengeReferences(normalizedEntries)

  return {
    entries,
    lastUpdatedAt: typeof input.lastUpdatedAt === 'string'
      ? input.lastUpdatedAt
      : entries[0]?.completedAt ?? null,
  }
}

function sanitizeCollectionText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed.slice(0, 80) : null
}

function sanitizeCollectionDescription(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed.slice(0, 220) : undefined
}

function normalizeCollectionImageIds(value: unknown, validImageIds?: Set<string>): string[] {
  if (!Array.isArray(value)) return []

  const uniqueIds = new Set<string>()
  for (const imageId of value) {
    if (typeof imageId !== 'string' || imageId.length === 0) {
      continue
    }

    if (validImageIds && !validImageIds.has(imageId)) {
      continue
    }

    uniqueIds.add(imageId)
  }

  return Array.from(uniqueIds)
}

function getGalleryMotifKeyForCollection(entry: StoredGalleryEntry): string {
  return getGalleryMotifKey(entry)
}

function normalizeCollectionImageIdsByMotif(value: unknown, gallery: StoredGalleryFile): string[] {
  const galleryEntriesById = new Map(gallery.entries.map((entry) => [entry.id, entry]))
  const imageIdsByMotif = new Map<string, { imageId: string; order: number; completedAt: number }>()

  normalizeCollectionImageIds(value, getValidGalleryEntryIds(gallery)).forEach((imageId, order) => {
    const entry = galleryEntriesById.get(imageId)
    if (!entry) return

    const motifKey = getGalleryMotifKeyForCollection(entry)
    const completedAt = getIsoTimestampValue(entry.completedAt)
    const existing = imageIdsByMotif.get(motifKey)
    if (existing && existing.completedAt >= completedAt) return

    imageIdsByMotif.set(motifKey, { imageId, order: existing?.order ?? order, completedAt })
  })

  return Array.from(imageIdsByMotif.values())
    .sort((a, b) => a.order - b.order)
    .map(({ imageId }) => imageId)
}

function normalizeImageCollection(
  collection: unknown,
  index: number,
  usedIds: Set<string>,
  gallery?: StoredGalleryFile
): StoredImageCollection | null {
  if (!collection || typeof collection !== 'object') return null

  const input = collection as {
    id?: unknown
    name?: unknown
    description?: unknown
    createdAt?: unknown
    updatedAt?: unknown
    imageIds?: unknown
  }
  const name = sanitizeCollectionText(input.name)
  if (!name) return null

  const requestedId = typeof input.id === 'string' && isValidSaveId(input.id) ? input.id : null
  const id = requestedId && !usedIds.has(requestedId) ? requestedId : randomUUID()
  usedIds.add(id)

  const createdAt = sanitizeTextValue(input.createdAt, new Date().toISOString())
  const updatedAt = sanitizeTextValue(input.updatedAt, createdAt)
  const description = sanitizeCollectionDescription(input.description)

  return {
    id,
    name: name || `Sammlung ${index + 1}`,
    ...(description ? { description } : {}),
    createdAt,
    updatedAt,
    imageIds: gallery
      ? normalizeCollectionImageIdsByMotif(input.imageIds, gallery)
      : normalizeCollectionImageIds(input.imageIds),
  }
}

function normalizeCollectionsFile(
  payload: unknown,
  gallery?: StoredGalleryFile
): StoredImageCollectionsFile {
  if (!payload || typeof payload !== 'object') {
    return createEmptyCollectionsFile()
  }

  const input = payload as {
    collections?: unknown
    lastUpdatedAt?: unknown
  }
  const usedIds = new Set<string>()
  const collections = Array.isArray(input.collections)
    ? input.collections
      .map((collection, index) => normalizeImageCollection(collection, index, usedIds, gallery))
      .filter((collection): collection is StoredImageCollection => collection !== null)
      .sort((a, b) => getIsoTimestampValue(b.updatedAt) - getIsoTimestampValue(a.updatedAt))
    : []

  return {
    collections,
    lastUpdatedAt: typeof input.lastUpdatedAt === 'string'
      ? input.lastUpdatedAt
      : collections[0]?.updatedAt ?? null,
  }
}

const STATIC_TAG_CATEGORY_IDS = new Set<string>(
  STATIC_TAG_CATEGORIES.map((category) => category.id)
)
const TAG_CATEGORY_ICON_IDS = new Set<TagCategoryIconId>([
  'activity', 'brush', 'building', 'camera', 'car', 'cpu', 'palette', 'paw', 'rocket',
  'shapes', 'shirt', 'smile', 'sprout', 'sun', 'tags', 'tree', 'type', 'utensils',
])

function isTagCategoryIconId(value: unknown): value is TagCategoryIconId {
  return typeof value === 'string' && TAG_CATEGORY_ICON_IDS.has(value as TagCategoryIconId)
}

function sanitizeTagCategoryLabel(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const label = value.replace(/\s+/g, ' ').trim()
  return label.length > 0 ? label.slice(0, 60) : null
}

function createTagCategoryId(label: string, existingIds: Set<string>): string {
  const baseId = normalizeTagCategoryKey(label).slice(0, 48) || 'category'
  let id = baseId
  let suffix = 2
  while (existingIds.has(id)) {
    id = `${baseId}-${suffix}`
    suffix += 1
  }
  return id
}

function normalizeCustomTagCategoriesFile(payload: unknown): StoredCustomTagCategoriesFile {
  if (!payload || typeof payload !== 'object') return createEmptyCustomTagCategoriesFile()
  const input = payload as { categories?: unknown; lastUpdatedAt?: unknown }
  const categories: TagCategoryDefinition[] = []
  const usedIds = new Set<string>(STATIC_TAG_CATEGORY_IDS)

  if (Array.isArray(input.categories)) {
    for (const value of input.categories) {
      if (!value || typeof value !== 'object') continue
      const category = value as Partial<TagCategoryDefinition>
      const label = sanitizeTagCategoryLabel(category.label)
      const id = typeof category.id === 'string' && isValidSaveId(category.id) ? category.id : null
      if (!label || !id || usedIds.has(id) || !isTagCategoryIconId(category.iconId)) continue
      usedIds.add(id)
      categories.push({
        id,
        label,
        iconId: category.iconId,
        keywords: normalizeRejectedAiTags(category.keywords),
        source: 'manual',
        createdAt: typeof category.createdAt === 'string' ? category.createdAt : new Date(0).toISOString(),
        updatedAt: typeof category.updatedAt === 'string' ? category.updatedAt : new Date(0).toISOString(),
      })
    }
  }

  return {
    version: 1,
    categories,
    lastUpdatedAt: typeof input.lastUpdatedAt === 'string' ? input.lastUpdatedAt : null,
  }
}

function normalizeTagCategoryCacheFile(
  payload: unknown,
  validCategoryIds: Set<string> = new Set(STATIC_TAG_CATEGORY_IDS)
): StoredTagCategoryCacheFile {
  if (!payload || typeof payload !== 'object') {
    return createEmptyTagCategoryCacheFile()
  }

  const input = payload as {
    assignments?: unknown
    lastUpdatedAt?: unknown
  }
  const assignments = new Map<string, TagCategoryAssignment>()

  if (Array.isArray(input.assignments)) {
    for (const value of input.assignments) {
      if (!value || typeof value !== 'object') continue
      const assignment = value as Partial<TagCategoryAssignment>
      const originalLabels = normalizeRejectedAiTags(assignment.originalLabels)
      const tagKey = typeof assignment.tagKey === 'string'
        ? normalizeTagCategoryKey(assignment.tagKey)
        : normalizeTagCategoryKey(originalLabels[0] ?? '')
      if (!tagKey || typeof assignment.categoryId !== 'string' || !validCategoryIds.has(assignment.categoryId)) continue

      assignments.set(tagKey, {
        tagKey,
        categoryId: assignment.categoryId,
        source: assignment.source === 'ai' ? 'ai' : 'manual',
        confirmed: assignment.confirmed === true,
        confidence: clampConfidence(assignment.confidence),
        originalLabels,
        updatedAt: typeof assignment.updatedAt === 'string'
          ? assignment.updatedAt
          : new Date(0).toISOString(),
      })
    }
  }

  return {
    version: 1,
    assignments: Array.from(assignments.values())
      .sort((a, b) => a.tagKey.localeCompare(b.tagKey, 'de')),
    lastUpdatedAt: typeof input.lastUpdatedAt === 'string' ? input.lastUpdatedAt : null,
  }
}

function toTagCategoryCatalog(
  cache: StoredTagCategoryCacheFile,
  customCategories: StoredCustomTagCategoriesFile
): TagCategoryCatalog {
  return uniqueCategoryCatalog({
    categories: [
      ...STATIC_TAG_CATEGORIES.map((category) => ({ ...category, source: 'static' as const })),
      ...customCategories.categories,
    ],
    assignments: cache.assignments,
    lastUpdatedAt: [cache.lastUpdatedAt, customCategories.lastUpdatedAt]
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null,
  })
}

async function readStatsFile(): Promise<StoredStatsFile> {
  try {
    await ensureSavesDir()
    const raw = await readFile(gameFile('__stats.json'), 'utf-8')
    return normalizeStatsFile(JSON.parse(raw))
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw Error('Statistik nicht lesbar. Die Datei bleibt erhalten. Bitte ein Backup wiederherstellen.')
    }
    return createEmptyStatsFile()
  }
}

async function writeStatsFile(stats: StoredStatsFile): Promise<void> {
  await ensureSavesDir()
  await atomicFile(gameFile('__stats.json'), JSON.stringify(stats, null, 2))
}

async function readGalleryFile(): Promise<StoredGalleryFile> {
  await ensureSavesDir()

  const rawGallery = await readJsonFile<StoredGalleryFile>(gameFile('__gallery.json'))
  if (rawGallery) {
    const gallery = normalizeGalleryFile(rawGallery)
    if (hasDanglingGalleryChallengeReferences(rawGallery)) {
      await writeGalleryFile(gallery)
    }
    return gallery
  }

  const stats = await readStatsFile()
  const migratedGallery = createGalleryFileFromCompletionHistory(stats.completionHistory, stats.lastUpdatedAt)
  await writeGalleryFile(migratedGallery)
  return migratedGallery
}

// Only concurrent GETs share a snapshot. Mutations always read independently.
let pendingGalleryRead: Promise<StoredGalleryFile> | undefined

function readGalleryForDisplay() {
  if (pendingGalleryRead) return pendingGalleryRead
  const read = readGalleryFile().finally(() => {
    if (pendingGalleryRead === read) pendingGalleryRead = undefined
  })
  pendingGalleryRead = read
  return read
}

async function writeGalleryFile(gallery: StoredGalleryFile): Promise<void> {
  await ensureSavesDir()
  pendingGalleryRead = undefined
  await atomicFile(gameFile('__gallery.json'), JSON.stringify(gallery, null, 2))
}

function getGalleryMotifKey(entry: StoredGalleryEntry): string {
  return entry.sourceImage ?? entry.previewImage ?? `missing:${entry.id}`
}

function getValidGalleryEntryIds(gallery: StoredGalleryFile): Set<string> {
  return new Set(gallery.entries.map((entry) => entry.id))
}

async function readCollectionsFile(gallery?: StoredGalleryFile): Promise<StoredImageCollectionsFile> {
  await ensureSavesDir()

  const currentGallery = gallery ?? await readGalleryFile()
  const rawCollections = await readJsonFile<StoredImageCollectionsFile>(gameFile('__collections.json'))
  if (!rawCollections) {
    return createEmptyCollectionsFile()
  }

  return normalizeCollectionsFile(rawCollections, currentGallery)
}

async function writeCollectionsFile(collections: StoredImageCollectionsFile): Promise<void> {
  await ensureSavesDir()
  await atomicFile(gameFile('__collections.json'), JSON.stringify(collections, null, 2))
}

async function readTagCategoryCacheFile(): Promise<StoredTagCategoryCacheFile> {
  await ensureSavesDir()
  const customCategories = await readCustomTagCategoriesFile()
  const rawCache = await readJsonFile<StoredTagCategoryCacheFile>(gameFile('__tag_category_cache.json'))
  return normalizeTagCategoryCacheFile(
    rawCache,
    new Set([...STATIC_TAG_CATEGORY_IDS, ...customCategories.categories.map((category) => category.id)])
  )
}

async function writeTagCategoryCacheFile(cache: StoredTagCategoryCacheFile): Promise<void> {
  await ensureSavesDir()
  await atomicFile(gameFile('__tag_category_cache.json'), JSON.stringify(cache, null, 2))
}

async function readCustomTagCategoriesFile(): Promise<StoredCustomTagCategoriesFile> {
  await ensureSavesDir()
  const rawCategories = await readJsonFile<StoredCustomTagCategoriesFile>(gameFile('__custom_tag_categories.json'))
  return normalizeCustomTagCategoriesFile(rawCategories)
}

async function writeCustomTagCategoriesFile(categories: StoredCustomTagCategoriesFile): Promise<void> {
  await ensureSavesDir()
  await atomicFile(gameFile('__custom_tag_categories.json'), JSON.stringify(categories, null, 2))
}

async function readTagCategoryCatalog(): Promise<TagCategoryCatalog> {
  const [cache, customCategories] = await Promise.all([
    readTagCategoryCacheFile(),
    readCustomTagCategoriesFile(),
  ])
  return toTagCategoryCatalog(cache, customCategories)
}

async function updateTagCategoryAssignments(input: {
  labels: string[]
  categoryId: TagCategoryId | null
}): Promise<TagCategoryCatalog> {
  const labels = normalizeRejectedAiTags(input.labels)
  const [cache, customCategories] = await Promise.all([
    readTagCategoryCacheFile(),
    readCustomTagCategoriesFile(),
  ])
  const validCategoryIds = new Set([
    ...STATIC_TAG_CATEGORY_IDS,
    ...customCategories.categories.map((category) => category.id),
  ])
  if (input.categoryId !== null && !validCategoryIds.has(input.categoryId)) {
    throw new Error('Tag-Kategorie existiert nicht')
  }
  const assignments = new Map(cache.assignments.map((assignment) => [assignment.tagKey, assignment]))
  const nowIso = new Date().toISOString()

  for (const label of labels) {
    const tagKey = normalizeTagCategoryKey(label)
    if (!tagKey) continue
    if (input.categoryId === null) {
      assignments.delete(tagKey)
      continue
    }

    const existing = assignments.get(tagKey)
    assignments.set(tagKey, {
      tagKey,
      categoryId: input.categoryId,
      source: 'manual',
      confirmed: true,
      confidence: 1,
      originalLabels: normalizeRejectedAiTags([...(existing?.originalLabels ?? []), label]),
      updatedAt: nowIso,
    })
  }

  const nextCache: StoredTagCategoryCacheFile = {
    version: 1,
    assignments: Array.from(assignments.values())
      .sort((a, b) => a.tagKey.localeCompare(b.tagKey, 'de')),
    lastUpdatedAt: nowIso,
  }
  await writeTagCategoryCacheFile(nextCache)
  return toTagCategoryCatalog(nextCache, customCategories)
}

async function createCustomTagCategory(input: {
  label: string
  iconId: TagCategoryIconId
}): Promise<TagCategoryCatalog> {
  const [cache, customCategories] = await Promise.all([
    readTagCategoryCacheFile(),
    readCustomTagCategoriesFile(),
  ])
  const catalog = toTagCategoryCatalog(cache, customCategories)
  if (catalog.categories.some(category => categoryNameKey(category.label) === categoryNameKey(input.label))) {
    return catalog
  }
  const nowIso = new Date().toISOString()
  const existingIds = new Set([
    ...STATIC_TAG_CATEGORY_IDS,
    ...customCategories.categories.map((category) => category.id),
  ])
  const category: TagCategoryDefinition = {
    id: createTagCategoryId(input.label, existingIds),
    label: input.label,
    iconId: input.iconId,
    keywords: [],
    source: 'manual',
    createdAt: nowIso,
    updatedAt: nowIso,
  }
  const nextCategories: StoredCustomTagCategoriesFile = {
    version: 1,
    categories: [...customCategories.categories, category],
    lastUpdatedAt: nowIso,
  }
  await writeCustomTagCategoriesFile(nextCategories)
  return toTagCategoryCatalog(cache, nextCategories)
}

async function updateCustomTagCategory(
  categoryId: string,
  input: { label?: string; iconId?: TagCategoryIconId }
): Promise<TagCategoryCatalog> {
  if (STATIC_TAG_CATEGORY_IDS.has(categoryId as StaticTagCategoryId)) {
    throw new Error('Statische Kategorien koennen nicht bearbeitet werden')
  }
  const [cache, customCategories] = await Promise.all([
    readTagCategoryCacheFile(),
    readCustomTagCategoriesFile(),
  ])
  const nowIso = new Date().toISOString()
  const nextName = categoryNameKey(input.label ?? '')
  if (nextName && [...STATIC_TAG_CATEGORIES, ...customCategories.categories].some(category =>
    category.id !== categoryId && categoryNameKey(category.label) === nextName
  )) throw new Error('Diese Kategorie existiert bereits.')
  let didChange = false
  const categories = customCategories.categories.map((category) => {
    if (category.id !== categoryId) return category
    didChange = true
    return {
      ...category,
      ...(input.label ? { label: input.label } : {}),
      ...(input.iconId ? { iconId: input.iconId } : {}),
      updatedAt: nowIso,
    }
  })
  if (!didChange) throw new Error('Tag-Kategorie nicht gefunden')
  const nextCategories = { version: 1 as const, categories, lastUpdatedAt: nowIso }
  await writeCustomTagCategoriesFile(nextCategories)
  return toTagCategoryCatalog(cache, nextCategories)
}

async function deleteCustomTagCategory(
  categoryId: string,
  replacementCategoryId: string | null
): Promise<TagCategoryCatalog> {
  if (STATIC_TAG_CATEGORY_IDS.has(categoryId as StaticTagCategoryId)) {
    throw new Error('Statische Kategorien koennen nicht geloescht werden')
  }
  const [cache, customCategories] = await Promise.all([
    readTagCategoryCacheFile(),
    readCustomTagCategoriesFile(),
  ])
  if (!customCategories.categories.some((category) => category.id === categoryId)) {
    throw new Error('Tag-Kategorie nicht gefunden')
  }
  const validReplacementIds = new Set([
    ...STATIC_TAG_CATEGORY_IDS,
    ...customCategories.categories.filter((category) => category.id !== categoryId).map((category) => category.id),
  ])
  if (replacementCategoryId !== null && !validReplacementIds.has(replacementCategoryId)) {
    throw new Error('Ersatzkategorie existiert nicht')
  }
  const nowIso = new Date().toISOString()
  const nextCategories: StoredCustomTagCategoriesFile = {
    version: 1,
    categories: customCategories.categories.filter((category) => category.id !== categoryId),
    lastUpdatedAt: nowIso,
  }
  const nextCache: StoredTagCategoryCacheFile = {
    version: 1,
    assignments: cache.assignments.flatMap((assignment) => {
      if (assignment.categoryId !== categoryId) return [assignment]
      return replacementCategoryId
        ? [{ ...assignment, categoryId: replacementCategoryId, source: 'manual' as const, confirmed: true, updatedAt: nowIso }]
        : []
    }),
    lastUpdatedAt: nowIso,
  }
  await Promise.all([
    writeCustomTagCategoriesFile(nextCategories),
    writeTagCategoryCacheFile(nextCache),
  ])
  return toTagCategoryCatalog(nextCache, nextCategories)
}

function toGalleryResponse(gallery: StoredGalleryFile): GalleryResponse {
  const sortedEntries = gallery.entries
    .slice()
    .sort((a, b) => getIsoTimestampValue(b.completedAt) - getIsoTimestampValue(a.completedAt))

  return {
    entries: sortedEntries,
    totalEntries: sortedEntries.length,
    lastCompletedAt: sortedEntries[0]?.completedAt ?? null,
    lastUpdatedAt: gallery.lastUpdatedAt ?? sortedEntries[0]?.completedAt ?? null,
  }
}

function toCollectionsResponse(collectionsFile: StoredImageCollectionsFile): ImageCollectionsResponse {
  const sortedCollections = collectionsFile.collections
    .slice()
    .sort((a, b) => getIsoTimestampValue(b.updatedAt) - getIsoTimestampValue(a.updatedAt))

  return {
    collections: sortedCollections,
    totalCollections: sortedCollections.length,
    lastUpdatedAt: collectionsFile.lastUpdatedAt ?? sortedCollections[0]?.updatedAt ?? null,
  }
}

async function analyzeGalleryEntry(
  entryId: string,
  config: GeminiGalleryConfig
): Promise<AnalyzeGalleryEntryResponse | null> {
  const before = await withStorage(dataDir(), async () => {
    const gallery = await readGalleryFile()
    const entry = gallery.entries.find(item => item.id === entryId)
    return entry && {entry, collections: (await readCollectionsFile(gallery)).collections}
  })
  if (!before) return null
  const analysis = await analyzeGalleryImageWithGemini(before.entry, before.collections, config)
  return withStorage(dataDir(), async () => {
  const gallery = await readGalleryFile()
  const entry = gallery.entries.find(item => item.id === entryId)
  if (!entry) return null
  if (JSON.stringify(entry) !== JSON.stringify(before.entry)) return {gallery:toGalleryResponse(gallery), entry}
  const nowIso = new Date().toISOString()
  const nextEntry: StoredGalleryEntry = {
    ...entry,
    ...(analysis.tags && analysis.tags.length > 0 ? { tags: analysis.tags } : {}),
    ...(analysis.aiTagging ? { aiTagging: analysis.aiTagging } : {}),
  }
  const nextGallery: StoredGalleryFile = {
    entries: gallery.entries.map((galleryEntry) => galleryEntry.id === entryId ? nextEntry : galleryEntry),
    lastUpdatedAt: nowIso,
  }

  await writeGalleryFile(nextGallery)

  return {
    gallery: toGalleryResponse(nextGallery),
    entry: nextEntry,
  }
  })
}

async function updateGalleryTags(input: {
  action: UpdateGalleryTagsAction
  sourceLabel: string
  targetLabel?: string
}): Promise<StoredGalleryFile> {
  const sourceLabel = sanitizeGalleryTagLabel(input.sourceLabel)
  const targetLabel = input.action === 'rename' ? sanitizeGalleryTagLabel(input.targetLabel) : null
  if (!sourceLabel || (input.action === 'rename' && !targetLabel)) {
    return readGalleryFile()
  }

  const sourceKey = getGalleryTagMatchKey(sourceLabel)
  const gallery = await readGalleryFile()
  let didChange = false

  const entries = gallery.entries.map((entry) => {
    if (!entry.tags || entry.tags.length === 0) return entry

    let didEntryChange = false
    const rejectedAiTags = new Map(
      (entry.rejectedAiTags ?? []).map((label) => [getGalleryTagMatchKey(label), label])
    )
    const nextTags = entry.tags.flatMap((tag) => {
      if (getGalleryTagMatchKey(tag.label) !== sourceKey) {
        return [tag]
      }

      didChange = true
      didEntryChange = true
      if (tag.source === 'gemini') {
        rejectedAiTags.set(sourceKey, tag.label)
      }
      if (input.action === 'remove') {
        return []
      }

      return [{
        ...tag,
        label: targetLabel ?? tag.label,
        confidence: 1,
        source: 'manual' as const,
      }]
    })

    if (!didEntryChange) return entry

    const normalizedTags = normalizeGalleryTags(nextTags)
    const nextEntry: StoredGalleryEntry = {
      ...entry,
    }
    if (normalizedTags.length > 0) {
      nextEntry.tags = normalizedTags
    } else {
      delete nextEntry.tags
    }
    const normalizedRejectedAiTags = normalizeRejectedAiTags(Array.from(rejectedAiTags.values()))
    if (normalizedRejectedAiTags.length > 0) {
      nextEntry.rejectedAiTags = normalizedRejectedAiTags
    } else {
      delete nextEntry.rejectedAiTags
    }

    return nextEntry
  })

  if (!didChange) return gallery

  const nextGallery: StoredGalleryFile = {
    entries,
    lastUpdatedAt: new Date().toISOString(),
  }

  await writeGalleryFile(nextGallery)
  return nextGallery
}

async function analyzeWinEffectImage(
  image: string,
  config: StoredPuzzleConfig,
  aiConfig: GeminiGalleryConfig
): Promise<AnalyzeWinEffectImageResponse> {
  const analysis = await analyzeGalleryImageWithGemini({
    id: 'win-effect-preview',
    completedAt: new Date().toISOString(),
    previewImage: image,
    sourceImage: null,
    config,
    moves: 0,
    time: 0,
    actionMoves: 0,
    assistanceMode: 'clean',
    hasDetailedProfile: true,
  }, [], aiConfig)

  return {
    tags: analysis.aiTagging?.status === 'tagged' ? analysis.tags ?? [] : [],
  }
}

async function editGalleryEntryTags(input: {
  entryIds: string[]
  add?: string[]
  remove?: string[]
}): Promise<StoredGalleryFile> {
  const entryIds = new Set(input.entryIds)
  const addLabels = normalizeRejectedAiTags(input.add)
  const removeLabels = normalizeRejectedAiTags(input.remove)
  const removeKeys = new Set(removeLabels.map(getGalleryTagMatchKey))
  if (entryIds.size === 0 || addLabels.length === 0 && removeLabels.length === 0) {
    return readGalleryFile()
  }

  const gallery = await readGalleryFile()
  let didChange = false
  const entries = gallery.entries.map((entry) => {
    if (!entryIds.has(entry.id)) return entry

    const rejectedAiTags = new Map(
      (entry.rejectedAiTags ?? []).map((label) => [getGalleryTagMatchKey(label), label])
    )
    const keptTags = (entry.tags ?? []).filter((tag) => {
      const key = getGalleryTagMatchKey(tag.label)
      if (!removeKeys.has(key)) return true
      if (tag.source === 'gemini') rejectedAiTags.set(key, tag.label)
      return false
    })
    for (const label of addLabels) {
      rejectedAiTags.delete(getGalleryTagMatchKey(label))
      keptTags.push({ label, confidence: 1, source: 'manual' })
    }

    const tags = normalizeGalleryTags(keptTags)
    const nextRejectedAiTags = normalizeRejectedAiTags(Array.from(rejectedAiTags.values()))
    const previousTags = JSON.stringify(entry.tags ?? [])
    if (previousTags === JSON.stringify(tags) && JSON.stringify(entry.rejectedAiTags ?? []) === JSON.stringify(nextRejectedAiTags)) {
      return entry
    }

    didChange = true
    const nextEntry: StoredGalleryEntry = { ...entry }
    if (tags.length > 0) nextEntry.tags = tags
    else delete nextEntry.tags
    if (nextRejectedAiTags.length > 0) nextEntry.rejectedAiTags = nextRejectedAiTags
    else delete nextEntry.rejectedAiTags
    return nextEntry
  })

  if (!didChange) return gallery
  const nextGallery = { entries, lastUpdatedAt: new Date().toISOString() }
  await writeGalleryFile(nextGallery)
  return nextGallery
}

function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0

  const sorted = [...values].sort((a, b) => a - b)
  const middleIndex = Math.floor(sorted.length / 2)

  if (sorted.length % 2 === 0) {
    return Math.round((sorted[middleIndex - 1] + sorted[middleIndex]) / 2)
  }

  return sorted[middleIndex]
}

function calculateRecentMedian(values: number[]): number {
  return calculateMedian(values.slice(0, RECENT_MEDIAN_SAMPLE_SIZE))
}

function toLocalDayKey(isoDate: string): string {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return ''

  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const day = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getUniqueCompletionDays(history: StoredCompletionRecord[]): string[] {
  return [...new Set(history.map((entry) => toLocalDayKey(entry.completedAt)).filter(Boolean))]
    .sort((a, b) => b.localeCompare(a))
}

function calculateStreaks(history: StoredCompletionRecord[]): {
  currentStreak: number
  bestStreak: number
  activeDays: number
} {
  const uniqueDays = getUniqueCompletionDays(history)
  if (uniqueDays.length === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      activeDays: 0,
    }
  }

  let bestStreak = 1
  let runningStreak = 1

  for (let index = 1; index < uniqueDays.length; index++) {
    const previous = new Date(`${uniqueDays[index - 1]}T00:00:00`)
    const current = new Date(`${uniqueDays[index]}T00:00:00`)
    const diffDays = Math.round((previous.getTime() - current.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays === 1) {
      runningStreak += 1
      if (runningStreak > bestStreak) {
        bestStreak = runningStreak
      }
      continue
    }

    runningStreak = 1
  }

  let currentStreak = 1
  for (let index = 1; index < uniqueDays.length; index++) {
    const previous = new Date(`${uniqueDays[index - 1]}T00:00:00`)
    const current = new Date(`${uniqueDays[index]}T00:00:00`)
    const diffDays = Math.round((previous.getTime() - current.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays === 1) {
      currentStreak += 1
      continue
    }

    break
  }

  return {
    currentStreak,
    bestStreak,
    activeDays: uniqueDays.length,
  }
}

function getCompletionHistoryForConfig(
  history: StoredCompletionRecord[],
  config: StoredPuzzleConfig
): StoredCompletionRecord[] {
  return history.filter(
    (entry) => entry.config.rows === config.rows && entry.config.cols === config.cols
  )
}

function toDifficultyStatsResponse(
  entry: StoredDifficultyStats,
  completionHistory: StoredCompletionRecord[]
): DifficultyStatsResponse {
  const averageMoves = entry.solveCount > 0 ? Math.round(entry.totalMoves / entry.solveCount) : 0
  const averageTime = entry.solveCount > 0 ? Math.round(entry.totalTime / entry.solveCount) : 0
  const scopedHistory = getCompletionHistoryForConfig(completionHistory, entry.config)
  const profiledHistory = scopedHistory.filter((record) => record.hasDetailedProfile)
  const medianMoves = calculateMedian(scopedHistory.map((record) => record.moves))
  const medianTime = calculateMedian(scopedHistory.map((record) => record.time))
  const averageActionMoves = profiledHistory.length > 0
    ? Math.round(profiledHistory.reduce((sum, record) => sum + record.actionMoves, 0) / profiledHistory.length)
    : null
  const medianActionMoves = profiledHistory.length > 0
    ? calculateMedian(profiledHistory.map((record) => record.actionMoves))
    : null
  const averageExtraMoves = profiledHistory.length > 0
    ? Math.round(profiledHistory.reduce((sum, record) => sum + countExtraMoves(record), 0) / profiledHistory.length)
    : null
  const medianExtraMoves = profiledHistory.length > 0
    ? calculateMedian(profiledHistory.map((record) => countExtraMoves(record)))
    : null
  const recentHistory = scopedHistory.slice(0, RECENT_MEDIAN_SAMPLE_SIZE)
  const latestCompletion = scopedHistory[0] ?? null
  const profiledSolveCount = profiledHistory.length

  return {
    ...entry,
    averageMoves,
    averageActionMoves,
    averageTime,
    medianMoves,
    medianActionMoves,
    medianTime,
    averageExtraMoves,
    medianExtraMoves,
    recentMedianMoves: calculateMedian(recentHistory.map((record) => record.moves)),
    recentMedianTime: calculateMedian(recentHistory.map((record) => record.time)),
    profiledSolveCount,
    legacySolveCount: Math.max(0, entry.solveCount - profiledSolveCount),
    lastMoves: latestCompletion?.moves ?? null,
    lastActionMoves: latestCompletion?.hasDetailedProfile ? latestCompletion.actionMoves : null,
    lastExtraMoves: latestCompletion?.hasDetailedProfile ? countExtraMoves(latestCompletion) : null,
    lastTime: latestCompletion?.time ?? null,
    lastAssistanceMode: latestCompletion?.hasDetailedProfile ? latestCompletion.assistanceMode : null,
    lastHasDetailedProfile: latestCompletion?.hasDetailedProfile ?? null,
  }
}

function toStatsResponse(stats: StoredStatsFile): StatsResponse {
  const averageMoves = stats.totalSolved > 0 ? Math.round(stats.totalMoves / stats.totalSolved) : 0
  const averageTime = stats.totalSolved > 0 ? Math.round(stats.totalTime / stats.totalSolved) : 0
  const completionHistory = stats.completionHistory
    .slice()
    .sort((a, b) => getIsoTimestampValue(b.completedAt) - getIsoTimestampValue(a.completedAt))
  const medianMoves = calculateMedian(completionHistory.map((entry) => entry.moves))
  const medianTime = calculateMedian(completionHistory.map((entry) => entry.time))
  const streaks = calculateStreaks(completionHistory)
  const profiledSolvedCount = completionHistory.filter((entry) => entry.hasDetailedProfile).length

  return {
    totalSolved: stats.totalSolved,
    cleanSolvedCount: stats.cleanSolvedCount,
    assistedSolvedCount: stats.assistedSolvedCount,
    autoAssistedSolvedCount: stats.autoAssistedSolvedCount,
    profiledSolvedCount,
    legacySolvedCount: Math.max(0, stats.totalSolved - profiledSolvedCount),
    totalMoves: stats.totalMoves,
    totalTime: stats.totalTime,
    averageMoves,
    averageTime,
    medianMoves,
    medianTime,
    currentStreak: streaks.currentStreak,
    bestStreak: streaks.bestStreak,
    activeDays: streaks.activeDays,
    bestMoves: stats.bestMoves,
    bestCleanMoves: stats.bestCleanMoves,
    bestTime: stats.bestTime,
    bestCleanTime: stats.bestCleanTime,
    byDifficulty: stats.byDifficulty
      .slice()
      .sort((a, b) => comparePuzzleConfig(a.config, b.config))
      .map((entry) => toDifficultyStatsResponse(entry, completionHistory)),
    recentCompletions: completionHistory.slice(0, RECENT_COMPLETION_PREVIEW_LIMIT),
    completionHistory,
    lastCompletedAt: completionHistory[0]?.completedAt ?? null,
    lastUpdatedAt: stats.lastUpdatedAt,
  }
}

function validateCreatePayload(payload: unknown): payload is {
  image: string
  croppedImage: string
  previewImage: string
  config: StoredPuzzleConfig
  progress: StoredSaveProgress
  imageTheme?: StoredImageThemePalette | null
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as Record<string, unknown>
  return (
    typeof input.image === 'string' &&
    typeof input.croppedImage === 'string' &&
    typeof input.previewImage === 'string' &&
    isValidPuzzleConfig(input.config) &&
    typeof input.progress === 'object' &&
    input.progress !== null
  )
}

function validateUpdatePayload(payload: unknown): payload is { progress: StoredSaveProgress } {
  if (!payload || typeof payload !== 'object') return false
  const input = payload as Record<string, unknown>
  return typeof input.progress === 'object' && input.progress !== null
}

function validateCompletionPayload(payload: unknown): payload is {
  id?: string
  completedAt?: string
  config: StoredPuzzleConfig
  moves: number
  time: number
  previewImage?: string | null
  actionMoves: number
  undoCount: number
  redoCount: number
  hintCount: number
  suggestedMoveCount: number
  ghostUsageCount?: number
  ghostUsageDurationMs?: number
  ghostUsageByMode?: Partial<Record<'image' | 'contours' | 'edges', number>>
  heatmapUsageCount?: number
  heatmapUsageDurationMs?: number
  heatmapUsageByMode?: Partial<Record<'classic' | 'arrows' | 'delta', number>>
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as Record<string, unknown>
  return (
    isValidPuzzleConfig(input.config) &&
    typeof input.moves === 'number' &&
    Number.isFinite(input.moves) &&
    input.moves >= 0 &&
    typeof input.time === 'number' &&
    Number.isFinite(input.time) &&
    input.time >= 0 &&
    typeof input.actionMoves === 'number' &&
    Number.isFinite(input.actionMoves) &&
    input.actionMoves >= 0 &&
    typeof input.undoCount === 'number' &&
    Number.isFinite(input.undoCount) &&
    input.undoCount >= 0 &&
    typeof input.redoCount === 'number' &&
    Number.isFinite(input.redoCount) &&
    input.redoCount >= 0 &&
    typeof input.hintCount === 'number' &&
    Number.isFinite(input.hintCount) &&
    input.hintCount >= 0 &&
    typeof input.suggestedMoveCount === 'number' &&
    Number.isFinite(input.suggestedMoveCount) &&
    input.suggestedMoveCount >= 0 &&
    (
      input.ghostUsageCount === undefined ||
      (typeof input.ghostUsageCount === 'number' && Number.isFinite(input.ghostUsageCount) && input.ghostUsageCount >= 0)
    ) &&
    (
      input.ghostUsageDurationMs === undefined ||
      (typeof input.ghostUsageDurationMs === 'number' && Number.isFinite(input.ghostUsageDurationMs) && input.ghostUsageDurationMs >= 0)
    ) &&
    (input.ghostUsageByMode === undefined || typeof input.ghostUsageByMode === 'object') &&
    (
      input.heatmapUsageCount === undefined ||
      (typeof input.heatmapUsageCount === 'number' && Number.isFinite(input.heatmapUsageCount) && input.heatmapUsageCount >= 0)
    ) &&
    (
      input.heatmapUsageDurationMs === undefined ||
      (typeof input.heatmapUsageDurationMs === 'number' && Number.isFinite(input.heatmapUsageDurationMs) && input.heatmapUsageDurationMs >= 0)
    ) &&
    (input.heatmapUsageByMode === undefined || typeof input.heatmapUsageByMode === 'object') &&
    (input.previewImage === undefined || input.previewImage === null || typeof input.previewImage === 'string')
  )
}

function getStatsExportMimeType(fileName: string): 'text/csv' | 'application/json' {
  return fileName.endsWith('.csv') ? 'text/csv' : 'application/json'
}

function validateStatsExportPayload(payload: unknown): payload is {
  fileName: string
  contents: string
  mimeType: string
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as Record<string, unknown>
  if (
    typeof input.fileName !== 'string' ||
    typeof input.contents !== 'string' ||
    typeof input.mimeType !== 'string' ||
    !isValidStatsExportFileName(input.fileName)
  ) {
    return false
  }

  const expectedMimeType = getStatsExportMimeType(input.fileName)
  return input.mimeType.startsWith(expectedMimeType)
}

async function createStatsExportFile(input: {
  fileName: string
  contents: string
  mimeType: string
}): Promise<StatsExportFileResponse> {
  const normalizedMimeType = getStatsExportMimeType(input.fileName)
  const filePath = statsExportFilePath(input.fileName)
  const savedAt = new Date().toISOString()

  await ensureStatsExportsDir()
  await writeFile(filePath, input.contents, 'utf-8')

  const fileStats = await stat(filePath)

  return {
    fileName: input.fileName,
    directory: 'statistik-exporte',
    relativePath: path.join('statistik-exporte', input.fileName),
    size: fileStats.size,
    savedAt,
    mimeType: normalizedMimeType,
  }
}

function validateGalleryPayload(payload: unknown): payload is {
  id?: string
  completedAt?: string | null
  previewImage?: string | null
  sourceImage?: string | null
  config: StoredPuzzleConfig
  moves: number
  time: number
  actionMoves: number
  assistanceMode: StoredAssistanceMode
  hasDetailedProfile: boolean
  cropTransform?: StoredCropTransform | null
  useFullImage?: boolean
  replaySetup?: StoredGalleryReplaySetup
  imageTheme?: StoredImageThemePalette | null
  challengeTargetId?: string
  challengeMedal?: StoredChallengeMedal
  estimatedChallengeTarget?: StoredGalleryChallengeTarget
  challengeRunKind?: StoredGalleryEntry['challengeRunKind']
  qualificationResult?: StoredGalleryEntry['qualificationResult']
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as Record<string, unknown>
  return (
    (input.id === undefined || typeof input.id === 'string') &&
    (input.completedAt === undefined || input.completedAt === null || typeof input.completedAt === 'string') &&
    (input.previewImage === undefined || input.previewImage === null || typeof input.previewImage === 'string') &&
    (input.sourceImage === undefined || input.sourceImage === null || typeof input.sourceImage === 'string') &&
    isValidPuzzleConfig(input.config) &&
    typeof input.moves === 'number' &&
    Number.isFinite(input.moves) &&
    input.moves >= 0 &&
    typeof input.time === 'number' &&
    Number.isFinite(input.time) &&
    input.time >= 0 &&
    typeof input.actionMoves === 'number' &&
    Number.isFinite(input.actionMoves) &&
    input.actionMoves >= 0 &&
    (input.assistanceMode === 'clean' || input.assistanceMode === 'hinted' || input.assistanceMode === 'auto-assisted') &&
    typeof input.hasDetailedProfile === 'boolean' &&
    (
      input.replaySetup === undefined ||
      sanitizeGalleryReplaySetup(input.replaySetup, input.config as StoredPuzzleConfig) !== undefined
    ) &&
    (
      (input.challengeTargetId === undefined && input.challengeMedal === undefined)
      || (
        typeof input.challengeTargetId === 'string'
        && input.challengeTargetId.trim().length > 0
        && (
          input.challengeMedal === undefined
          || sanitizeChallengeMedal(input.challengeMedal) !== undefined
        )
      )
    ) &&
    (input.challengeMedal === undefined || input.assistanceMode === 'clean') &&
    (
      input.estimatedChallengeTarget === undefined
      || sanitizeGalleryChallengeTarget(input.estimatedChallengeTarget) !== undefined
    ) &&
    (
      input.challengeRunKind === undefined
      || sanitizeChallengeRunKind(input.challengeRunKind) !== undefined
    ) &&
    (
      input.qualificationResult === undefined
      || sanitizeQualificationResult(input.qualificationResult) !== undefined
    )
  )
}

function validateGalleryDeletePayload(payload: unknown): payload is { ids: string[] } {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as { ids?: unknown }
  return (
    Array.isArray(input.ids) &&
    input.ids.length > 0 &&
    input.ids.every((id) => typeof id === 'string' && id.length > 0)
  )
}

function validateGalleryTagsUpdatePayload(payload: unknown): payload is {
  action: UpdateGalleryTagsAction
  sourceLabel: string
  targetLabel?: string
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as { action?: unknown; sourceLabel?: unknown; targetLabel?: unknown }
  return (
    (input.action === 'rename' || input.action === 'remove') &&
    typeof input.sourceLabel === 'string' &&
    sanitizeGalleryTagLabel(input.sourceLabel) !== null &&
    (
      input.action === 'remove' ||
      (typeof input.targetLabel === 'string' && sanitizeGalleryTagLabel(input.targetLabel) !== null)
    )
  )
}

function validateWinEffectImagePayload(payload: unknown): payload is {
  image: string
  config: StoredPuzzleConfig
} {
  if (!payload || typeof payload !== 'object') return false
  const input = payload as { image?: unknown; config?: unknown }
  return typeof input.image === 'string'
    && input.image.startsWith('data:image/')
    && isValidPuzzleConfig(input.config)
}

function validateGalleryEntryTagsEditPayload(payload: unknown): payload is {
  entryIds: string[]
  add?: string[]
  remove?: string[]
} {
  if (!payload || typeof payload !== 'object') return false
  const input = payload as { entryIds?: unknown; add?: unknown; remove?: unknown }
  const isLabelList = (value: unknown) => value === undefined || (
    Array.isArray(value) &&
    value.length <= GALLERY_TOTAL_TAG_LIMIT &&
    value.every((label) => typeof label === 'string' && sanitizeGalleryTagLabel(label) !== null)
  )
  return (
    Array.isArray(input.entryIds) &&
    input.entryIds.length > 0 &&
    input.entryIds.every((id) => typeof id === 'string' && isValidSaveId(id)) &&
    isLabelList(input.add) &&
    isLabelList(input.remove) &&
    (Array.isArray(input.add) && input.add.length > 0 || Array.isArray(input.remove) && input.remove.length > 0)
  )
}

function validateTagCategoryAssignmentsPayload(payload: unknown): payload is {
  labels: string[]
  categoryId: TagCategoryId | null
} {
  if (!payload || typeof payload !== 'object') return false
  const input = payload as { labels?: unknown; categoryId?: unknown }
  return (
    Array.isArray(input.labels)
    && input.labels.length > 0
    && input.labels.length <= GALLERY_TOTAL_TAG_LIMIT
    && input.labels.every((label) => typeof label === 'string' && sanitizeGalleryTagLabel(label) !== null)
    && (input.categoryId === null || typeof input.categoryId === 'string' && isValidSaveId(input.categoryId))
  )
}

function validateClassifyTagCategoriesPayload(payload: unknown): payload is {
  labels: string[]
  allowCategorySuggestions?: boolean
} {
  if (!payload || typeof payload !== 'object') return false
  const input = payload as { labels?: unknown; allowCategorySuggestions?: unknown }
  return (
    Array.isArray(input.labels)
    && input.labels.length > 0
    && input.labels.length <= TAG_CATEGORY_AI_BATCH_LIMIT
    && input.labels.every((label) => typeof label === 'string' && sanitizeGalleryTagLabel(label) !== null)
    && (input.allowCategorySuggestions === undefined || typeof input.allowCategorySuggestions === 'boolean')
  )
}

function validateCreateTagCategoryPayload(payload: unknown): payload is {
  label: string
  iconId: TagCategoryIconId
} {
  if (!payload || typeof payload !== 'object') return false
  const input = payload as { label?: unknown; iconId?: unknown }
  return sanitizeTagCategoryLabel(input.label) !== null && isTagCategoryIconId(input.iconId)
}

function validateUpdateTagCategoryPayload(payload: unknown): payload is {
  label?: string
  iconId?: TagCategoryIconId
  replacementCategoryId?: string | null
} {
  if (!payload || typeof payload !== 'object') return false
  const input = payload as { label?: unknown; iconId?: unknown; replacementCategoryId?: unknown }
  return (
    (input.label === undefined || sanitizeTagCategoryLabel(input.label) !== null)
    && (input.iconId === undefined || isTagCategoryIconId(input.iconId))
    && (
      input.replacementCategoryId === undefined
      || input.replacementCategoryId === null
      || typeof input.replacementCategoryId === 'string' && isValidSaveId(input.replacementCategoryId)
    )
  )
}

async function deleteGalleryEntries(entryIds: string[]): Promise<StoredGalleryFile> {
  const idsToDelete = new Set(entryIds.filter((id) => typeof id === 'string' && id.length > 0))
  if (idsToDelete.size === 0) {
    return readGalleryFile()
  }

  const gallery = await readGalleryFile()
  const nextEntries = gallery.entries.filter((entry) => !idsToDelete.has(entry.id))

  if (nextEntries.length === gallery.entries.length) {
    return gallery
  }

  const nextGallery: StoredGalleryFile = {
    entries: reconcileGalleryChallengeReferences(nextEntries),
    lastUpdatedAt: new Date().toISOString(),
  }

  await writeGalleryFile(nextGallery)
  const collections = await readCollectionsFile(nextGallery)
  await writeCollectionsFile(collections)
  return nextGallery
}

function validateCreateCollectionPayload(payload: unknown): payload is {
  name: unknown
  description?: unknown
  imageIds?: unknown
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as { name?: unknown; imageIds?: unknown }
  return (
    sanitizeCollectionText(input.name) !== null
    && (input.imageIds === undefined || Array.isArray(input.imageIds))
  )
}

function validateUpdateCollectionPayload(payload: unknown): payload is {
  name?: unknown
  description?: unknown
  imageIds?: unknown
} {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as { name?: unknown; imageIds?: unknown }
  return (
    (input.name === undefined || sanitizeCollectionText(input.name) !== null)
    && (input.imageIds === undefined || Array.isArray(input.imageIds))
  )
}

function validateCollectionImagesPayload(payload: unknown): payload is { imageIds: string[] } {
  if (!payload || typeof payload !== 'object') return false

  const input = payload as { imageIds?: unknown }
  return (
    Array.isArray(input.imageIds)
    && input.imageIds.length > 0
    && input.imageIds.every((imageId) => typeof imageId === 'string' && imageId.length > 0)
  )
}

function getValidCollectionImageIds(payloadImageIds: unknown, gallery: StoredGalleryFile): string[] {
  return normalizeCollectionImageIdsByMotif(payloadImageIds, gallery)
}

async function createCollection(payload: {
  name: unknown
  description?: unknown
  imageIds?: unknown
}): Promise<StoredImageCollectionsFile> {
  const gallery = await readGalleryFile()
  const collections = await readCollectionsFile(gallery)
  const nowIso = new Date().toISOString()
  const name = sanitizeCollectionText(payload.name)
  if (!name) {
    throw new Error('Sammlungsname fehlt')
  }

  const description = sanitizeCollectionDescription(payload.description)
  const collection: StoredImageCollection = {
    id: randomUUID(),
    name,
    ...(description ? { description } : {}),
    createdAt: nowIso,
    updatedAt: nowIso,
    imageIds: getValidCollectionImageIds(payload.imageIds, gallery),
  }
  const nextCollections = {
    collections: [collection, ...collections.collections],
    lastUpdatedAt: nowIso,
  }

  await writeCollectionsFile(nextCollections)
  return nextCollections
}

async function updateCollection(
  collectionId: string,
  payload: {
    name?: unknown
    description?: unknown
    imageIds?: unknown
  }
): Promise<StoredImageCollectionsFile | null> {
  const gallery = await readGalleryFile()
  const collections = await readCollectionsFile(gallery)
  const existing = collections.collections.find((collection) => collection.id === collectionId)
  if (!existing) {
    return null
  }

  const nowIso = new Date().toISOString()
  const nextCollection: StoredImageCollection = {
    ...existing,
    ...(payload.name !== undefined ? { name: sanitizeCollectionText(payload.name) ?? existing.name } : {}),
    ...(payload.description !== undefined
      ? (() => {
          const description = sanitizeCollectionDescription(payload.description)
          return description ? { description } : { description: undefined }
        })()
      : {}),
    ...(payload.imageIds !== undefined ? { imageIds: getValidCollectionImageIds(payload.imageIds, gallery) } : {}),
    updatedAt: nowIso,
  }
  if (nextCollection.description === undefined) {
    delete nextCollection.description
  }

  const nextCollections = {
    collections: collections.collections
      .map((collection) => collection.id === collectionId ? nextCollection : collection)
      .sort((a, b) => getIsoTimestampValue(b.updatedAt) - getIsoTimestampValue(a.updatedAt)),
    lastUpdatedAt: nowIso,
  }

  await writeCollectionsFile(nextCollections)
  return nextCollections
}

async function deleteCollection(collectionId: string): Promise<StoredImageCollectionsFile | null> {
  const collections = await readCollectionsFile()
  const nextCollectionEntries = collections.collections.filter((collection) => collection.id !== collectionId)
  if (nextCollectionEntries.length === collections.collections.length) {
    return null
  }

  const nextCollections = {
    collections: nextCollectionEntries,
    lastUpdatedAt: new Date().toISOString(),
  }

  await writeCollectionsFile(nextCollections)
  return nextCollections
}

async function addCollectionImages(collectionId: string, imageIds: string[]): Promise<StoredImageCollectionsFile | null> {
  const gallery = await readGalleryFile()
  const validImageIds = getValidCollectionImageIds(imageIds, gallery)
  const collections = await readCollectionsFile(gallery)
  const existing = collections.collections.find((collection) => collection.id === collectionId)
  if (!existing) {
    return null
  }

  const nextImageIds = Array.from(new Set([...existing.imageIds, ...validImageIds]))
  return updateCollection(collectionId, { imageIds: nextImageIds })
}

async function removeCollectionImages(
  collectionId: string,
  imageIds: string[]
): Promise<StoredImageCollectionsFile | null> {
  const collections = await readCollectionsFile()
  const existing = collections.collections.find((collection) => collection.id === collectionId)
  if (!existing) {
    return null
  }

  const idsToRemove = new Set(imageIds)
  const nextImageIds = existing.imageIds.filter((imageId) => !idsToRemove.has(imageId))
  return updateCollection(collectionId, { imageIds: nextImageIds })
}

async function runPowerShellClipboardCommand(script: string, shouldTrimOutput = true): Promise<string> {
  if (process.platform !== 'win32') {
    throw new Error('Zwischenablage-Zugriff wird nur unter Windows unterstuetzt')
  }

  const { stdout } = await execFileAsync(
    POWERSHELL_PATH,
    ['-NoProfile', '-NonInteractive', '-Command', script],
    {
      maxBuffer: CLIPBOARD_COMMAND_MAX_BUFFER,
      windowsHide: true,
      encoding: 'utf8',
    }
  )

  return shouldTrimOutput ? stdout.trim() : stdout
}

async function hasClipboardImage(): Promise<boolean> {
  const result = await runPowerShellClipboardCommand(POWERSHELL_CLIPBOARD_IMAGE_STATUS_SCRIPT)
  return result === 'HAS_IMAGE'
}

async function readClipboardImageDataUrl(): Promise<string | null> {
  try {
    const base64 = await runPowerShellClipboardCommand(POWERSHELL_CLIPBOARD_IMAGE_READ_SCRIPT)
    return base64.length > 0 ? `data:image/png;base64,${base64}` : null
  } catch (error) {
    if (error instanceof Error && error.message.includes('NO_IMAGE')) {
      return null
    }

    throw error
  }
}

async function readClipboardText(): Promise<string | null> {
  const text = await runPowerShellClipboardCommand(POWERSHELL_CLIPBOARD_TEXT_READ_SCRIPT, false)
  return text.length > 0 ? text : null
}

async function handleClipboardApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/clipboard')) {
    next()
    return
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true })
    return
  }

  const parts = url.pathname.split('/').filter(Boolean)

  try {
    if (req.method === 'GET' && parts.length === 4 && parts[2] === 'image' && parts[3] === 'status') {
      const response: ClipboardImageStatusResponse = {
        hasImage: await hasClipboardImage(),
      }
      sendJson(res, 200, response)
      return
    }

    if (req.method === 'GET' && parts.length === 3 && parts[2] === 'image') {
      const imageDataUrl = await readClipboardImageDataUrl()
      if (!imageDataUrl) {
        sendJson(res, 404, { error: 'In der Zwischenablage befindet sich kein Bild' })
        return
      }

      const response: ClipboardImageResponse = { imageDataUrl }
      sendJson(res, 200, response)
      return
    }

    if (req.method === 'GET' && parts.length === 3 && parts[2] === 'text') {
      const text = await readClipboardText()
      if (!text) {
        sendJson(res, 404, { error: 'In der Zwischenablage befindet sich kein Text' })
        return
      }

      const response: ClipboardTextResponse = { text }
      sendJson(res, 200, response)
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleSaveApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  geminiGalleryConfig: GeminiGalleryConfig
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/saves')) {
    next()
    return
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true })
    return
  }

  // Synthetic target IDs can contain the entire image. Only a full load needs them.
  const compact = url.searchParams.get('compact') === '1'
  function summaryResponse(summary: SaveSummary) {
    if (!compact || !summary.challengeTarget) return summary
    return { ...summary, challengeTarget: { ...summary.challengeTarget, entryId: undefined } }
  }

  const parts = url.pathname.split('/').filter(Boolean)
  const saveId = parts.length > 2 ? decodeURIComponent(parts[2]) : null

  try {
    if (req.method === 'GET' && parts.length === 2) {
      const saves = await listSaveCatalog('summary')
      sendJson(res, 200, saves.slice(0, MAX_SAVED_GAMES).map(summaryResponse))
      return
    }

    if (req.method === 'DELETE' && parts.length === 2) {
      await deleteAllSaves()
      sendJson(res, 200, { ok: true })
      return
    }

    if (req.method === 'POST' && parts.length === 2) {
      const body = await readJsonBody(req)
      if (!validateCreatePayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer neuen Spielstand' })
        return
      }

      const nowIso = new Date().toISOString()
      const imageFingerprint = createImageFingerprint(body.previewImage) ?? createImageFingerprint(body.croppedImage)
      const imageTheme = sanitizeImageThemePalette(body.imageTheme)
      const reusableTitle = imageFingerprint
        ? await findReusableSaveTitleByFingerprint(imageFingerprint)
        : null
      const save: StoredSaveFile = {
        id: randomUUID(),
        name: reusableTitle?.name ?? generateSaveName(),
        createdAt: nowIso,
        updatedAt: nowIso,
        image: body.image,
        croppedImage: body.croppedImage,
        previewImage: body.previewImage,
        config: body.config,
        progress: sanitizeProgress(body.progress),
        ...(imageFingerprint ? { imageFingerprint } : {}),
        ...(imageTheme ? { imageTheme } : {}),
        ...(reusableTitle
          ? {
              titleSource: 'reused',
              aiTitle: {
                status: 'reused',
                provider: reusableTitle.aiTitle?.provider ?? geminiGalleryConfig.provider,
                model: reusableTitle.aiTitle?.model ?? geminiGalleryConfig.model,
                generatedAt: nowIso,
                error: null,
                reusedFromSaveId: reusableTitle.id,
              },
            }
          : { titleSource: 'fallback' }),
      }

      const catalog = await listSaveCatalog('metadata')
      const oldest = catalog.filter(s => !s.pinned).pop()
      if (catalog.length >= MAX_SAVED_GAMES) {
        if (!oldest || (body as { archiveId?: string }).archiveId !== oldest.id) {
          sendJson(res, 409, { error: 'Alle 30 Plätze sind belegt. Bitte zuerst einen Platz freigeben.' })
          return
        }
        await createBackupFile()
      }
      await writeStructuredSave(save)
      if (catalog.length >= MAX_SAVED_GAMES && oldest) await deleteSaveById(oldest.id)
      sendJson(res, 201, summaryResponse(toSummary(save)))
      return
    }

    if (!saveId || !isValidSaveId(saveId)) {
      sendJson(res, 400, { error: 'Ungueltige Spielstand-ID' })
      return
    }

    if (req.method === 'GET' && parts[3] === 'board') {
      const meta = await readStructuredSaveMeta(saveId)
      const progress = meta ? await readStructuredSaveProgress(saveId,meta.generation) : (await readLegacySaveById(saveId))?.progress
      const state = progress?.puzzleState as { board?: number[] } | undefined
      return sendJson(res, 200, state?.board ?? null)
    }
    if (req.method === 'PATCH' && parts.length === 3) {
      const body = await readJsonBody(req) as { name?: string; pinned?: boolean }
      const save = await readSaveById(saveId)
      if (!save) return sendJson(res, 404, { error: 'Spielstand nicht gefunden' })
      if (typeof body.pinned === 'boolean') save.pinned = body.pinned
      if (typeof body.name === 'string' && body.name.trim()) {
        save.name = body.name.trim().slice(0, 100)
        save.titleSource = 'manual'
        delete save.aiTitle
      }
      await writeStructuredSave(save)
      return sendJson(res, 200, summaryResponse(toSummary(save)))
    }
    if (req.method === 'GET' && parts.length === 4 && parts[3] === 'preview') {
      // Für die Detailansicht nur das fertige Spielbild lesen, ohne Original und Zugverlauf.
      const croppedImage = await readTextFile(saveCroppedImagePath(saveId))
        ?? (await readLegacySaveById(saveId))?.croppedImage
      const image = typeof croppedImage === 'string'
        ? /^data:(image\/(?:png|jpe?g|webp|gif|avif|bmp));base64,([a-z0-9+/=]+)$/i.exec(croppedImage)
        : null
      if (!image) {
        sendJson(res, 404, { error: 'Spielbild nicht verfügbar' })
        return
      }

      res.setHeader('Content-Type', image[1].toLowerCase().replace('image/jpg', 'image/jpeg'))
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Cache-Control', 'private, no-store')
      res.end(Buffer.from(image[2], 'base64'))
      return
    }

    if (req.method === 'GET' && parts.length === 3) {
      const existing = await readSaveById(saveId)
      if (!existing) {
        sendJson(res, 404, { error: 'Spielstand nicht gefunden' })
        return
      }

      sendJson(res, 200, {
        ...toSummary(existing),
        image: existing.image,
        croppedImage: existing.croppedImage,
        progress: sanitizeProgress(existing.progress),
      })
      return
    }

    if (req.method === 'PUT' && parts.length === 3) {
      const body = await readJsonBody(req)
      if (!validateUpdatePayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Spielstand-Update' })
        return
      }

      const updated = await updateSaveProgress(saveId, body.progress)
      if (!updated) {
        sendJson(res, 404, { error: 'Spielstand nicht gefunden' })
        return
      }

      sendJson(res, 200, summaryResponse(updated))
      return
    }

    if (req.method === 'POST' && parts.length === 4 && parts[3] === 'title') {
      const existing = await withStorage(dataDir(), () => readSaveById(saveId))
      if (!existing) {
        sendJson(res, 404, { error: 'Spielstand nicht gefunden' })
        return
      }

      if (existing.titleSource === 'manual') return sendJson(res,200,summaryResponse(toSummary(existing)))
      const imageFingerprint =
        existing.imageFingerprint
        ?? createImageFingerprint(existing.previewImage)
        ?? createImageFingerprint(existing.croppedImage)
      const reusableTitle = imageFingerprint
        ? await withStorage(dataDir(), () => findReusableSaveTitleByFingerprint(imageFingerprint, existing.id))
        : null

      if (reusableTitle) {
        const updated = await updateSaveTitleMetadata(existing.id, {
          name: reusableTitle.name,
          ...(imageFingerprint ? { imageFingerprint } : {}),
          titleSource: 'reused',
          aiTitle: {
            status: 'reused',
            provider: reusableTitle.aiTitle?.provider ?? geminiGalleryConfig.provider,
            model: reusableTitle.aiTitle?.model ?? geminiGalleryConfig.model,
            generatedAt: new Date().toISOString(),
            error: null,
            reusedFromSaveId: reusableTitle.id,
          },
        })
        sendJson(res, 200, summaryResponse(updated ?? toSummary(existing)))
        return
      }

      const titleResult = await generateSaveTitleWithGemini({
        ...existing,
        ...(imageFingerprint ? { imageFingerprint } : {}),
      }, geminiGalleryConfig)
      const updated = await updateSaveTitleMetadata(existing.id, {
        ...(titleResult.title ? { name: titleResult.title } : {}),
        ...(imageFingerprint ? { imageFingerprint } : {}),
        titleSource: titleResult.title ? 'gemini' : 'fallback',
        aiTitle: titleResult.aiTitle,
      })

      sendJson(res, 200, summaryResponse(updated ?? toSummary(existing)))
      return
    }

    if (req.method === 'DELETE' && parts.length === 3) {
      await deleteSaveById(saveId)
      sendJson(res, 200, { ok: true })
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleBackupApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/backup')) {
    next()
    return
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true })
    return
  }

  const parts = url.pathname.split('/').filter(Boolean)

  try {
    if (req.method === 'GET' && parts.length === 3 && parts[2] === 'files') {
      sendJson(res, 200, await listBackupFiles())
      return
    }

    if (req.method === 'POST' && parts.length === 3 && parts[2] === 'files') {
      const options = Number(req.headers['content-length']) > 0 ? await readJsonBody(req) as { preferences?: unknown } : {}
      sendJson(res, 201, await createBackupFile(options.preferences))
      return
    }

    if (req.method === 'DELETE' && parts.length === 4 && parts[2] === 'files') {
      const fileName = decodeURIComponent(parts[3] ?? '')
      if (!isValidBackupFileName(fileName)) {
        sendJson(res, 400, { error: 'Ungueltiger Backup-Dateiname' })
        return
      }

      try {
        await deleteBackupFile(fileName)
        sendJson(res, 200, { ok: true })
      } catch (error) {
        if (isMissingFileError(error)) {
          sendJson(res, 404, { error: 'Backup-Datei nicht gefunden' })
          return
        }

        throw error
      }

      return
    }

    if (req.method === 'POST' && parts.length === 5 && parts[2] === 'files' && parts[4] === 'import') {
      const fileName = decodeURIComponent(parts[3] ?? '')
      if (!isValidBackupFileName(fileName)) {
        sendJson(res, 400, { error: 'Ungueltiger Backup-Dateiname' })
        return
      }

      try {
        sendJson(res, 200, await importBackupFile(fileName))
      } catch (error) {
        if (isMissingFileError(error)) {
          sendJson(res, 404, { error: 'Backup-Datei nicht gefunden' })
          return
        }

        throw error
      }

      return
    }

    if (req.method === 'GET' && parts.length === 2) {
      sendJson(res, 200, await buildBackupResponse())
      return
    }

    if (req.method === 'POST' && parts.length === 2) {
      const body = await readJsonBody(req)
      if (!validateBackupPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Backup-Import' })
        return
      }

      sendJson(res, 200, await importBackupPayload(body))
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleGalleryApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  geminiGalleryConfig: GeminiGalleryConfig
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/gallery')) {
    next()
    return
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true })
    return
  }

  function respond(gallery: StoredGalleryFile, status = 200) {
    const response = {...toGalleryResponse(gallery), ...(url.searchParams.get('overview')==='1' && {overview:true})}
    sendJson(res, status, url.searchParams.get('compact') === '1' ? packGallery(response) : response)
  }

  const parts = url.pathname.split('/').filter(Boolean)

  try {
    if (req.method === 'GET' && parts.length === 2) {
      const gallery = await readGalleryForDisplay()
      if (url.searchParams.get('overview') === '1') {
        const ids = new Map<string,string>()
        const short = (value: string) => {
          if (value.length < 120) return value
          if (!ids.has(value)) ids.set(value,'overview-' + ids.size)
          return ids.get(value)!
        }
        respond({...gallery, entries:gallery.entries.map(e=>({
          ...e, sourceImage:null, motifKey:e.sourceImage ? short('image:' + e.sourceImage) : undefined,
          ...(e.challengeTargetId && {challengeTargetId:short(e.challengeTargetId)}),
          ...(e.estimatedChallengeTarget && {estimatedChallengeTarget:{...e.estimatedChallengeTarget,entryId:short(e.estimatedChallengeTarget.entryId)}}),
        }))})
      } else respond(gallery)
      return
    }

    if (req.method === 'GET' && parts.length === 3 && parts[2] === 'tag-categories') {
      sendJson(res, 200, await readTagCategoryCatalog())
      return
    }

    if (req.method === 'POST' && parts.length === 3 && parts[2] === 'win-effect-tags') {
      const body = await readJsonBody(req)
      if (!validateWinEffectImagePayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Gewinneffekt-Tags' })
        return
      }

      sendJson(res, 200, await analyzeWinEffectImage(body.image, body.config, geminiGalleryConfig))
      return
    }

    if (
      req.method === 'POST'
      && parts.length === 4
      && parts[2] === 'tag-categories'
      && parts[3] === 'classify'
    ) {
      const body = await readJsonBody(req)
      if (!validateClassifyTagCategoriesPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer KI-Tag-Klassifizierung' })
        return
      }
      sendJson(res, 200, await classifyTagCategories(
        body.labels,
        body.allowCategorySuggestions !== false,
        geminiGalleryConfig
      ))
      return
    }

    if (req.method === 'POST' && parts.length === 3 && parts[2] === 'tag-categories') {
      const body = await readJsonBody(req)
      if (!validateCreateTagCategoryPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer neue Tag-Kategorie' })
        return
      }
      sendJson(res, 201, await createCustomTagCategory({
        label: sanitizeTagCategoryLabel(body.label) as string,
        iconId: body.iconId,
      }))
      return
    }

    if (
      req.method === 'PATCH'
      && parts.length === 4
      && parts[2] === 'tag-categories'
      && parts[3] === 'assignments'
    ) {
      const body = await readJsonBody(req)
      if (!validateTagCategoryAssignmentsPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Tag-Kategoriezuordnungen' })
        return
      }

      sendJson(res, 200, await updateTagCategoryAssignments(body))
      return
    }

    if (req.method === 'PATCH' && parts.length === 4 && parts[2] === 'tag-categories') {
      const categoryId = decodeURIComponent(parts[3])
      const body = await readJsonBody(req)
      if (!isValidSaveId(categoryId) || !validateUpdateTagCategoryPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Tag-Kategorie' })
        return
      }
      sendJson(res, 200, await updateCustomTagCategory(categoryId, {
        ...(body.label !== undefined ? { label: sanitizeTagCategoryLabel(body.label) as string } : {}),
        ...(body.iconId !== undefined ? { iconId: body.iconId } : {}),
      }))
      return
    }

    if (req.method === 'DELETE' && parts.length === 4 && parts[2] === 'tag-categories') {
      const categoryId = decodeURIComponent(parts[3])
      const body = await readJsonBody(req)
      if (!isValidSaveId(categoryId) || !validateUpdateTagCategoryPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Tag-Kategorie-Loeschung' })
        return
      }
      sendJson(res, 200, await deleteCustomTagCategory(categoryId, body.replacementCategoryId ?? null))
      return
    }

    if (req.method === 'POST' && parts.length === 4 && parts[3] === 'analyze') {
      const entryId = decodeURIComponent(parts[2])
      if (!isValidSaveId(entryId)) {
        sendJson(res, 400, { error: 'Ungueltige Galerie-ID' })
        return
      }

      const analysis = await analyzeGalleryEntry(entryId, geminiGalleryConfig)
      if (!analysis) {
        sendJson(res, 404, { error: 'Galerie-Eintrag nicht gefunden' })
        return
      }

      sendJson(res, 200, analysis)
      return
    }

    if (req.method === 'PUT' && parts.length === 3 && parts[2] === 'tags') {
      const body = await readJsonBody(req)
      if (!validateGalleryTagsUpdatePayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Galerie-Tags' })
        return
      }

      const nextGallery = await updateGalleryTags(body)
      respond(nextGallery)
      return
    }

    if (req.method === 'PATCH' && parts.length === 3 && parts[2] === 'tags') {
      const body = await readJsonBody(req)
      if (!validateGalleryEntryTagsEditPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer manuelle Galerie-Tags' })
        return
      }

      const nextGallery = await editGalleryEntryTags(body)
      respond(nextGallery)
      return
    }

    if (req.method === 'PATCH' && parts.length === 4 && parts[3] === 'tags') {
      const entryId = decodeURIComponent(parts[2])
      const body = await readJsonBody(req)
      const payload = body && typeof body === 'object' ? { ...body as object, entryIds: [entryId] } : null
      if (!isValidSaveId(entryId) || !validateGalleryEntryTagsEditPayload(payload)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer manuelle Galerie-Tags' })
        return
      }

      const nextGallery = await editGalleryEntryTags(payload)
      respond(nextGallery)
      return
    }

    if (req.method === 'DELETE' && parts.length === 3 && parts[2] === 'entries') {
      const body = await readJsonBody(req)
      if (!validateGalleryDeletePayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Galerie-Loeschung' })
        return
      }

      const nextGallery = await deleteGalleryEntries(body.ids)
      respond(nextGallery)
      return
    }

    if (req.method === 'DELETE' && parts.length === 2) {
      const emptyGallery = createEmptyGalleryFile()
      await Promise.all([
        writeGalleryFile(emptyGallery),
        writeCollectionsFile(createEmptyCollectionsFile()),
      ])
      respond(emptyGallery)
      return
    }

    if (req.method === 'POST' && parts.length === 2) {
      const body = await readJsonBody(req)
      if (!validateGalleryPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Galerie-Eintrag' })
        return
      }

      const gallery = await readGalleryFile()
      if (body.id && gallery.entries.some(entry => entry.id === body.id)) {
        respond(gallery, 200)
        return
      }
      const nowIso = new Date().toISOString()
      const moves = sanitizeCount(body.moves)
      const completedAt = typeof body.completedAt === 'string' && body.completedAt.length > 0
        ? body.completedAt
        : nowIso
      const previewImage = sanitizeOptionalPreviewImage(body.previewImage)
      const sourceImage = sanitizeOptionalPreviewImage(body.sourceImage) ?? previewImage
      const imageTheme = sanitizeImageThemePalette(body.imageTheme)
      const challengeMedal = sanitizeChallengeMedal(body.challengeMedal)
      const estimatedChallengeTarget = sanitizeGalleryChallengeTarget(body.estimatedChallengeTarget)
      const challengeRunKind = sanitizeChallengeRunKind(body.challengeRunKind)
      const qualificationResult = sanitizeQualificationResult(body.qualificationResult)
      const entry: StoredGalleryEntry = {
        id: typeof body.id === 'string' && body.id.length > 0 ? body.id : randomUUID(),
        completedAt,
        previewImage,
        sourceImage,
        config: body.config,
        moves,
        time: sanitizeCount(body.time),
        actionMoves: Math.max(moves, sanitizeCount(body.actionMoves)),
        assistanceMode: body.assistanceMode,
        hasDetailedProfile: body.hasDetailedProfile,
        cropTransform: sanitizeCropTransform(body.cropTransform),
        useFullImage: typeof body.useFullImage === 'boolean' ? body.useFullImage : undefined,
        replaySetup: sanitizeGalleryReplaySetup(body.replaySetup, body.config),
        ...(imageTheme ? { imageTheme } : {}),
        ...(typeof body.challengeTargetId === 'string'
          ? { challengeTargetId: body.challengeTargetId }
          : {}),
        ...(challengeMedal ? { challengeMedal } : {}),
        ...(estimatedChallengeTarget ? { estimatedChallengeTarget } : {}),
        ...(challengeRunKind ? { challengeRunKind } : {}),
        ...(qualificationResult ? { qualificationResult } : {}),
        aiTagging: {
          status: 'pending',
          provider: geminiGalleryConfig.provider,
          model: geminiGalleryConfig.model,
          generatedAt: null,
          error: null,
          collectionSuggestions: [],
        },
      }

      const nextGallery: StoredGalleryFile = {
        entries: reconcileGalleryChallengeReferences([entry, ...gallery.entries.filter((existing) => existing.id !== entry.id)])
          .sort((a, b) => getIsoTimestampValue(b.completedAt) - getIsoTimestampValue(a.completedAt)),
        lastUpdatedAt: nowIso,
      }

      await writeGalleryFile(nextGallery)
      respond(nextGallery, 201)
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleCollectionsApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/collections')) {
    next()
    return
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true })
    return
  }

  const parts = url.pathname.split('/').filter(Boolean)
  const collectionId = parts.length > 2 ? decodeURIComponent(parts[2]) : null

  try {
    if (req.method === 'GET' && parts.length === 2) {
      sendJson(res, 200, toCollectionsResponse(await readCollectionsFile(await readGalleryForDisplay())))
      return
    }

    if (req.method === 'POST' && parts.length === 2) {
      const body = await readJsonBody(req)
      if (!validateCreateCollectionPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer neue Sammlung' })
        return
      }

      sendJson(res, 201, toCollectionsResponse(await createCollection(body)))
      return
    }

    if (!collectionId || !isValidSaveId(collectionId)) {
      sendJson(res, 400, { error: 'Ungueltige Sammlungs-ID' })
      return
    }

    if (req.method === 'PUT' && parts.length === 3) {
      const body = await readJsonBody(req)
      if (!validateUpdateCollectionPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Sammlung' })
        return
      }

      const collections = await updateCollection(collectionId, body)
      if (!collections) {
        sendJson(res, 404, { error: 'Sammlung nicht gefunden' })
        return
      }

      sendJson(res, 200, toCollectionsResponse(collections))
      return
    }

    if (req.method === 'DELETE' && parts.length === 3) {
      const collections = await deleteCollection(collectionId)
      if (!collections) {
        sendJson(res, 404, { error: 'Sammlung nicht gefunden' })
        return
      }

      sendJson(res, 200, toCollectionsResponse(collections))
      return
    }

    if ((req.method === 'POST' || req.method === 'DELETE') && parts.length === 4 && parts[3] === 'images') {
      const body = await readJsonBody(req)
      if (!validateCollectionImagesPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Bildauswahl fuer Sammlung' })
        return
      }

      const collections = req.method === 'POST'
        ? await addCollectionImages(collectionId, body.imageIds)
        : await removeCollectionImages(collectionId, body.imageIds)

      if (!collections) {
        sendJson(res, 404, { error: 'Sammlung nicht gefunden' })
        return
      }

      sendJson(res, 200, toCollectionsResponse(collections))
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleImageProxyApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/image-proxy')) {
    next()
    return
  }

  try {
    if (req.method === 'GET') {
      sendJson(res, 200, { ok: true })
      return
    }

    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Methode nicht erlaubt' })
      return
    }

    const body = await readJsonBody(req)
    if (!isImageProxyRequest(body) || !isAllowedImageProxyUrl(body.url)) {
      sendJson(res, 400, { error: 'Ungueltige oder nicht erlaubte Bild-URL' })
      return
    }

    const response = await fetch(body.url, { cache: 'no-store' })
    if (!response.ok) {
      sendJson(res, 502, { error: `Bildquelle konnte nicht geladen werden (${response.status})` })
      return
    }

    const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? ''
    if (!IMAGE_PROXY_ALLOWED_MIME_TYPES.has(contentType)) {
      sendJson(res, 415, { error: 'Nicht unterstuetztes Bildformat' })
      return
    }

    const contentLength = Number(response.headers.get('content-length') ?? 0)
    if (contentLength > IMAGE_PROXY_MAX_BYTES) {
      sendJson(res, 413, { error: 'Bild ist zu gross' })
      return
    }

    const imageBuffer = Buffer.from(await response.arrayBuffer())
    if (imageBuffer.length > IMAGE_PROXY_MAX_BYTES) {
      sendJson(res, 413, { error: 'Bild ist zu gross' })
      return
    }

    const payload: ImageProxyResponse = {
      imageDataUrl: bufferToDataUrl(imageBuffer, contentType),
    }
    sendJson(res, 200, payload)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleGeneratedImageApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  config: GeneratedImageConfig
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/generated-image')) {
    next()
    return
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true })
    return
  }

  const parts = url.pathname.split('/').filter(Boolean)

  try {
    if (req.method === 'POST' && parts.length === 2) {
      const body = await readJsonBody(req)
      if (!isGeneratedImageRequest(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer KI-Bildgenerierung' })
        return
      }

      const prompt = normalizeGeneratedImagePrompt(body.prompt)
      if (!prompt) {
        sendJson(res, 400, { error: 'Bitte gib zuerst einen Prompt ein' })
        return
      }

      if (prompt.length > MAX_GENERATED_IMAGE_PROMPT_LENGTH) {
        sendJson(res, 400, { error: `Der Prompt darf maximal ${MAX_GENERATED_IMAGE_PROMPT_LENGTH} Zeichen lang sein` })
        return
      }

      sendJson(res, 201, await generateImageWithFallback(prompt, config))
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleStatsApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/stats')) {
    next()
    return
  }

  if (req.method === 'OPTIONS') {
    sendJson(res, 200, { ok: true })
    return
  }

  const parts = url.pathname.split('/').filter(Boolean)

  try {
    if (req.method === 'POST' && parts.length === 3 && parts[2] === 'exports') {
      const body = await readJsonBody(req)
      if (!validateStatsExportPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Statistik-Export' })
        return
      }

      sendJson(res, 201, await createStatsExportFile(body))
      return
    }

    if (req.method === 'GET' && parts.length === 2) {
      const stats = await readStatsFile()
      sendJson(res, 200, toStatsResponse(stats))
      return
    }

    if (req.method === 'DELETE' && parts.length === 2) {
      const emptyStats = createEmptyStatsFile()
      await writeStatsFile(emptyStats)
      sendJson(res, 200, toStatsResponse(emptyStats))
      return
    }

    if (req.method === 'POST' && parts.length === 3 && parts[2] === 'completions') {
      const body = await readJsonBody(req)
      if (!validateCompletionPayload(body)) {
        sendJson(res, 400, { error: 'Ungueltige Nutzdaten fuer Statistik-Update' })
        return
      }

      const stats = await readStatsFile()
      const moves = sanitizeCount(body.moves)
      const time = sanitizeCount(body.time)
      const actionMoves = Math.max(moves, sanitizeCount(body.actionMoves))
      const undoCount = sanitizeCount(body.undoCount)
      const redoCount = sanitizeCount(body.redoCount)
      const hintCount = sanitizeCount(body.hintCount)
      const suggestedMoveCount = sanitizeCount(body.suggestedMoveCount)
      const ghostUsageCount = sanitizeCount(body.ghostUsageCount)
      const ghostUsageDurationMs = sanitizeCount(body.ghostUsageDurationMs)
      const ghostUsageByMode = sanitizeGhostUsageByMode(body.ghostUsageByMode)
      const heatmapUsageCount = sanitizeCount(body.heatmapUsageCount)
      const heatmapUsageDurationMs = sanitizeCount(body.heatmapUsageDurationMs)
      const heatmapUsageByMode = sanitizeHeatmapUsageByMode(body.heatmapUsageByMode)
      const assistanceMode = deriveAssistanceMode({
        hintCount,
        suggestedMoveCount,
        ghostUsageCount,
        heatmapUsageCount,
      })
      const nowIso = typeof body.completedAt === 'string' && Number.isFinite(Date.parse(body.completedAt))
        ? new Date(body.completedAt).toISOString() : new Date().toISOString()
      const id = typeof body.id === 'string' && isValidSaveId(body.id) ? body.id : randomUUID()
      const existing = stats.completionHistory.find(r => r.id === id)
      if (existing) {
        const difficulty = stats.byDifficulty.find(d => comparePuzzleConfig(d.config, existing.config) === 0)
        if (!difficulty) throw Error('Stufe nicht gefunden')
        sendJson(res, 200, { stats: toStatsResponse(stats), completion: existing,
          difficultyStats: toDifficultyStatsResponse(difficulty, stats.completionHistory),
          previousCompletion: null, previousRecentMedianMoves: null, previousRecentMedianTime: null,
          isNewBestTime: false, isNewBestMoves: false, isNewBestCleanTime: false, isNewBestCleanMoves: false })
        return
      }
      const previousHistory = getCompletionHistoryForConfig(stats.completionHistory, body.config)
      const previousCompletion = previousHistory[0] ?? null
      const previousRecentMedianMoves = previousHistory.length > 0
        ? calculateRecentMedian(previousHistory.map((entry) => entry.moves))
        : null
      const previousRecentMedianTime = previousHistory.length > 0
        ? calculateRecentMedian(previousHistory.map((entry) => entry.time))
        : null
      const completion: StoredCompletionRecord = {
        id,
        completedAt: nowIso,
        previewImage: sanitizeOptionalPreviewImage(body.previewImage),
        config: body.config,
        moves,
        actionMoves,
        time,
        undoCount,
        redoCount,
        hintCount,
        suggestedMoveCount,
        ghostUsageCount,
        ghostUsageDurationMs,
        ghostUsageByMode: Object.keys(ghostUsageByMode).length > 0 ? ghostUsageByMode : undefined,
        heatmapUsageCount,
        heatmapUsageDurationMs,
        heatmapUsageByMode: Object.keys(heatmapUsageByMode).length > 0 ? heatmapUsageByMode : undefined,
        assistanceMode,
        hasDetailedProfile: true,
      }

      stats.totalSolved += 1
      stats.totalMoves += moves
      stats.totalTime += time
      stats.lastUpdatedAt = nowIso

      if (assistanceMode === 'clean') {
        stats.cleanSolvedCount += 1
      } else {
        stats.assistedSolvedCount += 1
        if (assistanceMode === 'auto-assisted') {
          stats.autoAssistedSolvedCount += 1
        }
      }

      if (stats.bestMoves === null || moves < stats.bestMoves) {
        stats.bestMoves = moves
      }
      if (stats.bestTime === null || time < stats.bestTime) {
        stats.bestTime = time
      }

      const isCleanRun = assistanceMode === 'clean'
      if (isCleanRun && (stats.bestCleanMoves === null || moves < stats.bestCleanMoves)) {
        stats.bestCleanMoves = moves
      }
      if (isCleanRun && (stats.bestCleanTime === null || time < stats.bestCleanTime)) {
        stats.bestCleanTime = time
      }

      let difficultyStats = stats.byDifficulty.find(
        (entry) => entry.config.rows === body.config.rows && entry.config.cols === body.config.cols
      )

      if (!difficultyStats) {
        difficultyStats = {
          config: body.config,
          solveCount: 0,
          cleanSolveCount: 0,
          assistedSolveCount: 0,
          autoAssistedSolveCount: 0,
          totalMoves: 0,
          totalActionMoves: 0,
          totalTime: 0,
          bestMoves: null,
          bestCleanMoves: null,
          bestTime: null,
          bestCleanTime: null,
          lastCompletedAt: null,
        }
        stats.byDifficulty.push(difficultyStats)
      }

      const isNewBestMoves = difficultyStats.bestMoves === null || moves < difficultyStats.bestMoves
      const isNewBestTime = difficultyStats.bestTime === null || time < difficultyStats.bestTime
      const isNewBestCleanMoves = isCleanRun
        && (difficultyStats.bestCleanMoves === null || moves < difficultyStats.bestCleanMoves)
      const isNewBestCleanTime = isCleanRun
        && (difficultyStats.bestCleanTime === null || time < difficultyStats.bestCleanTime)

      difficultyStats.solveCount += 1
      difficultyStats.totalMoves += moves
      difficultyStats.totalActionMoves += actionMoves
      difficultyStats.totalTime += time
      difficultyStats.lastCompletedAt = nowIso

      if (isCleanRun) {
        difficultyStats.cleanSolveCount += 1
      } else {
        difficultyStats.assistedSolveCount += 1
        if (assistanceMode === 'auto-assisted') {
          difficultyStats.autoAssistedSolveCount += 1
        }
      }

      if (isNewBestMoves) {
        difficultyStats.bestMoves = moves
      }
      if (isNewBestTime) {
        difficultyStats.bestTime = time
      }
      if (isNewBestCleanMoves) {
        difficultyStats.bestCleanMoves = moves
      }
      if (isNewBestCleanTime) {
        difficultyStats.bestCleanTime = time
      }

      stats.byDifficulty.sort((a, b) => comparePuzzleConfig(a.config, b.config))
      stats.completionHistory = [completion, ...stats.completionHistory]
        .sort((a, b) => getIsoTimestampValue(b.completedAt) - getIsoTimestampValue(a.completedAt))

      await writeStatsFile(stats)

      const response: RecordCompletionResponse = {
        stats: toStatsResponse(stats),
        completion,
        difficultyStats: toDifficultyStatsResponse(difficultyStats, stats.completionHistory),
        previousCompletion,
        previousRecentMedianMoves,
        previousRecentMedianTime,
        isNewBestMoves,
        isNewBestTime,
        isNewBestCleanMoves,
        isNewBestCleanTime,
      }

      sendJson(res, 201, response)
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

function isMusicProviderId(value: string | null | undefined): value is MusicProviderId {
  return (
    value === 'jamendo' ||
    value === 'openverse' ||
    value === 'ccmixter' ||
    value === 'wikimedia-commons' ||
    value === 'internet-archive' ||
    value === 'local-fallback'
  )
}

async function handleMusicApi(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  musicProviderCoordinator: MusicProviderCoordinator
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (!url.pathname.startsWith('/api/music')) {
    next()
    return
  }

  try {
    const parts = url.pathname.split('/').filter(Boolean)
    if (req.method === 'GET' && parts.length === 3 && parts[2] === 'next') {
      const styleId = url.searchParams.get('style')
      if (!styleId || !isMusicStyleId(styleId)) {
        sendJson(res, 400, { error: 'Ungueltiger Musikstil' })
        return
      }

      const excludeTrackIds = url.searchParams
        .getAll('exclude')
        .map((value) => value.trim())
        .filter(Boolean)
      const failedTrackId = url.searchParams.get('failedTrackId')?.trim() ?? null
      const failedProviderRaw = url.searchParams.get('failedProvider')?.trim() ?? null
      const failureReason = url.searchParams.get('failureReason')?.trim() ?? null
      const failedProvider = isMusicProviderId(failedProviderRaw) ? failedProviderRaw : null

      const response = await musicProviderCoordinator.pickTrack({
        styleId,
        excludeTrackIds,
        allowFallback: url.searchParams.get('allowFallback') !== 'false',
        failedTrackId,
        failedProvider,
        failureReason,
      })

      sendJson(res, 200, response)
      return
    }

    sendJson(res, 405, { error: 'Methode nicht erlaubt' })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Fehler'
    sendJson(res, 500, { error: message })
  }
}

async function handleApiRequest(base: string, ...args: Parameters<typeof dispatchApiRequest>) {
  const [req, res] = args
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (url.pathname === '/api/ai-provider') {
    const config = args[5]
    sendJson(res,200,{provider:config.apiKey ? config.provider : 'Kein Anbieter eingerichtet', fallback:config.openRouterFallback?.provider})
    return
  }
  if (!/^\/api\/(saves|stats|gallery|collections|backup)(\/|$)/.test(url.pathname)) return dispatchApiRequest(...args)
  const profile = req.headers['x-puzzle-profile'] || (url.pathname.endsWith('/preview') ? url.searchParams.get('profile') : null)
  if (profile && (typeof profile !== 'string' || !/^[a-f0-9-]{36}$/.test(profile))) {
    sendJson(res, 400, { error: 'Ungültiges Profil.' })
    return
  }
  const root = typeof profile === 'string' && profile ? path.join(base, 'spielerprofile', profile) : base
  try {
    // Provider requests wait outside the write queue. Their read and commit phases re-enter separately.
    const remote = req.method === 'POST' && /^\/api\/(?:saves\/[^/]+\/title|gallery\/(?:[^/]+\/analyze|win-effect-tags))$/.test(url.pathname)
    const run = remote ? inDirectory : withStorage
    await run(path.join(root, 'spielstaende'), () => dispatchApiRequest(...args))
  } catch (error) {
    if (!res.headersSent) sendJson(res, 500, { error: error instanceof Error ? error.message : 'Speicherfehler' })
  }
}

async function dispatchApiRequest(
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void,
  musicProviderCoordinator: MusicProviderCoordinator,
  generatedImageConfig: GeneratedImageConfig,
  geminiGalleryConfig: GeminiGalleryConfig
): Promise<void> {
  const reqUrl = req.url ?? '/'
  const url = new URL(reqUrl, 'http://localhost')

  if (url.pathname.startsWith('/api/saves')) {
    await handleSaveApi(req, res, next, geminiGalleryConfig)
    return
  }

  if (url.pathname.startsWith('/api/backup')) {
    await handleBackupApi(req, res, next)
    return
  }

  if (url.pathname.startsWith('/api/clipboard')) {
    await handleClipboardApi(req, res, next)
    return
  }

  if (url.pathname.startsWith('/api/stats')) {
    await handleStatsApi(req, res, next)
    return
  }

  if (url.pathname.startsWith('/api/gallery')) {
    await handleGalleryApi(req, res, next, geminiGalleryConfig)
    return
  }

  if (url.pathname.startsWith('/api/collections')) {
    await handleCollectionsApi(req, res, next)
    return
  }

  if (url.pathname.startsWith('/api/image-proxy')) {
    await handleImageProxyApi(req, res, next)
    return
  }

  if (url.pathname.startsWith('/api/generated-image')) {
    await handleGeneratedImageApi(req, res, next, generatedImageConfig)
    return
  }

  if (url.pathname.startsWith('/api/music')) {
    await handleMusicApi(req, res, next, musicProviderCoordinator)
    return
  }

  next()
}

export function apiPlugin(options: LocalApiPluginOptions = {}, base = ROOT_DIR): Plugin {
  const musicProviderCoordinator = new MusicProviderCoordinator(options.jamendoClientId ?? '')
  const generatedImageConfig: GeneratedImageConfig = {
    pollinations: {
      apiKey: options.pollinationsApiKey ?? '',
      model: options.pollinationsImageModel || POLLINATIONS_GENERATED_IMAGE_MODEL,
    },
    cloudflare: {
      accountId: options.cloudflareAccountId ?? '',
      apiToken: options.cloudflareApiToken ?? '',
      model: options.cloudflareImageModel || CLOUDFLARE_GENERATED_IMAGE_MODEL,
    },
  }
  const provider = normalizeAiProvider(options.llmProvider, options.llmBaseUrl)
  const isCustomLlm = provider === 'openrouter' || provider === 'openai-compatible'
  const groqFallback: GroqFallbackConfig | null = options.groqApiKey && options.groqModel
    ? { apiKey: options.groqApiKey, model: options.groqModel }
    : null
  const geminiGalleryConfig: GeminiGalleryConfig = {
    apiKey: isCustomLlm ? (options.llmApiKey ?? '') : (options.geminiApiKey ?? ''),
    model: isCustomLlm
      ? (options.llmModel || (provider === 'openrouter' ? OPENROUTER_DEFAULT_MODEL : ''))
      : (options.geminiGalleryModel || GEMINI_GALLERY_MODEL),
    provider,
    baseUrl: options.llmBaseUrl ?? '',
    groqFallback,
    openRouterFallback: provider === 'gemini' && options.llmFallbackProvider === 'openrouter' && options.llmApiKey
      ? { provider: 'openrouter', apiKey: options.llmApiKey, model: options.llmModel || OPENROUTER_DEFAULT_MODEL }
      : undefined,
  }

  return {
    name: 'schiebepuzzle-local-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleApiRequest(base, req, res, next, musicProviderCoordinator, generatedImageConfig, geminiGalleryConfig)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleApiRequest(base, req, res, next, musicProviderCoordinator, generatedImageConfig, geminiGalleryConfig)
      })
    },
  }
}













