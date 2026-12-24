import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ThemeProvider, useTheme } from '../contexts/ThemeContext.tsx'

const key = 'puzzle-theme-intensity'
const currentLevel = () => document.documentElement.style.getPropertyValue('--theme-intensity')

afterEach(() => {
  localStorage.removeItem(key)
  localStorage.removeItem('puzzle-emotion-theme-enabled')
})

it('defaults to balanced when the stored intensity is unknown', () => {
  localStorage.setItem(key, 'unknown')
  const { result } = renderHook(useTheme, { wrapper: ThemeProvider })
  expect(result.current.intensity).toBe('balanced')
  expect(currentLevel()).toBe('0.7')
})

it('keeps the intensity across theme toggles and reloads', () => {
  const { result, unmount } = renderHook(useTheme, { wrapper: ThemeProvider })
  act(() => result.current.setIntensity('subtle'))
  expect(currentLevel()).toBe('0.4')
  act(() => result.current.setIntensity('vivid'))
  act(() => result.current.setEmotionThemeEnabled(false))
  unmount()

  const restored = renderHook(useTheme, { wrapper: ThemeProvider })
  expect(restored.result.current.emotionThemeEnabled).toBe(false)
  act(() => restored.result.current.toggleEmotionTheme())
  expect(restored.result.current.intensity).toBe('vivid')
  expect(currentLevel()).toBe('1')
})
