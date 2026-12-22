import type { GalleryChallengeTarget, SolvedGallery } from '../../types/index.ts'

// Synthetic challenge IDs can contain an entire encoded image. Treat them as
// opaque strings so older IDs and references survive the round trip exactly.
interface GalleryFields<T> {
  sourceImage: T | null
  previewImage: T | null
  challengeTargetId?: T
  estimatedChallengeTarget?: Omit<GalleryChallengeTarget, 'entryId'> & { entryId: T }
}

function mapFields<A, B, E extends GalleryFields<A>>(entry: E, convert: (value: A) => B) {
  const { sourceImage, previewImage, challengeTargetId, estimatedChallengeTarget, ...rest } = entry
  return {
    ...rest,
    sourceImage: sourceImage === null ? null : convert(sourceImage),
    previewImage: previewImage === null ? null : convert(previewImage),
    ...(challengeTargetId !== undefined && { challengeTargetId: convert(challengeTargetId) }),
    ...(estimatedChallengeTarget && {
      estimatedChallengeTarget: { ...estimatedChallengeTarget, entryId: convert(estimatedChallengeTarget.entryId) },
    }),
  }
}

export function packGallery(gallery: SolvedGallery) {
  const values: string[] = []
  const indices = new Map<string, number>()
  function store(value: string) {
    const existing = indices.get(value)
    if (existing !== undefined) return existing
    const index = values.length
    indices.set(value, index)
    values.push(value)
    return index
  }
  const entries = gallery.entries.map(entry => mapFields(entry, store))
  return { ...gallery, entries, values }
}

export type CompactGallery = ReturnType<typeof packGallery>

export function unpackGallery(response: SolvedGallery | CompactGallery): SolvedGallery {
  if (!('values' in response)) return response
  const { values, entries, ...metadata } = response
  function resolve(index: number) {
    if (!Number.isInteger(index) || typeof values[index] !== 'string') {
      throw new Error('Ungültiger Verweis in der Galerie.')
    }
    return values[index]
  }
  return { ...metadata, entries: entries.map(entry => mapFields(entry, resolve)) }
}
