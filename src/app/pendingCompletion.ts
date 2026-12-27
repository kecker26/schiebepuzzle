import type { RecordPuzzleCompletionPayload, RecordSolvedGalleryEntryPayload } from '../types'
import { loadPuzzleStats,recordPuzzleCompletion } from '../services/StatsService'
import { addSolvedGalleryEntry } from '../services/GalleryService'
import { deleteSavedGame } from '../services/SaveService'
import { playerKey } from './playerProfile'

export interface PendingCompletion {
  id: string
  hasStats?: boolean
  hasGallery?: boolean
  stats: RecordPuzzleCompletionPayload
  gallery: RecordSolvedGalleryEntryPayload
  saveId: string | null
}

async function transaction<T>(work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(playerKey('puzzle-outbox'), 1)
    req.onupgradeneeded = () => req.result.createObjectStore('wins', { keyPath: 'id' })
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('wins', 'readwrite')
      const req = work(tx.objectStore('wins'))
      tx.oncomplete = () => resolve(req.result)
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}

export const rememberWin = (win: PendingCompletion) => transaction(store => store.put(win))
export const forgetWin = (id: string) => transaction(store => store.delete(id))
export async function recoverWins() {
  if (typeof indexedDB === 'undefined') return
  const pending: PendingCompletion[] = await transaction(store => store.getAll())
  let result
  for (const win of pending) {
    if (!win.hasStats) await recordPuzzleCompletion(win.stats)
    if (!win.hasGallery) await addSolvedGalleryEntry(win.gallery)
    result = true
    if (win.saveId) await deleteSavedGame(win.saveId)
    await forgetWin(win.id)
  }
  return result ? {stats:await loadPuzzleStats()} : undefined
}
