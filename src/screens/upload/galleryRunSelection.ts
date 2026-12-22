import { getChallengeMedalRank, isChallengeCleanRun } from '../../utils/galleryChallenge.ts'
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
      entries: [series.targetEntry, series.templateEntry, ...series.attempts, ...series.preTemplateEntries, ...series.relatedStartStateEntries]
        .filter((entry): entry is SolvedGalleryEntry => entry !== null),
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
  const groupedIds = new Set(groups.flatMap(group => group.entries.map(entry => entry.id)))
  for (const entry of standalone) {
    if (groupedIds.has(entry.id)) continue
    groups.push({
      id: entry.id,
      series: null,
      target: isGalleryChallengeTargetEligible(entry) ? entry : null,
      entries: [entry],
    })
  }

  return groups.filter(group => group.target || group.entries.length).map(({ id, series, target, entries }) => {
    const storedTarget = series?.estimatedTarget
    const estimate = storedTarget?.medalRulesVersion === 2 || (!target && storedTarget?.synthetic)
      ? storedTarget : null
    const storedRun = estimate
      ? entries.find(run => run.estimatedChallengeTarget?.entryId === estimate.entryId && canPractice(run))
      : undefined
    const practice = [target, storedRun ?? null, ...entries].find(canPractice)
    const historicalIds = new Set(
      [series?.targetEntry, series?.templateEntry, ...(series?.preTemplateEntries ?? [])]
        .flatMap(run => run ? [run.id] : [])
    )
    return {
      id, target, estimate, practice, historicalIds,
      anchor: target ?? entries[0],
      entries: Array.from(new Map(entries.map(run => [run.id, run])).values())
        .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)),
      best: series?.bestAttempt,
      history: series?.medalHistory ?? [],
    }
  })
}

export type RunChoice = ReturnType<typeof buildRunChoices>[number]

export function describeGalleryRun(run: SolvedGalleryEntry, choice?: RunChoice) {
  const reference = (choice?.historicalIds.has(run.id) && choice.target?.id === run.id)
    || run.qualificationResult === 'created-template'
  const historical = run.estimatedChallengeTarget?.medalRulesVersion !== 2 && (
    reference || Boolean(run.challengeTargetId || run.estimatedChallengeTarget || run.challengeMedal)
    || run.challengeRunKind === 'qualification' || Boolean(choice?.historicalIds.has(run.id))
  )
  const assisted = !isChallengeCleanRun(run)
  const practice = !run.challengeMedal && (assisted || (
    !historical && !run.challengeTargetId && !run.estimatedChallengeTarget && run.hasDetailedProfile && !!run.replaySetup
  ))
  const result = run.challengeMedal ? 'medals' : practice ? 'practice' : 'other'
  const label = reference ? 'Ursprünglicher Referenzlauf'
    : run.challengeRunKind === 'qualification' ? 'Qualifikationslauf'
    : assisted ? run.assistanceMode === 'auto-assisted' ? 'Übung mit Auto-Zug' : 'Übung mit Spielhilfe'
    : historical ? 'Lauf mit altem Zielwert' : practice ? 'Übung ohne Spielhilfen'
    : run.estimatedChallengeTarget ? 'Ohne Medaille' : 'Archivlauf'
  const kind = run.challengeRunKind === 'medal' || run.challengeMedal || run.estimatedChallengeTarget?.medalRulesVersion === 2
    ? 'Medaillenlauf' : reference ? 'Referenzlauf' : run.challengeRunKind === 'qualification'
      ? 'Qualifikationslauf' : run.estimatedChallengeTarget ? 'Lauf mit Schätzung'
        : practice ? 'Übung' : 'Nicht gespeichert'
  return { run, historical, result, label, kind }
}

export function runRecords(entries: SolvedGalleryEntry[]) {
  const clean = entries.filter(run => run.hasDetailedProfile && isChallengeCleanRun(run))
  if (!clean.length) return null
  return clean.reduce((best, run) => ({
    time: Math.min(best.time, run.time), moves: Math.min(best.moves, run.moves),
  }), { time: Infinity, moves: Infinity })
}

export function medalRank(run: SolvedGalleryEntry) {
  return run.challengeMedal ? getChallengeMedalRank(run.challengeMedal) : 0
}
