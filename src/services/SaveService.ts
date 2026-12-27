import { player } from '../app/playerProfile'
import {
  PersistedPuzzleProgress,
  ImageThemePalette,
  PuzzleConfig,
  SavedGameData,
  SavedGameSummary,
} from '../types/index'
import { requestJson, requestOk } from './api/apiClient.ts'

export function editSave(id: string, patch: { name?: string; pinned?: boolean }) {
  return requestJson<SavedGameSummary>('/api/saves/' + encodeURIComponent(id) + '?compact=1', {
    method: 'PATCH', body: JSON.stringify(patch),
  })
}

interface CreateSavePayload {
  archiveId?: string
  image: string
  croppedImage: string
  previewImage: string
  config: PuzzleConfig
  progress: PersistedPuzzleProgress
  imageTheme?: ImageThemePalette | null
}

interface UpdateSavePayload {
  progress: PersistedPuzzleProgress
}

interface SaveRequestOptions {
  keepalive?: boolean
}

export async function listSavedGames(): Promise<SavedGameSummary[]> {
  return requestJson<SavedGameSummary[]>('/api/saves?compact=1')
}

export async function loadSavedGame(id: string): Promise<SavedGameData> {
  return requestJson<SavedGameData>(`/api/saves/${encodeURIComponent(id)}`)
}

export function getSavedGamePreviewUrl(id: string): string {
  return `/api/saves/${encodeURIComponent(id)}/preview` + (player ? '?profile=' + player : '')
}

export async function createSavedGame(
  payload: CreateSavePayload,
  options?: SaveRequestOptions
): Promise<SavedGameSummary> {
  return requestJson<SavedGameSummary>('/api/saves?compact=1', {
    method: 'POST',
    body: JSON.stringify(payload),
    keepalive: options?.keepalive,
  })
}

export async function updateSavedGame(
  id: string,
  payload: UpdateSavePayload,
  options?: SaveRequestOptions
): Promise<SavedGameSummary> {
  return requestJson<SavedGameSummary>(`/api/saves/${encodeURIComponent(id)}?compact=1`, {
    method: 'PUT',
    body: JSON.stringify(payload),
    keepalive: options?.keepalive,
  })
}

export async function generateSavedGameTitle(id: string): Promise<SavedGameSummary> {
  return requestJson<SavedGameSummary>(`/api/saves/${encodeURIComponent(id)}/title?compact=1`, {
    method: 'POST',
  })
}

export async function deleteSavedGame(id: string): Promise<void> {
  await requestOk(`/api/saves/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export async function deleteAllSavedGames(): Promise<void> {
  await requestOk('/api/saves', {
    method: 'DELETE',
  })
}

