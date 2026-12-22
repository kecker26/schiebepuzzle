import { afterEach, expect, it, vi } from 'vitest'
import PuzzleEngine from '../services/PuzzleEngine.ts'
import { optimizeImageForPuzzle } from '../screens/upload/uploadUtils.ts'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('keeps slice geometry and pointer coordinates without allocating a second board', async () => {
  vi.stubGlobal('Image', class {
    width = 3200
    height = 2400
    onload?: () => void
    set src(value: string) { if (value) this.onload?.() }
  })
  const create = vi.spyOn(document, 'createElement')
  const engine = new PuzzleEngine('image', { rows: 3, cols: 4 })
  const state = await engine.generateInitialState()
  expect(create).not.toHaveBeenCalledWith('canvas')
  expect(engine.getBoardSize()).toEqual({ width: 2000, height: 1500 })
  expect(state.tiles[6].imageSliceRef).toEqual({
    sourceX: 1000, sourceY: 500, sourceWidth: 500, sourceHeight: 500,
  })
  expect(engine.getTileAtPosition(state, 1000, 500)).toBe('tile-6')
  expect(engine.getTileAtPosition(state, 2000, 500)).toBeNull()
})

it('revokes the temporary URL and falls back to original bytes on decode failure', async () => {
  const revokeObjectURL = vi.fn()
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:test', revokeObjectURL })
  vi.stubGlobal('Image', class {
    onerror?: () => void
    set src(value: string) { if (value) this.onerror?.() }
  })
  const file = new File(['abc'], 'test.jpg', { type: 'image/jpeg' })
  expect(await optimizeImageForPuzzle(file)).toBe('data:image/jpeg;base64,YWJj')
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:test')
})
