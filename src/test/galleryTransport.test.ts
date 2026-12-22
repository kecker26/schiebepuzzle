import { expect, it } from 'vitest'
import { packGallery, unpackGallery } from '../services/api/galleryTransport.ts'
import type { SolvedGallery, SolvedGalleryEntry } from '../types/index.ts'

const run = {
  completedAt: '2026-05-16T10:00:00.000Z',
  moves: 12, actionMoves: 14, time: 31, assistanceMode: 'clean',
} as const
const entry: SolvedGalleryEntry = {
  ...run, id: 'a', sourceImage: 'original', previewImage: 'preview',
  config: { rows: 4, cols: 4 }, hasDetailedProfile: true,
}
const target = 'synthetic:data~3Aimage~2Fpng:4x4'
const gallery: SolvedGallery = {
  entries: [
    entry,
    { ...entry, id: 'b', challengeTargetId: target, estimatedChallengeTarget: { ...run, entryId: target } },
    { ...entry, id: 'c', sourceImage: null, previewImage: null, challengeTargetId: 'a', challengeMedal: 'gold' },
  ],
  totalEntries: 3, lastCompletedAt: run.completedAt, lastUpdatedAt: run.completedAt,
}

it('shares images and target IDs while preserving all run data across JSON transport', () => {
  const packed = packGallery(gallery)
  expect(packed.values).toEqual(['original', 'preview', target, 'a'])
  expect(unpackGallery(JSON.parse(JSON.stringify(packed)))).toStrictEqual(gallery)
  expect(entry.sourceImage).toBe('original')
})

it('accepts existing responses and rejects dangling references', () => {
  expect(unpackGallery(gallery)).toBe(gallery)
  expect(() => unpackGallery({ ...packGallery(gallery), values: [] })).toThrow(/Verweis/)
})
