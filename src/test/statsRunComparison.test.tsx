import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import UploadStatsRunComparison from '../screens/upload/UploadStatsRunComparison'
import type { PuzzleCompletionRecord as Run, SolvedGalleryEntry } from '../types'

const last: Run = {
  id: 'a', completedAt: '2026-03-29T12:00:00Z', config: { rows: 4, cols: 4 },
  moves: 262, actionMoves: 262, time: 294, undoCount: 0, redoCount: 0,
  hintCount: 0, suggestedMoveCount: 23, previewImage: 'lake', hasDetailedProfile: true, assistanceMode: 'auto-assisted',
}
const previous = { ...last, id: 'b', previewImage: 'castle', time: 307, moves: 246, suggestedMoveCount: 26 }
function show(history: Run[], gallery = new Map<string, SolvedGalleryEntry>()) {
  render(<UploadStatsRunComparison latestCompletion={last} stats={null} completionHistory={[last, ...history]}
    gallery={gallery} onReloadView={vi.fn()} onBackToStart={vi.fn()} />)
}
function select(name: string) {
  fireEvent.click(screen.getByRole('button', { name }))
}

it('compares only earlier runs at this level and limits the recent mean', () => {
  show([{ ...previous, id: 'x', config: { rows: 3, cols: 3 } }, previous,
    ...Array.from({ length: 10 }, (_, i) => ({ ...previous, id: String(i), time: i === 9 ? 417 : 307 }))])
  expect(screen.getAllByRole('img').map(img => img.getAttribute('src'))).toEqual(['lake', 'castle'])
  expect(screen.getByText('↓ 3 Auto-Züge weniger')).toBeTruthy()
  select('Letzte 10 Läufe')
  expect(screen.getByText('↓ 13 Sek. schneller')).toBeTruthy()
  select('Durchschnitt')
  expect(screen.getByText('↓ 23 Sek. schneller')).toBeTruthy()
  select('Rekorde')
  expect(screen.queryByText('Rücknahmen')).toBeNull()
})

it('distinguishes the motif from the exact board and crop', () => {
  const runs = [last, previous, ...['c', 'd', 'e'].map((id, i) => ({ ...last, id, time: 300 + i }))]
  const gallery = new Map<string, SolvedGalleryEntry>()
  for (const run of runs) gallery.set(run.id, {
    ...run, sourceImage: run.previewImage, useFullImage: run.id !== 'd',
    replaySetup: { version: 1, startBoard: run.id === 'c' ? [1, 0] : [0, 1], emptyIndex: 0, shuffleMoves: [] },
  })
  show(runs.slice(1), gallery)
  select('Gleiches Motiv')
  expect(screen.getByText('↓ 6 Sek. schneller')).toBeTruthy()
  select('Gleiches Startbrett')
  expect(screen.getByText('↓ 8 Sek. schneller')).toBeTruthy()
})

it('keeps missing boards and legacy assistance separate from zero', () => {
  show([{ ...previous, hasDetailedProfile: false }])
  expect(screen.getAllByText('Kein Vergleich möglich')).toHaveLength(2)
  select('Gleiches Startbrett')
  expect(screen.getByText('Kein passender früherer Lauf verfügbar.')).toBeTruthy()
})
