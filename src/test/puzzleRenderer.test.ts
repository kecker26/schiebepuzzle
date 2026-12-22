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
