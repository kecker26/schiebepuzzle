import { expect, it, vi } from 'vitest'
import PuzzleRenderer from '../services/PuzzleRenderer.ts'

it('keeps the canvas buffer during animation and resizes only changed dimensions', () => {
  const canvas = document.createElement('canvas')
  const config = { rows: 4, cols: 4 }
  const setTransform = vi.fn()
  Object.defineProperty(canvas, 'getContext', { value: () => ({ setTransform }) })
  const renderer = new PuzzleRenderer(canvas, config, '', 1)
  renderer.resize(400, 400, config)
  const width = vi.spyOn(canvas, 'width', 'set')
  const height = vi.spyOn(canvas, 'height', 'set')
  try {
    renderer.resize(400, 400, config)
    renderer.resize(400.2, 400, config)
    expect(width).not.toHaveBeenCalled()
    expect(height).not.toHaveBeenCalled()

    renderer.resize(480, 400, config)
    expect(width).toHaveBeenCalledTimes(1)
    expect(height).not.toHaveBeenCalled()
    renderer.resize(480, 420, config)
    expect(height).toHaveBeenCalledTimes(1)
    expect(width).toHaveBeenCalledTimes(1)
  } finally {
    width.mockRestore()
    height.mockRestore()
  }
})

it('unterscheidet alle Hover-Effekte ohne Änderung der Spielfeldkoordinaten', () => {
  const canvas = document.createElement('canvas')
  const scale = vi.fn()
  const drawImage = vi.fn()
  const fills: string[] = []
  const ctx = {
    fillStyle: '', arc: vi.fn(), scale, drawImage, setTransform: vi.fn(), clearRect: vi.fn(), fillRect: vi.fn(),
    beginPath: vi.fn(), roundRect: vi.fn(), fill() { fills.push(this.fillStyle) }, stroke: vi.fn(), clip: vi.fn(),
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(),
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
  }
  Object.defineProperty(canvas, 'getContext', { value: () => ctx })
  const config = { rows: 2, cols: 2 }
  const renderer = new PuzzleRenderer(canvas, config, '', 1)
  renderer.resize(320, 320, config)
  const board = [1, 2, 0, 3]
  const state = {
    board, emptyIndex: 3, emptyRow: 1, emptyCol: 1, startTime: 0, moveCount: 0,
    isSolved: false, isAnimating: false, dragState: null,
    tiles: board.map((value, index) => ({
      id: String(value), index, row: Math.floor(index / 2), col: index % 2, isEmpty: value === 3,
      correctIndex: value, correctRow: Math.floor(value / 2), correctCol: value % 2,
      imageSliceRef: { sourceX: value % 2 * 160, sourceY: Math.floor(value / 2) * 160, sourceWidth: 160, sourceHeight: 160 },
    })),
  }
  const before = JSON.stringify(state)
  const hover = (tileId: string, reducedMotion = false) => renderer.render(
    state, null, null, null, null, false, null, null, null, null, { tileId, progress: 1, reducedMotion }
  )
  hover('3')
  expect(scale).not.toHaveBeenCalled()
  expect(fills).toContain('rgba(123, 224, 230, 0.15)')
  hover('1')
  expect(scale).toHaveBeenLastCalledWith(1.014, 1.014)
  expect(fills).toContain('rgba(255, 255, 255, .09)')
  hover('2')
  expect(scale).toHaveBeenCalledWith(1.035, 1.035)
  expect(drawImage).toHaveBeenCalledTimes(9)
  expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), 0, 160, 160, 160, 160, 0, 160, 160)
  hover('2', true)
  expect(scale).toHaveBeenLastCalledWith(1, 1)
  expect(JSON.stringify(state)).toBe(before)
  state.tiles[0].correctCol = 0
  hover('1')
  expect(fills).toContain('rgba(77, 255, 158, .16)')
})
