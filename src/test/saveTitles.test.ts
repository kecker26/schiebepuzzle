import { useState } from 'react'
import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { needsSaveTitle, useSaveTitles } from '../app/useSaveTitles.ts'
import { generateSavedGameTitle } from '../services/SaveService.ts'
import type { SavedGameSummary } from '../types/index'

vi.mock('../services/SaveService.ts', () => ({ generateSavedGameTitle: vi.fn() }))

const generate = vi.mocked(generateSavedGameTitle)
function save(id: string): SavedGameSummary {
  return {
    id, name: 'Spielstand 2026-12-19 15:34', previewImage: '', createdAt: '', updatedAt: '',
    config: { rows: 4, cols: 4 }, moves: 8, elapsedTime: 30, titleSource: 'fallback',
  }
}

function setup(items: SavedGameSummary[]) {
  return renderHook(() => {
    const [saves, setSaves] = useState(items)
    return { ...useSaveTitles(saves, setSaves), saves, setSaves }
  }).result
}

afterEach(() => {
  vi.useRealTimers()
  generate.mockReset()
})

describe('Spielstandstitel', () => {
  it('meldet ein erschöpftes Kontingent ohne interne Fehlerdetails', async () => {
    const item = save('a')
    const result = setup([item])
    generate.mockResolvedValueOnce({
      ...item,
      aiTitle: { status: 'failed', provider: 'gemini', model: null, generatedAt: null, error: 'HTTP 429 · quota exceeded' },
    })
    await act(async () => { await result.current.retry() })
    expect(result.current.result).toBe('KI-Limit erreicht')
    expect(result.current.saves[0]).toEqual(item)
  })

  it('erkennt alte Standardnamen und schützt vorhandene Titel', () => {
    const legacy = { ...save('1'), titleSource: undefined }
    expect(needsSaveTitle(legacy)).toBe(true)
    expect(needsSaveTitle({ ...legacy, name: 'Spielstand im Schnee' })).toBe(false)
    expect(needsSaveTitle({ ...legacy, titleSource: 'reused' })).toBe(false)
  })

  it('berücksichtigt alle Seiten und wiederholt nur fehlgeschlagene Anfragen', async () => {
    const items = Array.from({ length: 7 }, (_, i) => save(String(i)))
    for (const item of items.slice(1, 6)) item.titleSource = 'gemini'
    const result = setup(items)
    generate.mockResolvedValueOnce(items[0]).mockResolvedValueOnce({
      ...items[6], name: 'Am See', titleSource: 'reused', moves: 1,
    })
    await act(async () => { await result.current.retry() })
    expect(generate.mock.calls).toEqual([['0'], ['6']])
    expect(result.current.saves[6]).toMatchObject({ name: 'Am See', moves: 8 })
    expect(result.current.result).toBe('1 erstellt · 1 fehlgeschlagen')
    generate.mockRejectedValueOnce(new Error('offline'))
    await act(async () => { await result.current.retry() })
    expect(generate.mock.calls).toEqual([['0'], ['6'], ['0']])
    expect(result.current.saves[0]).toEqual(items[0])
    expect(result.current.pending.size).toBe(0)
  })

  it('verhindert parallele Anfragen und überspringt automatische Wiederholungen nach manuellem Erfolg', async () => {
    vi.useFakeTimers()
    const result = setup([save('a'), save('b')])
    generate.mockResolvedValueOnce(save('a')).mockResolvedValueOnce({
      ...save('a'), name: 'Morgenrot', titleSource: 'gemini',
    })
    let automatic: Promise<void>
    await act(async () => {
      automatic = result.current.startAutomatic('a')
      await result.current.retry('a')
    })
    expect(generate).toHaveBeenCalledTimes(1)
    await act(async () => { await result.current.retry('a') })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000)
      await automatic
    })
    expect(generate.mock.calls).toEqual([['a'], ['a']])
    expect(result.current.saves[0].name).toBe('Morgenrot')
  })
})
