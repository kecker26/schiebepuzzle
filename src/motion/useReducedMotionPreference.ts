import { useReducedMotion } from 'motion/react'

export function useReducedMotionPreference(): boolean {
  return !!useReducedMotion() || document.documentElement.classList.contains('player-still')
}
