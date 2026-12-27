import { useCallback, useLayoutEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { ArrowRightLeft, Check, ChevronDown, ChevronRight, Clock, Gem, House, LayoutGrid, RotateCw, Trophy } from 'lucide-react'
import AnimatedButton from '../motion/AnimatedButton.tsx'
import AnimatedDialog from '../motion/AnimatedDialog.tsx'
import AnimatedReveal from '../motion/AnimatedReveal.tsx'
import AnimatedStaggerGroup from '../motion/AnimatedStaggerGroup.tsx'
import '../styles/components/windialog.css'
import medalImage from '../assets/win-medal.webp'
import {
  GalleryImageTag,
  GalleryChallengeTarget,
  ChallengeMedal,
  ChallengeMode,
  QualificationResult,
  PuzzleAssistanceMode,
  PuzzleConfig,
  RecordPuzzleCompletionResult,
  WinStats,
} from '../types/index'
import type { TagCategoryCatalog } from '../services/tagCategories/tagCategoryTypes.ts'
import WinParticleEffect from './win-effects/WinParticleEffect.tsx'
import { resolveChallengeWinParticleSelection, resolveWinParticleSelection } from './win-effects/winParticleEffects.ts'
import { formatDifficultyLabel } from '../utils/puzzleDifficulty.ts'
import {
  formatChallengeMedalLabel,
  getChallengeMedalExplanation,
  getChallengeMedalRank,
  getChallengeGoldTargets,
  getChallengeDiamondTargets,
  getNextChallengeMedalGoal,
  isChallengeCleanRun,
} from '../utils/galleryChallenge.ts'
import {
  ComparisonTone,
  compareAssistance,
  compareGapToBest,
  compareLowerIsBetterMetric,
  countExtraMoves,
  resolveComparisonTone,
  toComparableRun,
} from '../utils/puzzleRunComparison.ts'

interface WinDialogProps {
  image?: string | null
  stats: WinStats
  config: PuzzleConfig
  nextDifficultyLabel: string | null
  completionResult: RecordPuzzleCompletionResult | null
  completionStatsError: string | null
  isRecordingStats: boolean
  imageTags?: GalleryImageTag[]
  rejectedAiTags?: string[]
  tagCategoryCatalog?: TagCategoryCatalog | null
  challengeTarget?: GalleryChallengeTarget | null
  challengeMode?: ChallengeMode | null
  challengeMedal?: ChallengeMedal | null
  challengePreviousBestMedal?: ChallengeMedal | null
  challengePreviousRecords?: { time: number; moves: number } | null
  challengeQualificationResult?: QualificationResult | null
  onRetryStats: () => void
  onReplaySameImage: () => void
  onChallengeFollowUp?: () => void
  onGoToSelectionScreen: () => void
  onChooseNewImage: () => void
  onNextDifficulty: () => void
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

function formatAssistanceLabel(mode: PuzzleAssistanceMode): string {
  switch (mode) {
    case 'clean':
      return 'Sauber'
    case 'hinted':
      return 'Mit Hilfen'
    case 'auto-assisted':
      return 'Mit Auto-Zügen'
  }
}

interface WinComparisonBadge {
  label: string
  tone: ComparisonTone
}

interface WinComparisonCard {
  label: string
  value: string
  copy: string
  tone: ComparisonTone
  badges: WinComparisonBadge[]
}

function formatCount(value: number, singular: string, plural: string): string {
  return `${value} ${value === 1 ? singular : plural}`
}

function formatShortDuration(seconds: number): string {
  if (seconds < 60) {
    return formatCount(seconds, 'Sek.', 'Sek.')
  }

  return formatTime(seconds)
}

function formatUsageDuration(durationMs: number): string {
  return `${Math.round(durationMs / 1000)}s`
}

function formatAssistanceBreakdown(run: {
  hintCount: number
  suggestedMoveCount: number
  ghostUsageCount: number
  ghostUsageDurationMs: number
  heatmapUsageCount: number
  heatmapUsageDurationMs: number
}): string {
  return [
    formatCount(run.hintCount, 'Hinweis', 'Hinweise'),
    formatCount(run.suggestedMoveCount, 'Auto-Zug', 'Auto-Züge'),
    `${run.ghostUsageCount}x Geisterbild (${formatUsageDuration(run.ghostUsageDurationMs)})`,
    `${run.heatmapUsageCount}x Heatmap (${formatUsageDuration(run.heatmapUsageDurationMs)})`,
  ].join(', ')
}

function getToneClass(tone: ComparisonTone): string {
  switch (tone) {
    case 'positive':
      return ' is-positive'
    case 'negative':
      return ' is-negative'
    default:
      return ''
  }
}

function createTimeBadge(delta: number | null, difficultyLabel: string): WinComparisonBadge | null {
  if (delta === null) {
    return null
  }

  if (delta === 0) {
    return {
      label: `Gleich schnell wie letzter ${difficultyLabel}-Lauf`,
      tone: 'neutral',
    }
  }

  return {
    label: `${formatShortDuration(Math.abs(delta))} ${delta < 0 ? 'schneller' : 'langsamer'} als letzter ${difficultyLabel}-Lauf`,
    tone: delta < 0 ? 'positive' : 'negative',
  }
}

function createMovesBadge(delta: number | null, difficultyLabel: string): WinComparisonBadge | null {
  if (delta === null) {
    return null
  }

  if (delta === 0) {
    return {
      label: `Gleich viele Züge wie letzter ${difficultyLabel}-Lauf`,
      tone: 'neutral',
    }
  }

  return {
    label: `${formatCount(Math.abs(delta), 'Zug', 'Züge')} ${delta < 0 ? 'weniger' : 'mehr'} als letzter ${difficultyLabel}-Lauf`,
    tone: delta < 0 ? 'positive' : 'negative',
  }
}

function createBestGapBadge(
  currentGap: number | null,
  deltaToPreviousGap: number | null,
  trend: 'better' | 'worse' | 'same' | 'unknown',
  zeroLabel: string,
  targetLabel: string,
  singular: string,
  plural: string,
  isTime: boolean = false
): WinComparisonBadge | null {
  if (currentGap === null) {
    return null
  }

  if (currentGap === 0) {
    return {
      label: zeroLabel,
      tone: 'positive',
    }
  }

  if (deltaToPreviousGap !== null && trend !== 'unknown' && trend !== 'same') {
    const deltaLabel = isTime
      ? formatShortDuration(Math.abs(deltaToPreviousGap))
      : formatCount(Math.abs(deltaToPreviousGap), singular, plural)

    return {
      label: `${deltaLabel} ${trend === 'better' ? 'näher am' : 'weiter weg vom'} ${targetLabel}`,
      tone: trend === 'better' ? 'positive' : 'negative',
    }
  }

  const remainingLabel = isTime
    ? formatShortDuration(currentGap)
    : formatCount(currentGap, singular, plural)

  return {
    label: `${remainingLabel} bis ${targetLabel}`,
    tone: 'neutral',
  }
}

function createAssistanceBadge(
  trend: 'better' | 'worse' | 'same' | 'unknown',
  difficultyLabel: string
): WinComparisonBadge | null {
  switch (trend) {
    case 'better':
      return { label: `Sauberer als letzter ${difficultyLabel}-Lauf`, tone: 'positive' }
    case 'worse':
      return { label: `Mehr Hilfe als letzter ${difficultyLabel}-Lauf`, tone: 'negative' }
    case 'same':
      return { label: `Gleiche Hilfeart wie letzter ${difficultyLabel}-Lauf`, tone: 'neutral' }
    default:
      return null
  }
}

export default function WinDialog({
  stats,
  image,
  config,
  nextDifficultyLabel,
  completionResult, completionStatsError, isRecordingStats, onRetryStats,
  imageTags = [],
  rejectedAiTags = [],
  tagCategoryCatalog = null,
  challengeTarget = null,
  challengeMode = null,
  challengeMedal = null,
  challengePreviousBestMedal = null,
  challengePreviousRecords = null,
  challengeQualificationResult = null,
  onReplaySameImage,
  onChallengeFollowUp,
  onGoToSelectionScreen,
  onChooseNewImage,
  onNextDifficulty,
}: WinDialogProps) {
  const replayButtonRef = useRef<HTMLButtonElement>(null)
  const emphasizeNext = Boolean(nextDifficultyLabel)
    && challengeTarget?.medalRulesVersion !== 2
    && !(challengeQualificationResult === 'created-template' && onChallengeFollowUp)
  const motifParticleSelection = useMemo(
    () => resolveWinParticleSelection(imageTags, rejectedAiTags, tagCategoryCatalog),
    [imageTags, rejectedAiTags, tagCategoryCatalog]
  )
  const particleSelection = useMemo(
    () => challengeMedal
      ? resolveChallengeWinParticleSelection(challengeMedal, motifParticleSelection.primary)
      : motifParticleSelection,
    [challengeMedal, motifParticleSelection]
  )
  const keyboardHintId = useId()
  const difficultyLabel = formatDifficultyLabel(config)
  const currentRun = toComparableRun(stats)
  const previousRun = completionResult?.previousCompletion
    ? toComparableRun(completionResult.previousCompletion)
    : null
  const difficultyStats = completionResult?.difficultyStats ?? null
  const extraMoves = countExtraMoves(currentRun)
  const achievementBadges = [
    completionResult?.isNewBestTime ? 'Bestzeit' : null,
    completionResult?.isNewBestMoves ? 'Zug-Rekord' : null,
    completionResult?.isNewBestCleanMoves ? 'Rekord ohne Hilfen' : null,
  ].filter((badge): badge is string => badge !== null)
  const challengeMedalLabel = challengeMedal ? formatChallengeMedalLabel(challengeMedal) : null
  const isCleanChallengeRun = challengeTarget ? isChallengeCleanRun(stats) : false
  const fixedMedals = challengeTarget?.medalRulesVersion === 2
  const challengeExplanation = challengeTarget
    ? challengeMode === 'soft'
      ? challengeQualificationResult === 'created-template'
        ? 'Echte Vorlage erstellt. Keine Medaille, weil dieser Lauf erst der neue Maßstab ist.'
        : isCleanChallengeRun
          ? 'Noch keine Vorlage erstellt: Zeit und Züge haben das geschätzte Ziel nicht ausreichend unterboten.'
          : `Dieser Lauf zählt mit Hilfe als Übung. Für eine Vorlage musst du beide Ziele ohne Hilfe unterbieten.`
      : challengeMode === 'qualification'
        ? challengeQualificationResult === 'created-template'
          ? 'Echte Vorlage erstellt. Qualifikationen vergeben keine Medaille. Ab jetzt zählt der Medaillenlauf gegen deine Vorlage.'
          : isCleanChallengeRun
            ? 'Qualifikation nicht geschafft: Zeit oder Züge haben das geschätzte Ziel nicht unterboten. Als Übung unter "Vor dem echten Ziel" gespeichert.'
            : 'Qualifikation nicht geschafft: Hilfe genutzt. Als Übung unter "Vor dem echten Ziel" gespeichert.'
        : getChallengeMedalExplanation(stats, challengeTarget, challengeMedal)
    : null
  const nextChallengeMedalGoal = challengeTarget
    && (challengeMode === null || challengeMode === 'medal')
    ? getNextChallengeMedalGoal(stats, challengeTarget,
      fixedMedals && challengePreviousBestMedal
        && (!challengeMedal || getChallengeMedalRank(challengePreviousBestMedal) > getChallengeMedalRank(challengeMedal))
        ? challengePreviousBestMedal : challengeMedal)
    : null
  const challengeUpgradeLabel = challengeMedal
    ? challengePreviousBestMedal === null
      ? `Erste Challenge-Medaille: ${challengeMedalLabel}`
      : getChallengeMedalRank(challengeMedal) > getChallengeMedalRank(challengePreviousBestMedal)
        ? `Aufstieg: ${formatChallengeMedalLabel(challengePreviousBestMedal)} zu ${challengeMedalLabel}`
        : `Medaille bestätigt: ${challengeMedalLabel}`
    : challengeTarget
      ? challengeQualificationResult === 'created-template'
        ? 'Vorlage erstellt: jetzt Medaille jagen'
        : challengeMode === 'soft'
          ? 'Geschätzter Vergleich abgeschlossen'
          : challengeMode === 'qualification'
            ? 'Qualifikation ohne Vorlage'
            : isCleanChallengeRun
              ? 'Challenge abgeschlossen: keine Medaille'
              : 'Mit Hilfe: als verwandter Übungslauf gespeichert'
      : null
  const challengeSummaryKicker =
    challengeMode === 'soft'
      ? 'Geschätzter Vergleich'
      : challengeMode === 'qualification'
        ? 'Qualifikation'
        : isCleanChallengeRun
          ? 'Medaillenlauf abgeschlossen'
          : 'Übung abgeschlossen'
  const challengeSummaryTitle =
    fixedMedals && !isCleanChallengeRun
      ? 'Übung abgeschlossen'
      : challengeQualificationResult === 'created-template'
      ? 'Echte Vorlage erstellt'
      : challengeMode === 'qualification'
        ? 'Keine Vorlage erstellt'
        : challengeMode === 'soft'
          ? 'Vergleich gespeichert'
          : challengeMedalLabel
            ? `${challengeMedalLabel} gewonnen!`
            : 'Keine Medaille'
  const timeComparison = compareLowerIsBetterMetric(currentRun.time, previousRun?.time ?? null)
  const movesComparison = compareLowerIsBetterMetric(currentRun.moves, previousRun?.moves ?? null)
  const timeGapComparison = compareGapToBest(
    currentRun.time,
    previousRun?.time ?? null,
    difficultyStats?.bestTime ?? null
  )
  const movesGapComparison = compareGapToBest(
    currentRun.moves,
    previousRun?.moves ?? null,
    difficultyStats?.bestMoves ?? null
  )
  const assistanceComparison = compareAssistance(currentRun, previousRun)
  const visualAidBadges = [
    currentRun.ghostUsageCount > 0
      ? `Geisterbild ${currentRun.ghostUsageCount}x / ${formatUsageDuration(currentRun.ghostUsageDurationMs)}`
      : null,
    currentRun.heatmapUsageCount > 0
      ? `Heatmap ${currentRun.heatmapUsageCount}x / ${formatUsageDuration(currentRun.heatmapUsageDurationMs)}`
      : null,
  ].filter((badge): badge is string => badge !== null)
  const comparisonCards: WinComparisonCard[] = completionResult
    ? [
        {
          label: 'Aktueller Lauf - Zeit',
          value: formatTime(currentRun.time),
          copy: previousRun
            ? `Letzter abgeschlossener ${difficultyLabel}-Lauf: ${formatTime(previousRun.time)}.`
            : `Noch kein vorheriger ${difficultyLabel}-Lauf. Stufen-Bestzeit: ${difficultyStats?.bestTime !== null && difficultyStats?.bestTime !== undefined ? formatTime(difficultyStats.bestTime) : '--'}.`,
          tone: resolveComparisonTone(timeComparison.trend, timeGapComparison.trend),
          badges: [
            createTimeBadge(timeComparison.deltaToPrevious, difficultyLabel),
            createBestGapBadge(
              timeGapComparison.currentGap,
              timeGapComparison.deltaToPreviousGap,
              timeGapComparison.trend,
              'Stufen-Bestzeit erreicht',
              'Stufen-Bestzeit',
              'Sek.',
              'Sek.',
              true
            ),
          ].filter((badge): badge is WinComparisonBadge => badge !== null),
        },
        {
          label: 'Aktueller Lauf - Netto-Züge',
          value: `${currentRun.moves}`,
          copy: `${currentRun.actionMoves} Aktionen, ${extraMoves} Zusatzaktionen in diesem Lauf.`,
          tone: resolveComparisonTone(movesComparison.trend, movesGapComparison.trend),
          badges: [
            createMovesBadge(movesComparison.deltaToPrevious, difficultyLabel),
            createBestGapBadge(
              movesGapComparison.currentGap,
              movesGapComparison.deltaToPreviousGap,
              movesGapComparison.trend,
              'Stufen-Zugrekord erreicht',
              'Stufen-Zugrekord',
              'Zug',
              'Züge'
            ),
          ].filter((badge): badge is WinComparisonBadge => badge !== null),
        },
        {
          label: 'Aktueller Lauf - Laufart',
          value: formatAssistanceLabel(currentRun.assistanceMode),
          copy: previousRun?.hasDetailedProfile
            ? `Aktueller Lauf: ${formatAssistanceBreakdown(currentRun)}. Letzter ${difficultyLabel}-Lauf: ${formatAssistanceBreakdown(previousRun)}.`
            : `Aktueller Lauf: ${formatAssistanceBreakdown(currentRun)}. Kein vergleichbares Detailprofil vom letzten ${difficultyLabel}-Lauf.`,
          tone: resolveComparisonTone(assistanceComparison.trend),
          badges: [
            createAssistanceBadge(assistanceComparison.trend, difficultyLabel),
            currentRun.assistanceMode === 'clean'
              ? { label: 'Ohne Hilfe abgeschlossen', tone: 'positive' as const }
              : null,
          ].filter((badge): badge is WinComparisonBadge => badge !== null),
        },
      ]
    : []

  const handleActionKeyDown = useCallback((event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const dialogElement = event.currentTarget.closest<HTMLElement>('.win-dialog')
    if (!dialogElement) {
      return
    }

    const buttons = Array.from(
      dialogElement.querySelectorAll<HTMLButtonElement>('button[data-win-dialog-action="true"]:not([disabled])')
    )
    const currentIndex = buttons.indexOf(event.currentTarget)
    if (currentIndex < 0) {
      return
    }

    const focusButtonAtIndex = (nextIndex: number) => {
      const targetButton = buttons[nextIndex]
      if (!targetButton) {
        return
      }

      event.preventDefault()
      targetButton.focus({ preventScroll: true })
    }

    switch (event.key) {
      case 'ArrowLeft':
      case 'ArrowUp':
        if (currentIndex > 0) {
          focusButtonAtIndex(currentIndex - 1)
        }
        return
      case 'ArrowRight':
      case 'ArrowDown':
        if (currentIndex < buttons.length - 1) {
          focusButtonAtIndex(currentIndex + 1)
        }
        return
      case 'Home':
        focusButtonAtIndex(0)
        return
      case 'End':
        focusButtonAtIndex(buttons.length - 1)
        return
    }
  }, [])

  const [expanded, setExpanded] = useState(false)
  const comparisonButton = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (expanded) comparisonButton.current?.scrollIntoView?.({ block: 'start' })
  }, [expanded])
  const estimated = challengeMode === 'soft' || challengeMode === 'qualification'
  const reference = challengeTarget ?? previousRun
  const nextMedal = nextChallengeMedalGoal?.medal
  const goal = !challengeTarget
    ? difficultyStats && { time: difficultyStats.bestTime, moves: difficultyStats.bestMoves }
    : fixedMedals ? null : nextMedal === 'diamond'
      ? getChallengeDiamondTargets(challengeTarget)
      : nextMedal === 'gold'
        ? getChallengeGoldTargets(challengeTarget)
        : nextMedal === 'silver'
          ? { time: challengeTarget.time - 1, moves: challengeTarget.moves - 1 }
          : null
  const deltaTime = reference ? stats.time - reference.time : 0
  const deltaMoves = reference ? stats.moves - reference.moves : 0
  const improved = deltaTime <= 0 && deltaMoves <= 0 && (deltaTime < 0 || deltaMoves < 0)
  const timeText = deltaTime === 0 ? 'Gleiche Zeit'
    : `${formatCount(Math.abs(deltaTime), 'Sekunde', 'Sekunden')} ${deltaTime < 0 ? 'schneller' : 'langsamer'}`
  const movesText = deltaMoves === 0 ? 'gleich viele Züge'
    : `${formatCount(Math.abs(deltaMoves), 'Zug', 'Züge')} ${deltaMoves < 0 ? 'weniger' : 'mehr'}`
  const referenceText = challengeTarget ? estimated ? 'die Schätzung' : 'die Vorlage' : 'im letzten Lauf'
  const showDetails = Boolean(challengeTarget || comparisonCards.length)
  const records = fixedMedals && isCleanChallengeRun
    ? {
        time: Math.min(stats.time, challengePreviousRecords?.time ?? Infinity),
        moves: Math.min(stats.moves, challengePreviousRecords?.moves ?? Infinity),
      }
    : challengePreviousRecords

  return (
    <AnimatedDialog
      overlayClassName="win-overlay"
      dialogClassName="win-dialog"
      titleId="win-title"
      trapFocus
      restoreFocus
      lockScroll
      initialFocusRef={replayButtonRef}
      overlayDecoration={<WinParticleEffect selection={particleSelection} />}
    >
      <div className="win-content">
        {completionStatsError && <p role="alert">{completionStatsError} <button type="button" disabled={isRecordingStats} onClick={onRetryStats}>Erneut sichern</button></p>}
        <header className="win-hero">
          {image && <img className="win-motif" src={image} alt="" />}
          {challengeMedal && challengeMedal !== 'diamond'
            ? <img className={`win-award is-${challengeMedal}`} src={medalImage} alt="" />
            : challengeMedal === 'diamond'
              ? <Gem className="win-award" aria-hidden />
              : <Trophy className="win-award" aria-hidden />}
          <div>
            <h2 id="win-title">{challengeTarget ? challengeSummaryTitle : 'Gewonnen!'}</h2>
            <p>{difficultyLabel.replace('x', '×')} · {stats.assistanceMode === 'clean' ? 'Ohne Hilfe' : formatAssistanceLabel(stats.assistanceMode)}</p>
          </div>
        </header>
        <table className="win-results" aria-label="Laufvergleich">
          <thead>
            <tr>
              <th scope="col">Vergleich</th>
              {reference && <th scope="col">{fixedMedals ? 'Goldziel' : challengeTarget ? estimated ? 'Schätzung' : 'Vorlage' : 'Letzter Lauf'}</th>}
              <th scope="col" className="win-current">Dein Lauf</th>
              {goal && <th scope="col">
                {nextMedal === 'diamond' && <Gem aria-hidden />}
                {nextMedal ? `Für ${formatChallengeMedalLabel(nextMedal)}` : 'Bestwerte'}
              </th>}
              {fixedMedals && records && <th scope="col">Bestwert am Startbrett</th>}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row"><Clock aria-hidden />Zeit</th>
              {reference && <td>{formatTime(reference.time)}</td>}
              <td className="win-current">{formatTime(stats.time)}</td>
              {goal && <td>{goal.time == null ? '–' : formatTime(goal.time)}</td>}
              {fixedMedals && records && <td>{formatTime(records.time)}
                {isCleanChallengeRun && challengePreviousRecords && stats.time < challengePreviousRecords.time && ' · Neu'}
              </td>}
            </tr>
            <tr>
              <th scope="row"><ArrowRightLeft aria-hidden />Netto-Züge</th>
              {reference && <td>{reference.moves}</td>}
              <td className="win-current">{stats.moves}</td>
              {goal && <td>{goal.moves ?? '–'}</td>}
              {fixedMedals && records && <td>{records.moves}
                {isCleanChallengeRun && challengePreviousRecords && stats.moves < challengePreviousRecords.moves && ' · Neu'}
              </td>}
            </tr>
          </tbody>
        </table>
        {fixedMedals && <p className="win-delta">{challengeExplanation}</p>}
        {reference && !fixedMedals && (
          <p className={improved ? 'win-delta is-positive' : 'win-delta'}>
            {improved && <Check aria-hidden strokeWidth={4} />}
            {timeText} und {movesText} als {referenceText}.
          </p>
        )}
        {nextChallengeMedalGoal && !goal && (
          <p className="win-goal">
            {nextMedal && <strong>Für {formatChallengeMedalLabel(nextMedal)}</strong>}
            <span>{nextChallengeMedalGoal.label}</span>
          </p>
        )}
        <div className="win-meta">
          <span>{formatCount(stats.actionMoves, 'Aktion', 'Aktionen')} · {formatCount(extraMoves, 'Korrektur', 'Korrekturen')}</span>
          {[...achievementBadges, ...visualAidBadges].map(badge => <strong key={badge}>{badge}</strong>)}
          {showDetails && (
            <button ref={comparisonButton} type="button" aria-expanded={expanded} aria-controls="win-details"
              onClick={() => setExpanded(!expanded)}>
              Stufenvergleich <ChevronDown aria-hidden />
            </button>
          )}
        </div>
        <div id="win-details" hidden={!expanded}>
          {challengeTarget && !fixedMedals && (
            <section className="win-breakdown">
              <strong>{challengeSummaryKicker}</strong>
              <p>{challengeExplanation}</p>
              <strong>{challengeUpgradeLabel}</strong>
              {goal && <p>{nextChallengeMedalGoal?.label}</p>}
            </section>
          )}
          {comparisonCards.length > 0 ? (
            <AnimatedReveal className="win-comparison" interaction="surface" level="medium">
              <div className="win-comparison-head">
                <p className="win-comparison-copy">
                  Dieser Lauf gegen den zuletzt abgeschlossenen {difficultyLabel}-Lauf und deine persönlichen Rekorde auf dieser Stufe.
                </p>
                {challengeTarget && !estimated ? (
                  <p className="win-comparison-context-note">
                    Die Challenge-Vorlage wird oben separat verglichen und ist nicht die Referenz dieser Karten.
                  </p>
                ) : null}
              </div>
              <AnimatedStaggerGroup className="win-comparison-grid" level="subtle">
                {comparisonCards.map((card) => (
                  <AnimatedReveal
                    key={card.label}
                    className={`win-comparison-item${getToneClass(card.tone)}`}
                    interaction="surface"
                    level="subtle"
                  >
                    <span className="win-comparison-label">{card.label}</span>
                    <span className="win-comparison-value">{card.value}</span>
                    {card.badges.length > 0 ? (
                      <div className="win-comparison-badges">
                        {card.badges.map((badge) => (
                          <span
                            key={badge.label}
                            className={`win-comparison-badge${badge.tone === 'positive' ? ' is-positive' : badge.tone === 'negative' ? ' is-negative' : ''}`}
                          >
                            {badge.label}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <p className="win-comparison-card-copy">{card.copy}</p>
                  </AnimatedReveal>
                ))}
              </AnimatedStaggerGroup>
            </AnimatedReveal>
          ) : null}
        </div>
      </div>
      <div className="win-actions" role="group" aria-describedby={keyboardHintId}>
        <AnimatedButton
          onClick={onChooseNewImage}
          onKeyDown={handleActionKeyDown}
          className="win-secondary-btn"
          data-win-dialog-action="true"
          data-app-tooltip="Zur Startseite der App wechseln."
          data-app-tooltip-position="top"
          reveal
          revealLevel="subtle"
        >
          <House aria-hidden />
          Zur Startseite
        </AnimatedButton>
        <AnimatedButton
          onClick={onGoToSelectionScreen}
          onKeyDown={handleActionKeyDown}
          className="win-secondary-btn"
          data-win-dialog-action="true"
          data-app-tooltip="Zur Bildauswahl und den Datenbereichen wechseln."
          data-app-tooltip-position="top"
          reveal
          revealLevel="subtle"
        >
          <LayoutGrid aria-hidden />
          Zur Auswahl
        </AnimatedButton>
        <AnimatedButton
          onClick={onNextDifficulty}
          onKeyDown={handleActionKeyDown}
          className={emphasizeNext ? 'win-primary-btn' : 'win-secondary-btn'}
          data-win-dialog-action="true"
          disabled={!nextDifficultyLabel}
          data-app-tooltip={nextDifficultyLabel ? `Nächste Schwierigkeit starten: ${nextDifficultyLabel}.` : 'Keine höhere Schwierigkeit verfügbar.'}
          data-app-tooltip-position="top"
          reveal
          revealLevel="subtle"
        >
          <ChevronRight aria-hidden />
          {nextDifficultyLabel ? `Weiter: ${nextDifficultyLabel}` : 'Härteste Stufe'}
        </AnimatedButton>
        <AnimatedButton
          ref={replayButtonRef}
          onClick={challengeQualificationResult === 'created-template' && onChallengeFollowUp
            ? onChallengeFollowUp
            : onReplaySameImage}
          onKeyDown={handleActionKeyDown}
          data-page-primary-focus="true"
          data-win-dialog-action="true"
          className={emphasizeNext ? 'win-secondary-btn' : 'win-primary-btn'}
          data-app-tooltip={challengeQualificationResult === 'created-template' && onChallengeFollowUp
            ? 'Neue echte Vorlage direkt als Medaillenlauf starten.'
            : fixedMedals ? 'Dasselbe Startbrett mit denselben Medaillenzielen erneut spielen.'
              : 'Gleiches Motiv erneut spielen und im Zuschnitt anpassen.'}
          data-app-tooltip-position="top"
          reveal
          revealLevel="subtle"
        >
          <RotateCw aria-hidden />
          {challengeQualificationResult === 'created-template' && onChallengeFollowUp
            ? 'Jetzt Medaille jagen'
            : fixedMedals ? !isCleanChallengeRun ? 'Ohne Hilfen versuchen'
              : stats.moves > challengeTarget.moves && stats.time <= challengeTarget.time
                ? 'Für Gold ' + (stats.moves-challengeTarget.moves) + (stats.moves-challengeTarget.moves === 1 ? ' Zug sparen' : ' Züge sparen')
                : stats.time > challengeTarget.time && stats.moves <= challengeTarget.moves ? 'Für Gold ' + Math.ceil(stats.time-challengeTarget.time) + ' Sek. sparen' : 'Startbrett wiederholen' : 'Nochmal spielen'}
        </AnimatedButton>
        <p id={keyboardHintId} className="win-actions-hint">
          Tastatur: Tab, Shift+Tab, Pfeile, Pos1 und Ende wechseln zwischen den Aktionen.
        </p>
      </div>
    </AnimatedDialog>
  )
}
