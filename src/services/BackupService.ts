import { loadPreference, playerKey } from '../app/playerProfile'
const shared = ['puzzle-theme-mode','puzzle-theme-intensity','puzzle-emotion-theme-enabled',
  'schiebepuzzle.emptyTileLevel','schiebepuzzle.musicVolume','schiebepuzzle.musicStyle','schiebepuzzle.musicMuted']
const keys = [...shared, 'largeText','contrast','still','hideBoard','spokenBoard','askAid','silentEffects']
function storageKey(key: string) { return shared.includes(key) ? key : playerKey(key) }
export function restorePreferences(input: Record<string,string>) {
  for (const key of keys) {
    const value = input[key]
    if (typeof value === 'string' && value.length < 100) localStorage.setItem(storageKey(key),value)
    else localStorage.removeItem(storageKey(key))
  }
}

import { PuzzleDataBackup, PuzzleDataBackupFile, PuzzleDataImportResult } from '../types/index'
import { requestJson, requestOk } from './api/apiClient.ts'

export const PUZZLE_BACKUP_FILE_EXTENSION = '.spbkp'

export async function exportPuzzleDataBackup(): Promise<PuzzleDataBackup> {
  const backup = await requestJson<PuzzleDataBackup>('/api/backup')
  const preferences = selectedPreferences()
  return preferences ? {...backup,preferences} : backup
}

export async function importPuzzleDataBackup(payload: PuzzleDataBackup): Promise<PuzzleDataImportResult> {
  return requestJson<PuzzleDataImportResult>('/api/backup', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function listPuzzleDataBackupFiles(): Promise<PuzzleDataBackupFile[]> {
  return requestJson<PuzzleDataBackupFile[]>('/api/backup/files')
}

function selectedPreferences() {
  return loadPreference('backupPreferences',false)
    ? Object.fromEntries(keys.flatMap(k => {
      const value=localStorage.getItem(storageKey(k))
      return value===null ? [] : [[k,value]]
    })) : undefined
}
export async function createPuzzleDataBackupFile(): Promise<PuzzleDataBackupFile> {
  const preferences = selectedPreferences()
  return requestJson<PuzzleDataBackupFile>('/api/backup/files', {
    body: JSON.stringify({preferences}),
    method: 'POST',
  })
}

export async function importPuzzleDataBackupFile(fileName: string): Promise<PuzzleDataImportResult> {
  return requestJson<PuzzleDataImportResult>(`/api/backup/files/${encodeURIComponent(fileName)}/import`, {
    method: 'POST',
  })
}

export async function deletePuzzleDataBackupFile(fileName: string): Promise<void> {
  return requestOk(`/api/backup/files/${encodeURIComponent(fileName)}`, {
    method: 'DELETE',
  })
}

export function downloadPuzzleDataBackup(backup: PuzzleDataBackup): void {
  const stamp = backup.exportedAt
    ? backup.exportedAt.replace(/[:.]/g, '-').replace('T', '_').replace('Z', '')
    : 'backup'
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const objectUrl = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = objectUrl
  anchor.download = `schiebepuzzle-backup-${stamp}${PUZZLE_BACKUP_FILE_EXTENSION}`
  anchor.click()

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl)
  }, 0)
}
