import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { PuzzleCompletionRecord as Run } from '../types'
import PuzzleBalance from '../screens/upload/PuzzleBalance'
import { matchGallery } from '../screens/upload/runChartData'
import { allRuns, selectBalance } from '../screens/upload/balanceData'
import { compareRuns, developmentRuns, insights, metricValue, plotData } from '../screens/upload/developmentData'

const run: Run = {
  id: 'a', completedAt: '2026-01-03T11:00:00', config: { rows: 4, cols: 4 },
  time: 24, moves: 45, actionMoves: 47, undoCount: 1, redoCount: 1,
  hintCount: 0, suggestedMoveCount: 0, previewImage: 'lake', hasDetailedProfile: true, assistanceMode: 'clean',
}
const older = { ...run, id: 'b', completedAt: '2025-12-28T00:00:00', time: 31, moves: 20,
  previewImage: 'castle', ghostUsageCount: 1 }
const legacy = { ...run, id: 'c', completedAt: '2025-12-27T23:59:59', hasDetailedProfile: false }

function Demo({ history }: { history: Run[] }) {
  const [filter, onFilter] = useState(allRuns)
  return <PuzzleBalance history={history} gallery={new Map()} filter={filter} onFilter={onFilter}
    backRef={{ current: null }} onBack={vi.fn()} onCharts={vi.fn()} />
}

it('uses the matched original for both records and falls back to smaller previews on errors', () => {
  const gallery = matchGallery([run], [{ ...run, id: 'gallery-id', sourceImage: 'original', previewImage: 'medium' }])
  render(<PuzzleBalance history={[run]} gallery={gallery} filter={allRuns} onFilter={vi.fn()}
    backRef={{ current: null }} onBack={vi.fn()} onCharts={vi.fn()} />)
  const images = screen.getAllByRole('img')
  expect(images.map(img => img.getAttribute('src'))).toEqual(['original', 'original'])
  fireEvent.error(images[0])
  expect(images[0].getAttribute('src')).toBe('medium')
  fireEvent.error(images[0])
  expect(images[0].getAttribute('src')).toBe('lake')
  fireEvent.error(images[0])
  expect(screen.getAllByRole('img')).toHaveLength(1)
})

it('uses local calendar boundaries, includes today and separates older profiles', () => {
  const history = [run, older, legacy]
  const now = new Date(2026, 0, 3, 12)
  const select = (period: typeof allRuns.period) => selectBalance(history, { ...allRuns, period }, now)
  expect(select('7 Tage').rows).toEqual([run, older])
  expect(select('30 Tage').activeDays).toBe(3)
  expect(select('Dieses Jahr').rows).toEqual([run])
  expect(select('Gesamt').legacy).toEqual([legacy])
  expect(select('Gesamt').assisted).toEqual([older])
  expect(selectBalance(history, { ...allRuns, clean: true }).rows).toEqual([run])
})

it('limits development to ten runs after selecting the level and play style', () => {
  const history = Array.from({ length: 25 }, (_, i) => ({ ...run, id: String(i),
    config: i % 2 ? { rows: 3, cols: 3 } : run.config }))
  const data = selectBalance([older, ...history], { ...allRuns, level: '4x4', clean: true })
  expect(developmentRuns(data.rows, '4x4', 10).map(r => +r.id)).toEqual([18,16,14,12,10,8,6,4,2,0])
  expect(developmentRuns(data.rows, '4x4', 0)).toHaveLength(13)
  expect(data.activeDays).toBe(1)
})

it('opens the actual record, filters both cards and recovers from an empty selection', () => {
  render(<Demo history={[run, older]} />)
  const images = () => screen.getAllByRole('img').map(img => img.getAttribute('src'))
  expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull()
  expect(images()).toEqual(['lake', 'castle'])
  fireEvent.click(screen.getAllByText('Laufdetails ansehen')[1])
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByText(/20 Züge/)).toBeTruthy()
  expect(dialog.getByText('1 ×')).toBeTruthy()
  fireEvent.click(dialog.getByRole('button', { name: 'Schließen' }))
  fireEvent.click(screen.getByRole('button', { name: 'Ohne Hilfen' }))
  expect(images()).toEqual(['lake', 'lake'])
  expect(screen.getByRole('button', { name: 'Filter zurücksetzen' })).toBeTruthy()
  fireEvent.change(screen.getByRole('combobox', { name: 'Schwierigkeitsstufe' }), { target: { value: '6x6' } })
  expect(screen.getByText('Keine passenden Partien')).toBeTruthy()
  fireEvent.click(screen.getByText('Filter zurücksetzen'))
  expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull()
  expect(images()).toEqual(['lake', 'castle'])
})

it('shows missing detail data instead of treating old runs as unassisted', () => {
  render(<Demo history={[legacy]} />)
  expect(screen.getAllByText('Keine Daten')).toHaveLength(6)
  expect(screen.queryByText('0 %')).toBeNull()
})

it('draws the first result and provides the preview and details without a comparison', () => {
  render(<Demo history={[run]} />)
  const point = screen.getByRole('button', { name: /^Lauf 1 ·/ })
  expect(screen.getByText(/Dein erster Messwert/)).toBeTruthy()
  fireEvent.mouseEnter(point)
  expect(within(screen.getByRole('tooltip')).getByRole('img').getAttribute('src')).toBe('lake')
  fireEvent.click(point)
  expect(screen.getByRole('dialog', { name: 'Laufdetails' })).toBeTruthy()
})

it('compares equal groups, excluding only surplus older results from the comparison', () => {
  const runs = Array.from({ length: 20 }, (_, i) => ({ ...run, moves: i + 1 }))
  expect(compareRuns([run])).toBeNull()
  for (let n = 2; n <= 20; n++) {
    const result = compareRuns(runs.slice(0, n))!
    const size = Math.min(5, Math.floor(n / 2))
    expect(result.size).toBe(size)
    expect(result.moves.b).toBe(n - (size - 1) / 2)
    expect(result.moves.delta).toBe(size)
  }
  expect(compareRuns([run, older])?.assisted?.percent).toBeNull()
  expect(compareRuns([legacy, run])?.undo).toBeNull()
})

it('handles missing metrics, rolling averages and local insights', () => {
  expect(metricValue(run, 'pace')).toBe(117.5)
  expect(metricValue({ ...run, time: 0 }, 'pace')).toBeNull()
  expect(metricValue(older, 'aids')).toBe(1)
  expect(metricValue(run, 'extra')).toBe(2)
  expect(plotData([run, legacy, run], 'undo').values).toEqual([1,null,1])
  const runs = [5,4,3,2,1].map(moves => ({ ...run, moves }))
  expect(plotData(runs, 'moves')).toMatchObject({ best: 1, average: 3, trend: [5,4.5,4,3,2] })
  expect(insights(runs, runs, compareRuns(runs))).toContain('Drei Partien mit jeweils weniger Zügen.')
})
