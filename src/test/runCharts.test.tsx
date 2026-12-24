import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { RunCharts } from '../screens/upload/RunCharts'
import { compareGroups, groupTags, matchGallery, measure, middle, monday, shiftDay } from '../screens/upload/runChartData'
import type { PuzzleCompletionRecord, SolvedGalleryEntry } from '../types'

const run: PuzzleCompletionRecord = {
  id: 'a', completedAt: '2026-03-29T12:00:00Z', config: { rows: 4, cols: 4 },
  moves: 90, actionMoves: 94, time: 160, undoCount: 4, redoCount: 0,
  hintCount: 0, suggestedMoveCount: 0, previewImage: null, hasDetailedProfile: true, assistanceMode: 'clean',
}
const image: SolvedGalleryEntry = { ...run, id: 'b', sourceImage: null, challengeMedal: 'gold',
  tags: ['Wald', 'wald', 'Tier'].map(label => ({ label, confidence: 1, source: 'manual' })) }
const props = { single: true, rows: [run], gallery: matchGallery([run], [image]), colors: new Map(),
  inspect: vi.fn(), metric: 'time' as const }

describe('Diagramme & Trends', () => {
  it('reserves gallery IDs and ignores ambiguous or distant matches', () => {
    const exact = { ...run, id: 'b' }
    expect(matchGallery([run, exact], [image])).toEqual(new Map([['b', image]]))
    expect(matchGallery([run], [image, { ...image, id: 'c' }]).size).toBe(0)
    expect(matchGallery([run], [{ ...image, completedAt: '2026-03-29T12:01:01Z' }]).size).toBe(0)
    expect(matchGallery([run, { ...run, id: 'd' }], [image]).size).toBe(1)
  })
  it('counts each tag once per run and handles even medians', () => {
    expect([...groupTags([run], props.gallery).entries()]).toEqual([['Wald', [run]], ['Tier', [run]]])
    expect(middle([8, 3, 10, 4])).toBe(6)
    expect(measure(run, 'corrections')).toBe(4)
    expect(measure({ ...run, hasDetailedProfile: false }, 'actions')).toBeNull()
  })
  it('compares adjacent groups and avoids division by zero', () => {
    const rows = [run, run, { ...run, time: 80 }, { ...run, time: 80 }]
    expect(compareGroups(rows, 2, 'time')).toEqual({ before: 160, after: 80, change: -50 })
    expect(compareGroups(rows, 5, 'time')).toBeNull()
    expect(compareGroups(rows.map(r => ({ ...r, actionMoves: r.moves })), 2, 'corrections')?.change).toBeNull()
  })
  it('anchors weeks on local Mondays across daylight saving changes', () => {
    const start = monday(new Date(2026, 2, 29, 13))
    expect(start.getDay()).toBe(1)
    expect(shiftDay(start, 7).getDate()).toBe(30)
    expect(shiftDay(start, 7).getHours()).toBe(0)
  })
  it('opens the actual run from the tag and medal charts', () => {
    const { rerender } = render(<RunCharts {...props} chart="Motive" />)
    fireEvent.click(screen.getByRole('button', { name: /Wald/ }))
    expect(props.inspect).toHaveBeenCalledWith([run])
    rerender(<RunCharts {...props} chart="Medaillen" />)
    fireEvent.click(screen.getByRole('button', { name: /Gold × 1/ }))
    expect(props.inspect).toHaveBeenCalledTimes(2)
  })
  it('colors calendar days by difficulty and scales intensity to the visible peak', () => {
    const easy = { ...run, id: 'easy', config: { rows: 3, cols: 3 }, time: 40 }
    const previous = { ...easy, id: 'previous', completedAt: '2026-03-28T12:00:00Z' }
    const colors = new Map([['3x3', '#60a5fa'], ['4x4', '#34d399']])
    render(<RunCharts {...props} chart="Aktivität" colors={colors} rows={[previous, run, easy]} />)
    const mixed = screen.getByRole('button', { name: /Siege 2/ })
    expect(mixed.style.getPropertyValue('--density')).toBe('1')
    expect(screen.getByRole('button', { name: /Siege 1/ }).style.getPropertyValue('--density')).toBe('0.5')
    const segments = () => Array.from(mixed.querySelectorAll('i'))
    expect(segments().map(segment => segment.style.getPropertyValue('--level-color'))).toEqual([...colors.values()])
    fireEvent.change(screen.getByLabelText('Kalenderwert'), { target: { value: 'Spielzeit' } })
    expect(segments().map(segment => segment.style.flexGrow)).toEqual(['40', '160'])
    fireEvent.change(screen.getByLabelText('Kalenderwert'), { target: { value: 'Medaillen' } })
    expect(segments()).toHaveLength(1)
    expect(segments()[0].style.getPropertyValue('--level-color')).toBe('#34d399')
  })
})
