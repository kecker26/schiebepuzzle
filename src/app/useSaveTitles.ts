import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { editSave, generateSavedGameTitle } from '../services/SaveService.ts'
import type { SavedGameSummary } from '../types/index'

export function needsSaveTitle(save: SavedGameSummary): boolean {
  if (save.titleSource === 'manual') return false
  const status = save.aiTitle?.status
  if (save.titleSource === 'gemini' || save.titleSource === 'reused' || status === 'generated' || status === 'reused') {
    return false
  }
  return save.titleSource === 'fallback' || status === 'failed' || status === 'unavailable'
    || status === 'pending' || /^Spielstand \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(save.name)
}

function titleFailure(save: SavedGameSummary): string {
  const message = save.aiTitle?.error ?? ''
  if (/HTTP 429|rate.limit|quota/i.test(message)) return 'KI-Limit erreicht'
  if (save.aiTitle?.status === 'unavailable' || /HTTP 40[13]|API.key/i.test(message)) return 'KI-Zugang prüfen'
  if (/zu lange|timeout|abort/i.test(message)) return 'KI-Zeitlimit erreicht'
  if (/HTTP 5|temporarily unavailable|fetch failed/i.test(message)) return 'KI nicht erreichbar'
  if (/HTTP 404|no endpoints/i.test(message)) return 'KI-Modell fehlt'
  return 'Titelerstellung fehlgeschlagen'
}

export interface SaveTitleActions {
  edit?: (id: string, patch: { name?: string; pinned?: boolean }) => void
  pending: ReadonlySet<string>
  result: string | null
  progress: string | null
  retry: (id?: string) => void
}

export function useSaveTitles(
  saves: SavedGameSummary[],
  setSaves: Dispatch<SetStateAction<SavedGameSummary[]>>,
) {
  const latest = useRef(saves)
  useLayoutEffect(() => { latest.current = saves }, [saves])
  const active = useRef(new Set<string>())
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [progress, setProgress] = useState<string | null>(null)
  const manual = useRef(false)
  const [result, setResult] = useState<string | null>(null)
  useEffect(() => {
    if (!result) return
    const timer = window.setTimeout(() => setResult(null), 5000)
    return () => window.clearTimeout(timer)
  }, [result])

  const request = useCallback(async (id: string) => {
    if (active.current.has(id)) return 'Bereits in Arbeit'
    active.current.add(id)
    setPending(new Set(active.current))
    try {
      const result = await generateSavedGameTitle(id)
      if (needsSaveTitle(result)) return titleFailure(result)
      // Nur den Titel übernehmen. Inzwischen kann die Partie weitergespielt oder gelöscht worden sein.
      setSaves(current => current.map(save => save.id === id && needsSaveTitle(save)
        ? { ...save, name: result.name, titleSource: result.titleSource, aiTitle: result.aiTitle }
        : save))
      return null
    } catch {
      return 'Titel-API nicht erreichbar'
    } finally {
      active.current.delete(id)
      setPending(new Set(active.current))
    }
  }, [setSaves])

  const startAutomatic = useCallback(async (id: string) => {
    if (await request(id) === null) return
    for (const delay of [30000, 120000]) {
      await new Promise(resolve => window.setTimeout(resolve, delay))
      const save = latest.current.find(item => item.id === id)
      if (!save || !needsSaveTitle(save) || await request(id) === null) return
    }
  }, [request])

  const retry = useCallback(async (id?: string) => {
    if (manual.current) return
    const queue = latest.current.filter(save =>
      (!id || id === save.id) && needsSaveTitle(save) && !active.current.has(save.id))
    if (!queue.length) return
    manual.current = true
    setResult(null)
    let completed = 0
    let failed = 0
    let failure = ''
    try {
      for (const [index, item] of queue.entries()) {
        const save = latest.current.find(entry => entry.id === item.id)
        if (!save || !needsSaveTitle(save) || active.current.has(save.id)) continue
        setProgress(queue.length === 1 ? 'Titel wird erstellt …' : `Titel ${index + 1} von ${queue.length} …`)
        const error = await request(save.id)
        if (error) {
          failed++
          failure = error
        } else completed++
      }
      if (failed && !completed) setResult(failure)
      else if (failed) setResult(`${completed} erstellt · ${failed} fehlgeschlagen`)
      else if (completed) setResult(`${completed} Titel erstellt`)
    } finally {
      manual.current = false
      setProgress(null)
    }
  }, [request])

  async function edit(id: string, patch: { name?: string; pinned?: boolean }) {
    try {
      const updated = await editSave(id, patch)
      setSaves(prev => prev.map(item => item.id === id ? updated : item))
    } catch { setResult('Änderung konnte nicht gespeichert werden.') }
  }
  return { startAutomatic, pending, progress, result, retry, edit }
}
