import { describe, expect, it } from 'vitest'
import { filterRuns } from '../screens/upload/historyFilters'
import type { PuzzleCompletionRecord } from '../types'

const now = new Date(2026, 11, 24, 15)
const run: PuzzleCompletionRecord = {
  id: '1', completedAt: new Date(2026, 11, 18).toISOString(), config: { rows: 4, cols: 4 },
  time: 180, moves: 100, actionMoves: 100, undoCount: 0, redoCount: 0,
  hintCount: 0, suggestedMoveCount: 0, hasDetailedProfile: true, assistanceMode: 'clean', previewImage: null,
}

describe('Einzellauf-Filter', () => {
  it('kombiniert Medaille, Zeit, Züge und sieben Kalendertage einschließlich der Grenzen', () => {
    const records = [run, { ...run, time: 300 }, { ...run, moves: 101 }, { ...run, id: '2' },
      { ...run, completedAt: new Date(2026, 11, 17, 23, 59).toISOString() }, { ...run, time: 301 }]
    expect(filterRuns(records, { medal: 'gold', days: '7', time: 'medium', moves: 'medium' },
      new Map([['1', 'gold']]), now)).toEqual(records.slice(0, 2))
  })

  it('erkennt kombinierte Hilfen und behandelt fehlende Laufprofile separat', () => {
    const assisted = { ...run, heatmapUsageCount: 1, ghostUsageCount: 2, actionMoves: 101 }
    const legacy = { ...run, hasDetailedProfile: false }
    const records = [run, assisted, legacy]
    expect(filterRuns(records, { mode: 'clean' }, new Map())).toEqual([run])
    expect(filterRuns(records, { corrections: 'none' }, new Map())).toEqual([run])
    expect(filterRuns(records, { mode: 'legacy' }, new Map())).toEqual([legacy])
    for (const aid of ['heatmap', 'ghost']) {
      expect(filterRuns(records, { aid, mode: 'assisted', corrections: 'some' }, new Map())).toEqual([assisted])
    }
  })
})
