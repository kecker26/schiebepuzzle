import { ArrowRightLeft, ChevronDown, Clock, Medal, ShieldCheck, Trophy, X } from 'lucide-react'
import { useRef } from 'react'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedDialog from '../../motion/AnimatedDialog.tsx'
import type { ChallengeMedal, GalleryChallengeTarget, SolvedGalleryEntry } from '../../types/index.ts'
import {
  CHALLENGE_DIAMOND_IMPROVEMENT_PERCENT,
  CHALLENGE_GOLD_IMPROVEMENT_PERCENT,
  formatChallengeMedalLabel,
  getChallengeDiamondTargets,
  getChallengeGoldTargets,
  getChallengeMedalAvailability,
  getChallengeMedalEmoji,
  getFixedDiamondLimits,
  getNextAvailableMedal,
} from '../../utils/galleryChallenge.ts'
import { DIFFICULTY_OPTIONS, formatDifficultyLabel } from '../../utils/puzzleDifficulty.ts'
import GalleryStartBoardPreview from './GalleryStartBoardPreview.tsx'
import { formatTime, STATS_DIFFICULTY_COLORS } from './uploadUtils.ts'

interface GalleryChallengeStartDialogProps {
  target: SolvedGalleryEntry
  goal?: GalleryChallengeTarget
  bestMedal?: ChallengeMedal | null
  onCancel: () => void
  onConfirm: () => void
}

export default function GalleryChallengeStartDialog({
  target,
  goal,
  bestMedal = null,
  onCancel,
  onConfirm,
}: GalleryChallengeStartDialogProps) {
  const startButtonRef = useRef<HTMLButtonElement>(null)
  const level = DIFFICULTY_OPTIONS.findIndex(option =>
    option.rows === target.config.rows && option.cols === target.config.cols
  )
  const metrics = goal ?? target
  const fixed = goal?.medalRulesVersion === 2
  const available = getChallengeMedalAvailability(metrics)
  const nextMedal = getNextAvailableMedal(metrics, bestMedal)
  const diamond = fixed ? getFixedDiamondLimits(metrics) : null
  const strict = { time: target.time - 1, moves: target.moves - 1 }
  const rules = diamond ? [
    { medal: 'bronze', condition: 'Ohne Spielhilfen lösen', limits: { time: null, moves: null } },
    { medal: 'silver', condition: 'Zeit oder Züge', limits: metrics },
    { medal: 'gold', condition: 'Zeit und Züge', limits: metrics },
    { medal: 'diamond', condition: 'Beide Goldziele und eine dieser Grenzen', limits: diamond },
  ] as const : [
    { medal: 'bronze', condition: 'Genau ein Ziel', limits: strict },
    { medal: 'silver', condition: 'Beide Ziele', limits: strict },
    { medal: 'gold', condition: `Beide −${CHALLENGE_GOLD_IMPROVEMENT_PERCENT} %`, limits: getChallengeGoldTargets(target) },
    { medal: 'diamond', condition: `Beide −${CHALLENGE_DIAMOND_IMPROVEMENT_PERCENT} %`, limits: getChallengeDiamondTargets(target) },
  ] as const

  return (
    <AnimatedDialog
      overlayClassName="gallery-challenge-start-overlay"
      dialogClassName="gallery-challenge-start-dialog"
      titleId="gallery-challenge-start-title"
      descriptionId="gallery-challenge-start-description"
      onClose={onCancel}
      closeOnEscape
      trapFocus
      restoreFocus
      lockScroll
      initialFocusRef={startButtonRef}
    >
      <header className="challenge-head">
        <h3 id="gallery-challenge-start-title">{fixed ? 'Medaillenlauf starten' : 'Vorlage herausfordern'}</h3>
        <button type="button" className="run-control" onClick={onCancel} aria-label="Challenge-Dialog schließen">
          <X aria-hidden="true" />
        </button>
      </header>
      <p className="gallery-sr" id="gallery-challenge-start-description">
        Du spielst denselben gespeicherten Startzustand.
        Zielzeit {formatTime(metrics.time)}, {metrics.moves} Netto-Züge. Medaillen nur ohne Hilfen.
      </p>
      <div className="challenge-content">
        <div className="challenge-target" aria-label="Zielwerte der Challenge">
          <GalleryStartBoardPreview entry={target} className="gallery-challenge-start-board" />
          <div className="challenge-level">
            Startbrett
            <span><i style={{ backgroundColor: STATS_DIFFICULTY_COLORS[level] }} />{formatDifficultyLabel(target.config)}</span>
          </div>
          <div className="challenge-metric">
            <Clock aria-hidden="true" />
            <span>Zielzeit<strong>{formatTime(metrics.time)}</strong></span>
          </div>
          <div className="challenge-metric">
            <ArrowRightLeft aria-hidden="true" />
            <span>Netto-Züge<strong>{metrics.moves}</strong></span>
          </div>
        </div>

        <details className="challenge-rules" open>
          <summary>
            <Medal aria-hidden="true" />Medaillen-Regeln<ChevronDown aria-hidden="true" />
          </summary>
          <table aria-label="Grenzwerte für Medaillen">
            <thead>
              <tr>
                <th scope="col">Medaille</th>
                <th scope="col">Bedingung</th>
                <th scope="col">Zeit bis</th>
                <th scope="col">Züge bis</th>
              </tr>
            </thead>
            <tbody>
              {rules.map(({ medal, condition, limits }) => (
                <tr key={medal} className={medal === nextMedal ? 'challenge-next' : undefined}>
                  <th scope="row">
                    <span aria-hidden="true">{getChallengeMedalEmoji(medal)}</span>
                    {formatChallengeMedalLabel(medal)}
                    {medal === nextMedal && <small>Nächstes Ziel</small>}
                  </th>
                  <td>{condition}</td>
                  {available[medal] ? (
                    <>
                      <td>{limits.time !== null && limits.time >= 0 ? formatTime(limits.time) : '–'}</td>
                      <td>{limits.moves !== null && limits.moves >= 1 ? limits.moves : '–'}</td>
                    </>
                  ) : <td colSpan={2}>Nicht erreichbar</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </details>

        <p className="challenge-note" role="note">
          <ShieldCheck aria-hidden="true" />{fixed ? 'Mit Spielhilfen läuft die Partie als Übung weiter.' : 'Medaillen nur ohne Hilfen.'}
        </p>
      </div>

      <footer className="challenge-actions">
        <AnimatedButton className="run-control" onClick={onCancel}>Abbrechen</AnimatedButton>
        <AnimatedButton ref={startButtonRef} className="run-control run-primary" onClick={onConfirm} data-page-primary-focus="true">
          <Trophy aria-hidden="true" />{fixed ? 'Jetzt spielen' : 'Challenge starten'}
        </AnimatedButton>
      </footer>
    </AnimatedDialog>
  )
}
