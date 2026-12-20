import type { SolvedGalleryEntry } from '../../types'
import { hasGalleryChallengeSetup, isGalleryChallengeTargetEligible } from '../../utils/galleryReplaySetup.ts'
import type { GalleryChallengeSeries, GalleryStartStateSeries } from './UploadGalleryDisplayUtils.ts'

export function canPractice(entry: SolvedGalleryEntry | null): entry is SolvedGalleryEntry {
  return Boolean(entry && hasGalleryChallengeSetup(entry) && (entry.sourceImage ?? entry.previewImage))
}

export function buildRunChoices(
  challenges: GalleryChallengeSeries[],
  startStates: GalleryStartStateSeries[],
  standalone: SolvedGalleryEntry[],
) {
  const groups = [
    ...challenges.map(series => ({
      id: series.targetId,
      series,
      target: series.targetEntry,
      entries: [...series.attempts, ...series.preTemplateEntries, ...series.relatedStartStateEntries],
    })),
    ...startStates.map(series => ({
      id: series.originEntry.id,
      series: null,
      target: series.cleanAnchorEntry,
      entries: series.entries,
    })),
  ]
  // Alte Versuche ohne Startbrett und Vorlage haben mitunter nur noch die Ziel-ID.
  for (const group of groups) {
    if (!group.target && !group.entries.length) {
      group.entries = standalone.filter(run => run.challengeTargetId === group.id)
    }
  }
  // Einzelne Archivläufe ohne gemeinsame Serie bleiben immer unter „Alle Läufe“ erreichbar.
  if (!groups.length) {
    for (const entry of standalone) {
      groups.push({
        id: entry.id,
        series: null,
        target: isGalleryChallengeTargetEligible(entry) ? entry : null,
        entries: [entry],
      })
    }
  }

  return groups.filter(group => group.target || group.entries.length).map(({ id, series, target, entries }) => {
    const estimate = !target && series?.estimatedTarget?.synthetic ? series.estimatedTarget : null
    const qualification = estimate
      ? entries.find(run => run.estimatedChallengeTarget?.entryId === estimate.entryId && canPractice(run))
      : undefined
    const practice = [target, qualification ?? null, ...entries].find(canPractice)
    const challenge = canPractice(target) && isGalleryChallengeTargetEligible(target) ? target : null
    return {
      id, target, estimate, practice, challenge, qualification,
      anchor: target ?? entries[0],
      entries,
      best: series?.bestAttempt,
      history: series?.medalHistory ?? [],
    }
  })
}

export type RunChoice = ReturnType<typeof buildRunChoices>[number]
